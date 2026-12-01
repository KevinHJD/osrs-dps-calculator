import { describe, expect, it } from 'vitest';
import { expandOwned } from '../../src/data/bankImport';
import {
  calculate,
  combatStylesFor,
  combinedRequirements,
  rankCombos,
  rankRangedCombos,
  weaponUsesAmmo,
  type Encounter,
  type Player,
  type RankingStyle,
} from '../../src/engine';
import { canonicalItemId } from '../../src/engine/adapter';
import { candidates, defaultSpells } from '../../src/engine/ranking';
import { getCanonicalItemId } from '../../src/engine/wiki/lib/Equipment';
import {
  createDefaultSetup,
  findItemByName,
  resolveEncounter,
  resolvePlayer,
  type Setup,
} from '../../src/state/setup';
import { readGameData } from '../helpers/gameData';
import { buildEncounter, buildPlayer, equipment, spells } from './build';
import { SCENARIOS, WEBSITE_ANCHORS } from './scenarios';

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

  it('kiest bij Barrows-items de onbeschadigde versie, nooit de kapotte (0)', () => {
    // Versie 0 komt alleen bij Barrows-items voor; anders klopt versionRank niet meer.
    const barrows = /^(Echo )?(ahrim|dharok|guthan|karil|torag|verac)'s /i;
    const zero = equipment.filter((item) => item.version === '0');
    expect(zero.length).toBeGreaterThan(0);
    expect(zero.filter((item) => !barrows.test(item.name))).toEqual([]);

    const usable = candidates(equipment, {});
    expect(usable.filter((item) => item.version === '0')).toEqual([]);
    const chosen = (name: string) => usable.find((item) => item.name === name);
    expect(chosen("Karil's crossbow")).toMatchObject({ id: 4734, version: 'Undamaged' });
    expect(chosen("Torag's hammers")).toMatchObject({ id: 4747, version: 'Undamaged' });
    expect(chosen("Dharok's helm")).toMatchObject({ id: 4716, version: 'Undamaged' });
  });

  it('geeft varianten zonder eigen level-eisen de eisen van het basisitem', () => {
    const { requirements } = readGameData();
    // Torag's hammers (0), Dragon claws (or), Black d'hide body (g), Bandos tassets (or). Het
    // sync-script schrijft die eis al zelf op (inheritRequirements); zonder eigen regel valt de app
    // terug op het basisitem (canonicalItemId).
    for (const [variant, base] of [
      [4962, 4747],
      [26708, 13652],
      [12381, 2503],
      [26719, 11834],
    ] as const) {
      const expected = combinedRequirements([base], requirements);
      expect(expected.length).toBeGreaterThan(0);
      // Dezelfde eisen; de volgorde kan verschillen (de Skill Guide noemt Strength eerst).
      const sorted = (list: { skill: string; level: number }[]) =>
        [...list].sort((a, b) => a.skill.localeCompare(b.skill));
      expect(sorted(combinedRequirements([variant], requirements)), String(variant)).toEqual(
        sorted(expected),
      );
      const withoutOwn = Object.fromEntries(
        Object.entries(requirements).filter(([id]) => id !== String(variant)),
      );
      expect(combinedRequirements([variant], withoutOwn), String(variant)).toEqual(expected);
    }
    // Ook in de ranglijst, bijvoorbeeld voor Dragon claws (or) uit je bank.
    const [claws] = rankCombos(player, encounter, equipment, {
      style: 'melee',
      ownedItemIds: new Set([26708]),
      requirements,
    });
    expect(claws?.requirements).toEqual([{ skill: 'atk', level: 60 }]);
  });

  it('zoekt het basisitem net als de wiki op', () => {
    for (const item of equipment) {
      expect(canonicalItemId(item.id), item.name).toBe(getCanonicalItemId(item.id));
    }
  });
});

// Een volledige melee- of magic-ranglijst is duizenden berekeningen: ruim de tijd, ook op een drukke
// machine.
describe('ranglijst voor melee en magic', { timeout: 30_000 }, () => {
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

  it('magic: powered staves altijd, gewone staves zonder gekozen spell met de sterkste standaard-spells', () => {
    const without = rankCombos(base, encounter, equipment, { style: 'magic' });
    expect(without.some((r) => r.weapon.name === 'Sanguinesti staff')).toBe(true);
    const autocast = without.filter((r) => r.style.stance === 'Autocast');
    expect(autocast.length).toBeGreaterThan(0);
    // Met 99 Magic: per element de surge-spell.
    const defaults = defaultSpells(base.skills.magic).map((s) => s.name);
    expect(defaults).toEqual(['Wind Surge', 'Water Surge', 'Earth Surge', 'Fire Surge']);
    for (const row of autocast) expect(defaults).toContain(row.spell?.name);
    // Powered staves hebben een ingebouwde spell, dus geen gekozen spell in de regel.
    expect(without.find((r) => r.weapon.name === 'Sanguinesti staff')!.spell).toBeNull();
  });

  it('magic: met een gekozen spell rekent autocast alleen met die spell', () => {
    const fireSurge = spells.find((s) => s.name === 'Fire Surge')!;
    const withSpell = rankCombos({ ...base, spell: fireSurge }, encounter, equipment, {
      style: 'magic',
    });
    const autocast = withSpell.filter((r) => r.style.stance === 'Autocast');
    expect(autocast.length).toBeGreaterThan(0);
    for (const row of autocast) expect(row.spell?.name).toBe('Fire Surge');
  });

  it('magic: standaard-spells passen bij het Magic-level', () => {
    expect(defaultSpells(1).map((s) => s.name)).toEqual(['Wind Strike']);
    expect(defaultSpells(60).map((s) => s.name)).toEqual([
      'Wind Blast',
      'Water Blast',
      'Earth Blast',
      'Fire Blast',
    ]);
    // Op 90: Fire Surge nog niet, dus Fire Wave.
    expect(defaultSpells(90).map((s) => s.name)).toEqual([
      'Wind Surge',
      'Water Surge',
      'Earth Surge',
      'Fire Wave',
    ]);
  });

  it('magic: zonder zwakte bij gelijke DPS de goedkoopste spell (wind)', () => {
    const rows = rankCombos(base, encounter, equipment, { style: 'magic' });
    const staff = rows.find((r) => r.weapon.name === 'Mystic air staff')!;
    expect(staff.spell?.name).toBe('Wind Surge');
  });

  it('magic: tegen een monster dat zwak is tegen vuur wint fire', () => {
    const vorkath = SCENARIOS.find((s) => s.name.includes('Vorkath'))!;
    const rows = rankCombos(base, buildEncounter(vorkath), equipment, { style: 'magic' });
    const staff = rows.find((r) => r.weapon.name === 'Mystic air staff')!;
    expect(staff.spell?.name).toBe('Fire Surge');
  });
});

describe('gelijke DPS', () => {
  it('zet het gewone item vóór een variant met dezelfde stats (dragon vs dragon fire arrows)', () => {
    const scenario = SCENARIOS.find((s) => s.name.startsWith('Twisted bow, max ranged, Vorkath'))!;
    const rows = rankCombos(buildPlayer(scenario), buildEncounter(scenario), equipment, {
      style: 'ranged',
    });
    const index = (ammo: string) =>
      rows.findIndex((row) => row.weapon.name === 'Twisted bow' && row.ammo?.name === ammo);
    const dragon = index('Dragon arrow');
    const fire = index('Dragon fire arrow');
    expect(dragon).toBeGreaterThanOrEqual(0);
    expect(fire).toBeGreaterThanOrEqual(0);
    expect(rows[dragon]!.result.dps).toBeCloseTo(rows[fire]!.result.dps, 12);
    expect(dragon).toBeLessThan(fire);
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
