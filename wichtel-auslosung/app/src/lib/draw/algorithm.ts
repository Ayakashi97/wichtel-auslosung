import { sfc32 } from './prng';

export const ALGORITHM_VERSION = 'wichtel-bt-1';

export interface HistoryEdge {
  giver: number;
  receiver: number;
  /** 1 = Vorjahr, 2 = vor zwei Jahren … */
  age: number;
}

export interface DrawInput {
  ids: number[];
  names?: Record<number, string>;
  /** Paare, die sich gegenseitig nicht ziehen dürfen (Haushalt, Partner …). */
  forbidden: [number, number][];
  history: HistoryEdge[];
  noTwoCycles: boolean;
  singleCycle: boolean;
  /** 16 Byte hex – macht die Ziehung reproduzierbar. */
  seed: string;
  weights?: HistoryWeights;
}

export type DrawResult =
  | { ok: true; pairs: [giver: number, receiver: number][]; phase: 'sampling' | 'backtracking'; repeatCount: number }
  | { ok: false; error: string };

/** Einstellbar pro Event (Regeln → Wahrscheinlichkeiten). Prozentwerte relativ zur normalen Wahrscheinlichkeit. */
export interface HistoryWeights {
  /** Vorjahres-Paare strikt vermeiden: nur wenn unvermeidbar, und dann so wenige wie möglich. */
  strictLastYear: boolean;
  /** Nach Alter des letzten Vorkommens: [Vorjahr, vor 2, vor 3, vor 4, vor 5+ Jahren], je 1–100. */
  byAge: [number, number, number, number, number];
  /** Für jedes weitere Vorkommen desselben Paares wird zusätzlich mit diesem Prozentsatz multipliziert. */
  perRepeat: number;
}

export const DEFAULT_WEIGHTS: HistoryWeights = { strictLastYear: true, byAge: [1, 25, 63, 81, 91], perRepeat: 50 };

/** Gewicht eines Paares aus den Altern all seiner Vorkommen (1 = Vorjahr). */
export function pairWeight(ages: number[], w: HistoryWeights = DEFAULT_WEIGHTS): number {
  if (!ages.length) return 1;
  const newest = Math.min(...ages);
  const base = w.byAge[Math.min(Math.max(newest, 1), 5) - 1] / 100;
  return Math.min(1, Math.max(0.001, base * (w.perRepeat / 100) ** (ages.length - 1)));
}

const SAMPLING_TRIES = 20_000;
const STEP_BUDGET = 2_000_000;

/**
 * Stufe 1: gewichtetes Rejection-Sampling ohne Vorjahres-Wiederholung (Fisher-Yates bzw. Sattolo für einen Zyklus).
 *          Gleichverteilt unter allen gültigen Lösungen, gewichtet nach älterer Historie.
 * Stufe 2: Backtracking (MRV) mit iterativer Vertiefung über k = erlaubte Vorjahres-Wiederholungen.
 *          Das erste lösbare k ist das Minimum. Nur Backtracking kann „unlösbar“ beweisen.
 */
export function draw(input: DrawInput): DrawResult {
  const { ids, noTwoCycles, singleCycle } = input;
  const n = ids.length;
  const fail = (error: string): DrawResult => ({ ok: false, error });
  const name = (i: number) => input.names?.[ids[i]] ?? `#${ids[i]}`;

  if (new Set(ids).size !== n) return fail('Teilnehmende sind doppelt vorhanden.');
  if (n < 2) return fail('Für eine Auslosung braucht es mindestens 2 Teilnehmende.');
  if ((noTwoCycles || singleCycle) && n < 3) return fail('Ohne 2er-Paare braucht es mindestens 3 Teilnehmende.');

  const idx = new Map(ids.map((id, i) => [id, i]));
  const allowed = ids.map((_, i) => ids.map((_, j) => i !== j));
  for (const [a, b] of input.forbidden) {
    const i = idx.get(a);
    const j = idx.get(b);
    if (i === undefined || j === undefined) continue;
    allowed[i][j] = allowed[j][i] = false;
  }
  const repeat = ids.map(() => ids.map(() => false)); // hart (nur strikt): zählt gegen das Budget k
  const lastYear = ids.map(() => ids.map(() => false)); // für die Warnung
  const weight = ids.map(() => ids.map(() => 1));
  const w = input.weights ?? DEFAULT_WEIGHTS;
  const ages = new Map<number, number[]>();
  for (const h of input.history) {
    const i = idx.get(h.giver);
    const j = idx.get(h.receiver);
    if (i === undefined || j === undefined || i === j) continue;
    const key = i * n + j;
    ages.set(key, [...(ages.get(key) ?? []), h.age]);
  }
  for (const [key, list] of ages) {
    const i = Math.floor(key / n);
    const j = key % n;
    lastYear[i][j] = list.some((a) => a <= 1);
    repeat[i][j] = w.strictLastYear && lastYear[i][j];
    weight[i][j] = pairWeight(list, w);
  }

  for (let i = 0; i < n; i++) {
    if (!allowed[i].some(Boolean)) return fail(`${name(i)} darf niemanden beschenken – bitte Ausschlüsse prüfen.`);
    if (!allowed.some((row) => row[i])) return fail(`${name(i)} kann von niemandem beschenkt werden – bitte Ausschlüsse prüfen.`);
  }

  const rnd = sfc32(input.seed);
  const result = (p: number[], phase: 'sampling' | 'backtracking'): DrawResult => ({
    ok: true,
    pairs: p.map((j, i) => [ids[i], ids[j]]),
    phase,
    repeatCount: p.filter((j, i) => lastYear[i][j]).length,
  });

  const valid = (p: number[]) => {
    for (let i = 0; i < n; i++) {
      if (!allowed[i][p[i]]) return false;
      if (noTwoCycles && p[p[i]] === i) return false;
    }
    if (singleCycle) {
      let c = 0;
      let len = 0;
      do {
        c = p[c];
        len++;
      } while (c !== 0 && len <= n);
      if (len !== n) return false;
    }
    return true;
  };

  // Stufe 1
  const perm = Array.from({ length: n }, (_, i) => i);
  for (let attempt = 0; attempt < SAMPLING_TRIES; attempt++) {
    for (let i = 0; i < n; i++) perm[i] = i;
    for (let i = n - 1; i > 0; i--) {
      // Sattolo (j < i) erzeugt gleichverteilt genau einen n-Zyklus, Fisher-Yates (j ≤ i) beliebige Permutationen
      const j = Math.floor(rnd() * (singleCycle ? i : i + 1));
      [perm[i], perm[j]] = [perm[j], perm[i]];
    }
    if (!valid(perm)) continue;
    let w = 1;
    let hasRepeat = false;
    for (let i = 0; i < n && !hasRepeat; i++) {
      hasRepeat = repeat[i][perm[i]];
      w *= weight[i][perm[i]];
    }
    if (hasRepeat || (w < 1 && rnd() >= w)) continue;
    return result(perm, 'sampling');
  }

  // Stufe 2
  let steps = 0;
  const order = (from: number, cands: number[]) =>
    cands
      .map((j) => ({ j, key: rnd() ** (1 / weight[from][j]) })) // Efraimidis-Spirakis: gewichtete Zufallsreihenfolge
      .sort((a, b) => b.key - a.key)
      .map((c) => c.j);

  const solveMatching = (k: number): number[] | null | 'budget' => {
    const recv = new Array<number>(n).fill(-1);
    const giverOf = new Array<number>(n).fill(-1);
    let repeats = 0;
    const ok = (i: number, j: number) =>
      allowed[i][j] && giverOf[j] === -1 && !(noTwoCycles && recv[j] === i) && (!repeat[i][j] || repeats < k);
    const rec = (depth: number): boolean | 'budget' => {
      if (depth === n) return true;
      if (++steps > STEP_BUDGET) return 'budget';
      let best = -1;
      let bestCands: number[] = [];
      for (let i = 0; i < n; i++) {
        if (recv[i] !== -1) continue;
        const c: number[] = [];
        for (let j = 0; j < n; j++) if (ok(i, j)) c.push(j);
        if (c.length === 0) return false;
        if (best === -1 || c.length < bestCands.length) {
          best = i;
          bestCands = c;
        }
      }
      for (let j = 0; j < n; j++) {
        if (giverOf[j] !== -1) continue;
        let reachable = false;
        for (let i = 0; i < n && !reachable; i++) reachable = recv[i] === -1 && ok(i, j);
        if (!reachable) return false;
      }
      for (const j of order(best, bestCands)) {
        recv[best] = j;
        giverOf[j] = best;
        if (repeat[best][j]) repeats++;
        const r = rec(depth + 1);
        if (r) return r;
        if (repeat[best][j]) repeats--;
        recv[best] = -1;
        giverOf[j] = -1;
      }
      return false;
    };
    const r = rec(0);
    return r === 'budget' ? 'budget' : r ? recv : null;
  };

  const solveCycle = (k: number): number[] | null | 'budget' => {
    const next = new Array<number>(n).fill(-1);
    const visited = new Array<boolean>(n).fill(false);
    const start = Math.floor(rnd() * n);
    visited[start] = true;
    let repeats = 0;
    const edgeOk = (i: number, j: number) => allowed[i][j] && (!repeat[i][j] || repeats < k);
    const rec = (cur: number, depth: number): boolean | 'budget' => {
      if (++steps > STEP_BUDGET) return 'budget';
      if (depth === n) {
        if (!edgeOk(cur, start)) return false;
        next[cur] = start;
        return true;
      }
      // Jeder offene Knoten braucht noch einen möglichen Vorgänger und Nachfolger
      for (let u = 0; u < n; u++) {
        if (visited[u]) continue;
        let inOk = allowed[cur][u];
        let outOk = allowed[u][start];
        for (let v = 0; v < n && !(inOk && outOk); v++) {
          if (visited[v] || v === u) continue;
          inOk ||= allowed[v][u];
          outOk ||= allowed[u][v];
        }
        if (!inOk || !outOk) return false;
      }
      const cands: number[] = [];
      for (let j = 0; j < n; j++) if (!visited[j] && edgeOk(cur, j)) cands.push(j);
      for (const j of order(cur, cands)) {
        visited[j] = true;
        next[cur] = j;
        if (repeat[cur][j]) repeats++;
        const r = rec(j, depth + 1);
        if (r) return r;
        if (repeat[cur][j]) repeats--;
        visited[j] = false;
        next[cur] = -1;
      }
      return false;
    };
    const r = rec(start, 1);
    return r === 'budget' ? 'budget' : r ? next : null;
  };

  for (let k = 0; k <= n; k++) {
    const r = singleCycle ? solveCycle(k) : solveMatching(k);
    if (r === 'budget') return fail('Die Suche war zu aufwendig. Bitte Ausschlüsse oder Zyklus-Optionen lockern.');
    if (r) return result(r, 'backtracking');
  }
  return fail('Mit diesen Regeln ist keine gültige Auslosung möglich. Bitte Ausschlüsse oder Zyklus-Optionen lockern.');
}

export const countRepeats = (pairs: [number, number][], history: HistoryEdge[]) => {
  const last = new Set(history.filter((h) => h.age <= 1).map((h) => `${h.giver}>${h.receiver}`));
  return pairs.filter(([g, r]) => last.has(`${g}>${r}`)).length;
};
