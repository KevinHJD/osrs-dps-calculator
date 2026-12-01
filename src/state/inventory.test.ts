import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { addToInventory, emptyInventory, removeToInventory, wearFromInventory } from './inventory';
import { createDefaultSetup, type Setup } from './setup';

const data = readGameData();
const id = (name: string, version = '') => {
  const item = data.equipment.find((i) => i.name === name && i.version === version);
  if (!item) throw new Error(`${name} (${version}) bestaat niet`);
  return item.id;
};

const WHIP = id('Abyssal whip');
const DEFENDER = id('Dragon defender', 'Normal');
const GODSWORD = id('Armadyl godsword');
const RUNE_CROSSBOW = id('Rune crossbow');

const setupWith = (equipment: Setup['equipment']): Setup => ({
  ...createDefaultSetup(data),
  equipment,
});

describe('inventaris zoals in de game', () => {
  it('trekt een item aan; wat je droeg, gaat naar hetzelfde vakje', () => {
    const slots = emptyInventory();
    slots[5] = WHIP;
    const result = wearFromInventory(
      setupWith({ weapon: RUNE_CROSSBOW }),
      slots,
      5,
      data.itemsById,
    );
    expect(result.setup.equipment.weapon).toBe(WHIP);
    expect(result.slots[5]).toBe(RUNE_CROSSBOW);
    expect(result.message).toBeUndefined();
  });

  it('een tweehandig wapen doet ook het schild uit', () => {
    const slots = emptyInventory();
    slots[0] = GODSWORD;
    const result = wearFromInventory(
      setupWith({ weapon: WHIP, shield: DEFENDER }),
      slots,
      0,
      data.itemsById,
    );
    expect(result.setup.equipment).toMatchObject({ weapon: GODSWORD });
    expect(result.setup.equipment.shield).toBeUndefined();
    expect(result.slots[0]).toBe(WHIP);
    expect(result.slots[1]).toBe(DEFENDER);
  });

  it('een schild doet een tweehandig wapen uit', () => {
    const slots = emptyInventory();
    slots[3] = DEFENDER;
    const result = wearFromInventory(setupWith({ weapon: GODSWORD }), slots, 3, data.itemsById);
    expect(result.setup.equipment.shield).toBe(DEFENDER);
    expect(result.setup.equipment.weapon).toBeUndefined();
    expect(result.slots[3]).toBe(GODSWORD);
  });

  it('verandert niets als wat vrijkomt niet past', () => {
    const slots = emptyInventory().map(() => WHIP);
    slots[0] = GODSWORD;
    const setup = setupWith({ weapon: WHIP, shield: DEFENDER });
    const result = wearFromInventory(setup, slots, 0, data.itemsById);
    expect(result.setup).toBe(setup);
    expect(result.message).toMatch(/vol/);
  });

  it('doet een gedragen item uit naar het eerste lege vakje', () => {
    const slots = emptyInventory();
    slots[0] = DEFENDER;
    const result = removeToInventory(setupWith({ weapon: WHIP }), slots, 'weapon');
    expect(result.setup.equipment.weapon).toBeUndefined();
    expect(result.slots.slice(0, 2)).toEqual([DEFENDER, WHIP]);
  });

  it('vult lege vakjes en laat weg wat niet past', () => {
    const slots = emptyInventory().map((_, i) => (i < 27 ? WHIP : null));
    const result = addToInventory(slots, [DEFENDER, GODSWORD]);
    expect(result.added).toBe(1);
    expect(result.slots[27]).toBe(DEFENDER);
  });
});
