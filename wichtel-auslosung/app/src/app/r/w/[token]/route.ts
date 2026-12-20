import { eq } from 'drizzle-orm';
import { db, t } from '@/lib/db';
import { sha256 } from '@/lib/crypto';
import { audit } from '@/lib/audit';
import { escapeHtml } from '@/lib/notify/template';
import { fmtMoney } from '@/lib/format';
import { page } from '@/lib/public-page';

export const dynamic = 'force-dynamic';

const MAX = 2000;

function lookup(token: string) {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const row = db()
    .select({ p: t.participants, person: t.people, ev: t.events })
    .from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId))
    .innerJoin(t.events, eq(t.events.id, t.participants.eventId))
    .where(eq(t.participants.wishTokenHash, sha256(token)))
    .get();
  return row ?? null;
}

const invalid = () =>
  page(404, `<h1>Link ungültig</h1><p class="lead">Dieser Wunsch-Link ist abgelaufen oder wurde ersetzt. Frag bei der Organisation nach einem neuen.</p>`);

/** Wunsch-Seite: Der Token ist die Authentifizierung und erlaubt nur, die eigene Wunschliste zu ändern. */
export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const row = lookup((await params).token);
  if (!row) return invalid();
  const saved = new URL(req.url).searchParams.has('gespeichert');
  const { p, person, ev } = row;
  return page(
    200,
    `<p class="eyebrow">${escapeHtml(ev.name)}</p>
    <h1>Hallo ${escapeHtml(person.name)},</h1>
    <p class="lead">was wünschst du dir? Budget: ${escapeHtml(fmtMoney(p.budgetCentsOverride ?? ev.budgetCents, ev.currency))}</p>
    ${saved ? '<p class="ok" role="status">Gespeichert. Du kannst die Wünsche jederzeit ändern.</p>' : ''}
    <form method="post" style="margin-top:20px">
      <label for="w" class="sr">Wünsche und Tipps</label>
      <textarea id="w" name="wishlist" maxlength="${MAX}" placeholder="Wünsche, Tipps, Größen, No-Gos …">${escapeHtml(p.wishlist)}</textarea>
      <button type="submit" aria-label="Speichern" title="Speichern">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>
      </button>
    </form>
    <p class="hint">Nur die Person, die dich zieht, sieht deine Wünsche – zusammen mit ihrer Auslosung.</p>`,
  );
}

export async function POST(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const row = lookup(token);
  if (!row) return invalid();
  const form = await req.formData().catch(() => null);
  const wishlist = String(form?.get('wishlist') ?? '').trim().slice(0, MAX);
  db().update(t.participants).set({ wishlist, wishUpdatedAt: new Date() }).where(eq(t.participants.id, row.p.id)).run();
  audit('WISHES_UPDATED', { eventId: row.ev.id, details: { participantId: row.p.id } });
  // Post/Redirect/Get, relativ – funktioniert auch hinter dem Reverse-Proxy
  return new Response(null, { status: 303, headers: { Location: `${token}?gespeichert`, 'Cache-Control': 'no-store' } });
}
