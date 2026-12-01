/** De elf uitrustingsslots, in de volgorde van het Equipment Stats-scherm. */
export const EQUIPMENT_SLOTS = [
  'head',
  'cape',
  'neck',
  'ammo',
  'weapon',
  'body',
  'shield',
  'legs',
  'hands',
  'feet',
  'ring',
] as const;
export type EquipmentSlot = (typeof EQUIPMENT_SLOTS)[number];

/** Wapencategorieën zoals ze in de wiki-data voorkomen; ze bepalen onder meer de aanvalsstijlen. */
export const WEAPON_CATEGORIES = [
  '2h Sword',
  'Axe',
  'Banner',
  'Bladed Staff',
  'Blaster',
  'Bludgeon',
  'Blunt',
  'Bow',
  'Bulwark',
  'Chinchompas',
  'Claw',
  'Crossbow',
  'Extending Chain Mace',
  'Flail',
  'Gun',
  'Multi-Melee',
  'Partisan',
  'Pickaxe',
  'Polearm',
  'Polestaff',
  'Powered Book',
  'Powered Staff',
  'Salamander',
  'Scythe',
  'Slash Sword',
  'Spear',
  'Spiked',
  'Stab Sword',
  'Staff',
  'Thrown',
  'Unarmed',
  'Whip',
] as const;
export type WeaponCategory = (typeof WEAPON_CATEGORIES)[number];

/** Aanvals- of verdedigingsbonussen per aanvalstype. */
export interface StyleBonuses {
  stab: number;
  slash: number;
  crush: number;
  magic: number;
  ranged: number;
}

/** Overige bonussen; magic_str is in tienden van een procent (bijv. 150 = 15%). */
export interface OtherBonuses {
  str: number;
  ranged_str: number;
  magic_str: number;
  prayer: number;
}

/** Eén item uit equipment.json. Veldnamen volgen de bron-data. */
export interface EquipmentPiece {
  id: number;
  name: string;
  /** Leeg, of een variant zoals 'Charged' of 'Empty'. */
  version: string;
  slot: EquipmentSlot;
  /** Bestandsnaam van de afbeelding op de OSRS Wiki. */
  image: string;
  /** Aanvalssnelheid in ticks van 0,6 seconde (alleen relevant voor wapens). */
  speed: number;
  category: WeaponCategory | '';
  isTwoHanded: boolean;
  weight: number;
  offensive: StyleBonuses;
  defensive: StyleBonuses;
  bonuses: OtherBonuses;
}
