import { describe, expect, it } from 'vitest';
import { POTION_OPTIONS, PRAYER_GROUPS, searchByName, wikiImage } from './labels';

describe('labels en zoeken', () => {
  it('zoekt eerst op begin van de naam, dan op woorden, dan op de rest', () => {
    const names = ['Rune crossbow', 'Armadyl crossbow', 'Crossbow', 'Dragon crossbow (cr)'];
    expect(searchByName(names, 'cross', (n) => n)).toEqual([
      'Crossbow',
      'Rune crossbow',
      'Armadyl crossbow',
      'Dragon crossbow (cr)',
    ]);
    expect(searchByName(names, 'rune  CROSS', (n) => n)).toEqual(['Rune crossbow']);
  });

  it('maakt wiki-adressen met underscores', () => {
    expect(wikiImage("Ava's assembler.png")).toBe(
      "https://oldschool.runescape.wiki/images/Ava's_assembler.png",
    );
  });

  it('kent de ranged-prayers en potions van de wiki-calculator', () => {
    const ranged = PRAYER_GROUPS.find((g) => g.label === 'Ranged')!.prayers.map((p) => p.name);
    expect(ranged).toEqual(expect.arrayContaining(['Eagle Eye', 'Deadeye', 'Rigour']));
    expect(POTION_OPTIONS.map((p) => p.name)).toContain('Ranging potion');
  });
});
