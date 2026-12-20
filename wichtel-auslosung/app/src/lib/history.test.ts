import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wichtel-db-'));
process.env.DATABASE_PATH = path.join(dir, 'test.db');
process.env.HA_OPTIONS_FILE = path.join(dir, 'none.json');

const { db, t } = await import('./db');
const { encrypt } = await import('./crypto');
const { buildHistory, previousChain } = await import('./events');

/** Legt ein Event mit Personen und (optional) einer Ziehung an. pairs: [giverPerson, receiverPerson] */
function event(year: number, previousEventId: number | null, personIds: number[], pairs: [number, number][], historyYears = 2) {
  const d = db();
  const ev = d.insert(t.events).values({ name: `W${year}`, year, previousEventId, historyYears }).returning().get();
  const pid = new Map(personIds.map((p) => [p, d.insert(t.participants).values({ eventId: ev.id, personId: p }).returning().get().id]));
  if (pairs.length) {
    const dr = d.insert(t.draws).values({ eventId: ev.id, algorithmVersion: 'test', phase: 'sampling' }).returning().get();
    for (const [g, r] of pairs)
      d.insert(t.assignments).values({ drawId: dr.id, giverParticipantId: pid.get(g)!, receiverEnc: encrypt(String(pid.get(r)), `${dr.id}:${pid.get(g)}`) }).run();
  }
  return { ev, pid };
}

describe('Historie über die Vorjahres-Kette', () => {
  it('folgt 2026 → 2025 → 2024, mappt über Personen und respektiert historyYears', () => {
    const d = db();
    const [a, b, c] = ['A', 'B', 'C'].map((n) => d.insert(t.people).values({ name: n, email: `${n}@x.test` }).returning().get().id);
    const y24 = event(2024, null, [a, b, c], [[a, c], [c, b], [b, a]]);
    const y25 = event(2025, y24.ev.id, [a, b, c], [[a, b], [b, c], [c, a]]);
    // Event, das nicht in der Kette hängt, darf nicht zählen
    event(2025, null, [a, b, c], [[b, a], [a, c], [c, b]]);
    const y26 = event(2026, y25.ev.id, [a, b, c], [], 2);

    expect(previousChain(y26.ev, 10).map((e) => e.year)).toEqual([2025, 2024]);
    const p = y26.pid;
    const h = buildHistory(y26.ev);
    expect(h).toEqual(
      expect.arrayContaining([
        { giver: p.get(a), receiver: p.get(b), age: 1 },
        { giver: p.get(b), receiver: p.get(c), age: 1 },
        { giver: p.get(a), receiver: p.get(c), age: 2 },
      ]),
    );
    expect(h).toHaveLength(6);
    expect(buildHistory({ ...y26.ev, historyYears: 1 })).toHaveLength(3);
    expect(buildHistory({ ...y26.ev, historyYears: 0 })).toHaveLength(0);
  });

  it('bricht bei Zyklen in der Kette ab', () => {
    const d = db();
    const x = d.insert(t.events).values({ name: 'X', year: 2030 }).returning().get();
    const y = d.insert(t.events).values({ name: 'Y', year: 2031, previousEventId: x.id }).returning().get();
    d.update(t.events).set({ previousEventId: y.id }).where(eq(t.events.id, x.id)).run();
    expect(previousChain({ ...y }, 10).map((e) => e.name)).toEqual(['X']);
  });
});
