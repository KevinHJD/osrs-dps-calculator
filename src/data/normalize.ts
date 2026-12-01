import { WEAPON_CATEGORIES } from '../engine/types';

/*
 * Kleine, bekende onvolkomenheden in de bron-data die we vóór de validatie rechtzetten.
 * Elke correctie wordt geteld, zodat `npm run sync-data` laat zien wat er is aangepast.
 */

/** Aantal keer dat elke soort correctie is toegepast. */
export type FixCounts = Record<string, number>;

export interface Normalized {
  data: unknown;
  fixes: FixCounts;
}

type JsonRecord = Record<string, unknown>;

export const isRecord = (value: unknown): value is JsonRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const addFix = (fixes: FixCounts, description: string): void => {
  fixes[description] = (fixes[description] ?? 0) + 1;
};

function fillDefaults(
  record: JsonRecord,
  defaults: Record<string, () => unknown>,
  fixes: FixCounts,
): void {
  for (const [key, makeDefault] of Object.entries(defaults)) {
    if (record[key] === undefined) {
      record[key] = makeDefault();
      addFix(fixes, `${key} ontbreekt → standaardwaarde`);
    }
  }
}

const categoryByLowercase = new Map<string, string>(
  WEAPON_CATEGORIES.map((category) => [category.toLowerCase(), category]),
);

const EQUIPMENT_DEFAULTS: Record<string, () => unknown> = {
  weight: () => 0,
};

/**
 * Zet wapencategorieën met afwijkende hoofdletters (bijv. 'blunt') om naar de vaste schrijfwijze
 * en vult ontbrekende optionele velden aan (bijv. weight bij de Snail shell).
 */
export function normalizeEquipment(raw: unknown): Normalized {
  const fixes: FixCounts = {};
  if (!Array.isArray(raw)) return { data: raw, fixes };

  const data = raw.map((item: unknown) => {
    if (!isRecord(item)) return item;
    const result: JsonRecord = { ...item };
    fillDefaults(result, EQUIPMENT_DEFAULTS, fixes);
    if (typeof result.category === 'string' && result.category !== '') {
      const fixed = categoryByLowercase.get(result.category.toLowerCase());
      if (fixed !== undefined && fixed !== result.category) {
        addFix(fixes, `wapencategorie '${result.category}' → '${fixed}'`);
        result.category = fixed;
      }
    }
    return result;
  });
  return { data, fixes };
}

const MONSTER_DEFAULTS: Record<string, () => unknown> = {
  style: () => null,
  attributes: () => [],
  is_slayer_monster: () => false,
  weakness: () => null,
  immunities: () => ({ burn: null }),
};

/** Vult ontbrekende optionele velden aan, zet weakness 'none' om naar null en maakt max_hit tekst. */
export function normalizeMonsters(raw: unknown): Normalized {
  const fixes: FixCounts = {};
  if (!Array.isArray(raw)) return { data: raw, fixes };

  const data = raw.map((monster: unknown) => {
    if (!isRecord(monster)) return monster;
    const result: JsonRecord = { ...monster };
    fillDefaults(result, MONSTER_DEFAULTS, fixes);
    if (isRecord(result.weakness) && result.weakness.element === 'none') {
      result.weakness = null;
      addFix(fixes, "weakness 'none' → geen zwakte");
    }
    if (typeof result.max_hit === 'number') {
      result.max_hit = String(result.max_hit);
      addFix(fixes, 'max_hit als getal → tekst');
    } else if (result.max_hit === null || result.max_hit === undefined) {
      result.max_hit = '';
      addFix(fixes, 'max_hit ontbreekt → lege tekst');
    }
    return result;
  });
  return { data, fixes };
}

/** Geeft de veldnamen die in de data voorkomen maar niet in het schema staan (nieuwe velden upstream). */
export function findUnknownKeys(records: unknown, knownKeys: readonly string[]): string[] {
  if (!Array.isArray(records)) return [];
  const known = new Set(knownKeys);
  const unknown = new Set<string>();
  for (const record of records) {
    if (!isRecord(record)) continue;
    for (const key of Object.keys(record)) if (!known.has(key)) unknown.add(key);
  }
  return [...unknown].sort();
}
