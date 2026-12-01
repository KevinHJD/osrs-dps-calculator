import type { EquipmentPiece, EquipmentSlot } from './equipment';
import type { Spell } from './spell';

export type CombatType = 'stab' | 'slash' | 'crush' | 'ranged' | 'magic';

export type Stance =
  | 'Accurate'
  | 'Aggressive'
  | 'Controlled'
  | 'Defensive'
  | 'Rapid'
  | 'Longrange'
  | 'Autocast'
  | 'Defensive Autocast'
  | 'Manual Cast';

/** Een aanvalsstijl zoals in het combat-tabblad, bijv. { name: 'Rapid', type: 'ranged', stance: 'Rapid' }. */
export interface CombatStyle {
  /** Vaste naam uit de wiki-calculator; hiermee slaan we de gekozen stijl op. */
  name: string;
  type: CombatType | null;
  stance: Stance;
  /**
   * Naam om te tonen als die afwijkt van `name`, bijv. 'Accurate' voor de tweede stijl 'Accurate2'
   * van powered staves. Zie styleLabel in src/ui/labels.ts.
   */
  displayNameOverride?: string;
}

export interface Skills {
  atk: number;
  str: number;
  def: number;
  ranged: number;
  magic: number;
  hp: number;
  prayer: number;
  /** Mining, herblore en farming spelen mee bij enkele wapens en potions. */
  mining: number;
  herblore: number;
  farming: number;
}

export const SKILL_KEYS = [
  'atk',
  'str',
  'def',
  'ranged',
  'magic',
  'hp',
  'prayer',
  'mining',
  'herblore',
  'farming',
] as const satisfies readonly (keyof Skills)[];

/** Prayers die de berekening beïnvloeden (namen volgen de wiki-calculator). */
export const PRAYERS = [
  'thick_skin',
  'burst_of_strength',
  'clarity_of_thought',
  'sharp_eye',
  'mystic_will',
  'rock_skin',
  'superhuman_strength',
  'improved_reflexes',
  'hawk_eye',
  'mystic_lore',
  'steel_skin',
  'ultimate_strength',
  'incredible_reflexes',
  'eagle_eye',
  'mystic_might',
  'chivalry',
  'piety',
  'deadeye',
  'mystic_vigour',
  'rigour',
  'augury',
  'zeal',
] as const;
export type PrayerId = (typeof PRAYERS)[number];

/**
 * Potions en andere boosts (namen volgen de wiki-calculator); divine- en bastion-varianten geven
 * dezelfde boost als hun basis.
 */
export const POTIONS = [
  'ancient',
  'attack',
  'strength',
  'defence',
  'super_attack',
  'super_strength',
  'super_defence',
  'super_combat',
  'ranging',
  'super_ranging',
  'magic',
  'super_magic',
  'imbued_heart',
  'saturated_heart',
  'overload',
  'overload_plus',
  'smelling_salts',
  'forgotten_brew',
  'moonlight',
  'ruby_harvest',
  'black_warlock',
  'sapphire_glacialis',
] as const;
export type PotionId = (typeof POTIONS)[number];

/** Overige effecten; namen en standaardwaarden volgen de wiki-calculator. */
export interface PlayerBuffs {
  onSlayerTask: boolean;
  inWilderness: boolean;
  /** Kandarin hard diary voltooid (10% meer kans op een bolt-effect). */
  kandarinDiary: boolean;
  chargeSpell: boolean;
  markOfDarknessSpell: boolean;
  forinthrySurge: boolean;
  soulreaperStacks: number;
  baAttackerLevel: number;
  /** Afstand tot het doel in tiles (chinchompa's). */
  chinchompaDistance: number;
  usingSunfireRunes: boolean;
  fragmentOfWind: boolean;
  fragmentOfWater: boolean;
  fragmentOfEarth: boolean;
  fragmentOfFire: boolean;
}

export interface Player {
  skills: Skills;
  /** Handmatige boost per skill; overschrijft voor die skill de boost van de potions. */
  boostOverrides: Partial<Skills>;
  potions: PotionId[];
  prayers: PrayerId[];
  style: CombatStyle;
  equipment: Record<EquipmentSlot, EquipmentPiece | null>;
  /** Item-id van de dart in de blowpipe; alleen van belang bij een blowpipe. */
  blowpipeDartId: number | null;
  /** Gekozen spell (vanaf fase 4). */
  spell: Spell | null;
  buffs: PlayerBuffs;
}
