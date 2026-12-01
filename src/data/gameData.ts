import { createContext, useContext } from 'react';
import {
  registerEngineData,
  type EquipmentPiece,
  type Monster,
  type RequirementsTable,
  type Spell,
} from '../engine';
import { dataUrl, loadDataMeta } from './meta';
import type { DataMeta, RequirementsFile } from './schema';

/** Alle data van de app, met handige opzoektabellen. */
export interface GameData {
  meta: DataMeta;
  equipment: EquipmentPiece[];
  monsters: Monster[];
  spells: Spell[];
  requirements: RequirementsTable;
  /** Items die alleen in een minigame of spelmodus werken, met de naam daarvan. */
  restricted: Readonly<Record<string, string>>;
  /** Maak-eisen per item (recepten van de wiki): skills en levels om het zelf te maken. */
  recipes: RequirementsTable;
  /** Varianten van items (geladen, leeg, (l) …): id van de variant → id van het basisitem. */
  aliases: Readonly<Record<string, number>>;
  itemsById: ReadonlyMap<number, EquipmentPiece>;
  /** Monsters per naam (alle versies en fases). */
  monstersByName: ReadonlyMap<string, Monster[]>;
}

async function loadJson<T>(file: string, signal?: AbortSignal): Promise<T> {
  const response = await fetch(dataUrl(file), { signal });
  if (!response.ok) throw new Error(`${file} kon niet worden geladen (HTTP ${response.status})`);
  return (await response.json()) as T;
}

/** Laadt de data (gevalideerd bij npm run sync-data en in CI) en geeft die aan de rekenkern. */
export async function loadGameData(signal?: AbortSignal): Promise<GameData> {
  const [meta, equipment, monsters, spells, requirements, aliases, recipes] = await Promise.all([
    loadDataMeta(signal),
    loadJson<EquipmentPiece[]>('equipment.json', signal),
    loadJson<Monster[]>('monsters.json', signal),
    loadJson<Spell[]>('spells.json', signal),
    loadJson<RequirementsFile>('requirements.json', signal),
    loadJson<Record<string, number>>('equipment_aliases.json', signal),
    loadJson<RequirementsFile>('recipes.json', signal),
  ]);
  registerEngineData({ equipment, monsters, spells });
  const monstersByName = new Map<string, Monster[]>();
  for (const monster of monsters) {
    const list = monstersByName.get(monster.name);
    if (list) list.push(monster);
    else monstersByName.set(monster.name, [monster]);
  }
  return {
    meta,
    equipment,
    monsters,
    spells,
    requirements: requirements.items,
    restricted: requirements.restricted,
    aliases,
    recipes: recipes.items,
    itemsById: new Map(equipment.map((item) => [item.id, item])),
    monstersByName,
  };
}

export const GameDataContext = createContext<GameData | null>(null);

export function useGameData(): GameData {
  const data = useContext(GameDataContext);
  if (!data) throw new Error('useGameData moet binnen GameDataProvider worden gebruikt');
  return data;
}
