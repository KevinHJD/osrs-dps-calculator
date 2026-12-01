import type { BankedFile, BankedRecipe, BankedSkill } from './schema';
import { levelForXp } from './xp';

/*
 * Banked XP: hoeveel XP zit er in je bank voor een skill?
 *
 * - Een product is een recept met XP van deze skill, tot je doel-level. Producten krijgen hun
 *   ingrediënten uit je bank, uit een shop (als dat aan staat) of uit een tussenrecept: grimy herb
 *   → schoonmaken (XP) → unfinished potion → potion, of unicorn horn → fijnmaken → dust.
 * - Volgorde: het product met de meeste XP per schaars ingrediënt eerst (shop-items tellen niet als
 *   schaars). Zo gaan je ranarrs naar prayer potions zolang je snape grass hebt, en daarna naar het
 *   volgende beste product.
 * - Daarna op levelvolgorde: wat je op je huidige level kunt maken, levert XP op tot het level van
 *   het volgende product. Kom je daar niet aan, dan zegt de uitkomst welk level je eerst nodig hebt.
 */

export interface BankedOptions {
  skill: BankedSkill;
  startXp: number;
  /** Alleen producten tot en met dit level (je doel). */
  levelCap: number;
  /** Ingrediënten die in een shop te koop zijn, tellen als onbeperkt beschikbaar. */
  buyShopItems: boolean;
}

export interface BankedLine {
  recipe: BankedRecipe;
  count: number;
  /** XP van deze producten, inclusief tussenstappen zoals schoonmaken. */
  xp: number;
  /** Hoogste level dat nodig is voor het product en zijn tussenstappen. */
  level: number;
  /** Uit je bank gebruikt (naam zoals in je bank → aantal). */
  used: Record<string, number>;
  /** Te kopen in een shop. */
  bought: Record<string, number>;
}

export interface ShoppingItem {
  name: string;
  qty: number;
  price: number;
  shops: string[];
}

export interface BankedResult {
  /** Alle producten, op levelvolgorde. */
  lines: BankedLine[];
  totalXp: number;
  /** XP die je achter elkaar kunt maken zonder tussendoor te trainen. */
  usableXp: number;
  /** Level dat je eerst moet halen voor de rest van je bank, of null als alles kan. */
  blockedAt: number | null;
  shopping: ShoppingItem[];
  /** Ingrediënten van deze skill die overblijven. */
  leftovers: { name: string; qty: number }[];
}

const key = (name: string) => name.trim().toLowerCase();

/** Kleinste XP per schaars ingrediënt waarvoor we iets uit je bank omzetten. */
const MIN_XP_PER_UNIT = 1;

export function bankedXp(
  bank: Readonly<Record<string, number>>,
  data: BankedFile,
  options: BankedOptions,
): BankedResult {
  const names = new Map<string, string>();
  const stock = new Map<string, number>();
  for (const [name, qty] of Object.entries(bank)) {
    if (!(qty > 0)) continue;
    names.set(key(name), name);
    stock.set(key(name), (stock.get(key(name)) ?? 0) + qty);
  }
  const original = new Map(stock);
  const label = (k: string) => names.get(k) ?? k;

  const recipes = data.recipes.filter(
    (r) => (r.skill === options.skill || r.skill === null) && r.level <= options.levelCap,
  );

  // Per item het recept dat het maakt: het eenvoudigste (minste ingrediënten, laagste level).
  const sources = new Map<string, BankedRecipe>();
  for (const recipe of recipes) {
    if (!recipe.output) continue;
    const k = key(recipe.output);
    const current = sources.get(k);
    if (
      !current ||
      recipe.materials.length < current.materials.length ||
      (recipe.materials.length === current.materials.length && recipe.level < current.level)
    )
      sources.set(k, recipe);
  }

  const buyable = (k: string) => options.buyShopItems && data.shops[k] !== undefined;

  /** Hoeveel je van een item kunt krijgen, zonder iets te verbruiken. */
  const obtainable = (k: string, seen: ReadonlySet<string> = new Set()): number => {
    if (buyable(k)) return Infinity;
    let total = stock.get(k) ?? 0;
    const source = sources.get(k);
    if (source && !seen.has(k)) {
      const next = new Set(seen).add(k);
      const crafts = Math.min(
        ...source.materials.map(([m, q]) => Math.floor(obtainable(key(m), next) / q)),
      );
      if (Number.isFinite(crafts)) total += crafts * source.outputQty;
    }
    return total;
  };

  /** Verbruikt een aantal van een item: eerst uit je bank, dan kopen of zelf maken. */
  const consume = (k: string, qty: number, line: BankedLine, seen: ReadonlySet<string>) => {
    const have = stock.get(k) ?? 0;
    const fromBank = Math.min(have, qty);
    if (fromBank > 0) {
      stock.set(k, have - fromBank);
      if (original.has(k)) line.used[label(k)] = (line.used[label(k)] ?? 0) + fromBank;
    }
    const rest = qty - fromBank;
    if (rest <= 0) return;
    if (buyable(k)) {
      const name = label(k) === k ? displayName(k, recipes) : label(k);
      line.bought[name] = (line.bought[name] ?? 0) + rest;
      return;
    }
    const source = sources.get(k);
    if (!source || seen.has(k)) return; // kan niet: obtainable rekende er al op dat het er is
    const crafts = Math.ceil(rest / source.outputQty);
    const next = new Set(seen).add(k);
    for (const [m, q] of source.materials) consume(key(m), crafts * q, line, next);
    if (source.skill === options.skill) {
      line.xp += crafts * source.xp;
      line.level = Math.max(line.level, source.level);
    }
    const surplus = crafts * source.outputQty - rest;
    if (surplus > 0) stock.set(k, (stock.get(k) ?? 0) + surplus);
  };

  const scarce = (recipe: BankedRecipe) =>
    Math.max(
      1,
      recipe.materials.reduce((sum, [m, q]) => sum + (buyable(key(m)) ? 0 : q), 0),
    );
  const products = recipes
    .filter((r) => r.skill === options.skill && r.xp > 0)
    .filter((r) => r.xp / scarce(r) >= MIN_XP_PER_UNIT)
    .sort((a, b) => b.xp / scarce(b) - a.xp / scarce(a) || a.level - b.level);

  const lines: BankedLine[] = [];
  for (const recipe of products) {
    const count = Math.min(...recipe.materials.map(([m, q]) => Math.floor(obtainable(key(m)) / q)));
    // Alles te koop: geen banked XP, dat is gewoon trainen.
    if (!Number.isFinite(count) || count <= 0) continue;
    const line: BankedLine = {
      recipe,
      count,
      xp: count * recipe.xp,
      level: recipe.level,
      used: {},
      bought: {},
    };
    for (const [m, q] of recipe.materials) consume(key(m), count * q, line, new Set());
    if (recipe.output) {
      const k = key(recipe.output);
      stock.set(k, (stock.get(k) ?? 0) + count * recipe.outputQty);
      if (!names.has(k)) names.set(k, recipe.output);
    }
    lines.push(line);
  }

  // Levelvolgorde: hoe ver kom je zonder tussendoor te trainen?
  lines.sort((a, b) => a.level - b.level || b.xp - a.xp);
  let xp = options.startXp;
  let blockedAt: number | null = null;
  for (const line of lines) {
    if (blockedAt === null && levelForXp(xp) >= line.level) xp += line.xp;
    else blockedAt ??= line.level;
  }

  const shopping = new Map<string, number>();
  for (const line of lines)
    for (const [name, qty] of Object.entries(line.bought))
      shopping.set(name, (shopping.get(name) ?? 0) + qty);

  // Restanten: ingrediënten van deze skill, maar geen eindproducten (een potion uit je bank is
  // geen "over" herb). Eindproduct = gemaakt uit twee of meer schaarse ingrediënten.
  const ingredients = new Set(
    data.recipes
      .filter((r) => r.skill === options.skill || r.skill === null)
      .flatMap((r) => r.materials.map(([m]) => key(m))),
  );
  const finished = new Set(
    data.recipes
      .filter((r) => r.skill === options.skill && r.output && scarce(r) >= 2)
      .map((r) => key(r.output ?? '')),
  );
  const leftovers = [...original.keys()]
    .filter((k) => ingredients.has(k) && !finished.has(k) && !buyable(k))
    .filter((k) => (stock.get(k) ?? 0) > 0)
    .map((k) => ({ name: label(k), qty: stock.get(k) ?? 0 }))
    .sort((a, b) => b.qty - a.qty);

  return {
    lines,
    totalXp: lines.reduce((sum, line) => sum + line.xp, 0),
    usableXp: xp - options.startXp,
    blockedAt,
    shopping: [...shopping]
      .map(([name, qty]) => {
        const shop = data.shops[key(name)];
        return { name, qty, price: shop?.price ?? 0, shops: shop?.shops ?? [] };
      })
      .sort((a, b) => b.qty * b.price - a.qty * a.price || a.name.localeCompare(b.name)),
    leftovers,
  };
}

/** Naam zoals in de game ("Vial of water") voor een item dat niet in je bank staat. */
function displayName(k: string, recipes: readonly BankedRecipe[]): string {
  for (const recipe of recipes) for (const [m] of recipe.materials) if (key(m) === k) return m;
  return k;
}
