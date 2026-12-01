/*
 * Publieke API van de rekenkern. De berekening zelf is de letterlijk overgenomen code van de
 * OSRS Wiki DPS-calculator (src/engine/wiki, GPL-3.0); hier staan onze typen en hulpfuncties.
 */
export * from './types';
export { playerBoosts, potionBoosts, registerEngineData, scaledMaxHp } from './adapter';
export {
  calculate,
  combatStylesFor,
  monsterPhases,
  scaledStats,
  type CalculateOptions,
} from './calculate';
export {
  createDefaultPlayer,
  createEncounter,
  createSkills,
  NO_DEFENCE_REDUCTIONS,
} from './defaults';
export { rankRangedCombos, type RankOptions } from './ranking';
export { xpPerDamage, xpPerHour } from './xp';
export * from './formulas';
