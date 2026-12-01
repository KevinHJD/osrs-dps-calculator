/**
 * npm run sync-recipes
 *
 * Haalt de recepten van de OSRS Wiki op (bucket "recipe": welk item je maakt en met welke skills en
 * levels) en schrijft per uitrustingsitem de makkelijkste manier om het te maken naar
 * public/data/recipes.json. Zo ziet een Ironman wat hij zelf kan maken (Fletching, Crafting, Magic
 * voor het enchanten van bolts …).
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { requirementsFileSchema, type RequirementsFile } from '../src/data/schema';
import { normalize } from '../src/ui/labels';
import { fetchWithRetry, SyncError } from './lib/http';

const API = 'https://oldschool.runescape.wiki/api.php';
const OUT = 'public/data/recipes.json';
const PAGE = 1000;

const SKILL_KEYS: Record<string, string> = {
  Attack: 'atk',
  Strength: 'str',
  Defence: 'def',
  Ranged: 'ranged',
  Magic: 'magic',
  Hitpoints: 'hp',
  Prayer: 'prayer',
};

const productionSchema = z.object({
  skills: z
    .array(z.object({ name: z.string(), level: z.union([z.string(), z.number()]) }))
    .default([]),
  output: z.union([z.object({ name: z.string() }), z.string(), z.array(z.unknown())]).optional(),
});

interface Item {
  id: number;
  name: string;
  version: string;
}

async function fetchRecipes(): Promise<{ page: string; production: string }[]> {
  const rows: { page: string; production: string }[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const query = `bucket('recipe').select('page_name','production_json').limit(${PAGE}).offset(${offset}).run()`;
    const url = `${API}?action=bucket&format=json&query=${encodeURIComponent(query)}`;
    const json = (await (await fetchWithRetry(url)).json()) as {
      bucket?: { page_name: string; production_json: string }[];
      error?: string;
    };
    if (!json.bucket)
      throw new SyncError(`De wiki gaf geen recepten terug: ${json.error ?? 'onbekende fout'}`);
    rows.push(...json.bucket.map((r) => ({ page: r.page_name, production: r.production_json })));
    if (json.bucket.length < PAGE) return rows;
  }
}

async function main(): Promise<void> {
  const equipment = JSON.parse(await readFile('public/data/equipment.json', 'utf8')) as Item[];
  // Naam (ook met versie, zoals in de game: "Toxic blowpipe (empty)") → alle id's met die basisnaam.
  const index = new Map<string, number[]>();
  const idsByName = new Map<string, number[]>();
  for (const item of equipment)
    idsByName.set(item.name, [...(idsByName.get(item.name) ?? []), item.id]);
  for (const item of equipment) {
    const ids = idsByName.get(item.name) ?? [];
    index.set(normalize(item.name), ids);
    if (item.version) index.set(normalize(`${item.name} (${item.version})`), ids);
  }

  const recipes = await fetchRecipes();
  console.log(`Recepten op de wiki: ${recipes.length}`);
  const best = new Map<number, [string, number][]>();
  for (const recipe of recipes) {
    let production: z.infer<typeof productionSchema>;
    try {
      production = productionSchema.parse(JSON.parse(recipe.production));
    } catch {
      continue;
    }
    const output = production.output;
    const outputName =
      typeof output === 'object' && output !== null && 'name' in output ? output.name : recipe.page;
    const ids = index.get(normalize(String(outputName))) ?? index.get(normalize(recipe.page));
    if (!ids) continue;
    const requirements = production.skills
      .map((s): [string, number] => [SKILL_KEYS[s.name] ?? s.name.toLowerCase(), Number(s.level)])
      .filter(([, level]) => Number.isInteger(level) && level > 1);
    // Recepten zonder skill-eis (vergiftigen, opladen, sets samenvoegen) zeggen niets over wat je kunt maken.
    if (requirements.length === 0) continue;
    const hardest = Math.max(...requirements.map(([, level]) => level));
    for (const id of ids) {
      const current = best.get(id);
      const currentHardest = current ? Math.max(...current.map(([, level]) => level)) : Infinity;
      if (!current || hardest < currentHardest) best.set(id, requirements);
    }
  }

  const items: RequirementsFile['items'] = {};
  for (const [id, requirements] of [...best].sort(([a], [b]) => a - b)) {
    if (requirements.length > 0) items[String(id)] = requirements;
  }
  const file = requirementsFileSchema.parse({
    bron: {
      repository: 'oldschool.runescape.wiki (bucket recipe)',
      commit: null,
      syncedAt: new Date().toISOString(),
    },
    restricted: {},
    items,
  });
  const lines = Object.entries(file.items).map(
    ([id, reqs]) => `${JSON.stringify(id)}:${JSON.stringify(reqs)}`,
  );
  await writeFile(
    OUT,
    `{"bron":${JSON.stringify(file.bron)},\n"restricted":{},\n"items":{\n${lines.join(',\n')}\n}}\n`,
  );
  console.log(`Klaar: maak-eisen van ${lines.length} uitrustingsitems in ${OUT}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
  process.exitCode = 1;
});
