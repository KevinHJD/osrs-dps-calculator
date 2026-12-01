/** Monster-eigenschappen die invloed hebben op de berekening (salve, dragon hunter, bolts …). */
export const MONSTER_ATTRIBUTES = [
  'demon',
  'dragon',
  'fiery',
  'flying',
  'golem',
  'kalphite',
  'leafy',
  'penance',
  'rat',
  'shade',
  'spectral',
  'undead',
  'vampyre1',
  'vampyre2',
  'vampyre3',
  'xerician',
] as const;
export type MonsterAttribute = (typeof MONSTER_ATTRIBUTES)[number];

export const ELEMENTS = ['air', 'water', 'earth', 'fire'] as const;
export type Element = (typeof ELEMENTS)[number];

export interface MonsterSkills {
  atk: number;
  def: number;
  hp: number;
  magic: number;
  ranged: number;
  str: number;
}

export interface MonsterOffensive {
  atk: number;
  str: number;
  magic: number;
  magic_str: number;
  ranged: number;
  ranged_str: number;
}

/** Verdedigingsbonussen; light/standard/heavy gelden voor ranged, afhankelijk van het wapen. */
export interface MonsterDefensive {
  stab: number;
  slash: number;
  crush: number;
  magic: number;
  light: number;
  standard: number;
  heavy: number;
  flat_armour: number;
}

/** Eén monster (of één versie/fase daarvan) uit monsters.json. Veldnamen volgen de bron-data. */
export interface Monster {
  id: number;
  name: string;
  /** Versie of fase, bijvoorbeeld 'Normal' of 'Phase 2'; leeg als er maar één is. */
  version: string;
  image: string;
  level: number;
  size: number;
  speed: number;
  style: string[] | null;
  /** Max hit als tekst uit de wiki (kan meerdere waarden bevatten). */
  max_hit: string;
  skills: MonsterSkills;
  offensive: MonsterOffensive;
  defensive: MonsterDefensive;
  attributes: MonsterAttribute[];
  is_slayer_monster: boolean;
  weakness: { element: Element; severity: number } | null;
  immunities: { burn: string | null };
}
