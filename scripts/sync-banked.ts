/**
 * npm run sync-banked
 *
 * Haalt de recepten (bucket "recipe") en de shops (bucket "storeline") van de OSRS Wiki op voor de
 * banked-XP-berekening in de skill calculator, en schrijft public/data/banked.json:
 * - recepten met één skill uit BANKED_SKILLS: materialen met aantallen, level en XP;
 * - hulprecepten zonder skill: alleen het fijnmaken van gangbare secondaries met een pestle and
 *   mortar (unicorn horn → dust), nooit iets waardevols;
 * - per ingrediënt of het in een shop voor coins te koop is, met de laagste prijs (geen
 *   beloningswinkels met punten, en geen schijnprijzen van miljarden).
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { writeFile } from 'node:fs/promises';
import { z } from 'zod';
import {
  BANKED_SKILLS,
  bankedFileSchema,
  type BankedFile,
  type BankedRecipe,
  type BankedSkill,
} from '../src/planner/schema';
import { fetchWithRetry, SyncError } from './lib/http';

const WIKI = 'https://oldschool.runescape.wiki';
const API = `${WIKI}/api.php`;
const OUT = 'public/data/banked.json';
const PAGE = 1000;

/**
 * Hulprecepten zonder skill die de berekening mag gebruiken: alleen het fijnmaken van gangbare
 * secondaries. Nooit iets waardevols (Venator shard, Nihil shard, superior dragon bones …).
 */
const HELPER_OUTPUTS = new Set([
  'chocolate dust',
  'crushed nest',
  'dragon scale dust',
  'goat horn dust',
  'kebbit teeth dust',
  'lava scale shard',
  'unicorn horn dust',
]);

/** Duurder dan dit telt niet als "te koop" (de wiki zet soms 10 miljard voor "niet te koop"). */
const MAX_SHOP_PRICE = 50_000;

/** Producten die alleen in een minigame of quest iets doen (Mastering Mixology-pasta's). */
const SKIP_OUTPUT = /\bpaste$/i;

const num = (value: unknown): number => Number(String(value ?? '').replace(/,/g, ''));

const productionSchema = z.object({
  skills: z
    .array(z.object({ name: z.string(), level: z.unknown(), experience: z.unknown() }))
    .nullish(),
  materials: z.array(z.object({ name: z.string(), quantity: z.unknown() })).nullish(),
  output: z
    .union([z.object({ name: z.string().nullish(), quantity: z.unknown() }), z.unknown()])
    .nullish(),
  tools: z.unknown().optional(),
});

async function bucket<T>(name: string, fields: string[]): Promise<T[]> {
  const rows: T[] = [];
  for (let offset = 0; ; offset += PAGE) {
    const select = fields.map((f) => `'${f}'`).join(',');
    const query = `bucket('${name}').select(${select}).limit(${PAGE}).offset(${offset}).run()`;
    const url = `${API}?action=bucket&format=json&query=${encodeURIComponent(query)}`;
    const json = (await (await fetchWithRetry(url)).json()) as { bucket?: T[]; error?: string };
    if (!json.bucket) throw new SyncError(`Bucket ${name}: ${json.error ?? 'geen antwoord'}`);
    rows.push(...json.bucket);
    if (json.bucket.length < PAGE) return rows;
  }
}

const skillKey = (name: string): BankedSkill | null => {
  const key = name.trim().toLowerCase();
  return (BANKED_SKILLS as readonly string[]).includes(key) ? (key as BankedSkill) : null;
};

/** Zet één rij uit de bucket "recipe" om; null als hij niet bruikbaar is. */
export function toBankedRecipe(productionJson: string): BankedRecipe | null {
  let production: z.infer<typeof productionSchema>;
  try {
    production = productionSchema.parse(JSON.parse(productionJson));
  } catch {
    return null;
  }
  const skills = production.skills ?? [];
  if (skills.length > 1) return null; // bijv. Degrime (ook Magic): niet als hoofdroute
  let skill: BankedSkill | null = null;
  let level = 1;
  let xp = 0;
  // Zonder skill alleen het fijnmaken van gangbare secondaries (zie HELPER_OUTPUTS).
  if (skills.length === 0) {
    const out = production.output as { name?: string | null } | null | undefined;
    if (
      !HELPER_OUTPUTS.has(
        String(out?.name ?? '')
          .trim()
          .toLowerCase(),
      )
    )
      return null;
    if (!/pestle and mortar/i.test(String(production.tools ?? ''))) return null;
  }
  if (skills.length === 1) {
    skill = skillKey(skills[0]!.name);
    if (!skill) return null;
    level = num(skills[0]!.level);
    xp = num(skills[0]!.experience);
    if (!Number.isInteger(level) || level < 1 || level > 99 || !Number.isFinite(xp) || xp < 0)
      return null;
  }
  const materials = (production.materials ?? []).map((m): [string, number] => [
    m.name.trim(),
    num(m.quantity),
  ]);
  if (materials.length === 0 || materials.some(([name, q]) => !name || !(q > 0))) return null;
  const out = production.output as { name?: string | null; quantity?: unknown } | null | undefined;
  const output = typeof out?.name === 'string' && out.name.trim() ? out.name.trim() : null;
  const outputQty = output ? num(out?.quantity) || 1 : 1;
  if (output && SKIP_OUTPUT.test(output)) return null;
  return { skill, level, xp, output, outputQty, materials };
}

async function main(): Promise<void> {
  const rows = await bucket<{ page_name: string; production_json: string }>('recipe', [
    'page_name',
    'production_json',
  ]);
  console.log(`Recepten op de wiki: ${rows.length}`);

  const seen = new Set<string>();
  const skillRecipes: BankedRecipe[] = [];
  const helpers: BankedRecipe[] = [];
  for (const row of rows) {
    const recipe = toBankedRecipe(row.production_json);
    if (!recipe) continue;
    const id = JSON.stringify(recipe);
    if (seen.has(id)) continue; // zelfde recept bij een ander fornuis of anvil
    seen.add(id);
    (recipe.skill ? skillRecipes : helpers).push(recipe);
  }
  const materials = new Set(skillRecipes.flatMap((r) => r.materials.map(([m]) => m.toLowerCase())));
  const usefulHelpers = helpers.filter(
    (r) => r.output && materials.has(r.output.toLowerCase()) && r.materials.length === 1,
  );
  for (const helper of usefulHelpers)
    for (const [m] of helper.materials) materials.add(m.toLowerCase());

  const shopRows = await bucket<{
    sold_item?: string;
    sold_by?: string;
    store_sell_price?: string;
    store_currency?: string;
  }>('storeline', ['sold_item', 'sold_by', 'store_sell_price', 'store_currency']);
  console.log(`Shopregels op de wiki: ${shopRows.length}`);
  const shops: BankedFile['shops'] = {};
  for (const row of shopRows) {
    const item = row.sold_item?.trim();
    const price = num(row.store_sell_price);
    if (!item || !row.sold_by || !Number.isFinite(price)) continue;
    if ((row.store_currency ?? 'Coins').trim() !== 'Coins') continue;
    const key = item.toLowerCase();
    if (!materials.has(key)) continue;
    const shop = row.sold_by.replace(/\.$/, '').trim();
    // Beloningswinkels betalen met punten, en een "prijs" van miljarden betekent: niet te koop.
    if (/reward/i.test(shop) || price > MAX_SHOP_PRICE) continue;
    const entry = shops[key];
    if (!entry) shops[key] = { price, shops: [shop] };
    else {
      entry.price = Math.min(entry.price, price);
      if (!entry.shops.includes(shop)) entry.shops.push(shop);
    }
  }

  const recipes = [...skillRecipes, ...usefulHelpers].sort(
    (a, b) =>
      (a.skill ?? '').localeCompare(b.skill ?? '') ||
      a.level - b.level ||
      (a.output ?? '').localeCompare(b.output ?? ''),
  );
  for (const skill of BANKED_SKILLS)
    console.log(`  ${skill}: ${recipes.filter((r) => r.skill === skill).length} recepten`);
  console.log(
    `Hulprecepten: ${usefulHelpers.length} · te koop: ${Object.keys(shops).length} items`,
  );

  const file = bankedFileSchema.parse({
    bron: { wiki: WIKI, syncedAt: new Date().toISOString() },
    recipes,
    shops,
  } satisfies BankedFile);
  const lines = file.recipes.map((r) => JSON.stringify(r));
  await writeFile(
    OUT,
    `{"bron":${JSON.stringify(file.bron)},\n"recipes":[\n${lines.join(',\n')}\n],\n"shops":${JSON.stringify(file.shops)}}\n`,
  );
  console.log(`Geschreven: ${OUT}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
  process.exitCode = 1;
});
