import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { bankedFileSchema } from '../../src/planner/schema';

/* Bewaakt public/data/banked.json (npm run sync-banked: recepten en shops van de OSRS Wiki). */

const file = bankedFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/banked.json', import.meta.url), 'utf8')),
);

describe('public/data/banked.json', () => {
  it('kent de Herblore-keten van grimy herb tot potion', () => {
    const find = (output: string) => file.recipes.find((r) => r.output === output);
    expect(find('Ranarr weed')).toMatchObject({ skill: 'herblore', level: 25, xp: 7.5 });
    expect(find('Ranarr potion (unf)')).toMatchObject({ xp: 0 });
    expect(find('Prayer potion(3)')).toMatchObject({
      level: 38,
      xp: 87.5,
      materials: [
        ['Ranarr potion (unf)', 1],
        ['Snape grass', 1],
      ],
    });
    expect(find('Unicorn horn dust')).toMatchObject({
      skill: null,
      materials: [['Unicorn horn', 1]],
    });
  });

  it('weet welke secondaries te koop zijn, zonder beloningswinkels of schijnprijzen', () => {
    expect(file.shops['eye of newt']?.price).toBe(3);
    expect(file.shops['vial of water']?.price).toBe(2);
    expect(file.shops['snape grass']).toBeUndefined();
    expect(file.shops['aldarium']).toBeUndefined();
    for (const [name, shop] of Object.entries(file.shops))
      expect(shop.price, name).toBeLessThanOrEqual(50_000);
  });

  it('haalt nooit iets waardevols uit elkaar als hulprecept', () => {
    const helpers = file.recipes.filter((r) => r.skill === null).map((r) => r.materials[0]![0]);
    expect(helpers).not.toContain('Venator shard');
    expect(helpers).not.toContain('Superior dragon bones');
    expect(helpers).toContain('Unicorn horn');
  });
});
