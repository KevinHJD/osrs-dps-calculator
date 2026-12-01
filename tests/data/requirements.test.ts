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

  it('neemt geen maak-levels over als eis om te dragen', () => {
    // De cache zet bij gemaakte items het level om ze te maken in dezelfde params.
    expect(of(1393)).toBeUndefined(); // Fire battlestaff (62 Crafting om te maken)
    expect(of(21084)).toBeUndefined(); // Jade ring (13 Crafting)
    expect(of(31577)).toBeUndefined(); // Camphor blowpipe (empty) (58 Fletching)
    expect(of(31575)).toEqual([['ranged', 45]]); // Camphor blowpipe (geladen)
  });

  it('houdt de echte eisen buiten combat: Agility, Slayer en Firemaking', () => {
    const combat = new Set(['atk', 'str', 'def', 'hp', 'ranged', 'magic', 'prayer']);
    const other = new Set(
      Object.values(file.items)
        .flat()
        .map(([skill]) => skill)
        .filter((skill) => !combat.has(skill)),
    );
    // Komt er na een sync een skill bij, kijk dan of het een maak-level is (MAKE_LEVEL_SKILLS in
    // scripts/sync-requirements.ts).
    expect([...other].sort()).toEqual(['agility', 'firemaking', 'slayer']);
    expect(of(23975)).toEqual([
      ['def', 70],
      ['agility', 50],
    ]); // Crystal body
    expect(of(4170)).toEqual([
      ['magic', 50],
      ['slayer', 55],
    ]); // Slayer's staff
    expect(of(20720)).toEqual([['firemaking', 50]]); // Bruma torch
  });

  it('markeert items die alleen in een minigame werken', () => {
    expect(file.restricted['22230']).toBe('Barbarian Assault'); // Barbed arrow
    expect(Object.values(file.restricted)).toContain('The Gauntlet');
    expect(file.restricted['20997']).toBeUndefined(); // Twisted bow
  });

  it('markeert items uit Leagues, Deadman Mode en verdwenen content (wiki-categorieën)', () => {
    expect(file.restricted['33247']).toBe('Leagues'); // V's helm
    expect(file.restricted['30371']).toBe('Leagues'); // Devil's element
    expect(file.restricted['22616']).toBe('Deadman Mode'); // Vesta's chainbody (Deadman Mode)
    expect(file.restricted['21433']).toBe('Niet meer verkrijgbaar'); // Wilderness champion amulet
  });

  it('laat League-varianten met dezelfde stats als een gewoon item meedoen', () => {
    expect(file.restricted['26482']).toBeUndefined(); // Abyssal whip (or)
    expect(file.restricted['4151']).toBeUndefined(); // Abyssal whip
  });
});
