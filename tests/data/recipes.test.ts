import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { requirementsFileSchema } from '../../src/data/schema';
import { makeableItemIds } from '../../src/state/bank';
import { createSkills } from '../../src/engine';

/* Bewaakt public/data/recipes.json (npm run sync-recipes, bron: de recepten op de OSRS Wiki). */

const file = requirementsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/recipes.json', import.meta.url), 'utf8')),
);

describe('maak-eisen uit de recepten van de wiki', () => {
  it('kent de eisen om wapens, ammo en armour te maken', () => {
    expect(file.items['9185']).toEqual([['fletching', 69]]); // Rune crossbow
    expect(file.items['9242']).toEqual([['magic', 49]]); // Ruby bolts (e): enchanten
    expect(file.items['12926']).toEqual([['fletching', 78]]); // Toxic blowpipe
    expect(file.items['11785']).toBeUndefined(); // Armadyl crossbow: alleen als drop
  });

  it('telt een item pas als te maken als alle levels bekend en hoog genoeg zijn', () => {
    const skills = createSkills(70);
    expect(makeableItemIds(file.items, skills, { fletching: 70 }).has(9185)).toBe(true);
    expect(makeableItemIds(file.items, skills, { fletching: 68 }).has(9185)).toBe(false);
    expect(makeableItemIds(file.items, skills, {}).has(9185)).toBe(false); // Fletching onbekend
    expect(makeableItemIds(file.items, createSkills(49), {}).has(9242)).toBe(true); // alleen Magic
  });

  it('telt bij "Niet opgeven" (geen levels) elk recept, zoals level 99 overal', () => {
    const all = makeableItemIds(file.items, createSkills(1), null);
    expect(all.size).toBe(Object.keys(file.items).length);
    expect(all.has(9185)).toBe(true); // Rune crossbow: Fletching 69
  });
});
