// Hoort bij de overgenomen rekenkern; gegenereerd door `npm run vendor-engine`.
import type { EquipmentPiece } from '../types/Player';
import type { Spell } from '../types/Spell';

/** Monster zoals in public/data/monsters.json. */
export interface RawMonster {
  id: number;
  name: string;
  version: string;
  image: string;
  level: number;
  size: number;
  speed: number;
  style: string[] | null;
  max_hit: string | number;
  skills: { atk: number; def: number; hp: number; magic: number; ranged: number; str: number };
  offensive: { atk: number; magic: number; magic_str: number; ranged: number; ranged_str: number; str: number };
  defensive: {
    stab: number; slash: number; crush: number; magic: number;
    light: number; standard: number; heavy: number; flat_armour: number;
  };
  attributes: string[];
  is_slayer_monster: boolean;
  weakness: { element: string; severity: number } | null;
  immunities: { burn: string | null };
}

/*
 * De wiki-calculator importeert zijn JSON-data rechtstreeks. Hier zijn het lijsten die de app (of de
 * testsetup) vult met registerData(), zodat de data niet in de JavaScript-bundel terechtkomt.
 */
export const equipmentData: EquipmentPiece[] = [];
export const monstersData: RawMonster[] = [];
export const spellsData: Spell[] = [];

export function registerData(data: {
  equipment: readonly EquipmentPiece[];
  monsters: readonly RawMonster[];
  spells: readonly Spell[];
}): void {
  equipmentData.splice(0, equipmentData.length, ...data.equipment);
  monstersData.splice(0, monstersData.length, ...data.monsters);
  spellsData.splice(0, spellsData.length, ...data.spells);
}
