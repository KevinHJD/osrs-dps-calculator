import { calculate, combatStylesFor } from './calculate';
import { combinedRequirements, type RequirementsTable } from './requirements';
import type {
  CombatStyle,
  Encounter,
  EquipmentPiece,
  Player,
  RankingRow,
  WeaponCategory,
} from './types';
import { AmmoApplicability, ammoApplicability, getCanonicalItemId } from './wiki/lib/Equipment';

export type RankingStyle = 'ranged' | 'melee' | 'magic';

const RANGED_CATEGORIES: readonly WeaponCategory[] = ['Bow', 'Crossbow', 'Thrown', 'Chinchompas'];
const CAST_STANCES = new Set(['Autocast', 'Defensive Autocast', 'Manual Cast']);
const MELEE_TYPES = new Set(['stab', 'slash', 'crush']);

export interface RankOptions {
  /** Welke vechtstijl: ranged (standaard), melee of magic. */
  style?: RankingStyle;
  /** Alleen items met deze id's meenemen, bijvoorbeeld de items uit "Mijn bank". */
  ownedItemIds?: ReadonlySet<number>;
  /** Level-eisen per item, om bij elke regel de eisen te tonen. */
  requirements?: RequirementsTable;
  /** Items die niet mee mogen doen, bijvoorbeeld items die alleen in een minigame werken. */
  excludeItemIds?: ReadonlySet<number>;
}

/**
 * Voorkeur voor een versie van een item: zonder versie, dan geladen/actief, dan met ladingen, en
 * leeg of onopgeladen pas als laatste. Kapotte en vastgezette versies doen niet mee.
 */
function versionRank(version: string): number {
  const v = version.toLowerCase();
  if (/broken|locked/.test(v)) return Number.POSITIVE_INFINITY;
  if (v === '') return 0;
  if (/^(charged|active|normal|regular|unpoisoned|restored)$/.test(v)) return 1;
  if (/^\d+$/.test(v)) return 2;
  if (/uncharged|inactive|empty/.test(v)) return 5;
  return 3;
}

/**
 * Eén item per naam, in de beste versie, zonder cosmetische varianten. Wapens die alleen leeg of
 * onopgeladen bestaan, vallen af (daarmee kun je niet aanvallen).
 */
export function candidates(
  items: readonly EquipmentPiece[],
  options: RankOptions,
): EquipmentPiece[] {
  const better = (a: EquipmentPiece, b: EquipmentPiece | undefined) =>
    !b || versionRank(a.version) < versionRank(b.version);
  const byCanonical = new Map<number, EquipmentPiece>();
  for (const item of items) {
    if (options.ownedItemIds && !options.ownedItemIds.has(item.id)) continue;
    if (options.excludeItemIds?.has(item.id)) continue;
    if (!Number.isFinite(versionRank(item.version))) continue;
    const key = getCanonicalItemId(item.id);
    const current = byCanonical.get(key);
    // Bij gelijke voorkeur wint het basisitem (niet een ornament- of andere variant).
    const tie = current !== undefined && versionRank(item.version) === versionRank(current.version);
    if (better(item, current) || (tie && item.id === key)) byCanonical.set(key, item);
  }
  const byName = new Map<string, EquipmentPiece>();
  for (const item of byCanonical.values()) {
    if (better(item, byName.get(item.name))) byName.set(item.name, item);
  }
  return [...byName.values()].filter(
    (item) => !(item.slot === 'weapon' && versionRank(item.version) === 5),
  );
}

const isBlowpipe = (weapon: EquipmentPiece): boolean => /blowpipe/i.test(weapon.name);

interface Attempt {
  weapon: EquipmentPiece;
  ammo: EquipmentPiece | null;
  style: CombatStyle;
  player: Player;
}

function withWeapon(base: Player, weapon: EquipmentPiece, style: CombatStyle): Player {
  return {
    ...base,
    style,
    equipment: { ...base.equipment, weapon, ...(weapon.isTwoHanded ? { shield: null } : {}) },
  };
}

/** Ranged: elk wapen met alle ammo die het kan gebruiken (blowpipes met alle darts). */
function rangedAttempts(base: Player, usable: EquipmentPiece[]): Attempt[] {
  const ammo = usable.filter((item) => item.slot === 'ammo');
  const darts = usable.filter(
    (item) => item.slot === 'weapon' && item.category === 'Thrown' && / dart$/i.test(item.name),
  );
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    if (weapon.slot !== 'weapon' || !RANGED_CATEGORIES.includes(weapon.category as WeaponCategory))
      continue;
    const styles = combatStylesFor(weapon).filter((s) => s.type === 'ranged');
    const style = styles.find((s) => s.stance === base.style.stance) ?? styles[0];
    if (!style) continue;
    const blowpipe = isBlowpipe(weapon);
    const validAmmo = ammo.filter(
      (item) => ammoApplicability(weapon.id, item.id) === AmmoApplicability.INCLUDED,
    );
    const choices: (EquipmentPiece | null)[] = blowpipe
      ? darts
      : validAmmo.length > 0
        ? validAmmo
        : [null];
    for (const option of choices) {
      const player = withWeapon(base, weapon, style);
      if (!blowpipe && option) player.equipment = { ...player.equipment, ammo: option };
      player.blowpipeDartId = blowpipe ? (option?.id ?? null) : base.blowpipeDartId;
      attempts.push({ weapon, ammo: option, style, player });
    }
  }
  return attempts;
}

/** Melee: elk wapen met elk van zijn melee-stijlen (de beste stijl telt). */
function meleeAttempts(base: Player, usable: EquipmentPiece[]): Attempt[] {
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    // Unarmed-items (greegrees, questitems) slaan net zo hard als je vuisten: niet in de ranglijst.
    if (weapon.slot !== 'weapon' || !weapon.category || weapon.category === 'Unarmed') continue;
    for (const style of combatStylesFor(weapon)) {
      if (!style.type || !MELEE_TYPES.has(style.type)) continue;
      attempts.push({ weapon, ammo: null, style, player: withWeapon(base, weapon, style) });
    }
  }
  return attempts;
}

/**
 * Magic: powered staves met hun ingebouwde spell, en staves die kunnen autocasten met de spell die
 * de speler heeft gekozen (zonder gekozen spell alleen de powered staves).
 */
function magicAttempts(base: Player, usable: EquipmentPiece[]): Attempt[] {
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    if (weapon.slot !== 'weapon') continue;
    for (const style of combatStylesFor(weapon)) {
      if (style.type !== 'magic') continue;
      const casts = CAST_STANCES.has(style.stance);
      if (casts && (!base.spell || style.stance !== 'Autocast')) continue;
      const player = withWeapon(base, weapon, style);
      if (!casts) player.spell = null;
      attempts.push({ weapon, ammo: null, style, player });
    }
  }
  return attempts;
}

/**
 * Alle wapencombinaties voor een vechtstijl tegen het monster, van hoog naar laag op DPS. Per
 * wapen (en ammo) telt de beste aanvalsstijl. De rest van de uitrusting, de levels, prayers en
 * potions blijven zoals in `base`.
 */
export function rankCombos(
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: RankOptions = {},
): RankingRow[] {
  const usable = candidates(items, options);
  const style = options.style ?? 'ranged';
  const attempts =
    style === 'melee'
      ? meleeAttempts(base, usable)
      : style === 'magic'
        ? magicAttempts(base, usable)
        : rangedAttempts(base, usable);

  const best = new Map<string, RankingRow>();
  for (const attempt of attempts) {
    const result = calculate(attempt.player, encounter, {
      killTime: false,
      steps: false,
      special: false,
    });
    if (result.dps <= 0) continue;
    const key = `${attempt.weapon.id}|${attempt.ammo?.id ?? ''}`;
    const current = best.get(key);
    if (current && current.result.dps >= result.dps) continue;
    best.set(key, {
      weapon: attempt.weapon,
      ammo: attempt.ammo,
      style: attempt.style,
      result,
      requirements: options.requirements
        ? combinedRequirements([attempt.weapon.id, attempt.ammo?.id], options.requirements)
        : [],
    });
  }
  return [...best.values()].sort(byDpsThenOriginal);
}

/**
 * Hoogste DPS eerst. Bij gelijke DPS (bijv. dragon arrows en dragon fire arrows, met dezelfde
 * stats) eerst het gewone, oudste item: het laagste item-nummer.
 */
function byDpsThenOriginal(a: RankingRow, b: RankingRow): number {
  const diff = b.result.dps - a.result.dps;
  if (Math.abs(diff) > 1e-9) return diff;
  return (a.ammo?.id ?? 0) - (b.ammo?.id ?? 0) || a.weapon.id - b.weapon.id;
}

/** Ranglijst voor ranged (bestaande naam, blijft werken). */
export const rankRangedCombos = (
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: Omit<RankOptions, 'style'> = {},
): RankingRow[] => rankCombos(base, encounter, items, { ...options, style: 'ranged' });
