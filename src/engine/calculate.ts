import { scaledMonster, toWikiMonster, toWikiPlayer } from './adapter';
import type { CalcResult, CombatStyle, Encounter, EquipmentPiece, Monster, Player } from './types';
import { EquipmentCategory } from './wiki/enums/EquipmentCategory';
import {
  INFINITE_HEALTH_MONSTERS,
  MONSTER_PHASES_BY_ID,
  TOB_EM_MONSTER_IDS,
  TOB_MONSTER_IDS,
  TOMBS_OF_AMASCUT_MONSTER_IDS,
  TOMBS_OF_AMASCUT_PATH_MONSTER_IDS,
} from './wiki/lib/constants';
import { AmmoApplicability, ammoApplicability } from './wiki/lib/Equipment';
import PlayerVsNPCCalc from './wiki/lib/PlayerVsNPCCalc';
import { getCombatStylesForCategory } from './wiki/shims/utils';
import { monsterXpModifier, xpPerHour } from './xp';

export interface CalculateOptions {
  /** Gemiddelde kill-tijd berekenen (kost wat rekentijd bij veel HP). Standaard: ja. */
  killTime?: boolean;
  /** Alle tussenstappen bewaren voor de toelichting. Standaard: ja. */
  steps?: boolean;
}

/** Berekent max hit, accuracy, DPS, kill-tijd en XP per uur met de rekenkern van de wiki. */
export function calculate(
  player: Player,
  encounter: Encounter,
  options: CalculateOptions = {},
): CalcResult {
  const { killTime = true, steps = true } = options;
  const monster = toWikiMonster(encounter);
  const calc = new PlayerVsNPCCalc(toWikiPlayer(player, monster), monster, {
    loadoutName: 'loadout',
    detailedOutput: steps,
  });
  const dps = calc.getDps();
  const infinite = INFINITE_HEALTH_MONSTERS.includes(encounter.monster.id);
  return {
    // Gewone max hit: de basis, tenzij het monster de schade begrenst (bijv. Zulrah of de Olm-klauwen).
    maxHit: Math.min(calc.getMinAndMax()[1], calc.getDistribution().getMax()),
    maxHitWithEffects: calc.getDistribution().getMax(),
    accuracy: calc.getHitChance(),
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
  };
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

/** Gebruikt dit wapen ammo uit het ammo-slot (bows, crossbows …)? Thrown wapens en blowpipes niet. */
export const weaponUsesAmmo = (weapon: EquipmentPiece | null): boolean =>
  weapon !== null && ammoApplicability(weapon.id, undefined) !== AmmoApplicability.ALLOWED;
