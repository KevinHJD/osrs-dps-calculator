import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { requirementsFileSchema } from '../../src/data/schema';

/* Bewaakt public/data/requirements.json (npm run sync-requirements, bron: de game-cache). */

const file = requirementsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/requirements.json', import.meta.url), 'utf8')),
);
const of = (id: number) => file.items[String(id)];

describe('level-eisen uit de game-cache', () => {
  it('kent de eisen van wapens, ammo en armour', () => {
    expect(of(9185)).toEqual([['ranged', 61]]); // Rune crossbow
    expect(of(21905)).toEqual([['ranged', 64]]); // Dragon bolts
    expect(of(9242)).toEqual([['ranged', 46]]); // Ruby bolts (e): Ranged-level om te gebruiken
    expect(of(27238)).toEqual([
      ['ranged', 80],
      ['def', 80],
    ]); // Masori body (f)
  });

  it('neemt alle zeven eisen van void mee', () => {
    expect(of(11664)).toContainEqual(['prayer', 22]); // Void ranger helm
    expect(of(11664)).toHaveLength(7);
  });

  it('markeert items die alleen in een minigame werken', () => {
    expect(file.restricted['22230']).toBe('Barbarian Assault'); // Barbed arrow
    expect(Object.values(file.restricted)).toContain('The Gauntlet');
    expect(file.restricted['20997']).toBeUndefined(); // Twisted bow
  });
});
