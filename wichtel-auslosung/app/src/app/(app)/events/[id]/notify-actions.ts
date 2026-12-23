'use server';

import { headers } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { action, int, str, UserError } from '@/lib/action';
import { db, t } from '@/lib/db';
import { audit } from '@/lib/audit';
import { requirePermission } from '@/lib/auth';
import { decrypt, encrypt, newToken, sha256 } from '@/lib/crypto';
import { env } from '@/lib/env';
import { activeDraw, getEvent, listParticipants } from '@/lib/events';
import { CHANNELS, type Channel } from '@/lib/db/schema';
import { deliver, providers, type ManualMessage } from '@/lib/notify';
import { renderText, type TemplateVars } from '@/lib/notify/template';
import { fmtMoney } from '@/lib/format';

const PLACEHOLDER_TOKEN = '••••••';

async function baseUrl() {
  const configured = env().public_url;
  if (configured) return configured.replace(/\/+$/, '');
  const h = await headers();
  const proto = (h.get('x-forwarded-proto') ?? 'http').split(',')[0].trim();
  return `${proto}://${h.get('x-forwarded-host') ?? h.get('host')}`;
}

export const saveTemplate = action(async (fd) => {
  await requirePermission('event.manage');
  const eventId = int(fd, 'eventId');
  const tpl = str(fd, 'template');
  const wish = fd.get('kind') === 'wish';
  if (!tpl.includes('{{link}}')) throw new UserError('Die Vorlage muss {{link}} enthalten.');
  if (tpl.length > 4000) throw new UserError('Vorlage ist zu lang.');
  db().update(t.events).set(wish ? { wishTemplate: tpl } : { messageTemplate: tpl }).where(eq(t.events.id, eventId)).run();
  revalidatePath(`/events/${eventId}`);
  return { ok: 'Vorlage gespeichert.' };
});

function varsFor(ev: ReturnType<typeof getEvent>, p: { budgetCentsOverride: number | null }, name: string, link: string): TemplateVars {
  return { name, event: ev.name, budget: fmtMoney(p.budgetCentsOverride ?? ev.budgetCents, ev.currency), link };
}

/** Trockenlauf: rendert die echten Nachrichten mit Platzhalter-Link. Kein Versand, kein Token. */
export const previewMessages = action(async (fd) => {
  await requirePermission('event.manage');
  const ev = getEvent(int(fd, 'eventId'));
  const base = await baseUrl();
  return {
    data: listParticipants(ev.id).map(({ p, person }) => ({
      name: person.name,
      to: [person.email, person.phone].filter(Boolean).join(' · ') || 'keine Kontaktdaten',
      text: renderText(
        fd.get('kind') === 'wish' ? ev.wishTemplate : ev.messageTemplate,
        varsFor(ev, p, person.name, `${base}/r/${fd.get('kind') === 'wish' ? 'w/' : ''}${PLACEHOLDER_TOKEN}`),
      ),
    })),
  };
});

export const sendNotifications = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const ev = getEvent(int(fd, 'eventId'));
  const channel = str(fd, 'channel') as Channel;
  if (!CHANNELS.includes(channel)) throw new UserError('Unbekannter Kanal.');
  const draw = activeDraw(ev.id);
  if (!draw || (ev.status !== 'drawn' && ev.status !== 'notified')) throw new UserError('Bitte zuerst auslosen.');
  const reason = channel === 'wa_me' ? null : providers[channel].unavailable('draw');
  if (reason) throw new UserError(reason);

  const only = Number(fd.get('participantId')) || null;
  const base = await baseUrl();
  const d = db();
  const existing = new Map(d.select().from(t.notifications).where(eq(t.notifications.drawId, draw.id)).all().map((n) => [n.participantId, n]));
  const targets = listParticipants(ev.id).filter(({ p }) => (only ? p.id === only : !['sent', 'manual_link_generated'].includes(existing.get(p.id)?.status ?? '')));
  if (!targets.length) throw new UserError('Alle sind bereits benachrichtigt. Einzelne Personen lassen sich in der Tabelle erneut senden.');

  const links: ManualMessage[] = [];
  let sent = 0;
  const failed: string[] = [];

  for (const { p, person } of targets) {
    const prev = existing.get(p.id);
    const record = (status: 'sent' | 'failed' | 'manual_link_generated', error: string | null, providerMessageId: string | null = null) => {
      const values = { channel, status, error, providerMessageId, attempts: (prev?.attempts ?? 0) + 1, updatedAt: new Date() };
      d.insert(t.notifications)
        .values({ drawId: draw.id, participantId: p.id, ...values })
        .onConflictDoUpdate({ target: [t.notifications.drawId, t.notifications.participantId], set: values })
        .run();
    };
    // Neuer Token pro Versand. In der DB steht nur der Hash; der Klartext existiert nur in der Nachricht.
    const token = newToken();
    const res = await deliver(channel, 'draw', person, varsFor(ev, p, person.name, `${base}/r/${token}`), ev.messageTemplate);
    if (!res.ok) {
      record('failed', res.error); // alter Link bleibt gültig
      failed.push(person.name);
      audit('NOTIFICATION_FAILED', { userId: s.user.id, eventId: ev.id, details: { participantId: p.id, channel, error: res.error } });
      continue;
    }
    // firstRevealedAt bleibt stehen: sonst könnte jemand mitlesen und die Spur mit einem neuen Link löschen
    d.update(t.participants).set({ revealTokenHash: sha256(token) }).where(eq(t.participants.id, p.id)).run();
    if (res.manual) {
      record('manual_link_generated', null);
      links.push({ name: person.name, ...res.manual });
      audit('MANUAL_LINK_GENERATED', { userId: s.user.id, eventId: ev.id, details: { participantId: p.id } });
    } else {
      record('sent', null, res.providerMessageId ?? null);
      sent++;
      audit('NOTIFICATION_SENT', { userId: s.user.id, eventId: ev.id, details: { participantId: p.id, channel } });
    }
  }

  const all = listParticipants(ev.id).length;
  const doneCount = d
    .select()
    .from(t.notifications)
    .where(eq(t.notifications.drawId, draw.id))
    .all()
    .filter((n) => n.status === 'sent' || n.status === 'manual_link_generated').length;
  if (doneCount === all) d.update(t.events).set({ status: 'notified' }).where(eq(t.events.id, ev.id)).run();
  revalidatePath(`/events/${ev.id}`);

  return summary(sent, links, failed);
});

function summary(sent: number, links: ManualMessage[], failed: string[]) {
  const parts = [sent && `${sent} verschickt`, links.length && `${links.length} Links erzeugt`, failed.length && `fehlgeschlagen: ${failed.join(', ')}`].filter(Boolean);
  return failed.length && !sent && !links.length
    ? { error: parts.join(' · ') }
    : { ok: parts.join(' · '), data: links.length ? links : undefined };
}

/** Wunsch-Phase: jede Person bekommt einen eigenen Link zur Wunsch-Seite. Geht vor und nach der Auslosung. */
export const sendWishInvites = action(async (fd) => {
  const s = await requirePermission('event.manage');
  const ev = getEvent(int(fd, 'eventId'));
  const channel = str(fd, 'channel') as Channel;
  if (!CHANNELS.includes(channel)) throw new UserError('Unbekannter Kanal.');
  const reason = channel === 'wa_me' ? null : providers[channel].unavailable('wish');
  if (reason) throw new UserError(reason);
  const only = Number(fd.get('participantId')) || null;
  const targets = listParticipants(ev.id).filter(({ p }) => (only ? p.id === only : !p.wishInvitedAt));
  if (!targets.length) throw new UserError('Alle sind bereits eingeladen. Einzelne Personen lassen sich in der Liste erneut einladen.');
  const base = await baseUrl();
  const d = db();
  const links: ManualMessage[] = [];
  const failed: string[] = [];
  let sent = 0;
  for (const { p, person } of targets) {
    // Wunsch-Link bleibt stabil: erneutes Senden/Kopieren macht einen schon verschickten Link nicht ungültig
    const token = p.wishTokenEnc ? decrypt(p.wishTokenEnc, `wish:${p.id}`) : newToken();
    const res = await deliver(channel, 'wish', person, varsFor(ev, p, person.name, `${base}/r/w/${token}`), ev.wishTemplate);
    if (!res.ok) {
      d.update(t.participants).set({ wishInviteError: res.error }).where(eq(t.participants.id, p.id)).run();
      failed.push(person.name);
      continue;
    }
    d.update(t.participants).set({ wishTokenHash: sha256(token), wishTokenEnc: encrypt(token, `wish:${p.id}`), wishInvitedAt: new Date(), wishInviteError: null }).where(eq(t.participants.id, p.id)).run();
    if (res.manual) links.push({ name: person.name, ...res.manual });
    else sent++;
  }
  audit('WISH_INVITES_SENT', { userId: s.user.id, eventId: ev.id, details: { channel, sent, links: links.length, failed: failed.length } });
  revalidatePath(`/events/${ev.id}`);
  return summary(sent, links, failed);
});
