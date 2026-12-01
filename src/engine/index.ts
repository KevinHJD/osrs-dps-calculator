/*
 * Publieke API van de rekenkern. De berekening zelf is de letterlijk overgenomen code van de
 * OSRS Wiki DPS-calculator (src/engine/wiki, GPL-3.0); hier staan onze typen en hulpfuncties.
 */
export * from './types';
export {
  playerBoosts,
  potionBoosts,
  potionInfo,
  prayerInfo,
  registerEngineData,
  scaledMaxHp,
} from './adapter';
export {
  calculate,
  combatStylesFor,
  equipmentTotals,
  hasInfiniteHp,
  hasToaPathLevel,
  hasWardenDamageCap,
  killTimeDistribution,
  monsterPhases,
  raidOf,
  scaledStats,
  weaponUsesAmmo,
  type CalculateOptions,
  type EquipmentTotals,
  type Raid,
} from './calculate';
export {
  combinedRequirements,
  missingRequirements,
  type Requirement,
  type RequirementsTable,
} from './requirements';
export {
  createDefaultPlayer,
  createEncounter,
  createSkills,
  NO_DEFENCE_REDUCTIONS,
} from './defaults';
export { dartFitsBlowpipe, fittingDartId, isBlowpipe } from './blowpipe';
export { optimizeGear, type OptimizeResult } from './optimizer';
export { rankCombos, rankRangedCombos, type RankingStyle, type RankOptions } from './ranking';
export {
  upgradeAdvice,
  type BoostUpgrade,
  type ItemUpgrade,
  type LevelUpgrade,
  type SlotUpgrades,
  type UpgradeAdvice,
  type UpgradeOptions,
  type UpgradeSkill,
} from './upgrades';
export { monsterXpModifier, xpPerDamage, xpPerHour } from './xp';
export * from './formulas';
