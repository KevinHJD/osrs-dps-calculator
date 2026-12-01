import { z } from 'zod';
import type { EquipmentPiece } from '../engine';
import { normalize } from '../ui/labels';

/*
 * "Mijn bank" importeren. Ondersteunt:
 *  - de export van de RuneLite-plugin Bank Memory ("Copy item data to clipboard"): per regel
 *    item-id, naam en aantal, gescheiden door tabs;
 *  - een lijst met itemnamen, één per regel, eventueel met een aantal ("3 x Ruby bolts (e)");
 *  - het JSON-bestand dat de app zelf exporteert.
 * Alleen uitrustingsitems tellen; de rest van de bank wordt overgeslagen.
 */

export interface BankSource {
  equipment: readonly EquipmentPiece[];
  itemsById: ReadonlyMap<number, EquipmentPiece>;
  aliases: Readonly<Record<string, number>>;
}

export interface BankImportResult {
  /** Herkende uitrustingsitems (item-id's). */
  itemIds: number[];
  /** Regels met een item dat geen uitrusting is (op id herkend). */
  notEquipment: number;
  /** Regels die niet herkend zijn (naam zonder id), om na te kijken. */
  unknown: string[];
}

export const bankExportSchema = z.object({
  versie: z.literal(1),
  itemIds: z.array(z.number().int()),
});
export type BankExport = z.infer<typeof bankExportSchema> & { datum: string };

const nameIndexCache = new WeakMap<readonly EquipmentPiece[], Map<string, number>>();

/** Zoektabel op naam, met en zonder versie: "toxic blowpipe empty" en "ruby bolts e". */
function nameIndex(equipment: readonly EquipmentPiece[]): Map<string, number> {
  const cached = nameIndexCache.get(equipment);
  if (cached) return cached;
  const index = new Map<string, number>();
  for (const item of equipment) {
    if (item.version) index.set(normalize(`${item.name} (${item.version})`), item.id);
  }
  for (const item of equipment) {
    const key = normalize(item.name);
    if (!index.has(key)) index.set(key, item.id);
  }
  nameIndexCache.set(equipment, index);
  return index;
}

/** Haalt een aantal weg uit een regel met alleen een naam: "3 x Ruby bolts (e)" → "Ruby bolts (e)". */
const stripQuantity = (name: string): string =>
  name
    .replace(/^\s*\d[\d.,]*\s*x\s+/i, '')
    .replace(/\s+x\s*\d[\d.,]*\s*$/i, '')
    .trim();

export function parseBank(text: string, source: BankSource): BankImportResult {
  const trimmed = text.trim();
  if (trimmed.startsWith('{')) {
    const parsed = bankExportSchema.safeParse(JSON.parse(trimmed));
    if (!parsed.success) throw new Error('Dit JSON-bestand is geen export van "Mijn bank".');
    return {
      itemIds: parsed.data.itemIds.filter((id) => source.itemsById.has(id)),
      notEquipment: 0,
      unknown: [],
    };
  }

  const index = nameIndex(source.equipment);
  const itemIds = new Set<number>();
  let notEquipment = 0;
  const unknown: string[] = [];

  for (const rawLine of trimmed.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    const fields = line.split('\t').map((f) => f.trim());
    const idField = fields.find((f) => /^\d+$/.test(f));
    const nameField = fields.find((f) => f !== '' && !/^[\d.,]+$/.test(f)) ?? '';
    if (/^item (id|name)$/i.test(nameField) || /^item id$/i.test(fields[0] ?? '')) continue;

    if (idField !== undefined) {
      const id = Number(idField);
      const resolved = source.itemsById.has(id) ? id : source.aliases[String(id)];
      if (resolved !== undefined && source.itemsById.has(resolved)) {
        itemIds.add(resolved);
        continue;
      }
    }
    const byName = index.get(normalize(stripQuantity(nameField)));
    if (byName !== undefined) {
      itemIds.add(byName);
    } else if (idField !== undefined) {
      notEquipment++;
    } else if (nameField) {
      unknown.push(stripQuantity(nameField));
    }
  }
  return { itemIds: [...itemIds], notEquipment, unknown };
}

/** Alle item-id's met dezelfde naam als een item in de bank (alle versies: leeg, geladen …). */
export function expandOwned(itemIds: readonly number[], source: BankSource): Set<number> {
  const names = new Set<string>();
  for (const id of itemIds) {
    const item = source.itemsById.get(id);
    if (item) names.add(item.name);
  }
  return new Set(source.equipment.filter((item) => names.has(item.name)).map((item) => item.id));
}
