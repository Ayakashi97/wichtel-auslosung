import Papa from 'papaparse';
import { UserError, parseMoney } from './action';
import { personInput } from './events';

export interface ImportRow {
  line: number;
  name: string;
  email: string | null;
  phone: string | null;
  household: string | null;
  budgetCents: number | null;
  wishlist: string;
  notes: string;
}

const ALIASES: Record<string, keyof ImportRow> = {
  name: 'name', email: 'email', 'e-mail': 'email', mail: 'email', phone: 'phone', telefon: 'phone', handy: 'phone',
  mobil: 'phone', household: 'household', haushalt: 'household', budget: 'budgetCents', wishlist: 'wishlist',
  wunschliste: 'wishlist', wünsche: 'wishlist', notes: 'notes', notizen: 'notes',
};

/** CSV (Komma/Semikolon, Kopfzeile) oder JSON-Array → geprüfte Zeilen + Fehler pro Zeile. */
export function parseParticipants(text: string): { rows: ImportRow[]; errors: string[] } {
  const trimmed = text.trim();
  if (!trimmed) throw new UserError('Keine Daten.');
  let records: Record<string, unknown>[];
  if (trimmed.startsWith('[')) {
    try {
      records = JSON.parse(trimmed);
    } catch (e) {
      throw new UserError(`JSON ungültig: ${(e as Error).message}`);
    }
    if (!Array.isArray(records)) throw new UserError('JSON muss ein Array sein.');
  } else {
    const parsed = Papa.parse<Record<string, string>>(trimmed, { header: true, skipEmptyLines: true });
    if (parsed.errors.length) throw new UserError(`CSV ungültig (Zeile ${(parsed.errors[0].row ?? 0) + 2}): ${parsed.errors[0].message}`);
    records = parsed.data;
  }
  if (records.length > 500) throw new UserError('Maximal 500 Zeilen pro Import.');

  const rows: ImportRow[] = [];
  const errors: string[] = [];
  const seen = new Set<string>();
  records.forEach((raw, i) => {
    const line = i + (trimmed.startsWith('[') ? 1 : 2);
    const r: Record<string, string> = {};
    for (const [k, v] of Object.entries(raw ?? {})) {
      const key = ALIASES[k.trim().toLowerCase()];
      if (key) r[key] = String(v ?? '').trim();
    }
    const person = personInput.safeParse({ name: r.name ?? '', email: r.email ?? '', phone: r.phone ?? '' });
    if (!person.success) return errors.push(`Zeile ${line}: ${person.error.issues.map((x) => x.message).join(', ')}`);
    let budgetCents: number | null;
    try {
      budgetCents = parseMoney(r.budgetCents ?? '');
    } catch (e) {
      return errors.push(`Zeile ${line}: ${(e as Error).message}`);
    }
    // Ohne E-Mail zählt Nummer + Name, wie beim Wiedererkennen in upsertPerson
    const key = person.data.email ?? `${person.data.phone} ${person.data.name.toLocaleLowerCase('de')}`;
    if (seen.has(key)) return errors.push(`Zeile ${line}: ${person.data.email ?? person.data.name} ist doppelt.`);
    seen.add(key);
    rows.push({
      line,
      ...person.data,
      household: r.household || null,
      budgetCents,
      wishlist: (r.wishlist ?? '').slice(0, 2000),
      notes: (r.notes ?? '').slice(0, 2000),
    });
  });
  return { rows, errors };
}
