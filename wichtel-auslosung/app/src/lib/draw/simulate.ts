import crypto from 'node:crypto';
import { countRepeats, draw, type DrawInput } from './algorithm';

export interface SimulationResult {
  runs: number;
  groupSize: string;
  withRepeat: number;
  withRepeatBaseline: number;
  avgRepeats: number;
  avgRepeatsBaseline: number;
  maxRepeats: number;
  backtracking: number;
  failed: number;
  avgMs: number;
}

const seed = () => crypto.randomBytes(16).toString('hex');

/**
 * Ohne `fixed`: pro Lauf 6–10 Personen, zufällige 2er-Haushalte, ein synthetisches Vorjahr.
 * Mit `fixed`: immer dieselbe Konfiguration (z. B. die echten Teilnehmenden eines Events).
 * Baseline = dieselbe Gruppe ohne Historien-Regel.
 */
export function simulate(runs = 1000, fixed?: Omit<DrawInput, 'seed'>): SimulationResult {
  let withRepeat = 0, withRepeatBaseline = 0, repeats = 0, repeatsBaseline = 0, maxRepeats = 0, backtracking = 0, failed = 0, ms = 0;
  const sizes = new Set<number>();

  for (let r = 0; r < runs; r++) {
    let input: Omit<DrawInput, 'seed'>;
    if (fixed) input = fixed;
    else {
      const n = 6 + crypto.randomInt(5);
      const ids = Array.from({ length: n }, (_, i) => i + 1);
      const forbidden: [number, number][] = [];
      for (let i = 0; i + 1 < n; i++) if (crypto.randomInt(10) < 3) forbidden.push([ids[i], ids[++i]]);
      const lastYear = draw({ ids, forbidden, history: [], noTwoCycles: false, singleCycle: false, seed: seed() });
      if (!lastYear.ok) continue;
      input = {
        ids,
        forbidden,
        history: lastYear.pairs.map(([giver, receiver]) => ({ giver, receiver, age: 1 })),
        noTwoCycles: false,
        singleCycle: false,
      };
    }
    sizes.add(input.ids.length);

    const t0 = performance.now();
    const res = draw({ ...input, seed: seed() });
    ms += performance.now() - t0;
    const base = draw({ ...input, history: [], seed: seed() });

    if (!res.ok) {
      failed++;
      continue;
    }
    if (res.phase === 'backtracking') backtracking++;
    repeats += res.repeatCount;
    maxRepeats = Math.max(maxRepeats, res.repeatCount);
    if (res.repeatCount > 0) withRepeat++;
    if (base.ok) {
      const b = countRepeats(base.pairs, input.history);
      repeatsBaseline += b;
      if (b > 0) withRepeatBaseline++;
    }
  }
  const ok = runs - failed;
  const list = [...sizes].sort((a, b) => a - b);
  return {
    runs,
    groupSize: list.length > 1 ? `${list[0]}–${list.at(-1)}` : String(list[0] ?? 0),
    withRepeat,
    withRepeatBaseline,
    avgRepeats: ok ? repeats / ok : 0,
    avgRepeatsBaseline: ok ? repeatsBaseline / ok : 0,
    maxRepeats,
    backtracking,
    failed,
    avgMs: runs ? ms / runs : 0,
  };
}
