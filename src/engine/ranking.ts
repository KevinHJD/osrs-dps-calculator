import {
  combatStylesFor,
  prepareEncounter,
  quickCalculate,
  type PreparedEncounter,
  type QuickResult,
} from './calculate';
import { canonicalItemId, registeredItem } from './adapter';
import { combinedRequirements, type RequirementsTable } from './requirements';
import type {
  CombatStyle,
  Encounter,
  EquipmentPiece,
  Player,
  RankingRow,
  WeaponCategory,
} from './types';
import { AmmoApplicability, ammoApplicability } from './wiki/lib/Equipment';

export type RankingStyle = 'ranged' | 'melee' | 'magic';

const RANGED_CATEGORIES: readonly WeaponCategory[] = [
  'Bow',
  'Crossbow',
  'Thrown',
  'Chinchompas',
  'Salamander',
];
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
 * Voorkeur voor een versie van een item: zonder versie, dan geladen/actief/onbeschadigd, dan met
 * ladingen (of deels versleten, zoals Barrows 100–25), en leeg of onopgeladen pas als laatste.
 * Kapotte en vastgezette versies doen niet mee; versie 0 komt alleen bij Barrows-items voor en is
 * de kapotte versie.
 */
function versionRank(version: string): number {
  const v = version.toLowerCase();
  if (/broken|locked/.test(v) || v === '0') return Number.POSITIVE_INFINITY;
  if (v === '') return 0;
  if (/^(charged|active|normal|regular|unpoisoned|restored|undamaged)$/.test(v)) return 1;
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
    const key = canonicalItemId(item.id);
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

const isDart = (item: EquipmentPiece): boolean =>
  item.slot === 'weapon' && item.category === 'Thrown' && / dart$/i.test(item.name);

/** Ammo en losse darts waaruit de ranglijst kiest (alles, of alleen wat in je bank zit). */
interface AmmoPools {
  ammo: EquipmentPiece[];
  darts: EquipmentPiece[];
}

/**
 * De ammo waarmee de ranglijst een wapen probeert (bij een blowpipe de darts): [null] als het
 * wapen geen ammo gebruikt, en niets als het niet kan schieten. Zonder passende ammo in `pools`
 * (bijvoorbeeld in je bank) telt de ammo uit je setup als die past. Bij een blowpipe telt dan de
 * dart uit je setup: die zit in de blowpipe en staat dus niet in een bankexport.
 */
function ammoChoices(
  base: Player,
  weapon: EquipmentPiece,
  pools: AmmoPools,
): (EquipmentPiece | null)[] {
  if (isBlowpipe(weapon)) {
    if (pools.darts.length > 0) return pools.darts;
    const dart = base.blowpipeDartId === null ? null : registeredItem(base.blowpipeDartId);
    return dart ? [dart] : [];
  }
  // De ammo-tabel van de wiki kent alleen basisitems (niet bijv. Rune crossbow (or)).
  const weaponId = canonicalItemId(weapon.id);
  if (ammoApplicability(weaponId, undefined) === AmmoApplicability.ALLOWED) return [null];
  const fits = (item: EquipmentPiece) =>
    ammoApplicability(weaponId, item.id) === AmmoApplicability.INCLUDED;
  const valid = pools.ammo.filter(fits);
  if (valid.length > 0) return valid;
  const current = base.equipment.ammo;
  return current && fits(current) ? [current] : [];
}

/** Eén poging van de ranglijst: een wapen met ammo (of dart) en een stijl, en de speler daarmee. */
export interface Attempt {
  weapon: EquipmentPiece;
  /** Ammo, of bij een blowpipe de dart; null als het wapen geen ammo gebruikt. */
  ammo: EquipmentPiece | null;
  style: CombatStyle;
  player: Player;
}

/** De speler met dit wapen, deze stijl en deze ammo (bij een blowpipe: deze dart). */
function attemptWith(
  base: Player,
  weapon: EquipmentPiece,
  style: CombatStyle,
  ammo: EquipmentPiece | null,
): Attempt {
  const blowpipe = isBlowpipe(weapon);
  const player: Player = {
    ...base,
    style,
    equipment: {
      ...base.equipment,
      weapon,
      ...(weapon.isTwoHanded ? { shield: null } : {}),
      ...(!blowpipe && ammo ? { ammo } : {}),
    },
    blowpipeDartId: blowpipe ? (ammo?.id ?? null) : base.blowpipeDartId,
  };
  return { weapon, ammo, style, player };
}

/**
 * Ranged: elk wapen met elk van zijn ranged-stijlen en alle ammo die het kan gebruiken (blowpipes
 * met alle darts). Per wapen en ammo telt de beste stijl, net als bij melee: de stance van het
 * huidige wapen zegt niets als dat een melee- of magic-wapen is.
 */
function rangedAttempts(base: Player, usable: EquipmentPiece[], pools: AmmoPools): Attempt[] {
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    if (weapon.slot !== 'weapon' || !RANGED_CATEGORIES.includes(weapon.category as WeaponCategory))
      continue;
    const styles = combatStylesFor(weapon).filter((s) => s.type === 'ranged');
    if (styles.length === 0) continue;
    const choices = ammoChoices(base, weapon, pools);
    for (const style of styles) {
      for (const ammo of choices) attempts.push(attemptWith(base, weapon, style, ammo));
    }
  }
  return attempts;
}

/**
 * Melee: elk wapen met elk van zijn melee-stijlen (de beste stijl telt), en met ammo als het wapen
 * die gebruikt (een salamander met tar).
 */
function meleeAttempts(base: Player, usable: EquipmentPiece[], pools: AmmoPools): Attempt[] {
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    // Unarmed-items (greegrees, questitems) slaan net zo hard als je vuisten: niet in de ranglijst.
    if (weapon.slot !== 'weapon' || !weapon.category || weapon.category === 'Unarmed') continue;
    const styles = combatStylesFor(weapon).filter(
      (style) => !!style.type && MELEE_TYPES.has(style.type),
    );
    if (styles.length === 0) continue;
    const choices = ammoChoices(base, weapon, pools);
    for (const style of styles) {
      for (const ammo of choices) attempts.push(attemptWith(base, weapon, style, ammo));
    }
  }
  return attempts;
}

/**
 * Magic: powered staves met hun ingebouwde spell, en staves die kunnen autocasten met de spell die
 * de speler heeft gekozen (zonder gekozen spell alleen de powered staves). Een wapen dat ammo
 * gebruikt (een salamander met tar) krijgt die erbij.
 */
function magicAttempts(base: Player, usable: EquipmentPiece[], pools: AmmoPools): Attempt[] {
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    if (weapon.slot !== 'weapon') continue;
    const styles = combatStylesFor(weapon).filter(
      (style) =>
        style.type === 'magic' &&
        (!CAST_STANCES.has(style.stance) || (!!base.spell && style.stance === 'Autocast')),
    );
    if (styles.length === 0) continue;
    const choices = ammoChoices(base, weapon, pools);
    for (const style of styles) {
      for (const ammo of choices) {
        const next = attemptWith(base, weapon, style, ammo);
        // Zonder cast-stijl gebruikt het wapen zijn eigen spell (powered staff) of geen spell.
        if (!CAST_STANCES.has(style.stance)) next.player.spell = null;
        attempts.push(next);
      }
    }
  }
  return attempts;
}

/** Alle pogingen van de ranglijst voor de vechtstijl in `options`, in vaste volgorde. */
export function rankingAttempts(
  base: Player,
  items: readonly EquipmentPiece[],
  options: RankOptions = {},
): Attempt[] {
  const usable = candidates(items, options);
  const pools: AmmoPools = {
    ammo: usable.filter((item) => item.slot === 'ammo'),
    darts: usable.filter(isDart),
  };
  const style = options.style ?? 'ranged';
  return style === 'melee'
    ? meleeAttempts(base, usable, pools)
    : style === 'magic'
      ? magicAttempts(base, usable, pools)
      : rangedAttempts(base, usable, pools);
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
  return rankPrepared(base, prepareEncounter(encounter), items, options);
}

/**
 * rankCombos met een klaargezet gevecht (voor de beste setup, die steeds tegen hetzelfde gevecht
 * rekent). Per poging rekent het alleen de DPS uit; de volledige uitkomst alleen voor de beste stijl
 * per wapen (en ammo), met dezelfde berekening. Dat geeft dezelfde regels als bij elke poging
 * calculate().
 */
export function rankPrepared(
  base: Player,
  prepared: PreparedEncounter,
  items: readonly EquipmentPiece[],
  options: RankOptions = {},
): RankingRow[] {
  const best = new Map<string, { attempt: Attempt; calc: QuickResult }>();
  for (const attempt of rankingAttempts(base, items, options)) {
    const calc = quickCalculate(attempt.player, prepared);
    if (calc.dps <= 0) continue;
    const key = `${attempt.weapon.id}|${attempt.ammo?.id ?? ''}`;
    const current = best.get(key);
    if (current && current.calc.dps >= calc.dps) continue;
    best.set(key, { attempt, calc });
  }
  return [...best.values()]
    .map(({ attempt, calc }) => ({
      weapon: attempt.weapon,
      ammo: attempt.ammo,
      style: attempt.style,
      result: calc.result(),
      requirements: options.requirements
        ? combinedRequirements([attempt.weapon.id, attempt.ammo?.id], options.requirements)
        : [],
    }))
    .sort((a, b) => b.result.dps - a.result.dps);
}

/** Ranglijst voor ranged (bestaande naam, blijft werken). */
export const rankRangedCombos = (
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: Omit<RankOptions, 'style'> = {},
): RankingRow[] => rankCombos(base, encounter, items, { ...options, style: 'ranged' });
