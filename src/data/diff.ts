/** Minimale vorm van een record dat we tussen twee data-versies kunnen vergelijken. */
export interface Identified {
  id: number;
  name: string;
  version: string;
}

export interface DatasetDiff {
  added: string[];
  removed: string[];
}

const keyOf = (record: Identified): string => `${record.id}|${record.name}|${record.version}`;

export const labelOf = (record: Identified): string =>
  record.version ? `${record.name} (${record.version})` : record.name;

export const isIdentified = (value: unknown): value is Identified =>
  typeof value === 'object' &&
  value !== null &&
  typeof (value as Identified).id === 'number' &&
  typeof (value as Identified).name === 'string' &&
  typeof (value as Identified).version === 'string';

/** Welke records zijn er bijgekomen of verdwenen ten opzichte van de vorige synchronisatie? */
export function diffDataset(
  previous: readonly Identified[],
  next: readonly Identified[],
): DatasetDiff {
  const previousKeys = new Set(previous.map(keyOf));
  const nextKeys = new Set(next.map(keyOf));
  return {
    added: next.filter((record) => !previousKeys.has(keyOf(record))).map(labelOf),
    removed: previous.filter((record) => !nextKeys.has(keyOf(record))).map(labelOf),
  };
}
