import { describe, expect, it } from 'vitest';
import {
  calculate,
  NO_DEFENCE_REDUCTIONS,
  optimizeGear,
  prayerInfo,
  rankCombos,
  upgradeAdvice,
  type Encounter,
  type EquipmentPiece,
  type Player,
  type RankingRow,
  type RankingStyle,
} from '../../src/engine';
import { byDpsThenOriginal, rankingAttempts, type RankOptions } from '../../src/engine/ranking';
import {
  createDefaultSetup,
  findItemByName,
  resolveEncounter,
  resolvePlayer,
  type Setup,
} from '../../src/state/setup';
import { readGameData } from '../helpers/gameData';

/*
 * De ranglijst, de beste setup en het upgrade-advies rekenen met een snellere route (het monster en
 * de bonussen per uitrusting één keer opgebouwd, en de volledige uitkomst alleen voor de beste stijl
 * per wapen). Die moet precies hetzelfde geven als bij elke poging gewoon calculate().
 */

const data = readGameData();
const restricted = new Set(Object.keys(data.restricted).map(Number));
const item = (name: string): EquipmentPiece => {
  const found = findItemByName(data, name);
  if (!found) throw new Error(`${name} niet gevonden`);
  return found;
};
const STYLES: RankingStyle[] = ['ranged', 'melee', 'magic'];
const NO_STEPS = { killTime: false, steps: false, special: false } as const;

/**
 * De ranglijst zoals vroeger: bij elke poging de volledige berekening met calculate(). Met dezelfde
 * regels voor gelijke DPS als de ranglijst: de eerste poging blijft staan, en bij het sorteren gaat
 * het gewone item voor.
 */
function plainRanking(
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: RankOptions,
): RankingRow[] {
  const best = new Map<string, RankingRow>();
  for (const attempt of rankingAttempts(base, items, options)) {
    const result = calculate(attempt.player, encounter, NO_STEPS);
    if (result.dps <= 0) continue;
    const key = `${attempt.weapon.id}|${attempt.ammo?.id ?? ''}`;
    const current = best.get(key);
    if (current && current.result.dps >= result.dps - 1e-9) continue;
    const { weapon, ammo, style, player } = attempt;
    const spell = style.type === 'magic' ? player.spell : null;
    best.set(key, { weapon, ammo, style, spell, result, requirements: [] });
  }
  return [...best.values()].sort(byDpsThenOriginal);
}

/** Wat de ranglijst in de app toont: wapen, ammo, stijl, DPS, max hit, accuracy en XP. */
const shown = (rows: RankingRow[]) =>
  rows.map((row) => ({
    weapon: row.weapon.id,
    ammo: row.ammo?.id ?? null,
    style: `${row.style.name} (${row.style.stance})`,
    spell: row.spell?.name ?? null,
    dps: row.result.dps,
    maxHit: row.result.maxHit,
    accuracy: row.result.accuracy,
    xp: row.result.xpPerHour,
  }));

interface Scenario {
  name: string;
  player: Player;
  encounter: Encounter;
  /** Alle items (zoals de app), of een vaste steekproef om de test vlot te houden. */
  items: readonly EquipmentPiece[];
}

const setupWith = (change: Partial<Setup>) => {
  const setup = { ...createDefaultSetup(data), ...change };
  return { player: resolvePlayer(setup, data), encounter: resolveEncounter(setup, data) };
};
const gear = (names: Partial<Record<keyof Setup['equipment'], string>>) =>
  Object.fromEntries(Object.entries(names).map(([slot, name]) => [slot, item(name!).id]));

/** Elk vijfde item (op id) plus items met een eigen regel voor de bonussen of de rekenkern. */
const SPECIAL = new Set([
  "Tumeken's shadow",
  'Keris partisan of amascut',
  "Dinh's bulwark",
  'Toxic blowpipe',
  'Twisted bow',
  'Dragon hunter crossbow',
  'Eclipse atlatl',
  'Red chinchompa',
  'Tecu salamander',
  'Irit tar',
  'Ancient sceptre',
  'Harmonised Nightmare staff',
  'Dragon arrow',
  'Dragon bolts',
  'Ruby dragon bolts (e)',
  'Dragon dart',
  'Abyssal whip',
  'Scythe of vitur',
  "Osmumten's fang",
]);
const sample = data.equipment.filter(
  (candidate) => candidate.id % 5 === 0 || SPECIAL.has(candidate.name),
);
const usable = data.equipment.filter((candidate) => !restricted.has(candidate.id));

const crab = setupWith({});
const whip = setupWith({
  monster: { name: 'Abyssal demon', version: 'Standard' },
  styleName: 'Lash',
  stance: 'Controlled',
  equipment: { ...createDefaultSetup(data).equipment, weapon: item('Abyssal whip').id },
});
const fireSurge = data.spells.find((spell) => spell.name === 'Fire Surge')!;
// ToA met path level, Dizana's quiver, Virtus en een spell uit Ancient Magicks.
const toa = setupWith({
  monster: { name: 'Zebak', version: 'Normal' },
  toa: { raidLevel: 300, pathLevel: 2 },
  potion: null,
  prayer: 'augury',
  equipment: gear({
    head: 'Virtus mask',
    body: 'Virtus robe top',
    legs: 'Virtus robe bottom',
    cape: "Dizana's quiver",
    neck: 'Amulet of glory',
    ammo: 'Dragon arrow',
    weapon: 'Twisted bow',
  }),
});
const iceBarrage = data.spells.find((spell) => spell.name === 'Ice Barrage')!;
// Fase, huidige HP en defence-verlagingen; void mage.
const titan = setupWith({
  monster: { name: 'Branda the Fire Queen', version: '' },
  phase: 'Out of Melee Range',
  equipment: gear({
    head: 'Void mage helm',
    body: 'Elite void top',
    legs: 'Elite void robe',
    hands: 'Void knight gloves',
    weapon: 'Rune crossbow',
    ammo: 'Ruby bolts (e)',
  }),
});
// CoX in challenge mode met een groep (de klauw deelt ranged- en magic-schade door 3); undead en
// draak (Salve, Dragon hunter crossbow).
const olm = setupWith({
  monster: { name: 'Great Olm', version: 'Right claw (Normal)' },
  partySize: 3,
  coxChallengeMode: true,
});
const vorkath = setupWith({
  monster: { name: 'Vorkath', version: 'Post-quest' },
  equipment: { ...createDefaultSetup(data).equipment, neck: item('Salve amulet(ei)').id },
});

const SCENARIOS: Scenario[] = [
  { name: 'Gemstone Crab, standaardsetup', ...crab, items: usable },
  {
    name: 'Abyssal demon, whip, Fire Surge',
    player: { ...whip.player, spell: fireSurge },
    encounter: whip.encounter,
    items: usable,
  },
  {
    name: 'Zebak (ToA 300, path 2), Virtus, quiver, Ice Barrage',
    player: { ...toa.player, spell: iceBarrage },
    encounter: toa.encounter,
    items: sample,
  },
  {
    name: 'Branda (fase, 2× DWH, 300 HP), void mage',
    player: titan.player,
    encounter: {
      ...titan.encounter,
      currentHp: 300,
      defenceReductions: { ...NO_DEFENCE_REDUCTIONS, dwh: 2 },
    },
    items: sample,
  },
  { name: 'Great Olm, rechterklauw (CoX CM, groep van 3)', ...olm, items: sample },
  { name: 'Vorkath, Salve amulet(ei)', ...vorkath, items: sample },
];

// Volledige ranglijsten op de gewone manier uitrekenen kost tijd: ruim de tijd, ook op een drukke
// machine.
describe('snelle ranglijst geeft hetzelfde als calculate() per poging', { timeout: 60_000 }, () => {
  for (const scenario of SCENARIOS) {
    for (const style of STYLES) {
      it(`${scenario.name}: ${style}`, () => {
        const options = { style, excludeItemIds: restricted };
        const fast = rankCombos(scenario.player, scenario.encounter, scenario.items, options);
        const plain = plainRanking(scenario.player, scenario.encounter, scenario.items, options);
        expect(plain.length).toBeGreaterThan(0);
        expect(shown(fast)).toEqual(shown(plain));
        // Ook de rest van de uitkomst (attack roll, verwachte hit, meldingen …) is gelijk.
        expect(fast.map((row) => row.result)).toEqual(plain.map((row) => row.result));
      });
    }
  }
});

describe('beste setup en upgrade-advies rekenen dezelfde DPS als calculate()', () => {
  const dps = (player: Player, encounter: Encounter) => calculate(player, encounter, NO_STEPS).dps;
  const bank = data.equipment.filter((candidate) =>
    [
      'Rune crossbow',
      'Dragon crossbow',
      'Magic shortbow (i)',
      'Toxic blowpipe',
      'Ruby bolts (e)',
      'Diamond bolts (e)',
      'Rune arrow',
      'Dragon dart',
      'Archer helm',
      "Black d'hide body",
      'Amulet of glory',
      "Ava's accumulator",
      'Barrows gloves',
      'Abyssal whip',
      'Dragon scimitar',
      'Fire battlestaff',
    ].includes(candidate.name),
  );

  for (const scenario of SCENARIOS.slice(0, 2)) {
    for (const style of STYLES) {
      it(`beste setup: ${scenario.name}, ${style}`, () => {
        const result = optimizeGear(scenario.player, scenario.encounter, bank, style);
        expect(result.baseDps).toBe(dps(scenario.player, scenario.encounter));
        expect(result.dps).toBe(dps(result.player, scenario.encounter));
      });
    }

    it(`upgrade-advies: ${scenario.name}`, { timeout: 30_000 }, () => {
      const { player, encounter } = scenario;
      const advice = upgradeAdvice(player, encounter, usable);
      expect(advice.baseDps).toBe(dps(player, encounter));
      expect(advice.slots.length).toBeGreaterThan(0);
      for (const { slot, options } of advice.slots) {
        for (const option of options) {
          const trial =
            option.item.slot === 'weapon'
              ? { ...player, blowpipeDartId: option.item.id }
              : { ...player, equipment: { ...player.equipment, [slot]: option.item } };
          expect(option.dps, `${slot}: ${option.item.name}`).toBe(dps(trial, encounter));
        }
      }
      for (const level of advice.levels) {
        const skills = { ...player.skills, [level.skill]: level.to };
        expect(level.dps).toBe(dps({ ...player, skills }, encounter));
      }
      const kept = player.prayers.filter((id) => !prayerInfo(id).offensive);
      for (const boost of advice.boosts) {
        const trial =
          boost.kind === 'prayer'
            ? { ...player, prayers: [...kept, ...boost.prayers] }
            : { ...player, potions: [boost.potion] };
        expect(boost.dps).toBe(dps(trial, encounter));
      }
    });
  }
});
