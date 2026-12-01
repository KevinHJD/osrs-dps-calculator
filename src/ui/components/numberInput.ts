/*
 * Wat een getalveld (NumberField) met de getypte tekst doet. Tijdens het typen mag het veld leeg
 * zijn of even een getal buiten de grenzen bevatten. Een heel getal binnen de grenzen telt meteen
 * mee; bij het verlaten van het veld gaat een getal daarbuiten naar de dichtstbijzijnde grens, en
 * een leeg veld terug naar de waarde van voor je begon te typen.
 */

export interface NumberLimits {
  min: number;
  max: number;
}

/** Wat je in het veld aan het typen bent. */
export interface NumberDraft {
  text: string;
  /** De opgeslagen waarde bij deze tekst. Verandert die van buitenaf, dan vervalt de tekst. */
  value: number;
  /** De waarde van voor je begon te typen. */
  start: number;
}

/** Het getal in de tekst van een getalveld; null als het veld leeg is of geen getal bevat. */
export function parseNumber(text: string): number | null {
  if (text.trim() === '') return null;
  const value = Number(text);
  return Number.isFinite(value) ? value : null;
}

/** Tijdens het typen: alleen een heel getal binnen de grenzen telt meteen mee, anders null. */
export function typedValue(text: string, { min, max }: NumberLimits): number | null {
  const value = parseNumber(text);
  return value !== null && Number.isInteger(value) && value >= min && value <= max ? value : null;
}

/** Bij het verlaten: het getal zonder decimalen en binnen de grenzen, of null bij een leeg veld. */
export function finalValue(text: string, { min, max }: NumberLimits): number | null {
  const value = parseNumber(text);
  return value === null ? null : Math.min(max, Math.max(min, Math.trunc(value)));
}

/** Hoort de getypte tekst nog bij de huidige waarde (niet van buitenaf veranderd)? */
export const isCurrent = (draft: NumberDraft | null, value: number): draft is NumberDraft =>
  draft !== null && draft.value === value;

/** Een wijziging in het veld: de nieuwe tekst, en de waarde die meteen mag meetellen (of null). */
export function typeText(
  draft: NumberDraft | null,
  value: number,
  text: string,
  limits: NumberLimits,
): { draft: NumberDraft; commit: number | null } {
  const next = typedValue(text, limits);
  const start = isCurrent(draft, value) ? draft.start : value;
  return {
    draft: { text, value: next ?? value, start },
    commit: next !== null && next !== value ? next : null,
  };
}

/** Het veld verlaten of Enter: de waarde om op te slaan, of null als die niet verandert. */
export function finishText(
  draft: NumberDraft | null,
  value: number,
  limits: NumberLimits,
): number | null {
  if (!isCurrent(draft, value)) return null;
  const next = finalValue(draft.text, limits) ?? draft.start;
  return next !== value ? next : null;
}
