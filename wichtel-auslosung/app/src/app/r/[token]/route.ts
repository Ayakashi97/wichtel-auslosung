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
export async function GET(_req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return page(404, notFound());

  const d = db();
  const giver = d.select().from(t.participants).where(eq(t.participants.revealTokenHash, sha256(token))).get();
  const ev = giver && d.select().from(t.events).where(eq(t.events.id, giver.eventId)).get();
  const draw = ev && activeDraw(ev.id);
  const a = draw && d.select().from(t.assignments).where(and(eq(t.assignments.drawId, draw.id), eq(t.assignments.giverParticipantId, giver.id))).get();
  if (!giver || !ev || !draw || !a) return page(404, notFound());

  const receiverId = Number(decrypt(a.receiverEnc, `${draw.id}:${giver.id}`));
  const receiver = d
    .select({ p: t.participants, person: t.people })
    .from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId))
    .where(eq(t.participants.id, receiverId))
    .get();
  const giverPerson = d.select().from(t.people).where(eq(t.people.id, giver.personId)).get();
  if (!receiver || !giverPerson) return page(404, notFound());

  let firstOpened = giver.firstRevealedAt;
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
        ? `Dieser Link wurde zuerst am ${escapeHtml(fmtDate(firstOpened))} geöffnet. Warst du das nicht, sag der Organisation Bescheid.`
        : 'Du öffnest diesen Link zum ersten Mal. Bitte behalte es für dich.'
    }</p>`;
  return page(200, body);
}

const notFound = () => `
  <h1>Link ungültig</h1>
  <p class="lead">Dieser Link ist abgelaufen oder wurde ersetzt, zum Beispiel durch eine neue Auslosung. Frag bei der Organisation nach einem neuen Link.</p>`;
