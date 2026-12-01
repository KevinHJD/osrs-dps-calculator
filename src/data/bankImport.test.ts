import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { expandOwned, parseBank } from './bankImport';

const data = readGameData();
const nameOf = (id: number) => data.itemsById.get(id)?.name;

describe('Mijn bank importeren', () => {
  it('leest de export van RuneLite Bank Memory (id, naam, aantal met tabs)', () => {
    const text = [
      'Item id\tItem name\tItem quantity',
      '9185\tRune crossbow\t1',
      '9242\tRuby bolts (e)\t1500',
      '995\tCoins\t1000000',
      '12924\tToxic blowpipe (empty)\t1',
    ].join('\n');
    const result = parseBank(text, data);
    expect(result.itemIds.map(nameOf).sort()).toEqual([
      'Ruby bolts (e)',
      'Rune crossbow',
      'Toxic blowpipe',
    ]);
    expect(result.notEquipment).toBe(1); // Coins
    expect(result.unknown).toEqual([]);
  });

  it('leest een lijst met namen, ook met aantallen en de schrijfwijze uit de game', () => {
    const result = parseBank(
      'Rune crossbow\n3 x Ruby bolts (e)\nToxic blowpipe (empty)\nLobster\nAbyssal whip x1',
      data,
    );
    expect(result.itemIds.map(nameOf).sort()).toEqual([
      'Abyssal whip',
      'Ruby bolts (e)',
      'Rune crossbow',
      'Toxic blowpipe',
    ]);
    expect(result.unknown).toEqual(['Lobster']);
  });

  it('leest een eigen JSON-export weer in', () => {
    const result = parseBank(
      JSON.stringify({ versie: 1, datum: '2026-12-01', itemIds: [9185] }),
      data,
    );
    expect(result.itemIds).toEqual([9185]);
  });

  it('telt alle versies van een item als in bezit (lege en geladen blowpipe)', () => {
    const owned = expandOwned([12924], data);
    const versions = data.equipment.filter((i) => i.name === 'Toxic blowpipe').map((i) => i.id);
    for (const id of versions) expect(owned.has(id)).toBe(true);
  });
});
