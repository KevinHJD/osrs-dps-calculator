/*
 * Getalnotatie in het Nederlands: komma als decimaalteken, punt voor duizendtallen.
 * Aantal decimalen gelijk aan de wiki-calculator: DPS 3, accuracy 2.
 */
const LOCALE = 'nl-NL';

const dpsFormat = new Intl.NumberFormat(LOCALE, {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3,
});
const percentFormat = new Intl.NumberFormat(LOCALE, {
  style: 'percent',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});
const integerFormat = new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat(LOCALE, {
  dateStyle: 'long',
  timeZone: 'Europe/Amsterdam',
});

/** 4.0929 → "4,093" */
export const formatDps = (value: number): string => dpsFormat.format(value);

/** 0.97181 → "97,18%" */
export const formatPercent = (fraction: number): string => percentFormat.format(fraction);

/** 5100 → "5.100" */
export const formatInteger = (value: number): string => integerFormat.format(value);

/** "2026-12-01T11:14:57Z" → "1 december 2026" */
export const formatDate = (iso: string): string => dateFormat.format(new Date(iso));
