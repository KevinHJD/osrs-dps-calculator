import { scaledMonster, toWikiMonster, toWikiPlayer } from './adapter';
import type { CalcResult, CombatStyle, Encounter, EquipmentPiece, Monster, Player } from './types';
import { EquipmentCategory } from './wiki/enums/EquipmentCategory';
import { INFINITE_HEALTH_MONSTERS, MONSTER_PHASES_BY_ID } from './wiki/lib/constants';
import PlayerVsNPCCalc from './wiki/lib/PlayerVsNPCCalc';
import { getCombatStylesForCategory } from './wiki/shims/utils';
import { xpPerHour } from './xp';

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
    maxHit: calc.getMinAndMax()[1],
    maxHitWithEffects: calc.getDistribution().getMax(),
    accuracy: calc.getHitChance(),
    attackRoll: calc.getMaxAttackRoll(),
    defenceRoll: calc.getNPCDefenceRoll(),
    attackSpeed: calc.getAttackSpeed(),
    expectedHit: calc.getExpectedDamage(),
    dps,
    killTime: killTime && !infinite && dps > 0 ? calc.getTtk() : null,
    xpPerHour: xpPerHour(dps, player.style),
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
