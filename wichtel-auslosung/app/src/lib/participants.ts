import { eq } from 'drizzle-orm';
import { t, type DB } from './db';

type Tx = Parameters<Parameters<DB['transaction']>[0]>[0];

/** Übernimmt Personen, Haushalte, Budgets, Notizen und Ausschlüsse. Wünsche gelten pro Jahr und werden neu gesammelt. */
export function copyParticipants(tx: Tx, fromEventId: number, toEventId: number) {
  const existing = new Map(
    tx.select().from(t.participants).where(eq(t.participants.eventId, toEventId)).all().map((p) => [p.personId, p.id]),
  );
  const idMap = new Map<number, number>();
  for (const p of tx.select().from(t.participants).where(eq(t.participants.eventId, fromEventId)).all()) {
    const id =
      existing.get(p.personId) ??
      tx
        .insert(t.participants)
        .values({
          eventId: toEventId,
          personId: p.personId,
          budgetCentsOverride: p.budgetCentsOverride,
          notes: p.notes,
          household: p.household,
        })
        .returning({ id: t.participants.id })
        .get().id;
    idMap.set(p.id, id);
  }
  for (const e of tx.select().from(t.exclusions).where(eq(t.exclusions.eventId, fromEventId)).all()) {
    const a = idMap.get(e.aParticipantId);
    const b = idMap.get(e.bParticipantId);
    if (a && b) tx.insert(t.exclusions).values({ eventId: toEventId, aParticipantId: a, bParticipantId: b }).onConflictDoNothing().run();
  }
  return idMap.size;
}
