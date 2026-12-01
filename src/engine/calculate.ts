import {
  canonicalEquipment,
  canonicalItemId,
  scaledMonster,
  sharedWikiMonster,
  toWikiMonster,
  toWikiPlayer,
  type GearBonusCache,
} from './adapter';
import type {
  CalcResult,
  CombatStyle,
  Encounter,
  EquipmentPiece,
  KillTimePoint,
  Monster,
  Player,
  SpecialAttack,
} from './types';
import { EquipmentCategory } from './wiki/enums/EquipmentCategory';
import {
  INFINITE_HEALTH_MONSTERS,
  MONSTER_PHASES_BY_ID,
  P2_WARDEN_IDS,
  TOB_EM_MONSTER_IDS,
  TOB_MONSTER_IDS,
  TOMBS_OF_AMASCUT_MONSTER_IDS,
  TOMBS_OF_AMASCUT_PATH_MONSTER_IDS,
} from './wiki/lib/constants';
import { AmmoApplicability, ammoApplicability } from './wiki/lib/Equipment';
import PlayerVsNPCCalc from './wiki/lib/PlayerVsNPCCalc';
import { FeatureStatus, getCombatStylesForCategory } from './wiki/shims/utils';
import type { Monster as WikiMonster } from './wiki/types/Monster';
import { monsterXpModifier, xpPerHour } from './xp';

export interface CalculateOptions {
  /** Gemiddelde kill-tijd berekenen (kost wat rekentijd bij veel HP). Standaard: ja. */
  killTime?: boolean;
  /** Alle tussenstappen bewaren voor de toelichting. Standaard: ja. */
  steps?: boolean;
  /** De special attack van het wapen ook uitrekenen. Standaard: ja. */
  special?: boolean;
}

/** De special attack zoals de wiki-calculator die toont (dezelfde velden als upstream). */
function specialAttack(calc: PlayerVsNPCCalc): SpecialAttack | null {
  const support = calc.isSpecSupported();
  if (support === FeatureStatus.UNIMPLEMENTED) return { support: 'unsupported' };
  const spec = calc.getSpecCalc();
  if (!spec) return null;
  return {
    support: support === FeatureStatus.PARTIALLY_IMPLEMENTED ? 'partial' : 'full',
    cost: calc.getSpecCost() ?? null,
    maxHit: spec.getMax(),
    accuracy: spec.getDisplayHitChance(),
    expectedHit: spec.getExpectedDamage(),
    dps: spec.getDps(),
    dpsOverRegen: spec.getSpecDps(),
    attackSpeed: spec.getAttackSpeed(),
  };
}

/**
 * De rekenkern van de wiki met één snellere stap. Bij het aanmaken vervangt BaseCalc elk item door
 * zijn basisitem (canonicalizeEquipment); de wiki zoekt daarvoor bij elk item alle varianten door, en
 * dat was het grootste deel van de rekentijd van de ranglijst. canonicalEquipment geeft precies
 * hetzelfde resultaat via een opzoektabel. Verder rekent alles zoals in de wiki.
 */
class EngineCalc extends PlayerVsNPCCalc {
  protected override canonicalizeEquipment(): void {
    this.player = { ...this.player, equipment: canonicalEquipment(this.player.equipment) };
  }
}

const createCalc = (
  player: Player,
  monster: WikiMonster,
  steps: boolean,
  gear?: GearBonusCache,
): EngineCalc =>
  new EngineCalc(toWikiPlayer(player, monster, gear), monster, {
    loadoutName: 'loadout',
    detailedOutput: steps,
  });

/** Berekent max hit, accuracy, DPS, kill-tijd en XP per uur met de rekenkern van de wiki. */
export function calculate(
  player: Player,
  encounter: Encounter,
  options: CalculateOptions = {},
): CalcResult {
  const { killTime = true, steps = true, special = true } = options;
  const calc = createCalc(player, toWikiMonster(encounter), steps);
  return resultOf(calc, player, encounter, killTime, special);
}

/**
 * Een gevecht, klaargezet voor veel berekeningen (ranglijst, beste setup, upgrade-advies): het
 * monster voor de rekenkern één keer opgebouwd en gedeeld, en de bonussen per uitrusting onthouden.
 * Een berekening ermee geeft hetzelfde als calculate.
 */
export interface PreparedEncounter {
  readonly encounter: Encounter;
  readonly monster: WikiMonster;
  readonly gear: GearBonusCache;
}

export const prepareEncounter = (encounter: Encounter): PreparedEncounter => ({
  encounter,
  monster: sharedWikiMonster(encounter),
  gear: new Map(),
});

/** Eén berekening waarvan eerst alleen de DPS bekend is (voor de ranglijst). */
export interface QuickResult {
  dps: number;
  /** De volledige uitkomst: gelijk aan calculate(…, { killTime: false, steps: false, special: false }). */
  result: () => CalcResult;
}

/**
 * Rekent alleen de DPS uit; de rest van de uitkomst (max hit, accuracy, XP …) pas als je die
 * opvraagt, met dezelfde berekening. De ranglijst probeert per wapen elke stijl en heeft die rest
 * alleen voor de beste nodig; de beste setup en het upgrade-advies alleen de DPS.
 */
export function quickCalculate(player: Player, prepared: PreparedEncounter): QuickResult {
  const calc = createCalc(player, prepared.monster, false, prepared.gear);
  return {
    dps: calc.getDps(),
    result: () => resultOf(calc, player, prepared.encounter, false, false),
  };
}

/** De uitkomst van een berekening, voor calculate en quickCalculate dezelfde. */
function resultOf(
  calc: EngineCalc,
  player: Player,
  encounter: Encounter,
  killTime: boolean,
  special: boolean,
): CalcResult {
  const dps = calc.getDps();
  const infinite = INFINITE_HEALTH_MONSTERS.includes(encounter.monster.id);
  return {
    // Gewone max hit: de basis, tenzij het monster de schade begrenst (bijv. Zulrah of de Olm-klauwen).
    maxHit: Math.min(calc.getMinAndMax()[1], calc.getDistribution().getMax()),
    maxHitWithEffects: calc.getDistribution().getMax(),
    // Zoals de wiki toont: inclusief bijv. het effect van de Brimstone ring.
    accuracy: calc.getDisplayHitChance(),
    attackRoll: calc.getMaxAttackRoll(),
    defenceRoll: calc.getNPCDefenceRoll(),
    attackSpeed: calc.getAttackSpeed(),
    expectedHit: calc.getExpectedDamage(),
    dps,
    killTime: killTime && !infinite && dps > 0 ? calc.getTtk() : null,
    xpPerHour: xpPerHour(dps * monsterXpModifier(encounter.monster), player.style),
    steps: calc.details.map((detail) => ({
      key: detail.label,
      value: detail.displayValue,
      highlight: detail.highlight,
    })),
    special: special ? specialAttack(calc) : null,
    // Na de special attack, zodat ook meldingen daarover meekomen.
    issues: calc.userIssues.map(({ type, message }) => ({ type, message })),
  };
}

/**
 * Verdeling van de kill-tijd: per aantal ticks de kans dat het monster dan dood is (de eerste
 * aanval valt op tick 1, zoals in de grafiek van de wiki). Leeg bij oneindig HP of zonder schade.
 */
export function killTimeDistribution(player: Player, encounter: Encounter): KillTimePoint[] {
  if (INFINITE_HEALTH_MONSTERS.includes(encounter.monster.id)) return [];
  const distribution = createCalc(player, toWikiMonster(encounter), false).getTtkDistribution();
  return [...distribution.entries()]
    .map(([ticks, probability]) => ({ ticks, probability }))
    .sort((a, b) => a.ticks - b.ticks);
}

/** Aanvalsstijlen van een wapen (zonder wapen: de stijlen van Unarmed). */
export const combatStylesFor = (weapon: EquipmentPiece | null): CombatStyle[] =>
  getCombatStylesForCategory(
    (weapon?.category || EquipmentCategory.NONE) as EquipmentCategory,
  ) as CombatStyle[];

/** Fases of situaties waaruit je kunt kiezen bij dit monster (leeg als er geen zijn). */
export const monsterPhases = (monster: Pick<Monster, 'id'>): readonly string[] =>
  MONSTER_PHASES_BY_ID[monster.id] ?? [];

/** Stats van het monster na schaling (ToA, CoX, ToB, fases en defence-verlagingen). */
export function scaledStats(
  encounter: Encounter,
): Pick<Monster, 'skills' | 'defensive' | 'offensive'> {
  const monster = scaledMonster(encounter);
  return {
    skills: { ...monster.skills },
    offensive: { ...monster.offensive },
    defensive: { ...encounter.monster.defensive, ...monster.defensive },
  };
}

/**
 * Wardens in ToA (fase 2): je raakt altijd, en boven een bepaalde accuracy telt extra aanvalsbonus
 * niet meer; alleen strength telt nog, in kleine stapjes.
 */
export const hasWardenDamageCap = (monster: Pick<Monster, 'id'>): boolean =>
  P2_WARDEN_IDS.includes(monster.id);

/** Heeft dit monster oneindig HP (bijv. de Gemstone Crab)? Dan is er geen kill-tijd. */
export const hasInfiniteHp = (monster: Pick<Monster, 'id'>): boolean =>
  INFINITE_HEALTH_MONSTERS.includes(monster.id);

export type Raid = 'toa' | 'cox' | 'tob';

/** Bij welke raid hoort het monster? Bepaalt welke extra invoer de app toont. */
export function raidOf(monster: Pick<Monster, 'id' | 'attributes'>): Raid | null {
  if (TOMBS_OF_AMASCUT_MONSTER_IDS.includes(monster.id)) return 'toa';
  if (TOB_MONSTER_IDS.includes(monster.id) || TOB_EM_MONSTER_IDS.includes(monster.id)) return 'tob';
  if (monster.attributes.includes('xerician')) return 'cox';
  return null;
}

/** Heeft het ToA-monster een path level (Zebak, Akkha, Ba-Ba, Kephri)? */
export const hasToaPathLevel = (monster: Pick<Monster, 'id'>): boolean =>
  TOMBS_OF_AMASCUT_PATH_MONSTER_IDS.includes(monster.id);

export interface EquipmentTotals {
  offensive: Record<'stab' | 'slash' | 'crush' | 'magic' | 'ranged', number>;
  defensive: Record<'stab' | 'slash' | 'crush' | 'magic' | 'ranged', number>;
  bonuses: Record<'str' | 'ranged_str' | 'magic_str' | 'prayer', number>;
  /** Aanvalssnelheid in ticks, inclusief de aanvalsstijl. */
  attackSpeed: number;
  weight: number;
}

/** Totale bonussen zoals het Equipment Stats-scherm (inclusief ammo- en blowpipe-regels). */
export function equipmentTotals(player: Player, encounter: Encounter): EquipmentTotals {
  const monster = toWikiMonster(encounter);
  const wikiPlayer = toWikiPlayer(player, monster);
  const weight = Object.values(player.equipment).reduce(
    (sum, item) => sum + (item?.weight ?? 0),
    0,
  );
  return {
    offensive: { ...wikiPlayer.offensive },
    defensive: { ...wikiPlayer.defensive },
    bonuses: { ...wikiPlayer.bonuses },
    attackSpeed: wikiPlayer.attackSpeed,
    weight,
  };
}

/**
 * Gebruikt dit wapen ammo uit het ammo-slot (bows, crossbows …)? Thrown wapens en blowpipes niet.
 * De ammo-tabel van de wiki kent alleen basisitems, dus varianten (bijv. Rune crossbow (or)) zoeken
 * we op via het basisitem.
 */
export const weaponUsesAmmo = (weapon: EquipmentPiece | null): boolean =>
  weapon !== null &&
  ammoApplicability(canonicalItemId(weapon.id), undefined) !== AmmoApplicability.ALLOWED;
