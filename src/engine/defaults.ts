import { combatStylesFor } from './calculate';
import type { DefenceReductions, Encounter, Monster, Player, Skills } from './types';
import { EQUIPMENT_SLOTS } from './types';
import { createBuffs } from './wiki/shims/PlayerStore';

export const createSkills = (level: number): Skills => ({
  atk: level,
  str: level,
  def: level,
  ranged: level,
  magic: level,
  hp: level,
  prayer: level,
  mining: level,
  herblore: level,
  farming: level,
});

/** Speler met de standaardwaarden van de wiki-calculator: alles 99, geen gear, geen boosts. */
export function createDefaultPlayer(): Player {
  const [style] = combatStylesFor(null);
  if (!style) throw new Error('De rekenkern kent geen aanvalsstijl voor "geen wapen"');
  const { potions, ...buffs } = createBuffs();
  return {
    skills: createSkills(99),
    boostOverrides: {},
    potions: [],
    prayers: [],
    style,
    equipment: Object.fromEntries(
      EQUIPMENT_SLOTS.map((slot) => [slot, null]),
    ) as Player['equipment'],
    blowpipeDartId: null,
    spell: null,
    buffs,
  };
}

export const NO_DEFENCE_REDUCTIONS: Readonly<DefenceReductions> = {
  dwh: 0,
  elderMaul: 0,
  bgs: 0,
  arclight: 0,
  emberlight: 0,
  tonalztic: 0,
  seercull: 0,
  ayak: 0,
  accursed: false,
  vulnerability: false,
};

/** Gevecht met de standaardinstellingen van de wiki-calculator (solo, raid level 0, volle HP). */
export const createEncounter = (monster: Monster): Encounter => ({
  monster,
  partySize: 1,
  toa: { raidLevel: 0, pathLevel: 0 },
  cox: {
    challengeMode: false,
    partyMaxCombatLevel: 126,
    partySumMiningLevel: 99,
    partyMaxHpLevel: 99,
  },
  currentHp: null,
  phase: null,
  defenceReductions: { ...NO_DEFENCE_REDUCTIONS },
});
