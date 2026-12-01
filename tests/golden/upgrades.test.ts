import { describe, expect, it } from 'vitest';
import {
  calculate,
  createDefaultPlayer,
  upgradeAdvice,
  type EquipmentPiece,
  type EquipmentSlot,
  type Player,
} from '../../src/engine';
import { candidates } from '../../src/engine/ranking';
import { readGameData } from '../helpers/gameData';
import { buildEncounter, buildPlayer, equipment } from './build';
import { SCENARIOS, type GoldenScenario } from './scenarios';

const dps = (player: Player, scenario: GoldenScenario): number =>
  calculate(player, buildEncounter(scenario), { killTime: false, steps: false, special: false })
    .dps;

const scenario = (prefix: string): GoldenScenario => {
  const found = SCENARIOS.find((s) => s.name.startsWith(prefix));
  if (!found) throw new Error(`Scenario ${prefix} bestaat niet`);
  return found;
};

/** Het beste item per slot door simpelweg alles uit te proberen (zonder overslaan). */
function bruteForceBest(player: Player, s: GoldenScenario, slot: EquipmentSlot) {
  let best: { item: EquipmentPiece; dps: number } | null = null;
  for (const item of candidates(equipment, {})) {
    if (item.slot !== slot || item.id === player.equipment[slot]?.id) continue;
    const value = dps({ ...player, equipment: { ...player.equipment, [slot]: item } }, s);
    if (!best || value > best.dps) best = { item, dps: value };
  }
  return best;
}

// Alles uitproberen ter controle is duizenden berekeningen: ruim de tijd, ook op een drukke machine.
describe('upgrade-advies', { timeout: 30_000 }, () => {
  // Bewust een zwakke uitrusting, zodat er per slot iets te winnen is.
  const cases: [string, Partial<Record<EquipmentSlot, null>>, EquipmentSlot[]][] = [
    [
      'Abyssal whip (Lash)',
      { head: null, neck: null, body: null, ring: null },
      ['head', 'neck', 'body', 'ring'],
    ],
    [
      'Twisted bow, max ranged, Rigour',
      { head: null, neck: null, hands: null },
      ['head', 'neck', 'hands'],
    ],
    ['Sanguinesti staff', { neck: null, cape: null, ring: null }, ['neck', 'cape', 'ring']],
    ['Salve amulet(ei) + Rune crossbow', { neck: null, head: null }, ['neck', 'head']],
    [
      'Kodai wand + Ice Barrage (autocast)',
      { head: null, body: null, legs: null },
      ['head', 'body', 'legs'],
    ],
  ];

  for (const [prefix, strip, slots] of cases) {
    it(`${prefix}: overslaan verandert het beste item per slot niet`, () => {
      const s = scenario(prefix);
      const base = buildPlayer(s);
      const player: Player = { ...base, equipment: { ...base.equipment, ...strip } };
      const advice = upgradeAdvice(player, buildEncounter(s), equipment);
      expect(advice.baseDps).toBeCloseTo(dps(player, s), 12);
      for (const slot of slots) {
        const brute = bruteForceBest(player, s, slot);
        const found = advice.slots.find((entry) => entry.slot === slot)?.options[0];
        expect(found, `${prefix}: ${slot}`).toBeDefined();
        // Bij gelijke DPS kan een ander item met dezelfde bonussen gekozen zijn.
        expect(found?.dps, `${prefix}: ${slot} (${brute?.item.name})`).toBeCloseTo(
          brute?.dps ?? 0,
          12,
        );
      }
    });
  }

  it('kent de Salve amulet(ei) tegen undead als beste amulet, ondanks lage bonussen', () => {
    const s = scenario('Salve amulet(ei) + Rune crossbow');
    const base = buildPlayer(s);
    const player: Player = { ...base, equipment: { ...base.equipment, neck: null } };
    const advice = upgradeAdvice(player, buildEncounter(s), equipment);
    const neck = advice.slots.find((entry) => entry.slot === 'neck');
    expect(neck?.options[0]?.item.name).toMatch(/^Salve amulet/);
  });

  it('kent Virtus bij Ancient Magicks als beste, ondanks lagere bonussen', () => {
    // De rekenkern herkent Virtus aan een stukje van de naam (includes('Virtus')).
    const s = scenario('Kodai wand + Ice Barrage (autocast)');
    const base = buildPlayer(s);
    // Alleen het wapen, en niet op slayer task (zoals de app standaard; anders wint de Slayer
    // helmet (i) op het hoofd).
    const player: Player = {
      ...base,
      buffs: { ...base.buffs, onSlayerTask: false },
      equipment: { ...createDefaultPlayer().equipment, weapon: base.equipment.weapon },
    };
    // Zoals in de app: zonder items uit minigames en Leagues (zoals V's helm).
    const { restricted } = readGameData();
    const items = equipment.filter((item) => !restricted[String(item.id)]);
    const advice = upgradeAdvice(player, buildEncounter(s), items);
    const best = (slot: EquipmentSlot) =>
      advice.slots.find((entry) => entry.slot === slot)?.options[0]?.item.name;
    expect([best('head'), best('body'), best('legs')]).toEqual([
      'Virtus mask',
      'Virtus robe top',
      'Virtus robe bottom',
    ]);
  });

  it('noemt hogere levels en de winst daarvan', () => {
    const s = scenario('Abyssal whip (Lash)');
    const player: Player = { ...buildPlayer(s), skills: { ...buildPlayer(s).skills, str: 80 } };
    const advice = upgradeAdvice(player, buildEncounter(s), []);
    const strength = advice.levels.filter((level) => level.skill === 'str');
    expect(strength.map((level) => level.to)).toEqual([81, 85, 99]);
    expect(strength.every((level) => level.gain > 0)).toBe(true);
    expect(strength[2]!.gain).toBeGreaterThan(strength[0]!.gain);
    expect(advice.slots).toEqual([]);
  });

  it('stelt een betere prayer en potion voor, met de eisen erbij', () => {
    const s = scenario('Abyssal whip (Lash)');
    const player: Player = { ...buildPlayer(s), prayers: [], potions: [] };
    const advice = upgradeAdvice(player, buildEncounter(s), []);
    const prayer = advice.boosts.find((boost) => boost.kind === 'prayer');
    expect(prayer?.kind === 'prayer' && prayer.prayers).toEqual(['piety']);
    expect(prayer?.requirements).toEqual([
      { skill: 'prayer', level: 70 },
      { skill: 'def', level: 70 },
    ]);
    const potion = advice.boosts.find((boost) => boost.kind === 'potion');
    expect(potion?.kind === 'potion' && potion.potion).toBe('super_combat');
    expect(potion?.requirements).toEqual([{ skill: 'herblore', level: 90 }]);
  });

  it('stelt niets voor wat al actief is', () => {
    const s = scenario('Abyssal whip (Lash)'); // Piety + super combat
    const advice = upgradeAdvice(buildPlayer(s), buildEncounter(s), []);
    expect(advice.boosts).toEqual([]);
  });

  it('zoekt bij een variant van een wapen dezelfde ammo als bij het basisitem', () => {
    const s = scenario('Abyssal whip (Lash)');
    const javelin = equipment.find(
      (i) => i.name === 'Bronze javelin' && i.version === 'Unpoisoned',
    );
    const ammoAdvice = (weaponName: string) => {
      const weapon = equipment.find((i) => i.name === weaponName)!;
      const player: Player = {
        ...buildPlayer(s),
        style: { name: 'Rapid', type: 'ranged', stance: 'Rapid' },
        equipment: { ...buildPlayer(s).equipment, weapon, ammo: javelin ?? null },
      };
      const advice = upgradeAdvice(player, buildEncounter(s), equipment);
      return advice.slots
        .find((entry) => entry.slot === 'ammo')
        ?.options.map((option) => [option.item.name, option.dps]);
    };
    const base = ammoAdvice('Heavy ballista');
    expect(base).toHaveLength(3);
    expect(ammoAdvice('Heavy ballista (or)')).toEqual(base);
  });

  it('gebruikt bij een blowpipe de dart in plaats van het ammo-slot', () => {
    const s = scenario('Elite void + Toxic blowpipe + Amethyst dart');
    const advice = upgradeAdvice(buildPlayer(s), buildEncounter(s), equipment);
    const darts = advice.slots.find((entry) => entry.slot === 'ammo');
    expect(darts?.current?.name).toBe('Amethyst dart');
    expect(darts?.options[0]?.item.name).toMatch(/ dart$/);
  });

  it('noemt de dart in de blowpipe ook als die niet tussen de items staat (je bank)', () => {
    const s = scenario('Elite void + Toxic blowpipe + Amethyst dart');
    const bank = equipment.filter((item) => item.name === 'Dragon dart');
    const advice = upgradeAdvice(buildPlayer(s), buildEncounter(s), bank);
    const darts = advice.slots.find((entry) => entry.slot === 'ammo');
    expect(darts?.current?.name).toBe('Amethyst dart');
    expect(darts?.options.map((option) => option.item.name)).toEqual(['Dragon dart']);
  });
});
