// Overgenomen uit weirdgloop/osrs-dps-calc@69eb3b4 (GPL-3.0): src/state/PlayerStore.ts (selectie)
// Niet met de hand wijzigen: werk bij met `npm run vendor-engine`.
import type { Player, PlayerEquipment, PlayerSkills } from '../types/Player';

type PlayerBuffs = Player['buffs'];
import { EquipmentCategory } from '../enums/EquipmentCategory';
import { getDefaultCombatStyle } from './utils';

export const createSkills = (level: number): PlayerSkills => ({
  atk: level,
  def: level,
  hp: level,
  magic: level,
  prayer: level,
  ranged: level,
  str: level,
  mining: level,
  herblore: level,
  farming: level,
});

export const createEquipment = (): PlayerEquipment => ({
  head: null,
  cape: null,
  neck: null,
  ammo: null,
  weapon: null,
  body: null,
  shield: null,
  legs: null,
  hands: null,
  feet: null,
  ring: null,
});

export const createBuffs = (): PlayerBuffs => ({
  potions: [],
  onSlayerTask: true,
  inWilderness: false,
  kandarinDiary: true,
  chargeSpell: false,
  markOfDarknessSpell: false,
  forinthrySurge: false,
  soulreaperStacks: 5,
  baAttackerLevel: 0,
  chinchompaDistance: 4, // 4 tiles is the optimal range for "medium fuse" (rapid), which is the default selected stance
  usingSunfireRunes: false,
  fragmentOfWind: false,
  fragmentOfWater: false,
  fragmentOfEarth: false,
  fragmentOfFire: false,
});

/** Lege speler met dezelfde standaardwaarden als PlayerStore (zonder MobX). */
export const createEmptyPlayer = (name = 'Loadout 1'): Player => ({
  uuid: name,
  name,
  style: getDefaultCombatStyle(EquipmentCategory.NONE),
  skills: createSkills(99),
  boosts: createSkills(0),
  equipment: createEquipment(),
  attackSpeed: 4,
  prayers: [],
  buffs: createBuffs(),
  spell: null,
  bonuses: { str: 0, ranged_str: 0, magic_str: 0, prayer: 0 },
  offensive: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
  defensive: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },
});
