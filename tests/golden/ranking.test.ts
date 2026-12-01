import { describe, expect, it } from 'vitest';
import { expandOwned } from '../../src/data/bankImport';
import {
  calculate,
  combatStylesFor,
  rankCombos,
  rankRangedCombos,
  weaponUsesAmmo,
  type Encounter,
  type Player,
  type RankingStyle,
} from '../../src/engine';
import {
  createDefaultSetup,
  findItemByName,
  resolveEncounter,
  resolvePlayer,
  type Setup,
} from '../../src/state/setup';
import { readGameData } from '../helpers/gameData';
import { buildEncounter, buildPlayer, equipment } from './build';
import { WEBSITE_ANCHORS } from './scenarios';

describe('ranglijst van ranged wapen- en ammo-combinaties', () => {
  const anchor = WEBSITE_ANCHORS[0]!;
  const player = buildPlayer(anchor);
  const rows = rankRangedCombos(player, buildEncounter(anchor), equipment);

  it('is gesorteerd van hoge naar lage DPS', () => {
    expect(rows.length).toBeGreaterThan(100);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1]!.result.dps).toBeGreaterThanOrEqual(rows[i]!.result.dps);
    }
  });

  it('bevat de huidige combinatie met dezelfde DPS als de losse berekening', () => {
    const row = rows.find(
      (r) => r.weapon.name === 'Rune crossbow' && r.ammo?.name === 'Ruby bolts (e)',
    );
    expect(row?.result.dps).toBeCloseTo(4.2095, 3);
  });

  it('combineert blowpipes met darts en wapens zonder ammo met null', () => {
    const blowpipe = rows.find(
      (r) => r.weapon.name === 'Rosewood blowpipe' && r.ammo?.name === 'Adamant dart',
    );
    expect(blowpipe?.result.maxHit).toBe(10);
    expect(rows.some((r) => r.weapon.category === 'Thrown' && r.ammo === null)).toBe(true);
  });
});

describe('varianten van ranged wapens (ornament, kleur, Barrows)', () => {
  const anchor = WEBSITE_ANCHORS[0]!; // Rune crossbow + Ruby bolts (e)
  const player = buildPlayer(anchor);
  const encounter = buildEncounter(anchor);
  const byId = (id: number) => equipment.find((item) => item.id === id)!;

  it('gebruiken ammo zoals het basisitem', () => {
    // Rune crossbow (or), Dark bow (Green), Heavy ballista (or), Dragon hunter crossbow (t)
    for (const id of [26486, 12765, 26712, 25916]) {
      expect(weaponUsesAmmo(byId(id)), byId(id).name).toBe(true);
    }
    expect(weaponUsesAmmo(byId(12926))).toBe(false); // Toxic blowpipe
  });

  it('combineert een Rune crossbow (or) uit je bank met je bolts', () => {
    // Rune crossbow (or), Runite bolts, Diamond bolts (e)
    const rows = rankRangedCombos(player, encounter, equipment, {
      ownedItemIds: new Set([26486, 9144, 9243]),
    });
    expect(rows.map((r) => `${r.weapon.name} + ${r.ammo?.name}`).sort()).toEqual([
      'Rune crossbow (or) + Diamond bolts (e)',
      'Rune crossbow (or) + Runite bolts',
    ]);
  });

  it("neemt Karil's crossbow mee met een bolt rack", () => {
    const items = equipment.filter(
      (item) => item.name === "Karil's crossbow" || item.name === 'Bolt rack',
    );
    const rows = rankRangedCombos(player, encounter, items);
    expect(rows.map((r) => `${r.weapon.name} + ${r.ammo?.name}`)).toEqual([
      "Karil's crossbow + Bolt rack",
    ]);
    expect(rows[0]!.result.dps).toBeGreaterThan(0);
  });
});

describe('ranglijst voor melee en magic', async () => {
  const { rankCombos } = await import('../../src/engine');
  const { SCENARIOS } = await import('./scenarios');
  const { spells } = await import('./build');
  const scenario = SCENARIOS.find((s) => s.name.startsWith('Abyssal whip'))!;
  const base = buildPlayer(scenario);
  const encounter = buildEncounter(scenario);

  it('melee: per wapen de beste stijl, gesorteerd op DPS', () => {
    const rows = rankCombos(base, encounter, equipment, { style: 'melee' });
    expect(rows.length).toBeGreaterThan(100);
    expect(rows[0]!.result.dps).toBeGreaterThanOrEqual(rows[1]!.result.dps);
    const whip = rows.find((r) => r.weapon.name === 'Abyssal whip')!;
    expect(['stab', 'slash', 'crush']).toContain(whip.style.type);
  });

  it('magic: powered staves altijd, gewone staves alleen met een gekozen spell', () => {
    const without = rankCombos(base, encounter, equipment, { style: 'magic' });
    expect(without.some((r) => r.weapon.name === 'Sanguinesti staff')).toBe(true);
    expect(without.some((r) => r.style.stance === 'Autocast')).toBe(false);
    const withSpell = rankCombos(
      { ...base, spell: spells.find((s) => s.name === 'Fire Surge')! },
      encounter,
      equipment,
      {
        style: 'magic',
      },
    );
    expect(withSpell.some((r) => r.style.stance === 'Autocast')).toBe(true);
  });
});

describe('ranglijst vanuit de setup van de app', () => {
  const data = readGameData();
  const item = (name: string) => {
    const found = findItemByName(data, name);
    if (!found) throw new Error(`${name} niet gevonden`);
    return found;
  };
  const named = (...names: string[]) =>
    data.equipment.filter((candidate) => names.includes(candidate.name));
  /** De standaardsetup (66 Ranged, Rune crossbow + Ruby bolts (e)) met aanpassingen. */
  const setupWith = (change: Partial<Setup>) => {
    const setup = { ...createDefaultSetup(data), ...change };
    return { player: resolvePlayer(setup, data), encounter: resolveEncounter(setup, data) };
  };
  const demon = { name: 'Abyssal demon', version: 'Standard' };

  it('rekent ranged met de beste ranged-stijl, ook met een melee-wapen in de hand', () => {
    const { player, encounter } = setupWith({
      monster: demon,
      styleName: 'Lash',
      stance: 'Controlled',
      equipment: { ...createDefaultSetup(data).equipment, weapon: item('Abyssal whip').id },
    });
    const [row, ...rest] = rankRangedCombos(
      player,
      encounter,
      named('Rune crossbow', 'Ruby bolts (e)'),
    );
    expect(rest).toEqual([]);
    expect(`${row?.weapon.name} + ${row?.ammo?.name}`).toBe('Rune crossbow + Ruby bolts (e)');
    expect(row?.style.stance).toBe('Rapid');
    expect(row?.result.dps).toBeCloseTo(3.464, 3);
    // Gelijk aan de beste losse berekening over alle ranged-stijlen.
    const dps = combatStylesFor(row!.weapon)
      .filter((style) => style.type === 'ranged')
      .map(
        (style) =>
          calculate(
            {
              ...player,
              style,
              equipment: { ...player.equipment, weapon: row!.weapon, ammo: row!.ammo },
            },
            encounter,
          ).dps,
      );
    expect(row?.result.dps).toBeCloseTo(Math.max(...dps), 12);
  });

  it('neemt salamanders met tar mee bij melee, ranged en magic', () => {
    const { player, encounter } = setupWith({ monster: demon });
    const items = named('Tecu salamander', 'Irit tar');
    const expected = {
      melee: ['Scorch', 2.994],
      ranged: ['Flare', 2.695],
      magic: ['Blaze', 3.424],
    };
    for (const [style, [styleName, dps]] of Object.entries(expected)) {
      const rows = rankCombos(player, encounter, items, { style: style as RankingStyle });
      expect(
        rows.map((row) => `${row.weapon.name} + ${row.ammo?.name} (${row.style.name})`),
        style,
      ).toEqual([`Tecu salamander + Irit tar (${styleName})`]);
      expect(rows[0]!.result.dps, style).toBeCloseTo(dps as number, 3);
    }
  });

  describe('met alleen de items uit je bank (zoals de worker)', () => {
    const restricted = new Set(Object.keys(data.restricted).map(Number));
    const fromBank = (player: Player, encounter: Encounter, bank: number[]) =>
      rankRangedCombos(player, encounter, data.equipment, {
        ownedItemIds: expandOwned(bank, data),
        excludeItemIds: restricted,
      }).map((row) => `${row.weapon.name} + ${row.ammo?.name ?? 'geen ammo'}`);
    // Dragon crossbow, Magic shortbow, Dragon hunter crossbow; geen ammo in de bank.
    const bows = [21902, 861, 21012];

    it('neemt zonder passende ammo in je bank de ammo uit je setup, als die past', () => {
      const { player, encounter } = setupWith({});
      expect(fromBank(player, encounter, bows).sort()).toEqual([
        'Dragon crossbow + Ruby bolts (e)',
        'Dragon hunter crossbow + Ruby bolts (e)',
      ]);
      const arrows = setupWith({
        equipment: { ...createDefaultSetup(data).equipment, ammo: item('Rune arrow').id },
      });
      expect(fromBank(arrows.player, arrows.encounter, bows)).toEqual([
        'Magic shortbow + Rune arrow',
      ]);
    });

    it('neemt bij een blowpipe zonder losse darts de dart uit je setup', () => {
      const { player, encounter } = setupWith({}); // Adamant dart in de blowpipe
      // Toxic blowpipe en Rune crossbow
      const rows = fromBank(player, encounter, [12926, 9185]);
      expect(rows.sort()).toEqual([
        'Rune crossbow + Ruby bolts (e)',
        'Toxic blowpipe + Adamant dart',
      ]);
      const [pipe] = rankRangedCombos(player, encounter, data.equipment, {
        ownedItemIds: expandOwned([12926], data),
      });
      expect(pipe?.result.dps).toBeCloseTo(6.174, 3);
    });
  });
});
