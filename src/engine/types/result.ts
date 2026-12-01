import type { EquipmentPiece } from './equipment';
import type { CombatStyle } from './player';
import type { Spell } from './spell';

/** Eén tussenstap van de berekening, voor de toelichting in de app. */
export interface CalcStep {
  /** Vaste sleutel uit de wiki-calculator (Engelse omschrijving). */
  key: string;
  value: string;
  /** Stap die de uitkomst direct bepaalt (in de wiki-calculator gemarkeerd). */
  highlight: boolean;
}

export type XpSkill = 'atk' | 'str' | 'def' | 'ranged' | 'magic' | 'hp';

/** De special attack van het wapen, zoals de wiki-calculator die uitrekent. */
export type SpecialAttack =
  /** Het wapen heeft een special attack, maar de wiki-calculator rekent die (nog) niet uit. */
  | { support: 'unsupported' }
  | {
      /** 'partial': de wiki rekent een deel van het effect uit (bijv. zonder de vervolgbuff). */
      support: 'full' | 'partial';
      /** Kosten in special attack-energie (%); null als dat van de situatie afhangt. */
      cost: number | null;
      /** Hoogste schade van één special attack (inclusief schade over tijd). */
      maxHit: number;
      /** Kans om te raken met de special attack, 0–1. */
      accuracy: number;
      /** Gemiddelde schade per special attack, missers meegeteld. */
      expectedHit: number;
      /** DPS als je onbeperkt energie zou hebben. */
      dps: number;
      /** DPS van alleen de special attack, met het opladen van de energie meegerekend. */
      dpsOverRegen: number;
      /** Aanvalssnelheid van de special attack in ticks. */
      attackSpeed: number;
    };

/** Kans dat het monster precies na zoveel ticks dood is (één punt van de verdeling). */
export interface KillTimePoint {
  ticks: number;
  probability: number;
}

/**
 * Melding van de rekenkern, bijv. ammo die niet bij het wapen past of een spell die met dit wapen
 * niet kan. `type` volgt de wiki-calculator (UserIssueType); `message` is de Engelse tekst van de wiki.
 */
export interface CalcIssue {
  type: string;
  message: string;
}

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
  /** Special attack van het wapen; null als het wapen er geen heeft of als die niet is opgevraagd. */
  special: SpecialAttack | null;
  /** Meldingen van de rekenkern (verkeerde of ontbrekende ammo, spell past niet …); leeg als er geen zijn. */
  issues: CalcIssue[];
}

/** Eén regel van de ranglijst met wapen- en ammo-combinaties. */
export interface RankingRow {
  weapon: EquipmentPiece;
  /** Ammo, of bij een blowpipe de dart; null als het wapen geen ammo gebruikt. */
  ammo: EquipmentPiece | null;
  /** Aanvalsstijl waarmee deze regel is berekend (de beste van het wapen). */
  style: CombatStyle;
  /** Spell bij autocast (de gekozen spell, of de sterkste standaard-spell); anders null. */
  spell: Spell | null;
  result: CalcResult;
  /** Gecombineerde level-eisen van wapen en ammo (leeg als ze niet zijn meegegeven). */
  requirements: { skill: string; level: number }[];
}
