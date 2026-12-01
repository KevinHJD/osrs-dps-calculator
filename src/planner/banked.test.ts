import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bankedXp, type BankedOptions } from './banked';
import { bankedFileSchema, type BankedFile } from './schema';
import { levelForXp, xpForLevel } from './xp';

const real = bankedFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/banked.json', import.meta.url), 'utf8')),
);

// Klein voorbeeld: ranarr → prayer potion (snape grass) of defence potion (white berries).
const small: BankedFile = {
  bron: { wiki: '', syncedAt: '' },
  recipes: [
    {
      skill: 'herblore',
      level: 25,
      xp: 7.5,
      output: 'Ranarr weed',
      outputQty: 1,
      materials: [['Grimy ranarr weed', 1]],
    },
    {
      skill: 'herblore',
      level: 30,
      xp: 0,
      output: 'Ranarr potion (unf)',
      outputQty: 1,
      materials: [
        ['Ranarr weed', 1],
        ['Vial of water', 1],
      ],
    },
    {
      skill: 'herblore',
      level: 38,
      xp: 87.5,
      output: 'Prayer potion(3)',
      outputQty: 1,
      materials: [
        ['Ranarr potion (unf)', 1],
        ['Snape grass', 1],
      ],
    },
    {
      skill: 'herblore',
      level: 30,
      xp: 75,
      output: 'Defence potion(3)',
      outputQty: 1,
      materials: [
        ['Ranarr potion (unf)', 1],
        ['White berries', 1],
      ],
    },
  ],
  shops: { 'vial of water': { price: 2, shops: ["Jatix's Herblore Shop"] } },
};

const options = (partial: Partial<BankedOptions> = {}): BankedOptions => ({
  skill: 'herblore',
  startXp: xpForLevel(40),
  levelCap: 70,
  buyShopItems: true,
  ...partial,
});

describe('banked XP', () => {
  it('maakt eerst de potion met de meeste XP en gebruikt de rest voor de volgende', () => {
    const bank = { 'Grimy ranarr weed': 10, 'Snape grass': 6, 'White berries': 10 };
    const result = bankedXp(bank, small, options());
    const counts = Object.fromEntries(result.lines.map((l) => [l.recipe.output, l.count]));
    expect(counts).toEqual({ 'Prayer potion(3)': 6, 'Defence potion(3)': 4 });
    // 6 × 87,5 + 4 × 75, plus 10 keer schoonmaken.
    expect(result.totalXp).toBe(6 * 87.5 + 4 * 75 + 10 * 7.5);
    expect(result.shopping).toEqual([
      { name: 'Vial of water', qty: 10, price: 2, shops: ["Jatix's Herblore Shop"] },
    ]);
    expect(result.leftovers).toEqual([{ name: 'White berries', qty: 6 }]);
  });

  it('zonder shop-items alleen wat je bank heeft (vials), en anders alleen schoonmaken', () => {
    const bank = { 'Grimy ranarr weed': 10, 'Snape grass': 10, 'Vial of water': 3 };
    const result = bankedXp(bank, small, options({ buyShopItems: false }));
    const counts = Object.fromEntries(result.lines.map((l) => [l.recipe.output, l.count]));
    expect(counts).toEqual({ 'Prayer potion(3)': 3, 'Ranarr weed': 7 });
    expect(result.shopping).toEqual([]);
  });

  it('zegt welk level je eerst nodig hebt', () => {
    const bank = { 'Grimy ranarr weed': 4, 'Snape grass': 4 };
    const result = bankedXp(bank, small, options({ startXp: xpForLevel(30) }));
    expect(result.blockedAt).toBe(38);
    expect(result.usableXp).toBe(0);
    expect(result.totalXp).toBe(4 * 95);
  });

  it('gebruikt geen recepten boven je doel en niets als alles te koop is', () => {
    const bank = { 'Grimy ranarr weed': 4, 'Snape grass': 4 };
    const result = bankedXp(bank, small, options({ levelCap: 35 }));
    expect(result.lines.map((l) => l.recipe.output)).toEqual(['Ranarr weed']);
    expect(bankedXp({ 'Vial of water': 100 }, small, options()).lines).toEqual([]);
  });

  it('rekent met de echte recepten: herbs, secondaries uit de shop en fijnmaken', () => {
    const bank = {
      'Grimy guam leaf': 20,
      'Grimy irit leaf': 10,
      'Grimy marrentill': 5,
      'Unicorn horn': 5,
      'Grimy ranarr weed': 8,
      'Snape grass': 8,
    };
    // Level 3: net na Druidic Ritual.
    const result = bankedXp(bank, real, options({ startXp: xpForLevel(3), levelCap: 70 }));
    const counts = Object.fromEntries(result.lines.map((l) => [l.recipe.output, l.count]));
    expect(counts['Attack potion(3)']).toBe(20); // eye of newt uit de shop
    expect(counts['Super attack(3)']).toBe(10);
    expect(counts['Antipoison(3)']).toBe(5); // unicorn horn → dust
    expect(counts['Prayer potion(3)']).toBe(8);
    const shopping = Object.fromEntries(result.shopping.map((s) => [s.name, s.qty]));
    expect(shopping['Eye of newt']).toBe(30);
    expect(result.blockedAt).not.toBeNull(); // vanaf level 3 kun je niet alles meteen
    expect(levelForXp(xpForLevel(3) + result.usableXp)).toBeGreaterThan(3);
  });
});
