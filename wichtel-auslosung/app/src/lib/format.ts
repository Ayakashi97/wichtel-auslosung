export const fmtDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(d) : '–';

/** 0 = kein Budget festgelegt – sonst stünde in Nachrichten „Budget: 0,00 €“. */
export const fmtMoney = (cents: number, currency = 'EUR') =>
  cents > 0 ? new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(cents / 100) : 'ohne Vorgabe';
