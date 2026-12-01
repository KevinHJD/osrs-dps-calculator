import { describe, expect, it } from 'vitest';
import { calculate, scaledMaxHp } from '../engine';
import { readGameData } from '../../tests/helpers/gameData';
import {
  createDefaultSetup,
  findItemByName,
  monsterChoice,
  resolveEncounter,
  resolveMonster,
  resolvePlayer,
  type Setup,
} from './setup';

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

describe('Chambers of Xeric', () => {
  it('rekent de HP van de Guardians met de Mining-levels van de hele party', () => {
    const guardian: Setup = {
      ...createDefaultSetup(data),
      monster: { name: 'Guardian (Chambers of Xeric)', version: 'Normal' },
    };
    const hp = (partySize: number, change: Partial<Setup> = {}) =>
      scaledMaxHp(resolveEncounter({ ...guardian, partySize, ...change }, data));
    // 151 + 99 = 250 per speler als iedereen 99 Mining heeft.
    expect([1, 2, 3, 5, 8].map((partySize) => hp(partySize))).toEqual([250, 500, 500, 750, 1250]);
    const mining70 = { skills: { ...guardian.skills, mining: 70 } };
    expect(hp(2, mining70)).toBe(2 * (151 + 70));
    // Zonder levels rekent de app met 99.
    expect(hp(2, { ...mining70, levelMode: 'none' })).toBe(500);
  });
});

describe('monsters die meer dan eens met dezelfde naam en versie in de data staan', () => {
  const METZLI = 'Metzli, Teokan of Ranul';
  const OUTLAW = "Outlaw (Mudfoot's Big Adventure)";
  const base = createDefaultSetup(data);
  const withMonster = (monster: Setup['monster']): Setup => ({ ...base, monster });

  it('kiest met het id de juiste: Metzli met magic of met ranged', () => {
    expect(
      resolveMonster(withMonster({ name: METZLI, version: '', id: 14318 }), data),
    ).toMatchObject({ id: 14318, style: ['Magic'] });
    expect(
      resolveMonster(withMonster({ name: METZLI, version: '', id: 14313 }), data),
    ).toMatchObject({ id: 14313, style: ['Ranged'] });
  });

  it('zonder id (oudere links) of met een id dat niet past: de eerste met deze versie', () => {
    expect(resolveMonster(withMonster({ name: METZLI, version: '' }), data).id).toBe(14318);
    expect(resolveMonster(withMonster({ name: METZLI, version: '', id: 999_999 }), data).id).toBe(
      14318,
    );
    // 16842 is de warrior van "Before confrontation", niet van "During confrontation".
    const during = withMonster({ name: OUTLAW, version: 'During confrontation', id: 16842 });
    expect(resolveMonster(during, data).id).toBe(16837);
    // Een onbekende versie: de eerste versie.
    const unknown = withMonster({ name: OUTLAW, version: 'Na afloop', id: 16842 });
    expect(resolveMonster(unknown, data).id).toBe(16835);
  });

  it('de rekenkern rekent met het gekozen monster', () => {
    const ranger = withMonster({ name: OUTLAW, version: 'Before confrontation', id: 16835 });
    const warrior = withMonster({ name: OUTLAW, version: 'Before confrontation', id: 16842 });
    expect(resolveMonster(warrior, data)).toMatchObject({ level: 8, skills: { hp: 15 } });
    expect(scaledMaxHp(resolveEncounter(ranger, data))).toBe(9);
    expect(scaledMaxHp(resolveEncounter(warrior, data))).toBe(15);
    const accuracy = (setup: Setup) =>
      calculate(resolvePlayer(setup, data), resolveEncounter(setup, data)).accuracy;
    // De warrior heeft meer ranged defence (10 tegen 8).
    expect(accuracy(warrior)).toBeLessThan(accuracy(ranger));
  });

  it('elk monster dat je kiest, komt met naam, versie en id terug uit de instelling', () => {
    const lost = data.monsters.filter(
      (monster) => resolveMonster(withMonster(monsterChoice(monster)), data) !== monster,
    );
    // Alleen de tweede Jhallan niet: die heeft hetzelfde id, dezelfde naam en dezelfde versie als
    // de eerste, en de rekenkern rekent dan ook met de eerste.
    expect(lost.map((monster) => `${monster.name}, HP ${monster.skills.hp}`)).toEqual([
      'Jhallan, HP 1',
    ]);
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
    const { setup } = migrateSetup({ setup: old });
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

describe('kapotte instellingen uit een link of localStorage', async () => {
  const { migrateSetup, sanitizeSetup } = await import('./setup');
  const { createSkills } = await import('../engine');

  const dps = (setup: Setup) =>
    calculate(resolvePlayer(setup, data), resolveEncounter(setup, data)).dps;

  it('vult ontbrekende velden aan met de standaardwaarden', () => {
    const setup = sanitizeSetup({
      monster: { name: 'Vorkath' },
      skills: { ranged: 90 },
      equipment: {},
    });
    expect(setup).toEqual({
      monster: { name: 'Vorkath', version: '' },
      partySize: 1,
      toa: { raidLevel: 150, pathLevel: 0 },
      coxChallengeMode: false,
      phase: null,
      levelMode: 'manual',
      username: '',
      skills: { ...createSkills(99), ranged: 90 },
      otherLevels: {},
      potion: null,
      prayer: null,
      styleName: 'Rapid',
      stance: 'Rapid',
      spellName: null,
      equipment: {},
      dartId: null,
      buffs: {
        onSlayerTask: false,
        kandarinDiary: true,
        inWilderness: false,
        chinchompaDistance: 4,
        chargeSpell: false,
        markOfDarknessSpell: false,
        usingSunfireRunes: false,
        soulreaperStacks: 5,
      },
    });
    // Dezelfde effecten als bij een nieuwe instelling.
    expect(setup?.buffs).toEqual(createDefaultSetup(data).buffs);
    expect(dps(setup!)).toBeGreaterThan(0);
  });

  it('laat een onbekende potion, prayer of stance weg en houdt geldige keuzes', () => {
    const base = createDefaultSetup(data);
    const unknown = sanitizeSetup({
      ...base,
      potion: 'divine_ranging',
      prayer: 'rigour_v2',
      stance: 'Zijwaarts',
      levelMode: 'alles',
    });
    expect(unknown).toMatchObject({
      potion: null,
      prayer: null,
      stance: 'Rapid',
      levelMode: 'manual',
    });
    expect(dps(unknown!)).toBeGreaterThan(0);
    expect(sanitizeSetup({ ...base, potion: 'super_ranging', prayer: 'rigour' })).toMatchObject({
      potion: 'super_ranging',
      prayer: 'rigour',
    });
  });

  it('begrenst getallen en houdt alleen item-id’s in bekende slots', () => {
    const setup = sanitizeSetup({
      ...createDefaultSetup(data),
      partySize: 0,
      toa: { raidLevel: 9000, pathLevel: -2 },
      skills: { ranged: 150, atk: -5, def: 'veel', str: 50.7, hp: null },
      otherLevels: { slayer: 120, hunter: 'hoog', fletching: 60 },
      equipment: { weapon: 9185, ammo: '9244', staart: 1, shield: -1, head: 1.5, body: null },
      dartId: 'adamant',
      buffs: { soulreaperStacks: 9, chinchompaDistance: 0, onSlayerTask: 'ja' },
    });
    expect(setup).toMatchObject({
      partySize: 1,
      toa: { raidLevel: 600, pathLevel: 0 },
      skills: { ranged: 99, atk: 1, def: 99, str: 50, hp: 99 },
      otherLevels: { slayer: 99, fletching: 60 },
      equipment: { weapon: 9185 },
      dartId: null,
      buffs: { soulreaperStacks: 5, chinchompaDistance: 1, onSlayerTask: false },
    });
    expect(Object.keys(setup!.equipment)).toEqual(['weapon']);
    expect(Object.keys(setup!.otherLevels)).toEqual(['slayer', 'fletching']);
    expect(sanitizeSetup({ ...createDefaultSetup(data), partySize: 1000 })?.partySize).toBe(100);
  });

  it('weigert een instelling zonder monster, levels of uitrusting', () => {
    const base = createDefaultSetup(data);
    for (const raw of [
      null,
      'Vorkath',
      [],
      { ...base, monster: null },
      { ...base, monster: { name: 5 } },
      { ...base, skills: null },
      { ...base, skills: [] },
      { ...base, equipment: null },
      { ...base, equipment: 'Rune crossbow' },
    ]) {
      expect(sanitizeSetup(raw)).toBeNull();
    }
  });

  it('laat een geldige instelling ongemoeid', () => {
    const setup: Setup = {
      ...createDefaultSetup(data),
      monster: { name: 'Zebak', version: 'Normal' },
      partySize: 3,
      toa: { raidLevel: 300, pathLevel: 2 },
      phase: 'Out of Melee Range',
      levelMode: 'hiscores',
      username: 'Iemand',
      otherLevels: { slayer: 87 },
      spellName: 'Fire Surge',
    };
    expect(sanitizeSetup(setup)).toEqual(setup);
  });

  it('bewaart het id van het monster als dat een geldig id is', () => {
    const base = createDefaultSetup(data);
    const metzli = { name: 'Metzli, Teokan of Ranul', version: '' };
    const withId = (id: unknown) => sanitizeSetup({ ...base, monster: { ...metzli, id } })?.monster;
    expect(withId(14313)).toStrictEqual({ ...metzli, id: 14313 });
    expect(withId(0)).toStrictEqual({ ...metzli, id: 0 });
    for (const id of [-1, 1.5, '14313', null, Number.NaN, Infinity, 2 ** 53, true, {}]) {
      expect(withId(id)).toStrictEqual(metzli);
    }
    // Oudere links en opgeslagen instellingen hebben geen id; daar komt er ook geen bij.
    expect(sanitizeSetup({ ...base, monster: metzli })?.monster).toStrictEqual(metzli);
    const stored = { ...base, monster: { ...metzli, id: 14313 } };
    expect(migrateSetup({ setup: stored }).setup?.monster).toStrictEqual(stored.monster);
  });

  it('controleert een opgeslagen instelling van elke versie', () => {
    const stored = { ...createDefaultSetup(data), potion: 'divine_ranging' };
    expect(migrateSetup({ setup: stored }).setup?.potion).toBeNull();
    expect(migrateSetup({ setup: { ...stored, equipment: null } }).setup).toBeNull();
    expect(migrateSetup(null).setup).toBeNull();
  });
});
