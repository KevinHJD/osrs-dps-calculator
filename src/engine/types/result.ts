import type { EquipmentPiece } from './equipment';
import type { CombatStyle } from './player';

/** Eén tussenstap van de berekening, voor de toelichting in de app. */
export interface CalcStep {
  /** Vaste sleutel uit de wiki-calculator (Engelse omschrijving). */
  key: string;
  value: string;
  /** Stap die de uitkomst direct bepaalt (in de wiki-calculator gemarkeerd). */
  highlight: boolean;
}

export type XpSkill = 'atk' | 'str' | 'def' | 'ranged' | 'magic' | 'hp';

export interface CalcResult {
  /** Gewone max hit, zonder speciale effecten (zoals de max hit in het Equipment Stats-scherm). */
  maxHit: number;
  /** Hoogst mogelijke schade per aanval, inclusief effecten zoals ruby bolts (e). */
  maxHitWithEffects: number;
  /** Kans om te raken, 0–1 (getoond als bijv. 97,18%). */
  accuracy: number;
  attackRoll: number;
  defenceRoll: number;
  /** Aanvalssnelheid in ticks; seconden = ticks × 0,6. */
  attackSpeed: number;
  expectedHit: number;
  dps: number;
  /** Gemiddelde kill-tijd in seconden (inclusief overkill); null bij oneindig HP of als niet berekend. */
  killTime: number | null;
  /** XP per uur op basis van de DPS, zonder monster-specifieke XP-bonus. */
  xpPerHour: Partial<Record<XpSkill, number>>;
  /** Alle tussenstappen; leeg als ze niet zijn opgevraagd. */
  steps: CalcStep[];
}

/** Eén regel van de ranglijst met wapen- en ammo-combinaties. */
export interface RankingRow {
  weapon: EquipmentPiece;
  /** Ammo, of bij een blowpipe de dart; null als het wapen geen ammo gebruikt. */
  ammo: EquipmentPiece | null;
  /** Aanvalsstijl waarmee deze regel is berekend (de beste van het wapen). */
  style: CombatStyle;
  result: CalcResult;
  /** Gecombineerde level-eisen van wapen en ammo (leeg als ze niet zijn meegegeven). */
  requirements: { skill: string; level: number }[];
}
