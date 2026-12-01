import { dartFitsBlowpipe, isBlowpipe, isDart } from './blowpipe';
import { prepareEncounter, quickCalculate, weaponUsesAmmo } from './calculate';
import { canonicalItemId, prayerInfo, registeredItem } from './adapter';
import { ENGINE_ITEM_NAMES } from './engineItems.generated';
import { candidates } from './ranking';
import type { Requirement } from './requirements';
import type {
  CombatType,
  Encounter,
  EquipmentPiece,
  EquipmentSlot,
  Player,
  PotionId,
  PrayerId,
  Skills,
} from './types';
import { AmmoApplicability, ammoApplicability } from './wiki/lib/Equipment';

/** Slots waarvoor het advies een ander item zoekt (wapens staan in de ranglijst). */
const GEAR_SLOTS: readonly EquipmentSlot[] = [
  'head',
  'cape',
  'neck',
  'body',
  'legs',
  'hands',
  'feet',
  'ring',
  'shield',
  'ammo',
];

const ENGINE_ITEMS = new Set(ENGINE_ITEM_NAMES);
const EPSILON = 1e-9;

export type UpgradeSkill = 'atk' | 'str' | 'ranged' | 'magic';

export interface ItemUpgrade {
  slot: EquipmentSlot;
  item: EquipmentPiece;
  dps: number;
  /** Extra DPS ten opzichte van nu. */
  gain: number;
}

export interface SlotUpgrades {
  slot: EquipmentSlot;
  current: EquipmentPiece | null;
  /** De beste vervangers, beste eerst. */
  options: ItemUpgrade[];
}

export interface LevelUpgrade {
  skill: UpgradeSkill;
  from: number;
  to: number;
  dps: number;
  gain: number;
}

export type BoostUpgrade = {
  dps: number;
  gain: number;
  /** Levels die je ervoor nodig hebt (Prayer, Defence of Herblore om de potion te maken). */
  requirements: Requirement[];
} & (
  | {
      kind: 'prayer';
      prayers: PrayerId[];
      /** De prayer moet je eerst vrijspelen (quest, scroll of minigame). */
      unlock: boolean;
    }
  | { kind: 'potion'; potion: PotionId }
);

export interface UpgradeAdvice {
  baseDps: number;
  /** Per slot de beste vervangers, gesorteerd op de grootste winst. */
  slots: SlotUpgrades[];
  levels: LevelUpgrade[];
  boosts: BoostUpgrade[];
}

export interface UpgradeOptions {
  /** Aantal vervangers per slot (standaard 3). */
  perSlot?: number;
}

type MeleeType = 'stab' | 'slash' | 'crush';
export type StatKeys = {
  attack: MeleeType | 'ranged' | 'magic';
  strength: 'str' | 'ranged_str' | 'magic_str';
};

/** De twee bonussen die bij deze vechtstijl tellen (aanval en strength); null zonder stijl. */
export function statKeys(type: CombatType | null): StatKeys | null {
  if (type === 'ranged') return { attack: 'ranged', strength: 'ranged_str' };
  if (type === 'magic') return { attack: 'magic', strength: 'magic_str' };
  if (type === 'stab' || type === 'slash' || type === 'crush')
    return { attack: type, strength: 'str' };
  return null;
}

/**
 * Volgorde bij gelijke DPS (bijv. bij een monster met een schadeplafond): eerst de strength-bonus
 * van de stijl, dan de aanvalsbonus. Zo wint het item dat in het algemeen beter is.
 */
export const bonusScore = (item: EquipmentPiece | null, keys: StatKeys): number =>
  item ? item.bonuses[keys.strength] * 1000 + item.offensive[keys.attack] : -1;

/** Kent de rekenkern dit item (of zijn basisitem) bij naam (een effect naast de bonussen)? */
function hasEngineEffect(item: EquipmentPiece): boolean {
  if (ENGINE_ITEMS.has(item.name)) return true;
  // De rekenkern rekent met het basisitem (getCanonicalItem), bijv. een gekleurde Slayer helmet.
  const base = canonicalItemId(item.id);
  return base !== item.id && ENGINE_ITEMS.has(registeredItem(base)?.name ?? '');
}

/**
 * Zonder eigen effect telt een item alleen via twee bonussen mee: de aanvalsbonus van de stijl en
 * de bijbehorende strength-bonus. Een item dat op beide niet beter is dan een ander gewoon item,
 * kan nooit het beste zijn; die slaan we over. Items met een effect rekenen we altijd door.
 */
export function withoutDominated(
  items: readonly EquipmentPiece[],
  keys: StatKeys,
): EquipmentPiece[] {
  const plain = items.filter((item) => !hasEngineEffect(item));
  const attack = (item: EquipmentPiece) => item.offensive[keys.attack];
  const strength = (item: EquipmentPiece) => item.bonuses[keys.strength];
  const dominated = (a: EquipmentPiece) =>
    plain.some(
      (b) =>
        b !== a &&
        attack(b) >= attack(a) &&
        strength(b) >= strength(a) &&
        (attack(b) > attack(a) || strength(b) > strength(a)),
    );
  return items.filter((item) => hasEngineEffect(item) || !dominated(item));
}

/** DPS van een speler tegen het gevecht van het advies. */
type DpsOf = (player: Player) => number;

function slotUpgrades(
  player: Player,
  dpsOf: DpsOf,
  usable: readonly EquipmentPiece[],
  keys: StatKeys,
  baseDps: number,
  perSlot: number,
): SlotUpgrades[] {
  const weapon = player.equipment.weapon;
  const result: SlotUpgrades[] = [];
  for (const slot of GEAR_SLOTS) {
    if (slot === 'shield' && weapon?.isTwoHanded) continue;
    let options: ItemUpgrade[] = [];
    if (slot === 'ammo' && isBlowpipe(weapon)) {
      // Bij een blowpipe telt de dart, niet het ammo-slot; alleen darts die erin passen.
      const darts = usable.filter((item) => isDart(item) && dartFitsBlowpipe(weapon, item));
      for (const dart of darts) {
        if (dart.id === player.blowpipeDartId) continue;
        const dps = dpsOf({ ...player, blowpipeDartId: dart.id });
        options.push({ slot, item: dart, dps, gain: dps - baseDps });
      }
    } else {
      const inSlot = usable.filter((item) => item.slot === slot);
      // De ammo-tabel van de wiki kent alleen basisitems (niet bijv. Heavy ballista (or)).
      const weaponId = weapon ? canonicalItemId(weapon.id) : undefined;
      const pool =
        slot === 'ammo' && weaponUsesAmmo(weapon)
          ? inSlot.filter(
              (item) => ammoApplicability(weaponId, item.id) === AmmoApplicability.INCLUDED,
            )
          : withoutDominated(inSlot, keys);
      for (const item of pool) {
        if (item.id === player.equipment[slot]?.id) continue;
        const dps = dpsOf({ ...player, equipment: { ...player.equipment, [slot]: item } });
        options.push({ slot, item, dps, gain: dps - baseDps });
      }
    }
    options = options
      .filter((option) => option.gain > EPSILON)
      .sort(
        (a, b) =>
          (Math.abs(b.gain - a.gain) > EPSILON ? b.gain - a.gain : 0) ||
          bonusScore(b.item, keys) - bonusScore(a.item, keys) ||
          a.item.id - b.item.id,
      )
      .slice(0, perSlot);
    // De dart in de blowpipe staat niet per se tussen de items (bijv. niet in je bank).
    const current =
      slot === 'ammo' && isBlowpipe(weapon)
        ? player.blowpipeDartId === null
          ? null
          : registeredItem(player.blowpipeDartId)
        : player.equipment[slot];
    if (options.length > 0) result.push({ slot, current, options });
  }
  return result.sort((a, b) => (b.options[0]?.gain ?? 0) - (a.options[0]?.gain ?? 0));
}

function skillsFor(type: CombatType | null): UpgradeSkill[] {
  if (type === 'ranged') return ['ranged'];
  if (type === 'magic') return ['magic'];
  if (type === 'stab' || type === 'slash' || type === 'crush') return ['atk', 'str'];
  return [];
}

function levelUpgrades(player: Player, dpsOf: DpsOf, baseDps: number): LevelUpgrade[] {
  const result: LevelUpgrade[] = [];
  for (const skill of skillsFor(player.style.type)) {
    const from = player.skills[skill];
    const targets = [...new Set([from + 1, from + 5, 99])].filter((to) => to > from && to <= 99);
    for (const to of targets.sort((a, b) => a - b)) {
      const skills: Skills = { ...player.skills, [skill]: to };
      const dps = dpsOf({ ...player, skills });
      if (dps - baseDps > EPSILON) result.push({ skill, from, to, dps, gain: dps - baseDps });
    }
  }
  return result;
}

/** Prayer-levels volgens de OSRS Wiki; Defence-eisen en vrijspelen voor de sterkste prayers. */
const PRAYER_REQUIREMENTS: Partial<
  Record<PrayerId, { prayer: number; defence?: number; unlock?: true }>
> = {
  ultimate_strength: { prayer: 31 },
  incredible_reflexes: { prayer: 34 },
  eagle_eye: { prayer: 44 },
  mystic_might: { prayer: 45 },
  chivalry: { prayer: 60, defence: 65, unlock: true },
  deadeye: { prayer: 62, unlock: true },
  mystic_vigour: { prayer: 63, unlock: true },
  piety: { prayer: 70, defence: 70, unlock: true },
  rigour: { prayer: 74, defence: 70, unlock: true },
  augury: { prayer: 77, defence: 70, unlock: true },
};

const PRAYER_SETS: Record<'melee' | 'ranged' | 'magic', PrayerId[][]> = {
  melee: [['piety'], ['chivalry'], ['ultimate_strength'], ['incredible_reflexes']],
  ranged: [['rigour'], ['deadeye'], ['eagle_eye']],
  magic: [['augury'], ['mystic_vigour'], ['mystic_might']],
};

/** Potions die je zelf kunt maken of halen, met het Herblore-level om ze te maken. */
const POTION_CHOICES: Record<'melee' | 'ranged' | 'magic', [PotionId, number | null][]> = {
  melee: [['super_combat', 90]],
  ranged: [['ranging', 72]],
  magic: [
    ['magic', 76],
    ['saturated_heart', null],
    ['imbued_heart', null],
  ],
};

const styleGroup = (type: CombatType | null): 'melee' | 'ranged' | 'magic' | null =>
  type === 'ranged' || type === 'magic' ? type : type ? 'melee' : null;

function boostUpgrades(player: Player, dpsOf: DpsOf, baseDps: number): BoostUpgrade[] {
  const group = styleGroup(player.style.type);
  if (!group) return [];
  const result: BoostUpgrade[] = [];

  const kept = player.prayers.filter((id) => !prayerInfo(id).offensive);
  for (const set of PRAYER_SETS[group]) {
    if (set.every((id) => player.prayers.includes(id))) continue;
    const dps = dpsOf({ ...player, prayers: [...kept, ...set] });
    if (dps - baseDps <= EPSILON) continue;
    const requirements: Requirement[] = [];
    let unlock = false;
    for (const id of set) {
      const need = PRAYER_REQUIREMENTS[id];
      if (!need) continue;
      requirements.push({ skill: 'prayer', level: need.prayer });
      if (need.defence) requirements.push({ skill: 'def', level: need.defence });
      unlock ||= need.unlock === true;
    }
    result.push({
      kind: 'prayer',
      prayers: set,
      unlock,
      dps,
      gain: dps - baseDps,
      requirements: mergeRequirements(requirements),
    });
  }

  for (const [potion, herblore] of POTION_CHOICES[group]) {
    if (player.potions.includes(potion)) continue;
    // De app kent één potion tegelijk, dus het advies vervangt de huidige.
    const dps = dpsOf({ ...player, potions: [potion] });
    if (dps - baseDps <= EPSILON) continue;
    result.push({
      kind: 'potion',
      potion,
      dps,
      gain: dps - baseDps,
      requirements: herblore ? [{ skill: 'herblore', level: herblore }] : [],
    });
  }
  return result.sort((a, b) => b.gain - a.gain);
}

function mergeRequirements(requirements: readonly Requirement[]): Requirement[] {
  const levels = new Map<string, number>();
  for (const r of requirements) levels.set(r.skill, Math.max(levels.get(r.skill) ?? 0, r.level));
  return [...levels].map(([skill, level]) => ({ skill, level }));
}

/**
 * Upgrade-advies: welk ander item (per slot), welk hoger level en welke prayer of potion levert de
 * meeste DPS op, steeds met één wijziging ten opzichte van de huidige setup. `items` is de
 * voorselectie (bijv. alleen wat je kunt dragen of in je bank hebt).
 */
export function upgradeAdvice(
  player: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: UpgradeOptions = {},
): UpgradeAdvice {
  const { perSlot = 3 } = options;
  // Alle berekeningen tegen hetzelfde gevecht: monster en bonussen per uitrusting één keer opbouwen.
  const prepared = prepareEncounter(encounter);
  const dpsOf: DpsOf = (trial) => quickCalculate(trial, prepared).dps;
  const baseDps = dpsOf(player);
  const keys = statKeys(player.style.type);
  const usable = candidates(items, {});
  return {
    baseDps,
    slots: keys ? slotUpgrades(player, dpsOf, usable, keys, baseDps, perSlot) : [],
    levels: levelUpgrades(player, dpsOf, baseDps),
    boosts: boostUpgrades(player, dpsOf, baseDps),
  };
}
