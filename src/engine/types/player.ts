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
  name: string;
  type: CombatType | null;
  stance: Stance;
}

export interface Skills {
  atk: number;
  str: number;
  def: number;
  ranged: number;
  magic: number;
  hp: number;
  prayer: number;
}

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

/** Potions en andere boosts; divine- en bastion-varianten geven dezelfde boost als hun basis. */
export const POTIONS = [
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
  'ancient_brew',
  'forgotten_brew',
  'moonlight',
  'ruby_harvest',
  'black_warlock',
  'sapphire_glacialis',
] as const;
export type PotionId = (typeof POTIONS)[number];

export interface PlayerBuffs {
  onSlayerTask: boolean;
  kandarinHardDiary: boolean;
  inWilderness: boolean;
  /** Charge-spell actief (fase 4). */
  chargeSpell: boolean;
}

export interface Player {
  skills: Skills;
  /** Boosts boven het basislevel; afgeleid van potions en handmatig aan te passen. */
  boosts: Skills;
  potions: PotionId[];
  prayers: PrayerId[];
  style: CombatStyle;
  equipment: Record<EquipmentSlot, EquipmentPiece | null>;
  /** Gekozen spell (vanaf fase 4). */
  spell: Spell | null;
  buffs: PlayerBuffs;
}
