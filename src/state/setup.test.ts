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

  it('rekent bij een dart die niet in de blowpipe past met de sterkste die wel past', () => {
    const setup = createDefaultSetup(data);
    const rosewood = data.equipment.find(
      (i) => i.name === 'Rosewood blowpipe' && i.version === 'Charged',
    )!;
    const dart = (name: string) =>
      data.equipment.find((i) => i.name === name && i.version === 'Unpoisoned')!;
    const player = resolvePlayer(
      { ...setup, equipment: { weapon: rosewood.id }, dartId: dart('Dragon dart').id },
      data,
    );
    expect(player.blowpipeDartId).toBe(dart('Rune dart').id);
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

describe('fase 4: opgeslagen instellingen en stijlen', async () => {
  const { migrateSetup, pickStyle } = await import('./setup');
  const { combatStylesFor } = await import('../engine');

  it('vult een instelling uit fase 3 aan met naam, overige levels, spell en effecten', () => {
    const old = { ...createDefaultSetup(data) } as Partial<ReturnType<typeof createDefaultSetup>>;
    delete old.username;
    delete old.otherLevels;
    delete old.spellName;
    old.buffs = {
      onSlayerTask: true,
      kandarinDiary: false,
      inWilderness: false,
      chinchompaDistance: 4,
    } as never;
    const { setup } = migrateSetup({ setup: old }, 1);
    expect(setup?.username).toBe('');
    expect(setup?.otherLevels).toEqual({});
    expect(setup?.spellName).toBeNull();
    expect(setup?.buffs).toMatchObject({
      onSlayerTask: true,
      kandarinDiary: false,
      chargeSpell: false,
      soulreaperStacks: 5,
    });
  });

  it('onderscheidt de twee "Spell"-stijlen van een staff op stance', () => {
    const staff = findItemByName(data, "Slayer's staff")!;
    const styles = combatStylesFor(staff);
    expect(pickStyle(styles, 'Spell', 'Autocast')?.stance).toBe('Autocast');
    expect(pickStyle(styles, 'Spell', 'Defensive Autocast')?.stance).toBe('Defensive Autocast');
  });

  it('neemt de gekozen spell alleen mee bij een spell-stijl', () => {
    const staff = findItemByName(data, "Slayer's staff")!;
    const setup = {
      ...createDefaultSetup(data),
      equipment: { weapon: staff.id },
      spellName: 'Magic Dart',
    };
    expect(
      resolvePlayer({ ...setup, styleName: 'Spell', stance: 'Autocast' }, data).spell?.name,
    ).toBe('Magic Dart');
    expect(
      resolvePlayer({ ...setup, styleName: 'Bash', stance: 'Accurate' }, data).spell,
    ).toBeNull();
  });
});
