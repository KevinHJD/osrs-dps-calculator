import type { EquipmentPiece } from './equipment';
import type { Skills } from './player';

/** Eén mogelijke uitkomst van een aanval: de kans en de schade per hitsplat. */
export interface WeightedHit {
  probability: number;
  hitsplats: number[];
}

/** Kansverdeling van de schade van één aanval; de kansen tellen op tot 1. */
export type HitDist = WeightedHit[];

/** Eén tussenstap van de berekening, voor de toelichting in de app. */
export interface CalcStep {
  key: string;
  label: string;
  value: number | string;
}

export type XpSkill = 'atk' | 'str' | 'def' | 'ranged' | 'magic' | 'hp';

export interface CalcResult {
  maxHit: number;
  /** Kans om te raken, 0–1 (getoond als bijv. 97,18%). */
  accuracy: number;
  attackRoll: number;
  defenceRoll: number;
  /** Aanvalssnelheid in ticks; seconden = ticks × 0,6. */
  attackSpeed: number;
  expectedHit: number;
  dps: number;
  hitDist: HitDist;
  /** Gemiddelde kill-tijd in seconden; null bij oneindig HP. */
  killTime: number | null;
  xpPerHour: Partial<Record<XpSkill, number>>;
  steps: CalcStep[];
}

/** Eén regel van de ranglijst met wapen- en ammo-combinaties. */
export interface RankingRow {
  weapon: EquipmentPiece;
  ammo: EquipmentPiece | null;
  result: CalcResult;
  requirements: { skill: keyof Skills; level: number }[];
  /** Aanwezig in "Mijn bank". */
  owned: boolean;
}
