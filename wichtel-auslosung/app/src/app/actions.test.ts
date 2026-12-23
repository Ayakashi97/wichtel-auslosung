import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { eq } from 'drizzle-orm';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ActionState } from '@/lib/action';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wichtel-actions-'));
process.env.DATABASE_PATH = path.join(dir, 'test.db');
process.env.HA_OPTIONS_FILE = path.join(dir, 'none.json');

const req = vi.hoisted(() => ({ cookie: '', headers: {} as Record<string, string> }));
vi.mock('next/cache', () => ({ revalidatePath: () => {} }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(req.headers),
  cookies: async () => ({
    get: () => (req.cookie ? { value: req.cookie } : undefined),
    set: (_name: string, value: string) => void (req.cookie = value),
    delete: () => void (req.cookie = ''),
  }),
}));

const { db, t } = await import('@/lib/db');
const { createSession, hashPassword } = await import('@/lib/auth');
const { importParticipants, runDraw, saveParticipant } = await import('./(app)/events/[id]/actions');
const { sendNotifications, sendWishInvites } = await import('./(app)/events/[id]/notify-actions');
const { updateUser } = await import('./(app)/users/actions');
const { enableAudit } = await import('./(app)/audit/actions');
const { login } = await import('./login/actions');
const { setup } = await import('./setup/actions');
const reveal = await import('./r/[token]/route');
const wish = await import('./r/w/[token]/route');

const form = (o: Record<string, unknown>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(o)) fd.set(k, String(v));
  return fd;
};
const call = (fn: (s: ActionState, fd: FormData) => Promise<ActionState>, o: Record<string, unknown>) => fn({}, form(o));
const newEvent = () => db().insert(t.events).values({ name: 'E', year: 2026 }).returning().get().id;
const people = (eventId: number) =>
  db().select({ name: t.people.name, email: t.people.email }).from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId)).where(eq(t.participants.eventId, eventId)).orderBy(t.people.name).all();
const parts = (eventId: number) => db().select().from(t.participants).where(eq(t.participants.eventId, eventId)).all();
const token = (s: ActionState) => (s.data as { link: string }[])[0].link.split('/').pop()!;
const ctx = (tk: string) => ({ params: Promise.resolve({ token: tk }) });
const PW = 'passwort-1234';
let auditor: number;
let helper: number;

beforeAll(async () => {
  // Setup-Code raten: nach 5 Fehlversuchen gesperrt (muss vor dem ersten Admin laufen)
  vi.spyOn(console, 'log').mockImplementation(() => {});
  for (let i = 0; i < 5; i++) expect((await call(setup, { code: 'x' })).error).toMatch('Setup-Code ist falsch');
  expect((await call(setup, { code: 'x' })).error).toMatch('Zu viele Versuche');

  const passwordHash = await hashPassword(PW);
  auditor = db().insert(t.users).values({ email: 'audit@x.test', name: 'Audit', passwordHash, canAudit: true }).returning().get().id;
  helper = db().insert(t.users).values({ email: 'helfer@x.test', name: 'Helfer', passwordHash }).returning().get().id;
});
beforeEach(async () => {
  req.headers = {};
  await createSession(helper);
});

describe('Personen mit gemeinsamer Handynummer', () => {
  it('Import behält beide, ein anderes Event benennt niemanden um', async () => {
    const e1 = newEvent();
    const data = 'name,email,phone\nOpa,opa@x.test,0171 7654321\nOma,oma@x.test,0171 7654321\nKind,,0171 7654321\nBaby,,0171 7654321';
    expect((await call(importParticipants, { eventId: e1, mode: 'commit', data })).ok).toMatch('4 übernommen, 0');
    await call(saveParticipant, { eventId: newEvent(), name: 'Onkel', email: 'onkel@x.test', phone: '0171 7654321' });
    expect(people(e1).map((p) => p.name)).toEqual(['Baby', 'Kind', 'Oma', 'Opa']);
  });

  it('erkennt dieselbe Person über Nummer und Name wieder', async () => {
    const [e1, e2] = [newEvent(), newEvent()];
    await call(saveParticipant, { eventId: e1, name: 'Tina', phone: '0171 5550001' });
    await call(saveParticipant, { eventId: e2, name: 'tina ', email: 'tina@x.test', phone: '0171 5550001' });
    expect(parts(e2)[0].personId).toBe(parts(e1)[0].personId);
  });
});

describe('Wünsche beim Bearbeiten durch Admins', () => {
  it('überschreibt keine inzwischen eingetragenen Wünsche', async () => {
    const eventId = newEvent();
    await call(saveParticipant, { eventId, name: 'W', email: 'w@x.test' });
    const p = parts(eventId)[0];
    const tk = token(await call(sendWishInvites, { eventId, channel: 'wa_me', participantId: p.id }));
    await wish.POST(new Request('http://x/', { method: 'POST', body: form({ wishlist: 'Buch\nTee' }) }), ctx(tk));
    const base = { eventId, participantId: p.id, name: 'W', email: 'w@x.test' };

    // Formular war vorher offen, Wünsche nicht angefasst
    expect((await call(saveParticipant, { ...base, household: 'H', wishlistBefore: '', wishlist: '' })).ok).toBeTruthy();
    expect(parts(eventId)[0]).toMatchObject({ household: 'H', wishlist: 'Buch\r\nTee' });
    // Formular war vorher offen, Wünsche geändert → Konflikt melden
    expect((await call(saveParticipant, { ...base, wishlistBefore: '', wishlist: 'Socken' })).error).toMatch('inzwischen selbst geändert');
    // aktueller Stand (Zeilenumbrüche egal) → Änderung erlaubt
    expect((await call(saveParticipant, { ...base, wishlistBefore: 'Buch\nTee', wishlist: 'Socken' })).ok).toBeTruthy();
    expect(parts(eventId)[0].wishlist).toBe('Socken');
  });
});

describe('Ziehungs-Link', () => {
  it('verrät beim Abruf nichts und behält die Spur auch nach einem neuen Link', async () => {
    const eventId = newEvent();
    for (const n of ['Xaver', 'Yvonne', 'Zoe']) await call(saveParticipant, { eventId, name: n, email: `${n}@x.test` });
    await call(runDraw, { eventId });
    const p = parts(eventId)[0];
    const send = async () => token(await call(sendNotifications, { eventId, channel: 'wa_me', participantId: p.id }));
    const first = await send();

    const preview = await (await reveal.GET(new Request('http://x/'), ctx(first))).text();
    expect(preview).toContain('Xaver');
    expect(preview).not.toMatch(/Yvonne|Zoe/);
    expect(parts(eventId)[0].firstRevealedAt).toBeNull();

    const open = async (tk: string) => (await reveal.POST(new Request('http://x/', { method: 'POST' }), ctx(tk))).text();
    const opened = await open(first);
    expect(opened).toMatch(/Yvonne|Zoe/);
    expect(opened).toContain('zum ersten Mal');

    const second = await send();
    expect((await reveal.POST(new Request('http://x/', { method: 'POST' }), ctx(first))).status).toBe(404);
    expect(await open(second)).toContain('wurde zuerst am');

    // neue Auslosung = neue Zuordnung, Spur beginnt von vorn
    await call(runDraw, { eventId, confirm: 'NEU' });
    expect(parts(eventId)[0].firstRevealedAt).toBeNull();
  });
});

describe('Geschenk-Zettel', () => {
  it('nennt nur die beschenkte Person, maskiert Namen und darf drucken', async () => {
    const eventId = newEvent();
    for (const n of ['Geber', '<b>Tom</b>']) await call(saveParticipant, { eventId, name: n, email: `${n.length}@zettel.test` });
    await call(runDraw, { eventId });
    const giver = parts(eventId)[0];
    const tk = token(await call(sendNotifications, { eventId, channel: 'wa_me', participantId: giver.id }));
    expect(await (await reveal.GET(new Request('http://x/'), ctx(tk))).text()).not.toContain('class="tag"');

    const res = await reveal.POST(new Request('http://x/', { method: 'POST' }), ctx(tk));
    const html = await res.text();
    const tag = html.match(/<section class="tag"[\s\S]*?<\/section>/)![0];
    expect(tag).toContain('&lt;b&gt;Tom&lt;/b&gt;');
    expect(tag).not.toMatch(/Geber|<b>/);
    // Der Drucken-Knopf braucht genau dieses Skript in der CSP
    const script = html.match(/<script>(.*)<\/script>/)![1];
    expect(res.headers.get('Content-Security-Policy')).toContain(`'sha256-${crypto.createHash('sha256').update(script).digest('base64')}'`);
  });
});

describe('Rechte und Sperren', () => {
  it('Passwort eines Audit-Admins setzt nur, wer selbst Audit-Recht hat', async () => {
    const password = 'neues-passwort-1';
    expect((await call(updateUser, { id: auditor, op: 'setPassword', password })).error).toMatch('Audit-Recht');
    await createSession(auditor);
    expect((await call(updateUser, { id: helper, op: 'setPassword', password: PW })).error).toBeUndefined();
  });

  it('Login-Sperre greift trotz wechselndem X-Forwarded-For und parallelen Versuchen', async () => {
    const tries = await Promise.all(
      Array.from({ length: 12 }, (_, i) => {
        req.headers = { 'x-forwarded-for': `1.1.1.${i}` };
        return call(login, { email: 'helfer@x.test', password: 'falsch' });
      }),
    );
    expect(tries.filter((r) => r.error?.startsWith('Zu viele'))).toHaveLength(7);
    expect((await call(login, { email: 'helfer@x.test', password: PW })).error).toMatch('Zu viele');
    await expect(call(login, { email: 'audit@x.test', password: PW })).rejects.toThrow('NEXT_REDIRECT'); // andere Konten bleiben frei
  });

  it('Audit-Passwort ist ebenfalls begrenzt, Erfolg setzt den Zähler zurück', async () => {
    await createSession(auditor);
    for (let i = 0; i < 4; i++) await call(enableAudit, { password: 'falsch' });
    expect((await call(enableAudit, { password: PW })).ok).toBeTruthy();
    for (let i = 0; i < 5; i++) expect((await call(enableAudit, { password: 'falsch' })).error).toMatch('falsch');
    expect((await call(enableAudit, { password: PW })).error).toMatch('Zu viele');
  });
});
