import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { it, expect } from 'vitest';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'wichtel-repro-'));
process.env.DATABASE_PATH = path.join(dir, 'test.db');
process.env.HA_OPTIONS_FILE = path.join(dir, 'none.json');
const { db, t } = await import('./db');
const { encrypt } = await import('./crypto');
const { buildHistory, forbiddenPairs, historyInfo, listParticipants, getEvent } = await import('./events');
const { draw } = await import('./draw/algorithm');

function run(evId: number) {
  const ev = getEvent(evId);
  const parts = listParticipants(evId);
  const res = draw({ ids: parts.map((x) => x.p.id), names: {}, forbidden: forbiddenPairs(evId), history: buildHistory(ev), noTwoCycles: ev.noTwoCycles, singleCycle: ev.singleCycle, weights: ev.historyWeights, seed: Math.random().toString(16).slice(2).padEnd(32, '0') });
  if (!res.ok) throw new Error(res.error);
  const d = db();
  const dr = d.insert(t.draws).values({ eventId: evId, algorithmVersion: 'x', phase: res.phase }).returning().get();
  for (const [g, r] of res.pairs) d.insert(t.assignments).values({ drawId: dr.id, giverParticipantId: g, receiverEnc: encrypt(String(r), `${dr.id}:${g}`) }).run();
  const person = new Map(parts.map((x) => [x.p.id, x.person.name]));
  return { res, names: res.pairs.map(([g, r]) => `${person.get(g)}→${person.get(r)}`).sort().join(' ') };
}

it('3 Personen: Folgejahr nimmt den anderen Ring', () => {
  const d = db();
  const people = ['A', 'B', 'C'].map((n) => d.insert(t.people).values({ name: n, email: `${n}@x.test` }).returning().get().id);
  let same = 0;
  for (let i = 0; i < 50; i++) {
    const e1 = d.insert(t.events).values({ name: 'E1', year: 2025 }).returning().get();
    for (const p of people) d.insert(t.participants).values({ eventId: e1.id, personId: p }).run();
    const r1 = run(e1.id);
    const e2 = d.insert(t.events).values({ name: 'E2', year: 2026, previousEventId: e1.id }).returning().get();
    for (const p of people) d.insert(t.participants).values({ eventId: e2.id, personId: p }).run();
    if (i === 0) expect(historyInfo(getEvent(e2.id))).toMatchObject({ pairs: 3, lastYearPairs: 3, prev: { drawn: true, sharedPeople: 3 } });
    const r2 = run(e2.id);
    if (r1.names === r2.names) same++;
  }
  expect(same).toBe(0);
});

it('historyInfo erkennt: Vorjahr nicht ausgelost, fremde Personen, ausgelostes Folge-Event', () => {
  const d = db();
  const [a, b, c, x] = ['A2', 'B2', 'C2', 'X2'].map((n) => d.insert(t.people).values({ name: n, email: `${n}@y.test` }).returning().get().id);
  const e1 = d.insert(t.events).values({ name: 'Alt', year: 2025 }).returning().get();
  for (const p of [a, b, c]) d.insert(t.participants).values({ eventId: e1.id, personId: p }).run();
  const e2 = d.insert(t.events).values({ name: 'Neu', year: 2026, previousEventId: e1.id }).returning().get();
  for (const p of [a, b, c]) d.insert(t.participants).values({ eventId: e2.id, personId: p }).run();
  expect(historyInfo(getEvent(e2.id))).toMatchObject({ pairs: 0, prev: { name: 'Alt', drawn: false } });
  run(e1.id);
  run(e2.id);
  expect(historyInfo(getEvent(e1.id)).drawnSuccessors).toEqual(['Neu']);
  // anderes Event mit nur einer gemeinsamen Person
  const e3 = d.insert(t.events).values({ name: 'Fremd', year: 2026, previousEventId: e1.id }).returning().get();
  for (const p of [a, x]) d.insert(t.participants).values({ eventId: e3.id, personId: p }).run();
  expect(historyInfo(getEvent(e3.id)).prev).toMatchObject({ drawn: true, sharedPeople: 1 });
});
