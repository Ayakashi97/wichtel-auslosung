export const fmtDate = (d: Date | null | undefined) =>
  d ? new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium', timeStyle: 'short' }).format(d) : '–';

export const fmtMoney = (cents: number, currency = 'EUR') =>
  new Intl.NumberFormat('de-DE', { style: 'currency', currency }).format(cents / 100);
