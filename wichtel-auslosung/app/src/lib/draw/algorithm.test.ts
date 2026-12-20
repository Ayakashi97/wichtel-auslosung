import crypto from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { DEFAULT_WEIGHTS, draw, pairWeight, type DrawInput } from './algorithm';
import { simulate } from './simulate';

const seed = () => crypto.randomBytes(16).toString('hex');

function permutations(n: number): number[][] {
  if (n === 0) return [[]];
  return permutations(n - 1).flatMap((p) => Array.from({ length: n }, (_, i) => [...p.slice(0, i), n - 1, ...p.slice(i)]));
}

/** Referenz per Brute Force: kleinste mögliche Zahl an Vorjahres-Wiederholungen, null = unlösbar. */
function bruteMin(input: Omit<DrawInput, 'seed'>): number | null {
  const { ids } = input;
  const forb = new Set(input.forbidden.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
  const last = new Set(input.history.filter((h) => h.age <= 1).map((h) => `${h.giver}>${h.receiver}`));
  let best: number | null = null;
  for (const p of permutations(ids.length)) {
    if (!isValid(input, p.map((j, i) => [ids[i], ids[j]]), forb)) continue;
    const rep = p.filter((j, i) => last.has(`${ids[i]}>${ids[j]}`)).length;
    if (best === null || rep < best) best = rep;
  }
  return best;
}

function isValid(input: Omit<DrawInput, 'seed'>, pairs: [number, number][], forb: Set<string>) {
  const map = new Map(pairs);
  if (map.size !== input.ids.length || new Set(map.values()).size !== input.ids.length) return false;
  for (const [g, r] of pairs) {
    if (g === r || forb.has(`${g}>${r}`)) return false;
    if ((input.noTwoCycles || input.singleCycle) && map.get(r) === g) return false; // Einzelzyklus schließt 2er-Paare ein
  }
  if (input.singleCycle) {
    let c = input.ids[0];
    let len = 0;
    do {
      c = map.get(c)!;
      len++;
    } while (c !== input.ids[0] && len <= input.ids.length);
    if (len !== input.ids.length) return false;
  }
  return true;
}

function randomConfig(maxN: number): Omit<DrawInput, 'seed'> {
  const n = 2 + crypto.randomInt(maxN - 1);
  const ids = Array.from({ length: n }, (_, i) => 100 + i);
  const forbidden: [number, number][] = [];
  for (let k = crypto.randomInt(n); k > 0; k--) {
    const a = ids[crypto.randomInt(n)];
    const b = ids[crypto.randomInt(n)];
    if (a !== b) forbidden.push([a, b]);
  }
  const shuffled = [...ids].sort(() => Math.random() - 0.5);
  const history = ids.map((g, i) => ({ giver: g, receiver: shuffled[i], age: 1 + crypto.randomInt(3) })).filter((h) => h.giver !== h.receiver);
  return { ids, forbidden, history, noTwoCycles: crypto.randomInt(3) === 0, singleCycle: crypto.randomInt(4) === 0 };
}

describe('draw', () => {
  it('liefert für 1.000 Zufallskonfigurationen gültige, minimale Lösungen und erkennt Unlösbares', () => {
    for (let r = 0; r < 1000; r++) {
      const cfg = randomConfig(7);
      const res = draw({ ...cfg, seed: seed() });
      const min = bruteMin(cfg);
      if (min === null) {
        expect(res.ok, JSON.stringify(cfg)).toBe(false);
        continue;
      }
      expect(res.ok, JSON.stringify(cfg)).toBe(true);
      if (!res.ok) continue;
      const forb = new Set(cfg.forbidden.flatMap(([a, b]) => [`${a}>${b}`, `${b}>${a}`]));
      expect(isValid(cfg, res.pairs, forb), JSON.stringify({ cfg, res })).toBe(true);
      expect(res.repeatCount, JSON.stringify({ cfg, res })).toBe(min);
    }
  });

  it('vermeidet Vorjahres-Paare, wenn möglich', () => {
    const ids = [1, 2, 3, 4, 5, 6];
    const history = ids.map((g, i) => ({ giver: g, receiver: ids[(i + 1) % 6], age: 1 }));
    for (let r = 0; r < 200; r++) {
      const res = draw({ ids, forbidden: [], history, noTwoCycles: false, singleCycle: false, seed: seed() });
      expect(res.ok && res.repeatCount).toBe(0);
    }
  });

  it('erzwingt bei 3 Personen mit Einzelzyklus die minimale Wiederholung und warnt', () => {
    // Nur zwei 3er-Zyklen existieren; das Vorjahr hat einen davon, ein Ausschluss verbietet den anderen nicht –
    // aber mit Ausschluss 1↔3 bleibt keiner übrig → unlösbar.
    const ids = [1, 2, 3];
    const history = [
      { giver: 1, receiver: 2, age: 1 },
      { giver: 2, receiver: 3, age: 1 },
      { giver: 3, receiver: 1, age: 1 },
    ];
    const res = draw({ ids, forbidden: [], history, noTwoCycles: true, singleCycle: false, seed: seed() });
    expect(res.ok && res.repeatCount).toBe(0); // 1→3→2→1 ist frei
    const forced = draw({ ids, forbidden: [[1, 2]], history: [{ giver: 2, receiver: 3, age: 1 }], noTwoCycles: true, singleCycle: false, seed: seed() });
    expect(forced.ok).toBe(false); // 1↔2 verboten → kein 3er-Zyklus möglich
  });

  it('meldet verständliche Fehler', () => {
    const base = { forbidden: [] as [number, number][], history: [], noTwoCycles: false, singleCycle: false, seed: seed() };
    expect(draw({ ...base, ids: [1] })).toMatchObject({ ok: false, error: expect.stringContaining('mindestens 2') });
    expect(draw({ ...base, ids: [1, 2], noTwoCycles: true })).toMatchObject({ ok: false, error: expect.stringContaining('2er-Paare') });
    expect(
      draw({ ...base, ids: [1, 2, 3], forbidden: [[1, 2], [1, 3]], names: { 1: 'Anna' } }),
    ).toMatchObject({ ok: false, error: expect.stringContaining('Anna') });
  });

  it('ist mit gleichem Seed reproduzierbar', () => {
    const cfg = { ids: [1, 2, 3, 4, 5, 6, 7, 8], forbidden: [[1, 2]] as [number, number][], history: [], noTwoCycles: true, singleCycle: false };
    const s = seed();
    expect(draw({ ...cfg, seed: s })).toEqual(draw({ ...cfg, seed: s }));
  });

  it('löst größere Gruppen schnell', () => {
    const ids = Array.from({ length: 60 }, (_, i) => i + 1);
    const forbidden = ids.filter((i) => i % 2).map((i) => [i, i + 1] as [number, number]);
    const t0 = performance.now();
    const res = draw({ ids, forbidden, history: [], noTwoCycles: true, singleCycle: true, seed: seed() });
    expect(res.ok).toBe(true);
    expect(performance.now() - t0).toBeLessThan(2000);
  });
});

describe('Abklingen älterer Paare', () => {
  it('Gewicht steigt mit dem Alter Richtung normal, Mehrfach-Paare werden seltener', () => {
    expect(pairWeight([1])).toBeCloseTo(0.01);
    expect(pairWeight([2])).toBeCloseTo(0.25);
    expect(pairWeight([3])).toBeCloseTo(0.63);
    expect(pairWeight([9])).toBeCloseTo(0.91);
    expect(pairWeight([2, 4])).toBeCloseTo(0.125); // jüngstes Vorkommen zählt, zweites × 50 %
    expect(pairWeight([3], { ...DEFAULT_WEIGHTS, byAge: [1, 25, 100, 100, 100] })).toBe(1);
  });

  it('erlaubt Vorjahres-Paare nur gewichtet, wenn „strikt“ aus ist', () => {
    const ids = [1, 2, 3, 4];
    const weights = { ...DEFAULT_WEIGHTS, strictLastYear: false, byAge: [100, 100, 100, 100, 100] as [number, number, number, number, number] };
    let hits = 0;
    for (let r = 0; r < 2000; r++) {
      const res = draw({ ids, forbidden: [], history: [{ giver: 1, receiver: 2, age: 1 }], noTwoCycles: false, singleCycle: false, seed: seed(), weights });
      if (res.ok && new Map(res.pairs).get(1) === 2) hits++;
    }
    expect(hits / 2000).toBeGreaterThan(0.2); // ≈ 1/3 wie ohne Historie
  });

  it('macht ein Paar von vor 2 Jahren seltener, eins von vor 5 Jahren fast normal', () => {
    const ids = [1, 2, 3, 4, 5, 6];
    const count = (age: number) => {
      let hit = 0, ref = 0;
      for (let r = 0; r < 6000; r++) {
        const res = draw({ ids, forbidden: [], history: [{ giver: 1, receiver: 2, age }], noTwoCycles: false, singleCycle: false, seed: seed() });
        if (!res.ok) continue;
        const to = new Map(res.pairs).get(1);
        if (to === 2) hit++;
        if (to === 3) ref++; // Vergleichskante ohne Historie
      }
      return hit / ref;
    };
    const r2 = count(2);
    const r5 = count(5);
    expect(r2).toBeGreaterThan(0.15);
    expect(r2).toBeLessThan(0.4);
    expect(r5).toBeGreaterThan(0.75);
  });
});

describe('simulate', () => {
  it('reduziert Vorjahres-Paare deutlich gegenüber der Baseline', () => {
    const r = simulate(1000);
    expect(r.failed).toBe(0);
    expect(r.withRepeat).toBeLessThan(r.withRepeatBaseline / 5);
  });
});
