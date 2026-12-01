import { describe, expect, it } from 'vitest';
import { calculate, hasToaPathLevel, monsterPhases, raidOf } from '../../src/engine';
import { buildEncounter, buildPlayer, monsters } from './build';
import { referenceCalc } from './reference';
import type { GoldenScenario } from './scenarios';

/*
 * Vergelijking over alle monsters in de data: voor elk monster (elke versie) rekenen we een setup
 * door via onze API én via de referentieroute van de wiki-calculator. Max hit, accuracy en DPS
 * moeten exact gelijk zijn. De setups wisselen per monster, zodat melee, ranged, magic en de
 * belangrijkste wapeneffecten allemaal tegen veel verschillende monsters langskomen.
 */

const MELEE_GEAR = {
  head: ['Torva full helm', 'Restored'],
  cape: ['Infernal cape', 'Normal'],
  neck: 'Amulet of torture',
  body: ['Torva platebody', 'Restored'],
  legs: ['Torva platelegs', 'Restored'],
  hands: 'Ferocious gloves',
  feet: 'Primordial boots',
  ring: 'Ultor ring',
} as const;

const RANGED_GEAR = {
  head: 'Masori mask (f)',
  cape: ["Ava's assembler", 'Normal'],
  neck: 'Necklace of anguish',
  body: 'Masori body (f)',
  legs: 'Masori chaps (f)',
  hands: 'Zaryte vambraces',
  feet: 'Pegasian boots',
  ring: 'Venator ring',
} as const;

const MAGIC_GEAR = {
  head: 'Ancestral hat',
  neck: 'Occult necklace',
  body: 'Ancestral robe top',
  legs: 'Ancestral robe bottom',
  feet: 'Eternal boots',
  ring: 'Magus ring',
} as const;

type Loadout = Omit<GoldenScenario, 'name' | 'monster'>;

const LOADOUTS: [string, Loadout][] = [
  [
    'Abyssal whip',
    {
      stance: 'Controlled',
      styleName: 'Lash',
      prayers: ['piety'],
      potions: ['super_combat'],
      equipment: { ...MELEE_GEAR, weapon: 'Abyssal whip', shield: ['Avernic defender', 'Normal'] },
    },
  ],
  [
    'Scythe of Vitur',
    {
      stance: 'Aggressive',
      styleName: 'Chop',
      prayers: ['piety'],
      potions: ['super_combat'],
      equipment: { ...MELEE_GEAR, weapon: ['Scythe of Vitur', 'Charged'] },
    },
  ],
  [
    "Osmumten's fang",
    {
      stance: 'Aggressive',
      styleName: 'Lunge',
      prayers: ['piety'],
      potions: ['super_combat'],
      equipment: {
        ...MELEE_GEAR,
        weapon: "Osmumten's fang",
        shield: ['Avernic defender', 'Normal'],
      },
    },
  ],
  [
    'Dragon warhammer',
    {
      stance: 'Accurate',
      styleName: 'Pound',
      prayers: ['piety'],
      potions: ['super_combat'],
      equipment: {
        ...MELEE_GEAR,
        weapon: 'Dragon warhammer',
        shield: ['Avernic defender', 'Normal'],
      },
    },
  ],
  [
    'Arclight + slayer helm op taak',
    {
      stance: 'Aggressive',
      styleName: 'Slash',
      buffs: { onSlayerTask: true },
      equipment: {
        ...MELEE_GEAR,
        head: 'Slayer helmet (i)',
        weapon: ['Arclight', 'Charged'],
        shield: ['Avernic defender', 'Normal'],
      },
    },
  ],
  [
    'Twisted bow',
    {
      stance: 'Rapid',
      prayers: ['rigour'],
      potions: ['ranging'],
      equipment: { ...RANGED_GEAR, weapon: 'Twisted bow', ammo: ['Dragon arrow', 'Unpoisoned'] },
    },
  ],
  [
    'Toxic blowpipe',
    {
      stance: 'Rapid',
      prayers: ['rigour'],
      equipment: { ...RANGED_GEAR, weapon: ['Toxic blowpipe', 'Charged'] },
      dart: ['Dragon dart', 'Unpoisoned'],
    },
  ],
  [
    'Dragon hunter crossbow + ruby dragon bolts (e)',
    {
      stance: 'Rapid',
      prayers: ['rigour'],
      buffs: { kandarinDiary: true },
      equipment: {
        ...RANGED_GEAR,
        weapon: 'Dragon hunter crossbow',
        ammo: 'Ruby dragon bolts (e)',
        shield: 'Twisted buckler',
      },
    },
  ],
  [
    'Rune crossbow + salve amulet(ei)',
    {
      stance: 'Rapid',
      equipment: {
        ...RANGED_GEAR,
        neck: 'Salve amulet(ei)',
        weapon: 'Rune crossbow',
        ammo: 'Diamond bolts (e)',
      },
    },
  ],
  [
    'Sanguinesti staff',
    {
      stance: 'Accurate',
      styleName: 'Accurate',
      prayers: ['augury'],
      potions: ['super_magic'],
      equipment: { ...MAGIC_GEAR, weapon: ['Sanguinesti staff', 'Charged'] },
    },
  ],
  [
    "Tumeken's shadow",
    {
      stance: 'Accurate',
      styleName: 'Accurate',
      prayers: ['augury'],
      equipment: { ...MAGIC_GEAR, weapon: ["Tumeken's shadow", 'Charged'] },
    },
  ],
  [
    'Kodai wand + Ice Barrage',
    {
      stance: 'Autocast',
      styleName: 'Spell',
      spell: 'Ice Barrage',
      prayers: ['augury'],
      equipment: { ...MAGIC_GEAR, weapon: 'Kodai wand' },
    },
  ],
];

/** Raid-instellingen zoals een speler ze zou kiezen: ToA 300, CoX met drie spelers. */
function scenarioFor(index: number): GoldenScenario {
  const monster = monsters[index]!;
  const [label, loadout] = LOADOUTS[index % LOADOUTS.length]!;
  const raid = raidOf(monster);
  const phase = monsterPhases(monster)[0];
  return {
    ...loadout,
    name: `${monster.name}${monster.version ? ` (${monster.version})` : ''} [${monster.id}] — ${label}`,
    monster: monster.version ? [monster.name, monster.version] : monster.name,
    ...(raid === 'toa'
      ? { toa: { raidLevel: 300, pathLevel: hasToaPathLevel(monster) ? 2 : 0 } }
      : {}),
    ...(raid === 'cox' ? { partySize: 3 } : {}),
    ...(phase ? { phase } : {}),
  };
}

describe('alle monsters: onze berekening is gelijk aan de referentie van de wiki', () => {
  it(`rekent ${monsters.length} monsters exact zoals de wiki`, { timeout: 120_000 }, () => {
    const verschillen: string[] = [];
    for (let i = 0; i < monsters.length; i++) {
      const scenario = scenarioFor(i);
      const ours = calculate(buildPlayer(scenario), buildEncounter(scenario), {
        killTime: false,
        steps: false,
        special: false,
      });
      const { result, calc } = referenceCalc(scenario);
      const want = {
        maxHit: Math.min(calc.getMinAndMax()[1], result.maxHit),
        maxHitWithEffects: result.maxHit,
        accuracy: calc.getDisplayHitChance(),
        dps: result.dps,
      };
      const same =
        ours.maxHit === want.maxHit &&
        ours.maxHitWithEffects === want.maxHitWithEffects &&
        Math.abs(ours.accuracy - want.accuracy) < 1e-12 &&
        Math.abs(ours.dps - want.dps) < 1e-12;
      if (!same) {
        verschillen.push(
          `${scenario.name}: ons ${ours.maxHit}/${ours.accuracy.toFixed(4)}/${ours.dps.toFixed(4)}, wiki ${want.maxHit}/${want.accuracy.toFixed(4)}/${want.dps.toFixed(4)}`,
        );
      }
    }
    expect(verschillen.slice(0, 20)).toEqual([]);
  });
});
