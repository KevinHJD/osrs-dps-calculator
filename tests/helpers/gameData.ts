import { readFileSync } from 'node:fs';
import type { GameData } from '../../src/data/gameData';
import { dataMetaSchema, requirementsFileSchema } from '../../src/data/schema';
import type { EquipmentPiece, Monster, Spell } from '../../src/engine';

/** Bouwt dezelfde GameData als de app, maar uit de bestanden in public/data (zonder fetch). */
export function readGameData(): GameData {
  const read = (file: string): unknown =>
    JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8'));
  const equipment = read('equipment.json') as EquipmentPiece[];
  const monsters = read('monsters.json') as Monster[];
  const requirements = requirementsFileSchema.parse(read('requirements.json'));
  const monstersByName = new Map<string, Monster[]>();
  for (const monster of monsters)
    monstersByName.set(monster.name, [...(monstersByName.get(monster.name) ?? []), monster]);
  return {
    meta: dataMetaSchema.parse(read('meta.json')),
    equipment,
    monsters,
    spells: read('spells.json') as Spell[],
    requirements: requirements.items,
    restricted: requirements.restricted,
    aliases: read('equipment_aliases.json') as Record<string, number>,
    recipes: requirementsFileSchema.parse(read('recipes.json')).items,
    itemsById: new Map(equipment.map((item) => [item.id, item])),
    monstersByName,
  };
}
