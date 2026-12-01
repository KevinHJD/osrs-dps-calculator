import { describe, expect, it } from 'vitest';
import { calculate } from '../engine';
import { readGameData } from '../../tests/helpers/gameData';
import { createDefaultSetup, findItemByName, resolveEncounter, resolvePlayer } from './setup';

const data = readGameData();

describe('instelling van de calculator', () => {
  it('start met de instelling van de ranged-calculator', () => {
    const setup = createDefaultSetup(data);
    const player = resolvePlayer(setup, data);
    expect(player.equipment.weapon?.name).toBe('Rune crossbow');
    expect(player.equipment.ammo?.name).toBe('Ruby bolts (e)');
    expect(player.skills.ranged).toBe(66);
    expect(player.style.name).toBe('Rapid');
    expect(resolveEncounter(setup, data).monster.name).toBe('Gemstone Crab');
  });

  it('kiest bij een tweehandig wapen geen schild en houdt de stance aan', () => {
    const setup = createDefaultSetup(data);
    const msb = findItemByName(data, 'Magic shortbow (i)')!;
    const shield = findItemByName(data, 'Twisted buckler')!;
    const player = resolvePlayer(
      { ...setup, equipment: { ...setup.equipment, weapon: msb.id, shield: shield.id } },
      data,
    );
    expect(player.equipment.shield).toBeNull();
    expect(player.style.stance).toBe('Rapid');
  });

  it('valt terug op de eerste stijl als het wapen de stijl niet kent', () => {
    const setup = createDefaultSetup(data);
    const whip = findItemByName(data, 'Abyssal whip')!;
    const player = resolvePlayer({ ...setup, equipment: { weapon: whip.id } }, data);
    expect(player.style.type).toBe('slash');
  });

  it('kiest een geldige fase en rekent met de raid-instellingen', () => {
    const setup = {
      ...createDefaultSetup(data),
      monster: { name: 'Branda the Fire Queen', version: '' },
    };
    expect(resolveEncounter(setup, data).phase).toBe('In Melee Range');
    const zebak = {
      ...setup,
      monster: { name: 'Zebak', version: 'Normal' },
      toa: { raidLevel: 150, pathLevel: 0 },
    };
    expect(
      calculate(resolvePlayer(zebak, data), resolveEncounter(zebak, data)).dps,
    ).toBeGreaterThan(0);
  });
});
