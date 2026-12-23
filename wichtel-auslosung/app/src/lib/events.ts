import { notFound } from 'next/navigation';
import { and, asc, eq } from 'drizzle-orm';
import { z } from 'zod';
import { db, t, type DB } from './db';
import { decrypt } from './crypto';
import { UserError } from './action';
import { normalizeEmail, normalizePhone } from './phone';
import type { HistoryEdge } from './draw/algorithm';

type Tx = Parameters<Parameters<DB['transaction']>[0]>[0];

export function getEvent(id: number) {
  const ev = Number.isInteger(id) ? db().select().from(t.events).where(eq(t.events.id, id)).get() : undefined;
  if (!ev) notFound();
  return ev;
}

export function assertDraft(eventId: number) {
  const ev = getEvent(eventId);
  if (ev.status !== 'draft') throw new UserError('Nach der Auslosung ist das gesperrt. Verwirf zuerst die Auslosung.');
  return ev;
}

export function listParticipants(eventId: number) {
  return db()
    .select({ p: t.participants, person: t.people })
    .from(t.participants)
    .innerJoin(t.people, eq(t.people.id, t.participants.personId))
    .where(eq(t.participants.eventId, eventId))
    .orderBy(asc(t.people.name))
    .all();
}

export const activeDraw = (eventId: number, d: DB | Tx = db()) =>
  d.select().from(t.draws).where(and(eq(t.draws.eventId, eventId), eq(t.draws.active, true))).get();

export const personInput = z
  .object({
    name: z.string().trim().min(1, 'Name fehlt.').max(100),
    email: z.string().trim().max(200).transform((v, ctx) => {
      const e = normalizeEmail(v);
      if (e && !z.email().safeParse(e).success) ctx.addIssue({ code: 'custom', message: `Ungültige E-Mail: ${v}` });
      return e;
    }),
    phone: z.string().trim().max(40).transform((v, ctx) => {
      const r = normalizePhone(v);
      if (!r.ok) {
        ctx.addIssue({ code: 'custom', message: r.error });
        return null;
      }
      return r.value;
    }),
  })
  .refine((v) => v.email || v.phone, 'E-Mail oder Handynummer wird benötigt.');

const sameName = (a: string, b: string) => a.trim().toLocaleLowerCase('de') === b.trim().toLocaleLowerCase('de');

/**
 * Person über E-Mail (sonst Telefon + Name) wiederfinden – so entsteht die Historie über die Jahre.
 * Die Nummer allein reicht nicht: Familien teilen sich oft eine, sonst würde die eine Person die andere überschreiben.
 */
export function upsertPerson(tx: Tx, input: { name: string; email: string | null; phone: string | null }, keepId?: number) {
  const existing =
    (keepId ? tx.select().from(t.people).where(eq(t.people.id, keepId)).get() : undefined) ??
    (input.email ? tx.select().from(t.people).where(eq(t.people.email, input.email)).get() : undefined) ??
    (input.phone ? tx.select().from(t.people).where(eq(t.people.phone, input.phone)).all().find((p) => sameName(p.name, input.name)) : undefined);
  if (existing) {
    if (input.email && input.email !== existing.email) {
      const clash = tx.select().from(t.people).where(eq(t.people.email, input.email)).get();
      if (clash) throw new UserError(`Die E-Mail ${input.email} gehört bereits zu ${clash.name}.`);
    }
    tx.update(t.people)
      .set({ name: input.name, email: input.email ?? existing.email, phone: input.phone ?? existing.phone })
      .where(eq(t.people.id, existing.id))
      .run();
    return existing.id;
  }
  return tx.insert(t.people).values(input).returning({ id: t.people.id }).get().id;
}

/** Vorjahres-Kette ab einem Event: [Vorjahr, Vorvorjahr, …], höchstens `depth` Glieder, zyklensicher. */
export function previousChain(ev: { id: number; previousEventId: number | null }, depth: number) {
  const chain: (typeof t.events.$inferSelect)[] = [];
  const seen = new Set([ev.id]);
  let next = ev.previousEventId;
  while (next && chain.length < depth && !seen.has(next)) {
    const prev = db().select().from(t.events).where(eq(t.events.id, next)).get();
    if (!prev) break;
    chain.push(prev);
    seen.add(prev.id);
    next = prev.previousEventId;
  }
  return chain;
}

/**
 * Historie für ein Event: aktive Ziehungen entlang der Vorjahres-Kette (bis `historyYears` Glieder),
 * entschlüsselt und über die Person auf die aktuellen Teilnehmenden abgebildet. age 1 = direktes Vorjahr.
 */
/** Was die Historie für dieses Event hergibt – für die Anzeige vor und nach dem Losen. */
export function historyInfo(ev: { id: number; historyYears: number; previousEventId: number | null }) {
  const chain = ev.historyYears > 0 ? previousChain(ev, ev.historyYears) : [];
  const edges = buildHistory(ev);
  const prev = ev.previousEventId ? db().select().from(t.events).where(eq(t.events.id, ev.previousEventId)).get() : undefined;
  const current = new Set(db().select().from(t.participants).where(eq(t.participants.eventId, ev.id)).all().map((p) => p.personId));
  const inPrev = prev ? db().select().from(t.participants).where(eq(t.participants.eventId, prev.id)).all().filter((p) => current.has(p.personId)).length : 0;
  const successors = db().select().from(t.events).where(eq(t.events.previousEventId, ev.id)).all().filter((e) => activeDraw(e.id));
  return {
    enabled: ev.historyYears > 0,
    prev: prev ? { name: prev.name, drawn: !!activeDraw(prev.id), sharedPeople: inPrev } : null,
    drawnEvents: chain.filter((e) => activeDraw(e.id)).length,
    pairs: edges.length,
    lastYearPairs: edges.filter((e) => e.age === 1).length,
    people: current.size,
    drawnSuccessors: successors.map((e) => e.name),
  };
}

export function buildHistory(ev: { id: number; historyYears: number; previousEventId: number | null }): HistoryEdge[] {
  if (ev.historyYears <= 0) return [];
  const d = db();
  const current = new Map(
    d.select().from(t.participants).where(eq(t.participants.eventId, ev.id)).all().map((p) => [p.personId, p.id]),
  );
  const edges: HistoryEdge[] = [];
  previousChain(ev, ev.historyYears).forEach((prev, i) => {
    const draw = activeDraw(prev.id);
    if (!draw) return;
    const personOf = new Map(
      d.select().from(t.participants).where(eq(t.participants.eventId, prev.id)).all().map((p) => [p.id, p.personId]),
    );
    for (const a of d.select().from(t.assignments).where(eq(t.assignments.drawId, draw.id)).all()) {
      const receiverPid = Number(decrypt(a.receiverEnc, `${draw.id}:${a.giverParticipantId}`));
      const giver = current.get(personOf.get(a.giverParticipantId) ?? -1);
      const receiver = current.get(personOf.get(receiverPid) ?? -1);
      if (giver && receiver) edges.push({ giver, receiver, age: i + 1 });
    }
  });
  return edges;
}

/** Verbotene Paare: explizite Ausschlüsse + gleicher Haushalt. */
export function forbiddenPairs(eventId: number): [number, number][] {
  const d = db();
  const pairs: [number, number][] = d
    .select()
    .from(t.exclusions)
    .where(eq(t.exclusions.eventId, eventId))
    .all()
    .map((e) => [e.aParticipantId, e.bParticipantId]);
  const byHousehold = new Map<string, number[]>();
  for (const p of d.select().from(t.participants).where(eq(t.participants.eventId, eventId)).all()) {
    const h = p.household?.trim().toLowerCase();
    if (h) byHousehold.set(h, [...(byHousehold.get(h) ?? []), p.id]);
  }
  for (const members of byHousehold.values())
    for (let i = 0; i < members.length; i++) for (let j = i + 1; j < members.length; j++) pairs.push([members[i], members[j]]);
  return pairs;
}
