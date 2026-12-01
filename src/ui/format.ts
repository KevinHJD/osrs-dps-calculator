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

/** Getal met een vast aantal decimalen: (2,4567; 2) → "2,46" */
export const formatNumber = (value: number, decimals: number): string =>
  new Intl.NumberFormat(LOCALE, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);

/** Bonus met teken, zoals in het Equipment Stats-scherm: 12 → "+12", −3 → "−3" */
export const formatBonus = (value: number): string =>
  value < 0 ? `−${formatInteger(-value)}` : `+${formatInteger(value)}`;

/** Tijd als m:ss (of u:mm:ss vanaf een uur): 83,4 → "1:23" */
export function formatClock(seconds: number | null): string {
  if (seconds === null || !Number.isFinite(seconds)) return '—';
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const rest = String(total % 60).padStart(2, '0');
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
