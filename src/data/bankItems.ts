/*
 * Je bank met aantallen, voor banked XP in de skill calculator. Leest dezelfde invoer als "Mijn
 * bank" in de DPS-calculator, maar bewaart alle items (niet alleen uitrusting) met hun aantal:
 *  - de export van de RuneLite-plugin Bank Memory ("Copy item data to clipboard"): per regel
 *    item-id, naam en aantal, gescheiden door tabs;
 *  - een lijst met namen en aantallen: "250 x Grimy ranarr weed", "Snape grass x 120",
 *    "Eye of newt: 300" of "Vial of water	100".
 */

export interface BankItems {
  /** Aantal per item, met de naam zoals in de game als sleutel. */
  items: Record<string, number>;
  /** Regels die niet als item met aantal te lezen waren. */
  skipped: string[];
}

const NUMBER = /^\d[\d.,]*$/;

/** "1.500" of "1,500" → 1500 */
const toCount = (text: string): number => Number(text.replace(/[.,\s]/g, ''));

function parseLine(line: string): [string, number] | null {
  const fields = line
    .split('\t')
    .map((f) => f.trim())
    .filter(Boolean);
  if (fields.length >= 2) {
    // Bank Memory: id, naam, aantal. Of naam en aantal.
    const name = fields.find((f) => !NUMBER.test(f));
    const numbers = fields.filter((f) => NUMBER.test(f));
    const last = numbers.at(-1);
    const count = last === undefined ? NaN : toCount(last);
    if (name && Number.isFinite(count)) return [name, count];
    return null;
  }
  const text = fields[0] ?? '';
  const patterns: [RegExp, number, number][] = [
    [/^(\d[\d.,]*)\s*x?\s+(.+)$/i, 2, 1], // 250 x Grimy ranarr weed
    [/^(.+?)\s*(?:x|:|×)\s*(\d[\d.,]*)$/i, 1, 2], // Snape grass x 120, Eye of newt: 300
  ];
  for (const [pattern, nameAt, countAt] of patterns) {
    const match = pattern.exec(text);
    if (match?.[nameAt] && match[countAt]) return [match[nameAt].trim(), toCount(match[countAt])];
  }
  return null;
}

export function parseBankItems(text: string): BankItems {
  const items: Record<string, number> = {};
  const skipped: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || /^item id\b/i.test(line) || /^item name\b/i.test(line)) continue;
    const parsed = parseLine(line);
    if (!parsed || !(parsed[1] > 0)) {
      skipped.push(line);
      continue;
    }
    const [name, count] = parsed;
    items[name] = (items[name] ?? 0) + count;
  }
  return { items, skipped };
}
