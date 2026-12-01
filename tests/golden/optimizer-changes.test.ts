import { describe, expect, it } from 'vitest';
import { optimizeGear } from '../../src/engine';
import {
  createDefaultSetup,
  findItemByName,
  resolveEncounter,
  resolvePlayer,
} from '../../src/state/setup';
import { readGameData } from '../helpers/gameData';

/* De optimizer meldt ook een andere stijl of dart, ook als de uitrusting gelijk blijft. */

const data = readGameData();
const byName = (name: string) => {
  const item = findItemByName(data, name);
  if (!item) throw new Error(`${name} niet gevonden`);
  return item;
};

describe('optimizer: stijl en dart als wijziging', () => {
  it('noemt een betere aanvalsstijl, ook zonder andere uitrusting', () => {
    const whip = byName('Abyssal whip');
    const setup = {
      ...createDefaultSetup(data),
      monster: { name: 'Abyssal demon', version: 'Standard' },
      equipment: { weapon: whip.id },
      styleName: 'Deflect',
      stance: 'Defensive' as const,
      potion: null,
      prayer: null,
    };
    const result = optimizeGear(
      resolvePlayer(setup, data),
      resolveEncounter(setup, data),
      [whip],
      'melee',
    );
    expect(result.changes).toEqual([]);
    expect(result.dps).toBeGreaterThan(result.baseDps);
    expect(result.styleChange?.from.name).toBe('Deflect');
    expect(result.styleChange?.to.name).not.toBe('Deflect');
    expect(result.dartChange).toBeNull();
  });

  it('kiest het beste wapen van de gevraagde vechtstijl, ook als je huidige wapen meer DPS geeft', () => {
    const setup = createDefaultSetup(data); // Rune crossbow + Ruby bolts (e), Rapid
    const dagger = byName('Bronze dagger');
    const result = optimizeGear(
      resolvePlayer(setup, data),
      resolveEncounter(setup, data),
      [dagger],
      'melee',
    );
    expect(result.player.equipment.weapon?.name).toBe('Bronze dagger');
    expect(['stab', 'slash', 'crush']).toContain(result.player.style.type);
    expect(result.styleChange?.to).toEqual(result.player.style);
    expect(result.changes.map((change) => change.slot)).toContain('weapon');
    expect(result.dps).toBeLessThan(result.baseDps);
    expect(result.noWeaponForStyle).toBeUndefined();
  });

  it('meldt het als er geen wapen voor de vechtstijl is, en verandert dan niets', () => {
    const setup = createDefaultSetup(data);
    const player = resolvePlayer(setup, data);
    const items = [byName('Abyssal whip'), byName('Rune crossbow'), byName('Ancestral hat')];
    const result = optimizeGear(player, resolveEncounter(setup, data), items, 'magic');
    expect(result.noWeaponForStyle).toBe(true);
    expect(result.changes).toEqual([]);
    expect(result.styleChange).toBeNull();
    expect(result.dartChange).toBeNull();
    expect(result.dps).toBe(result.baseDps);
    expect(result.player.equipment).toEqual(player.equipment);
    expect(result.player.style).toEqual(player.style);
  });

  it('noemt een betere dart in de blowpipe', () => {
    const pipe = byName('Toxic blowpipe');
    const dragon = byName('Dragon dart');
    const setup = { ...createDefaultSetup(data), equipment: { weapon: pipe.id } };
    const player = resolvePlayer(setup, data);
    const result = optimizeGear(player, resolveEncounter(setup, data), [pipe, dragon], 'ranged');
    expect(result.dartChange).toEqual({ from: player.blowpipeDartId, to: dragon.id });
    expect(result.dps).toBeGreaterThan(result.baseDps);
  });
});
