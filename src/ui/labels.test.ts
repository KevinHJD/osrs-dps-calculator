import { describe, expect, it } from 'vitest';
import { combatStylesFor, type EquipmentPiece } from '../engine';
import { POTION_OPTIONS, PRAYER_GROUPS, searchByName, styleLabel, wikiImage } from './labels';

const weaponOf = (category: string) => ({ category }) as unknown as EquipmentPiece;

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

  it('toont stijlnamen zoals in de game, niet de interne namen van de wiki-calculator', () => {
    const labels = (category: string) => {
      const styles = combatStylesFor(weaponOf(category));
      return styles.map((style) => styleLabel(style, styles));
    };
    expect(labels('Powered Staff')).toEqual(['Accurate', 'Accurate (2)', 'Longrange', 'Spell']);
    expect(labels('Extending Chain Mace').slice(0, 3)).toEqual([
      'Thrust (Accurate)',
      'Thrust (Aggressive)',
      'Smash',
    ]);
    expect(labels('Staff')).toEqual(
      expect.arrayContaining(['Spell (Autocast)', 'Spell (Defensive Autocast)']),
    );
  });
});
