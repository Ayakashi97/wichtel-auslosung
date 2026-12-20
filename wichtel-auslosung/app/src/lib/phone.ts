import { parsePhoneNumberFromString } from 'libphonenumber-js';

/** "0171 1234567" → "+491711234567" (Standardregion DE). Leer → null. Ungültig → Fehlertext. */
export function normalizePhone(input: string): { ok: true; value: string | null } | { ok: false; error: string } {
  const s = input.trim();
  if (!s) return { ok: true, value: null };
  const p = parsePhoneNumberFromString(s, 'DE');
  if (!p?.isValid()) return { ok: false, error: `Ungültige Handynummer: ${s}` };
  return { ok: true, value: p.number };
}

export const normalizeEmail = (input: string) => input.trim().toLowerCase() || null;
