import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { engineItemNames, engineNameParts } from '../../scripts/lib/engineItems';
import { ENGINE_ITEM_NAMES } from '../../src/engine/engineItems.generated';

describe('items die de rekenkern bij naam kent', () => {
  it('past bij de overgenomen code van de wiki (anders: npm run engine-items)', () => {
    const equipment = JSON.parse(readFileSync('public/data/equipment.json', 'utf8')) as {
      name: string;
      slot: string;
    }[];
    expect([...ENGINE_ITEM_NAMES]).toEqual(engineItemNames(equipment));
  });

  it('bevat de bekende items met een eigen effect', () => {
    for (const name of [
      'Salve amulet(ei)',
      'Slayer helmet (i)',
      'Elite void top',
      'Crystal helm',
    ]) {
      expect(ENGINE_ITEM_NAMES).toContain(name);
    }
  });

  it('bevat ook items die de rekenkern aan een stukje van de naam herkent', () => {
    expect(engineNameParts()).toContain('Virtus');
    for (const name of ['Virtus mask', 'Virtus robe top', 'Virtus robe bottom']) {
      expect(ENGINE_ITEM_NAMES).toContain(name);
    }
  });
});
