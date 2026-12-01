import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { combatStylesFor, type EquipmentPiece } from '../engine';
import {
  normalize,
  POTION_OPTIONS,
  PRAYER_GROUPS,
  searchByName,
  styleLabel,
  wikiImage,
} from './labels';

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

  it('laat apostroffen weg, ook de krullende; andere leestekens worden een spatie', () => {
    expect(normalize("Karil's leathertop")).toBe('karils leathertop');
    expect(normalize('Black d’hide body')).toBe('black dhide body');
    expect(normalize('Karilʼs ´ `x')).toBe('karils x');
    expect(normalize("K'ril Tsutsaroth")).toBe('kril tsutsaroth');
    expect(normalize('Dragon crossbow (cr)')).toBe('dragon crossbow cr');
    expect(normalize('Ruby bolts (e)')).toBe('ruby bolts e');
  });

  it('vindt namen met een apostrof ook als je die niet typt', () => {
    const data = readGameData();
    const monsters = [...data.monstersByName.keys()];
    const firstMonster = (query: string) => searchByName(monsters, query, (n) => n)[0];
    expect(firstMonster('vetion')).toBe("Vet'ion");
    expect(firstMonster('kril')).toBe("K'ril Tsutsaroth");
    expect(firstMonster('kreearra')).toBe("Kree'arra");
    expect(firstMonster("vet'ion")).toBe("Vet'ion");

    const names = [...new Set(data.equipment.map((item) => item.name))];
    const found = (query: string) => searchByName(names, query, (n) => n);
    expect(found('karils')).toEqual(expect.arrayContaining(["Karil's leathertop", "Karil's coif"]));
    expect(found('dharoks')).toEqual(expect.arrayContaining(["Dharok's greataxe"]));
    expect(found('black dhide body')[0]).toBe("Black d'hide body");
    expect(found('black d’hide body')[0]).toBe("Black d'hide body");
  });

  it('zet de naam die precies overeenkomt bovenaan', () => {
    const names = ['Mummy (Ancient Pyramid sarcophagus)', 'Mummy (Ancient Pyramid)'];
    expect(searchByName(names, 'mummy (ancient pyramid)', (n) => n)[0]).toBe(
      'Mummy (Ancient Pyramid)',
    );
    expect(searchByName(['Skeleton (mage)', 'Skeleton Mage'], ' skeleton  MAGE', (n) => n)).toEqual(
      ['Skeleton Mage', 'Skeleton (mage)'],
    );
    expect(searchByName(['Skeleton (mage)', 'Skeleton Mage'], 'Skeleton (mage)', (n) => n)).toEqual(
      ['Skeleton (mage)', 'Skeleton Mage'],
    );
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
