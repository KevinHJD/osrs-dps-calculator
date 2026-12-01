import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  aliasesFileSchema,
  dataMetaSchema,
  equipmentFileSchema,
  monstersFileSchema,
  spellsFileSchema,
} from '../../src/data/schema';

/* Bewaakt de bestanden in public/data die `npm run sync-data` heeft geschreven. */

const read = (file: string): string =>
  readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8');

const meta = dataMetaSchema.parse(JSON.parse(read('meta.json')));
const equipment = equipmentFileSchema.parse(JSON.parse(read('equipment.json')));
const monsters = monstersFileSchema.parse(JSON.parse(read('monsters.json')));
const spells = spellsFileSchema.parse(JSON.parse(read('spells.json')));
const aliases = aliasesFileSchema.parse(JSON.parse(read('equipment_aliases.json')));

describe('data in public/data', () => {
  it('voldoet aan de schema’s en de aantallen kloppen met meta.json', () => {
    expect(equipment).toHaveLength(meta.counts.equipment);
    expect(monsters).toHaveLength(meta.counts.monsters);
    expect(spells).toHaveLength(meta.counts.spells);
    expect(Object.keys(aliases)).toHaveLength(meta.counts.aliases);
    expect(equipment.length).toBeGreaterThan(5000);
    expect(monsters.length).toBeGreaterThan(2500);
  });

  it('heeft checksums in meta.json die bij de bestanden passen', () => {
    for (const [file, info] of Object.entries(meta.files)) {
      const content = read(file);
      expect(Buffer.byteLength(content), file).toBe(info.bytes);
      expect(createHash('sha256').update(content).digest('hex'), file).toBe(info.sha256);
    }
  });

  it('bevat de items en monsters uit de startscenario’s', () => {
    const items = new Set(equipment.map((item) => item.name));
    for (const name of [
      'Rune crossbow',
      'Ruby bolts (e)',
      "Hunters' sunlight crossbow",
      'Sunlight antler bolts',
      'Rosewood blowpipe',
      'Adamant dart',
    ]) {
      expect(items, name).toContain(name);
    }
    const names = new Set(monsters.map((monster) => monster.name));
    for (const name of ['Gemstone Crab', 'Zebak', 'Akkha', 'Zulrah']) {
      expect(names, name).toContain(name);
    }
  });
});
