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

  it('vult eisen aan uit de Skill Guide als de params in de cache ze missen', () => {
    expect(of(30073)).toEqual([
      ['ranged', 70],
      ['def', 40],
    ]); // Hueycoatl hide coif
    expect(of(29280)).toEqual([
      ['ranged', 60],
      ['def', 50],
    ]); // Mixed hide top
    expect(of(29286)).toEqual([
      ['ranged', 60],
      ['def', 50],
    ]); // Mixed hide boots: "Mixed hide top, cape, and boots"
    expect(of(29283)).toEqual([['ranged', 60]]); // Mixed hide legs
    expect(of(10499)).toEqual([['ranged', 50]]); // Ava's accumulator
    expect(of(1391)).toEqual([
      ['magic', 30],
      ['atk', 30],
    ]); // Battlestaff
  });

  it('vult losse stukken van sets aan uit de nagekeken wiki-lijst', () => {
    expect(of(4708)).toEqual([
      ['magic', 70],
      ['def', 70],
    ]); // Ahrim's hood (de Skill Guide noemt alleen de robetop)
    expect(of(4716)).toEqual([['def', 70]]); // Dharok's helm komt uit de Skill Guide
    expect(of(4720)).toEqual([['def', 70]]); // Dharok's platebody
  });

  it('geeft een variant zonder eigen eis de eis van het basisitem', () => {
    expect(of(26463)).toContainEqual(['prayer', 22]); // Void knight top (or)
    expect(of(12414)).toEqual([['def', 60]]); // Dragon chainbody (g)
    expect(of(4041)).toBeUndefined(); // Saradomin cloak (Castle Wars): een gratis teamcape
  });

  it('neemt alle zeven eisen van void mee', () => {
    expect(of(11664)).toContainEqual(['prayer', 22]); // Void ranger helm
    expect(of(11664)).toHaveLength(7);
  });

  it('markeert items die alleen in een minigame werken', () => {
    expect(file.restricted['22230']).toBe('Barbarian Assault'); // Barbed arrow
    expect(file.restricted['10551']).toBeUndefined(); // Fighter torso: beloning, overal te dragen
    expect(file.restricted['10555']).toBeUndefined(); // Penance skirt
    expect(Object.values(file.restricted)).toContain('The Gauntlet');
    expect(file.restricted['20997']).toBeUndefined(); // Twisted bow
  });

  it('leidt de eisen van skillcapes en max capes af uit de naam', () => {
    expect(of(9747)).toContainEqual(['atk', 99]); // Attack cape
    expect(of(28902)).toContainEqual(['ranged', 99]); // Dizana's max cape
    expect(of(28902)).toContainEqual(['sailing', 99]);
    expect(of(21285)).toContainEqual(['slayer', 99]); // Infernal max cape
  });

  it('markeert items uit Leagues, Deadman Mode en verdwenen content (wiki-categorieën)', () => {
    expect(file.restricted['33247']).toBe('Leagues'); // V's helm
    expect(file.restricted['30371']).toBe('Leagues'); // Devil's element
    expect(file.restricted['22616']).toBe('Deadman Mode'); // Vesta's chainbody (Deadman Mode)
    expect(file.restricted['21433']).toBe('Niet meer verkrijgbaar'); // Wilderness champion amulet
  });

  it('markeert Bounty Hunter-varianten (bh), die na korte tijd verslijten', () => {
    expect(file.restricted['27837']).toBe('Bounty Hunter'); // Morrigan's leather body (bh)
    expect(file.restricted['27238']).toBeUndefined(); // Masori body (f)
  });

  it('markeert (bh)-, echo- en bèta-items ook met dezelfde stats als een gewoon item', () => {
    expect(file.restricted['27904']).toBe('Bounty Hunter'); // Vesta's longsword (bh)
    expect(file.restricted['24617']).toBe('Bounty Hunter'); // Vesta's blighted longsword
    expect(file.restricted['30445']).toBe('Leagues'); // Echo ahrim's hood
    expect(file.restricted['4708']).toBeUndefined(); // Ahrim's hood
    expect(file.restricted['25496']).toBe('Niet meer verkrijgbaar'); // Crystal body (beta)
    expect(file.restricted['30302']).toBe('Niet meer verkrijgbaar'); // Torva full helm (unobtainable item)
  });

  it('laat League-varianten met dezelfde stats als een gewoon item meedoen', () => {
    expect(file.restricted['26482']).toBeUndefined(); // Abyssal whip (or)
    expect(file.restricted['4151']).toBeUndefined(); // Abyssal whip
  });
});
