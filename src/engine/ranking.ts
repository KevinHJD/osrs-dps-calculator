import { dartFitsBlowpipe, isBlowpipe, isDart } from './blowpipe';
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
  Spell,
  WeaponCategory,
} from './types';
import { AmmoApplicability, ammoApplicability } from './wiki/lib/Equipment';
import { spellsData } from './wiki/shims/data';

export type RankingStyle = 'ranged' | 'melee' | 'magic';

const RANGED_CATEGORIES: readonly WeaponCategory[] = [
  'Bow',
  'Crossbow',
  'Thrown',
  'Chinchompas',
  'Salamander',
];
/** Stances waarbij je een spell gebruikt (autocast of handmatig). */
export const CAST_STANCES: ReadonlySet<string> = new Set([
  'Autocast',
  'Defensive Autocast',
  'Manual Cast',
]);
const MELEE_TYPES = new Set(['stab', 'slash', 'crush']);
/** Verschillen in DPS kleiner dan dit tellen als gelijk (afronding). */
const DPS_EPSILON = 1e-9;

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

/** Ammo en losse darts waaruit de ranglijst kiest (alles, of alleen wat in je bank zit). */
interface AmmoPools {
  ammo: EquipmentPiece[];
  darts: EquipmentPiece[];
}

/**
 * De ammo waarmee de ranglijst een wapen probeert (bij een blowpipe de darts): [null] als het wapen
 * geen ammo gebruikt, en niets als het niet kan schieten. Zonder passende ammo in `pools`
 * (bijvoorbeeld in je bank) telt de ammo uit je setup als die past.
 */
function ammoChoices(
  base: Player,
  weapon: EquipmentPiece,
  pools: AmmoPools,
): (EquipmentPiece | null)[] {
  if (isBlowpipe(weapon)) return dartChoices(base, weapon, pools);
  return slotAmmoChoices(base, weapon, pools);
}

/**
 * De darts die in deze blowpipe passen (bijv. geen dragon darts in een rosewood blowpipe). Zonder
 * passende losse darts in `pools` telt de dart uit je setup, als die past: die zit in de blowpipe en
 * staat dus niet in een bankexport.
 */
function dartChoices(base: Player, blowpipe: EquipmentPiece, pools: AmmoPools): EquipmentPiece[] {
  const fitting = pools.darts.filter((dart) => dartFitsBlowpipe(blowpipe, dart));
  if (fitting.length > 0) return fitting;
  const dart = base.blowpipeDartId === null ? null : registeredItem(base.blowpipeDartId);
  return dart && dartFitsBlowpipe(blowpipe, dart) ? [dart] : [];
}

/** De ammo voor het ammo-slot (pijlen, bolts, tar …), zie ammoChoices. */
function slotAmmoChoices(
  base: Player,
  weapon: EquipmentPiece,
  pools: AmmoPools,
): (EquipmentPiece | null)[] {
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
 * met de darts die erin passen). Per wapen en ammo telt de beste stijl, net als bij melee: de stance
 * van het huidige wapen zegt niets als dat een melee- of magic-wapen is.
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

/** Standaard elementaire spells met hun Magic-level (OSRS Wiki). */
const ELEMENTAL_SPELLS: readonly (readonly [name: string, level: number])[] = [
  ['Wind Strike', 1],
  ['Water Strike', 5],
  ['Earth Strike', 9],
  ['Fire Strike', 13],
  ['Wind Bolt', 17],
  ['Water Bolt', 23],
  ['Earth Bolt', 29],
  ['Fire Bolt', 35],
  ['Wind Blast', 41],
  ['Water Blast', 47],
  ['Earth Blast', 53],
  ['Fire Blast', 59],
  ['Wind Wave', 62],
  ['Water Wave', 65],
  ['Earth Wave', 70],
  ['Fire Wave', 75],
  ['Wind Surge', 81],
  ['Water Surge', 85],
  ['Earth Surge', 90],
  ['Fire Surge', 95],
];

/**
 * Zonder gekozen spell: per element de sterkste standaard-spell die je met je Magic-level kunt
 * casten (een monster kan zwak zijn tegen één element).
 *
 * Volgorde: wind, water, earth, fire. Alle elementen van hetzelfde niveau raken even hard (de max
 * hit van het hoogste element dat je kunt casten), dus zonder zwakte is de DPS gelijk. Dan wint de
 * eerste: wind, want die heeft alleen air runes en een catalytic rune nodig.
 */
export function defaultSpells(magicLevel: number): Spell[] {
  // Een Map houdt de volgorde van de eerste keer toevoegen aan: wind, water, earth, fire.
  const best = new Map<string, string>();
  for (const [name, level] of ELEMENTAL_SPELLS) {
    if (level <= magicLevel) best.set(name.split(' ')[0] ?? name, name);
  }
  const all = spellsData as unknown as Spell[];
  return [...best.values()].flatMap((name) => all.filter((spell) => spell.name === name));
}

/**
 * Magic: powered staves met hun ingebouwde spell, en staves die kunnen autocasten met de spell die
 * de speler heeft gekozen; zonder gekozen spell met de sterkste standaard-spell per element. Een
 * wapen dat ammo gebruikt (een salamander met tar) krijgt die erbij.
 */
function magicAttempts(base: Player, usable: EquipmentPiece[], pools: AmmoPools): Attempt[] {
  const spells = base.spell ? [base.spell] : defaultSpells(base.skills.magic);
  const attempts: Attempt[] = [];
  for (const weapon of usable) {
    if (weapon.slot !== 'weapon') continue;
    const styles = combatStylesFor(weapon).filter(
      (style) =>
        style.type === 'magic' && (!CAST_STANCES.has(style.stance) || style.stance === 'Autocast'),
    );
    if (styles.length === 0) continue;
    const choices = ammoChoices(base, weapon, pools);
    for (const style of styles) {
      // Zonder cast-stijl gebruikt het wapen zijn eigen spell (powered staff) of geen spell.
      const casts = CAST_STANCES.has(style.stance) ? spells : [null];
      for (const ammo of choices) {
        for (const spell of casts) {
          const next = attemptWith(base, weapon, style, ammo);
          next.player.spell = spell;
          attempts.push(next);
        }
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
 * wapen (en ammo) telt de beste aanvalsstijl (en bij autocast de beste spell). De rest van de
 * uitrusting, de levels, prayers en potions blijven zoals in `base`.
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
    // Bij gelijke DPS blijft de eerste poging staan (bijv. de goedkoopste spell).
    if (current && current.calc.dps >= calc.dps - DPS_EPSILON) continue;
    best.set(key, { attempt, calc });
  }
  return [...best.values()]
    .map(({ attempt, calc }) => ({
      weapon: attempt.weapon,
      ammo: attempt.ammo,
      style: attempt.style,
      // Bij ranged en melee doet de spell niet mee.
      spell: attempt.style.type === 'magic' ? attempt.player.spell : null,
      result: calc.result(),
      requirements: options.requirements
        ? combinedRequirements([attempt.weapon.id, attempt.ammo?.id], options.requirements)
        : [],
    }))
    .sort(byDpsThenOriginal);
}

/**
 * Hoogste DPS eerst. Bij gelijke DPS (bijv. dragon arrows en dragon fire arrows, met dezelfde
 * stats) eerst het gewone, oudste item: het laagste item-nummer.
 */
export function byDpsThenOriginal(a: RankingRow, b: RankingRow): number {
  const diff = b.result.dps - a.result.dps;
  if (Math.abs(diff) > DPS_EPSILON) return diff;
  return (a.ammo?.id ?? 0) - (b.ammo?.id ?? 0) || a.weapon.id - b.weapon.id;
}

/** Ranglijst voor ranged (bestaande naam, blijft werken). */
export const rankRangedCombos = (
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: Omit<RankOptions, 'style'> = {},
): RankingRow[] => rankCombos(base, encounter, items, { ...options, style: 'ranged' });
