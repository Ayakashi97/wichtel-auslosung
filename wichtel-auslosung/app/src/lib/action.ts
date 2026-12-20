import { unstable_rethrow } from 'next/navigation';
import { ZodError } from 'zod';

export type ActionState = { error?: string; ok?: string; data?: unknown };

export class UserError extends Error {}
export class ForbiddenError extends UserError {}

/** Server-Action-Wrapper: bekannte Fehler werden zur Meldung, Unerwartetes wird geloggt und neutral gemeldet. */
export function action(fn: (fd: FormData) => Promise<ActionState | void>) {
  return async (_prev: ActionState, fd: FormData): Promise<ActionState> => {
    try {
      return (await fn(fd)) ?? { ok: 'Gespeichert.' };
    } catch (e) {
      unstable_rethrow(e); // redirect()/notFound() durchreichen
      if (e instanceof UserError) return { error: e.message };
      if (e instanceof ZodError) return { error: e.issues.map((i) => i.message).join(' · ') };
      console.error('[wichteln] Aktion fehlgeschlagen:', e);
      return { error: 'Unerwarteter Fehler. Details stehen im Add-on-Log.' };
    }
  };
}

export const str = (fd: FormData, key: string) => String(fd.get(key) ?? '').trim();
export const int = (fd: FormData, key: string) => {
  const n = Number(fd.get(key));
  if (!Number.isInteger(n)) throw new UserError('Ungültige Eingabe.');
  return n;
};

/** "25", "25,50", "25.5 €" → Cent. Leer → null. */
export function parseMoney(input: string): number | null {
  const s = input.replace(/[€\s]/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  if (!Number.isFinite(n) || n < 0 || n > 100000) throw new UserError(`Ungültiger Betrag: ${input}`);
  return Math.round(n * 100);
}
