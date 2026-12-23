import { and, eq, isNull } from 'drizzle-orm';
import { db, t } from '@/lib/db';
import { decrypt, sha256 } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { activeDraw } from '@/lib/events';
import { escapeHtml } from '@/lib/notify/template';
import { fmtDate, fmtMoney } from '@/lib/format';
import { page } from '@/lib/public-page';

export const dynamic = 'force-dynamic';

/**
 * Öffentliche Seite für Teilnehmende. Der Token ist die Authentifizierung und gilt nur für diese eine Zuordnung.
 * Komplett eigenständig (Inline-CSS, kein JS, keine /_next-Assets), damit der Reverse-Proxy nur /r/ freigeben muss.
 */
type Ctx = { params: Promise<{ token: string }> };

function lookup(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const d = db();
  const row = d
    .select({ giver: t.participants, giverPerson: t.people, ev: t.events })
    .from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId))
    .innerJoin(t.events, eq(t.events.id, t.participants.eventId))
    .where(eq(t.participants.revealTokenHash, sha256(token)))
    .get();
  const draw = row && activeDraw(row.ev.id);
  const a = draw && d.select().from(t.assignments).where(and(eq(t.assignments.drawId, draw.id), eq(t.assignments.giverParticipantId, row.giver.id))).get();
  return a ? { ...row, draw, a } : null;
}

/** Verrät noch nichts: Messenger und Mail-Scanner rufen Links für die Vorschau selbst ab. Erst der Knopf (POST) deckt auf. */
export async function GET(_req: Request, { params }: Ctx) {
  const row = lookup((await params).token);
  if (!row) return page(404, notFound());
  return page(
    200,
    `<p class="eyebrow">${escapeHtml(row.ev.name)}</p>
    <h1>Hallo ${escapeHtml(row.giverPerson.name)},</h1>
    <p class="lead">tippe auf das Geschenk, um zu sehen, wen du beschenkst.</p>
    <form method="post">
      <button type="submit" aria-label="Aufdecken" title="Aufdecken">
        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/></svg>
      </button>
    </form>
    <p class="hint">Schau, dass gerade niemand mitliest.</p>`,
  );
}

export async function POST(_req: Request, { params }: Ctx) {
  const row = lookup((await params).token);
  if (!row) return page(404, notFound());
  const { giver, giverPerson, ev, draw, a } = row;
  const d = db();

  const receiverId = Number(decrypt(a.receiverEnc, `${draw.id}:${giver.id}`));
  const receiver = d
    .select({ p: t.participants, person: t.people })
    .from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId))
    .where(eq(t.participants.id, receiverId))
    .get();
  if (!receiver) return page(404, notFound());

  const firstOpened = giver.firstRevealedAt;
  if (!firstOpened) {
    // Nur das erste Öffnen setzt den Zeitstempel (atomar), damit ein Mitlesen später sichtbar wird
    const res = d
      .update(t.participants)
      .set({ firstRevealedAt: new Date() })
      .where(and(eq(t.participants.id, giver.id), isNull(t.participants.firstRevealedAt)))
      .run();
    if (res.changes) audit('TOKEN_FIRST_OPENED', { eventId: ev.id, details: { participantId: giver.id } });
  }

  const budget = fmtMoney(giver.budgetCentsOverride ?? ev.budgetCents, ev.currency);
  const wishes = receiver.p.wishlist.trim();
  const body = `
    <p class="eyebrow">${escapeHtml(ev.name)}</p>
    <h1>Hallo ${escapeHtml(giverPerson.name)},</h1>
    <p class="lead">du beschenkst</p>
    <p class="name">${escapeHtml(receiver.person.name)}</p>
    <div class="card">
      <div class="row"><span>Budget</span><strong>${escapeHtml(budget)}</strong></div>
      ${wishes ? `<div class="row col"><span>Wünsche &amp; Tipps</span><p>${escapeHtml(wishes).replace(/\n/g, '<br>')}</p></div>` : ''}
    </div>
    <p class="hint">${
      firstOpened
        ? `Deine Auslosung wurde zuerst am ${escapeHtml(fmtDate(firstOpened))} aufgedeckt. Warst du das nicht, sag der Organisation Bescheid.`
        : 'Du deckst deine Auslosung zum ersten Mal auf. Bitte behalte es für dich.'
    }</p>`;
  return page(200, body);
}

const notFound = () => `
  <h1>Link ungültig</h1>
  <p class="lead">Dieser Link ist abgelaufen oder wurde ersetzt, zum Beispiel durch eine neue Auslosung. Frag bei der Organisation nach einem neuen Link.</p>`;
