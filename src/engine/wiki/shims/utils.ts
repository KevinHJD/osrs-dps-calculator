// Overgenomen uit weirdgloop/osrs-dps-calc@69eb3b4 (GPL-3.0): src/utils.ts (selectie)
// Niet met de hand wijzigen: werk bij met `npm run vendor-engine`.
import { PlayerSkills } from '../types/Player';
type StaticImageData = string;
const Ancient = 'Ancient brew.png';
const Attack = 'Attack.png';
const Forgotten = 'Forgotten brew.png';
const Imbued = 'Imbued heart.png';
const Magic = 'Magic.png';
const Overload = 'Overload.png';
const Ranging = 'Ranging.png';
const Saturated = 'Saturated heart.png';
const Salts = 'Smelling salts.png';
const Strength = 'Strength.png';
const SuperAttack = 'Super attack.png';
const SuperStrength = 'Super strength.png';
const SuperRanging = 'Super ranging.png';
const SuperCombat = 'Super combat.png';
const SuperMagic = 'Super magic.png';
const Defence = 'Defence.png';
const SuperDefence = 'Super defence.png';
const Moonlight = 'Moonlight.png';
const RubyHarvest = 'Ruby Harvest.png';
const BlackWarlock = 'Black Warlock.png';
const SapphireGlacialis = 'Sapphire Glacialis.png';
import Potion from '../enums/Potion';
import { EquipmentCategory } from '../enums/EquipmentCategory';
import { PlayerCombatStyle } from '../types/PlayerCombatStyle';
import type { PartialDeep } from 'type-fest';
import merge from 'lodash.mergewith';

export enum FeatureStatus {
  /**
   * The feature is fully implemented and is expected to give accurate and comprehensive results.
   */
  IMPLEMENTED,

  /**
   * The feature is partially but not wholly implemented, and may or may not be accurate.
   * Example: a special attack that has an increased max hit, and applies damage over time, where only the increased max hit is implemented.
   */
  PARTIALLY_IMPLEMENTED,

  /**
   * The feature is known to exist, but has not been implemented.
   * Example: A new weapon has been implemented with a unique effect and is selectable in the UI, but it is not yet implemented in the calculator. */
  UNIMPLEMENTED,

  /**
   * The feature does not apply to the given conditions.
   * Example: Querying whether the special attack of a weapon has been implemented, but the weapon does not have a special attack.
   */
  NOT_APPLICABLE,
}

export function isDefined<T>(id: T | undefined | null): id is T {
  return !!id;
}

export const calculateCombatLevel = (s: PlayerSkills) => {
  const baseLevel = 0.25 * (s.def + s.hp + Math.floor(s.prayer / 2));
  const meleeCbLevel = 0.325 * (s.atk + s.str);
  const magicCbLevel = 0.325 * (Math.floor(s.magic / 2) + s.magic);
  const rangedCbLevel = 0.325 * (Math.floor(s.ranged / 2) + s.ranged);
  const cbType = Math.max(meleeCbLevel, Math.max(magicCbLevel, rangedCbLevel));
  const cbLevelDouble = baseLevel + cbType;

  // Return the combat level
  return Math.floor(cbLevelDouble);
};

export const keys = <T extends object>(o: T): (keyof T)[] => Object.keys(o) as (keyof T)[];

export const typedMerge = <T, E extends PartialDeep<T>>(base: T, updates: E): T => merge({}, base, updates);

export const PotionMap: { [k in Potion]: { name: string, order: number, image: StaticImageData, calculateFn: (skills: PlayerSkills) => Partial<PlayerSkills> } } = {
  [Potion.OVERLOAD_PLUS]: {
    name: 'Overload (+)',
    order: 0,
    image: Overload,
    calculateFn: (skills) => ({
      atk: Math.floor(6 + (skills.atk * 0.16)),
      str: Math.floor(6 + (skills.str * 0.16)),
      def: Math.floor(6 + (skills.def * 0.16)),
      magic: Math.floor(6 + (skills.magic * 0.16)),
      ranged: Math.floor(6 + (skills.ranged * 0.16)),
    }),
  },
  [Potion.SMELLING_SALTS]: {
    name: 'Smelling salts',
    order: 1,
    image: Salts,
    calculateFn: (skills) => ({
      atk: Math.floor(11 + (skills.atk * 0.16)),
      str: Math.floor(11 + (skills.str * 0.16)),
      def: Math.floor(11 + (skills.def * 0.16)),
      magic: Math.floor(11 + (skills.magic * 0.16)),
      ranged: Math.floor(11 + (skills.ranged * 0.16)),
    }),
  },
  [Potion.SUPER_COMBAT]: {
    name: 'Super combat',
    order: 2,
    image: SuperCombat,
    calculateFn: (skills) => ({
      atk: Math.floor(5 + (skills.atk * 0.15)),
      str: Math.floor(5 + (skills.str * 0.15)),
      def: Math.floor(5 + (skills.def * 0.15)),
    }),
  },
  [Potion.RANGING]: {
    name: 'Ranging potion',
    order: 3,
    image: Ranging,
    calculateFn: (skills) => ({
      ranged: Math.floor(4 + (skills.ranged * 0.1)),
    }),
  },
  [Potion.SATURATED_HEART]: {
    name: 'Saturated heart',
    order: 4,
    image: Saturated,
    calculateFn: (skills) => ({
      magic: Math.floor(4 + (skills.magic * 0.1)),
    }),
  },
  [Potion.IMBUED_HEART]: {
    name: 'Imbued heart',
    order: 5,
    image: Imbued,
    calculateFn: (skills) => ({
      magic: Math.floor(1 + (skills.magic * 0.1)),
    }),
  },
  [Potion.FORGOTTEN_BREW]: {
    name: 'Forgotten brew',
    order: 6,
    image: Forgotten,
    calculateFn: (skills) => ({
      magic: Math.floor(3 + (skills.magic * 0.08)),
      atk: Math.floor(-2 - (skills.atk * 0.1)),
      str: Math.floor(-2 - (skills.str * 0.1)),
      def: Math.floor(-2 - (skills.def * 0.1)),
    }),
  },
  [Potion.SUPER_ATTACK]: {
    name: 'Super attack',
    order: 7,
    image: SuperAttack,
    calculateFn: (skills) => ({
      atk: Math.floor(5 + (skills.atk * 0.15)),
    }),
  },
  [Potion.SUPER_STRENGTH]: {
    name: 'Super strength',
    order: 8,
    image: SuperStrength,
    calculateFn: (skills) => ({
      str: Math.floor(5 + (skills.str * 0.15)),
    }),
  },
  [Potion.ANCIENT]: {
    name: 'Ancient brew',
    order: 9,
    image: Ancient,
    calculateFn: (skills) => ({
      magic: Math.floor(2 + (skills.magic * 0.05)),
      atk: Math.floor(-2 - (skills.atk * 0.1)),
      str: Math.floor(-2 - (skills.str * 0.1)),
      def: Math.floor(-2 - (skills.def * 0.1)),
    }),
  },
  [Potion.OVERLOAD]: {
    name: 'Overload',
    order: 10,
    image: Overload,
    calculateFn: (skills) => ({
      atk: Math.floor(5 + (skills.atk * 0.13)),
      str: Math.floor(5 + (skills.str * 0.13)),
      def: Math.floor(5 + (skills.def * 0.13)),
      magic: Math.floor(5 + (skills.magic * 0.13)),
      ranged: Math.floor(5 + (skills.ranged * 0.13)),
    }),
  },
  [Potion.MAGIC]: {
    name: 'Magic potion',
    order: 11,
    image: Magic,
    calculateFn: () => ({
      magic: 4,
    }),
  },
  [Potion.ATTACK]: {
    name: 'Attack potion',
    order: 12,
    image: Attack,
    calculateFn: (skills) => ({
      atk: Math.floor(3 + (skills.atk * 0.1)),
    }),
  },
  [Potion.STRENGTH]: {
    name: 'Strength potion',
    order: 13,
    image: Strength,
    calculateFn: (skills) => ({
      str: Math.floor(3 + (skills.str * 0.1)),
    }),
  },
  [Potion.SUPER_RANGING]: {
    name: 'Super ranging',
    order: 14,
    image: SuperRanging,
    calculateFn: (skills) => ({
      ranged: Math.floor(5 + (skills.ranged * 0.15)),
    }),
  },
  [Potion.SUPER_MAGIC]: {
    name: 'Super magic',
    order: 15,
    image: SuperMagic,
    calculateFn: (skills) => ({
      magic: Math.floor(5 + (skills.magic * 0.15)),
    }),
  },
  [Potion.DEFENCE]: {
    name: 'Defence potion',
    order: 16,
    image: Defence,
    calculateFn: (skills) => ({
      def: Math.floor(3 + (skills.def * 0.1)),
    }),
  },
  [Potion.SUPER_DEFENCE]: {
    name: 'Super defence',
    order: 17,
    image: SuperDefence,
    calculateFn: (skills) => ({
      def: Math.floor(5 + (skills.def * 0.15)),
    }),
  },
  [Potion.RUBY_HARVEST]: {
    name: 'Ruby Harvest',
    order: 18,
    image: RubyHarvest,
    calculateFn: (skills) => ({
      atk: Math.floor(4 + (skills.atk * 0.15)),
    }),
  },
  [Potion.BLACK_WARLOCK]: {
    name: 'Black Warlock',
    order: 19,
    image: BlackWarlock,
    calculateFn: (skills) => ({
      str: Math.floor(4 + (skills.str * 0.15)),
    }),
  },
  [Potion.SAPPHIRE_GLACIALIS]: {
    name: 'Sapphire Glacialis',
    order: 20,
    image: SapphireGlacialis,
    calculateFn: (skills) => ({
      def: Math.floor(4 + (skills.def * 0.15)),
    }),
  },
  [Potion.MOONLIGHT]: {
    name: 'Moonlight potion',
    order: 21,
    image: Moonlight,
    calculateFn: (skills) => {
      let atk; let str; let def;
      if (skills.herblore >= 45) {
        atk = Math.trunc(5 + (skills.atk * 0.15));
      } else if (skills.herblore >= 3) {
        atk = Math.trunc(3 + (skills.atk * 0.10));
      }
      if (skills.herblore >= 55) {
        str = Math.trunc(5 + (skills.str * 0.15));
      } else if (skills.herblore >= 12) {
        str = Math.trunc(3 + (skills.str * 0.10));
      }
      if (skills.herblore >= 70) {
        def = Math.trunc(7 + (skills.def * 0.20));
      } else if (skills.herblore >= 66) {
        def = Math.trunc(5 + (skills.def * 0.15));
      } else if (skills.herblore >= 30) {
        def = Math.trunc(3 + (skills.def * 0.10));
      }
      return { atk, str, def };
    },
  },
};

export const getCombatStylesForCategory = (style: EquipmentCategory): PlayerCombatStyle[] => {
  let ret: PlayerCombatStyle[] = [];
  switch (style) {
    case EquipmentCategory.TWO_HANDED_SWORD:
      ret = [
        { name: 'Chop', type: 'slash', stance: 'Accurate' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Smash', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.BANNER:
      ret = [
        { name: 'Lunge', type: 'stab', stance: 'Accurate' },
        { name: 'Swipe', type: 'slash', stance: 'Aggressive' },
        { name: 'Pound', type: 'crush', stance: 'Controlled' },
        { name: 'Block', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.BLADED_STAFF:
      ret = [
        { name: 'Jab', type: 'stab', stance: 'Accurate' },
        { name: 'Swipe', type: 'slash', stance: 'Aggressive' },
        { name: 'Fend', type: 'crush', stance: 'Defensive' },
        { name: 'Spell', type: 'magic', stance: 'Defensive Autocast' },
        { name: 'Spell', type: 'magic', stance: 'Autocast' },
      ];
      break;
    case EquipmentCategory.BLASTER:
      // TODO?
      return [];
    case EquipmentCategory.BOW:
    case EquipmentCategory.CROSSBOW:
    case EquipmentCategory.THROWN:
      ret = [
        { name: 'Accurate', type: 'ranged', stance: 'Accurate' },
        { name: 'Rapid', type: 'ranged', stance: 'Rapid' },
        { name: 'Longrange', type: 'ranged', stance: 'Longrange' },
      ];
      break;
    case EquipmentCategory.GUN:
      ret = [
        // {name: 'Aim and Fire', type: '', stance: ''},
        { name: 'Kick', type: 'crush', stance: 'Aggressive' },
      ];
      break;
    case EquipmentCategory.BULWARK:
      ret = [
        { name: 'Pummel', type: 'crush', stance: 'Accurate' },
        { name: 'Block', type: null, stance: null },
      ];
      break;
    case EquipmentCategory.MULTI_MELEE:
      ret = [
        { name: 'Poke', type: 'stab', stance: 'Accurate' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Pound', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.PARTISAN:
      ret = [
        { name: 'Stab', type: 'stab', stance: 'Accurate' },
        { name: 'Lunge', type: 'stab', stance: 'Aggressive' },
        { name: 'Pound', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.PICKAXE:
      ret = [
        { name: 'Spike', type: 'stab', stance: 'Accurate' },
        { name: 'Impale', type: 'stab', stance: 'Aggressive' },
        { name: 'Smash', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.POLEARM:
      ret = [
        { name: 'Jab', type: 'stab', stance: 'Controlled' },
        { name: 'Swipe', type: 'slash', stance: 'Aggressive' },
        { name: 'Fend', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.POWERED_BOOK:
    case EquipmentCategory.POWERED_STAFF:
    case EquipmentCategory.POWERED_WAND:
      ret = [
        { name: 'Accurate', type: 'magic', stance: 'Accurate' },
        {
          name: 'Accurate2', displayNameOverride: 'Accurate', type: 'magic', stance: 'Accurate',
        },
        { name: 'Longrange', type: 'magic', stance: 'Longrange' },
      ];
      break;
    case EquipmentCategory.SALAMANDER:
      ret = [
        { name: 'Scorch', type: 'slash', stance: 'Aggressive' },
        { name: 'Flare', type: 'ranged', stance: 'Rapid' },
        { name: 'Blaze', type: 'magic', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.CHINCHOMPA:
      ret = [
        { name: 'Short fuse', type: 'ranged', stance: 'Accurate' },
        { name: 'Medium fuse', type: 'ranged', stance: 'Rapid' },
        { name: 'Long fuse', type: 'ranged', stance: 'Longrange' },
      ];
      break;
    case EquipmentCategory.CLAW:
      ret = [
        { name: 'Chop', type: 'slash', stance: 'Accurate' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Lunge', type: 'stab', stance: 'Controlled' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.BLUDGEON:
      ret = [
        { name: 'Pound', type: 'crush', stance: 'Aggressive' },
        { name: 'Pummel', type: 'crush', stance: 'Aggressive' },
        { name: 'Smash', type: 'crush', stance: 'Aggressive' },
      ];
      break;
    case EquipmentCategory.BLUNT:
      ret = [
        { name: 'Pound', type: 'crush', stance: 'Accurate' },
        { name: 'Pummel', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'crush', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.POLESTAFF:
      ret = [
        { name: 'Bash', type: 'crush', stance: 'Accurate' },
        { name: 'Pound', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'crush', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.SPIKED:
      ret = [
        { name: 'Pound', type: 'crush', stance: 'Accurate' },
        { name: 'Pummel', type: 'crush', stance: 'Aggressive' },
        { name: 'Spike', type: 'stab', stance: 'Controlled' },
        { name: 'Block', type: 'crush', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.STAFF:
      ret = [
        { name: 'Bash', type: 'crush', stance: 'Accurate' },
        { name: 'Pound', type: 'crush', stance: 'Aggressive' },
        { name: 'Focus', type: 'crush', stance: 'Defensive' },
        { name: 'Spell', type: 'magic', stance: 'Defensive Autocast' },
        { name: 'Spell', type: 'magic', stance: 'Autocast' },
      ];
      break;
    case EquipmentCategory.AXE:
      ret = [
        { name: 'Chop', type: 'slash', stance: 'Accurate' },
        { name: 'Hack', type: 'slash', stance: 'Aggressive' },
        { name: 'Smash', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.NONE:
    case EquipmentCategory.UNARMED:
      ret = [
        { name: 'Punch', type: 'crush', stance: 'Accurate' },
        { name: 'Kick', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'crush', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.SCYTHE:
      ret = [
        { name: 'Reap', type: 'slash', stance: 'Accurate' },
        { name: 'Chop', type: 'slash', stance: 'Aggressive' },
        { name: 'Jab', type: 'crush', stance: 'Aggressive' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.SLASH_SWORD:
      ret = [
        { name: 'Chop', type: 'slash', stance: 'Accurate' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Lunge', type: 'stab', stance: 'Controlled' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.SPEAR:
      ret = [
        { name: 'Lunge', type: 'stab', stance: 'Controlled' },
        { name: 'Swipe', type: 'slash', stance: 'Controlled' },
        { name: 'Pound', type: 'crush', stance: 'Controlled' },
        { name: 'Block', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.STAB_SWORD:
      ret = [
        { name: 'Stab', type: 'stab', stance: 'Accurate' },
        { name: 'Lunge', type: 'stab', stance: 'Aggressive' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Block', type: 'stab', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.WHIP:
      ret = [
        { name: 'Flick', type: 'slash', stance: 'Accurate' },
        { name: 'Lash', type: 'slash', stance: 'Controlled' },
        { name: 'Deflect', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.FLAIL:
      ret = [
        { name: 'Chop', type: 'slash', stance: 'Accurate' },
        { name: 'Slash', type: 'slash', stance: 'Aggressive' },
        { name: 'Block', type: 'slash', stance: 'Defensive' },
      ];
      break;
    case EquipmentCategory.CHAIN_MACE:
      ret = [
        {
          name: 'Thrust-Acc', displayNameOverride: 'Thrust', type: 'crush', stance: 'Accurate',
        },
        {
          name: 'Thrust-Agg', displayNameOverride: 'Thrust', type: 'crush', stance: 'Aggressive',
        },
        { name: 'Smash', type: 'crush', stance: 'Aggressive' },
      ];
      break;
    default:
      ret = [];
      break;
  }

  // Add a psuedo combat style here for manual casting
  ret.push(
    { name: 'Spell', type: 'magic', stance: 'Manual Cast' },
  );
  return ret;
};

export const getDefaultCombatStyle = (category: EquipmentCategory): PlayerCombatStyle => {
  const styles = getCombatStylesForCategory(category);

  // Default to rapid or aggressive if available, or the first available style if not
  return styles.find((s) => s.stance === 'Rapid')
    ?? styles.find((s) => s.stance === 'Aggressive')
    ?? styles[0];
};
