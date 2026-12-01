/**
 * npm run sync-requirements [-- --ref <commit>]
 *
 * Haalt de level-eisen van items uit de game-cache (export in Joshua-F/osrs-dumps,
 * config/dump.obj) en schrijft ze naar public/data/requirements.json, alleen voor de items die in
 * public/data/equipment.json staan. In de cache staan per item maximaal zeven eisen om het item te
 * dragen (skill + level), plus bij ranged-items het Ranged-level om het te gebruiken (ammo). Bij
 * gemaakte items staat in dezelfde params soms het level om ze te maken; dat laat het script weg
 * (zie MAKE_LEVEL_SKILLS).
 * Daarnaast markeert het items die je in de gewone game niet kunt gebruiken: uit een minigame of
 * spelmodus (interne naam in de cache) en uit Leagues, Deadman Mode of content die niet meer
 * bestaat (categorieën op de OSRS Wiki).
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { parseArgs } from 'node:util';
import { requirementsFileSchema, type RequirementsFile } from '../src/data/schema';
import { fetchWithRetry, resolveCommit, SyncError } from './lib/http';

const REPOSITORY = 'Joshua-F/osrs-dumps';
const OUT = 'public/data/requirements.json';

/** Param-paren in de cache: [param met de skill, param met het level]. */
const WEAR_REQUIREMENT_PARAMS: readonly [number, number][] = [
  [434, 436],
  [435, 437],
  [191, 613],
  [579, 614],
  [610, 615],
  [611, 616],
  [612, 617],
];

/**
 * Productie-skills waarvoor de cache in dezelfde params het level zet om iets te maken, geen eis om
 * het item te dragen. Bij de Fire battlestaff staat er 62 Crafting (het level om hem te maken;
 * dragen kan met 30 Attack en 30 Magic, en die eis staat niet in de cache), bij de Jade ring 13
 * Crafting en bij de Camphor blowpipe (empty) 58 Fletching. In de cache (december 2026) staan
 * deze skills alleen bij items die je maakt of verwerkt (ook bars, unf potions, logs, unstrung bows
 * en bird houses), nooit als draag-eis, dus slaat het script ze over. Echte eisen buiten combat
 * blijven: Agility (crystal armour, Bow of Faerdhinen), Slayer (leaf-bladed wapens, Boots of
 * Brimstone) en Firemaking (Bruma torch).
 */
export const MAKE_LEVEL_SKILLS: ReadonlySet<string> = new Set([
  'crafting',
  'fletching',
  'smithing',
  'herblore',
  'cooking',
  'construction',
]);

/**
 * Ranged-level om een ranged-item te gebruiken (bijvoorbeeld bolts en pijlen). Dezelfde param
 * betekent bij andere items iets anders (bij bijlen het woodcutting-level), dus alleen voor ranged.
 */
const RANGED_USE_PARAM = 23;
const RANGED_CATEGORIES = new Set(['Bow', 'Crossbow', 'Thrown', 'Chinchompas']);

/** Interne namen van items die je alleen in een minigame of speciale spelmodus kunt gebruiken. */
const RESTRICTED_PREFIXES: readonly [prefix: string, label: string][] = [
  ['gauntlet_', 'The Gauntlet'],
  ['barbassault_', 'Barbarian Assault'],
  ['br_', 'Last Man Standing'],
  ['deadman_', 'Deadman Mode'],
  ['pvpa_', 'PvP Arena'],
  ['league_', 'Leagues'],
  ['trailblazer_', 'Leagues'],
];

const SKILL_KEYS: Record<string, string> = {
  attack: 'atk',
  strength: 'str',
  defence: 'def',
  hitpoints: 'hp',
};

interface Item {
  id: number;
  name: string;
  slot: string;
  category: string;
  speed: number;
  isTwoHanded: boolean;
  offensive: Record<string, number>;
  defensive: Record<string, number>;
  bonuses: Record<string, number>;
}

const WIKI_API = 'https://oldschool.runescape.wiki/api.php';
const LEAGUES = 'Leagues';
const DEADMAN = 'Deadman Mode';
const DISCONTINUED = 'Niet meer verkrijgbaar';

interface CategoryMembers {
  query?: { categorymembers: { ns: number; title: string }[] };
  continue?: { cmcontinue: string };
}

/** Pagina's in een wiki-categorie, ook die in subcategorieën (één niveau diep). */
async function categoryPages(category: string, depth = 1): Promise<Set<string>> {
  const pages = new Set<string>();
  let next: string | undefined;
  do {
    const params = new URLSearchParams({
      action: 'query',
      list: 'categorymembers',
      cmtitle: category,
      cmtype: 'page|subcat',
      cmlimit: 'max',
      format: 'json',
      formatversion: '2',
      ...(next ? { cmcontinue: next } : {}),
    });
    const data = (await (await fetchWithRetry(`${WIKI_API}?${params}`)).json()) as CategoryMembers;
    for (const member of data.query?.categorymembers ?? []) {
      if (member.ns === 0) pages.add(member.title);
      else if (member.ns === 14 && depth > 0) {
        for (const page of await categoryPages(member.title, depth - 1)) pages.add(page);
      }
    }
    next = data.continue?.cmcontinue;
  } while (next);
  return pages;
}

/** Subcategorieën van een categorie, bijv. elke League. */
async function subcategories(category: string): Promise<string[]> {
  const params = new URLSearchParams({
    action: 'query',
    list: 'categorymembers',
    cmtitle: category,
    cmtype: 'subcat',
    cmlimit: 'max',
    format: 'json',
    formatversion: '2',
  });
  const data = (await (await fetchWithRetry(`${WIKI_API}?${params}`)).json()) as CategoryMembers;
  return (data.query?.categorymembers ?? []).map((member) => member.title);
}

/** Zelfde slot en exact dezelfde bonussen en snelheid: een cosmetische variant. */
const statsKey = (item: Item): string =>
  JSON.stringify([
    item.slot,
    item.category,
    item.speed,
    item.isTwoHanded,
    item.offensive,
    item.defensive,
    item.bonuses,
  ]);

/** Categorieën die met een bepaald voorvoegsel beginnen, bijv. elk Deadman-seizoen. */
async function categoriesWithPrefix(prefix: string): Promise<string[]> {
  const params = new URLSearchParams({
    action: 'query',
    list: 'allcategories',
    acprefix: prefix,
    aclimit: 'max',
    format: 'json',
    formatversion: '2',
  });
  const data = (await (await fetchWithRetry(`${WIKI_API}?${params}`)).json()) as {
    query?: { allcategories: { category: string }[] };
  };
  return (data.query?.allcategories ?? []).map((c) => `Category:${c.category}`);
}

/** Per item de labels uit wiki-categorieën: Leagues, Deadman Mode en verdwenen content. */
async function wikiLabels(equipment: readonly Item[]): Promise<Map<number, Set<string>>> {
  const leagues = await subcategories('Category:Leagues');
  if (leagues.length < 5) {
    throw new SyncError(`Onverwacht weinig Leagues op de wiki (${leagues.length})`);
  }
  const groups: [string, string[]][] = [
    [LEAGUES, leagues],
    [DEADMAN, ['Category:Deadman seasonal items', ...(await categoriesWithPrefix('Deadman:'))]],
    [DISCONTINUED, ['Category:Discontinued content']],
  ];
  const byName = new Map<string, Item[]>();
  for (const item of equipment) byName.set(item.name, [...(byName.get(item.name) ?? []), item]);

  const labels = new Map<number, Set<string>>();
  for (const [label, categories] of groups) {
    for (const category of categories) {
      for (const page of await categoryPages(category)) {
        for (const item of byName.get(page) ?? []) {
          labels.set(item.id, (labels.get(item.id) ?? new Set()).add(label));
        }
      }
    }
  }
  return labels;
}

interface CacheItem {
  internalName: string;
  params: Map<number, string>;
}

const isRangedItem = (item: Item): boolean =>
  item.slot === 'ammo' || (item.slot === 'weapon' && RANGED_CATEGORIES.has(item.category));

/** Leest per item-id de interne naam en de params uit dump.obj (`// <id>` opent een nieuw item). */
export function parseDump(dump: string): Map<number, CacheItem> {
  const items = new Map<number, CacheItem>();
  let current: CacheItem | null = null;
  for (const raw of dump.split('\n')) {
    const line = raw.trimEnd();
    const id = /^\/\/ (\d+)$/.exec(line);
    if (id) {
      current = { internalName: '', params: new Map() };
      items.set(Number(id[1]), current);
      continue;
    }
    if (!current) continue;
    const name = /^\[(.+)\]$/.exec(line);
    if (name && !current.internalName) current.internalName = name[1]!;
    const param = /^param=param_(\d+),(.+)$/.exec(line);
    if (param) current.params.set(Number(param[1]), param[2]!);
  }
  return items;
}

export function requirementsOf(params: Map<number, string>, item: Item): [string, number][] {
  const requirements: [string, number][] = [];
  for (const [skillParam, levelParam] of WEAR_REQUIREMENT_PARAMS) {
    const skill = params.get(skillParam);
    const level = Number(params.get(levelParam));
    if (skill && !MAKE_LEVEL_SKILLS.has(skill) && Number.isInteger(level) && level > 1) {
      requirements.push([SKILL_KEYS[skill] ?? skill, level]);
    }
  }
  const rangedUse = Number(params.get(RANGED_USE_PARAM));
  if (
    isRangedItem(item) &&
    Number.isInteger(rangedUse) &&
    rangedUse > 1 &&
    !requirements.some(([skill]) => skill === 'ranged')
  ) {
    requirements.push(['ranged', rangedUse]);
  }
  return requirements;
}

async function main(): Promise<void> {
  const { values: args } = parseArgs({ options: { ref: { type: 'string', default: 'master' } } });
  const commit = await resolveCommit(REPOSITORY, args.ref);
  console.log(`Bron: ${REPOSITORY} (${commit ?? args.ref})`);
  const response = await fetchWithRetry(
    `https://raw.githubusercontent.com/${REPOSITORY}/${commit ?? args.ref}/config/dump.obj`,
  );
  const cache = parseDump(await response.text());
  if (cache.size < 10_000) {
    throw new SyncError(`Onverwacht weinig items in dump.obj (${cache.size})`);
  }

  const equipment = JSON.parse(await readFile('public/data/equipment.json', 'utf8')) as Item[];
  const byId = new Map(equipment.map((item) => [item.id, item]));
  const ids = [...byId.keys()].sort((a, b) => a - b);
  const items: RequirementsFile['items'] = {};
  const restricted: RequirementsFile['restricted'] = {};
  const labels = await wikiLabels(equipment);
  for (const id of ids) {
    const entry = cache.get(id);
    const requirements = requirementsOf(entry?.params ?? new Map(), byId.get(id)!);
    if (requirements.length > 0) items[String(id)] = requirements;
    const match = RESTRICTED_PREFIXES.find(([prefix]) => entry?.internalName.startsWith(prefix));
    if (match) labels.set(id, (labels.get(id) ?? new Set()).add(match[1]));
  }
  // Een League-item met een tweeling uit de gewone game (dezelfde stats, bijv. een
  // ornament-variant) bestaat ook gewoon; alleen echte League-items vallen af.
  const regular = new Set(
    equipment.filter((item) => !labels.has(item.id)).map((item) => statsKey(item)),
  );
  for (const [id, set] of labels) {
    if (set.has(LEAGUES) && regular.has(statsKey(byId.get(id)!))) set.delete(LEAGUES);
    // Volgorde: minigame of spelmodus uit de cache, dan Deadman, verdwenen content, Leagues.
    const label =
      [...set].find((l) => ![LEAGUES, DEADMAN, DISCONTINUED].includes(l)) ??
      [DEADMAN, DISCONTINUED, LEAGUES].find((l) => set.has(l));
    if (label) restricted[String(id)] = label;
  }
  const counts = new Map<string, number>();
  for (const label of Object.values(restricted)) counts.set(label, (counts.get(label) ?? 0) + 1);
  console.log(`Niet in de gewone game: ${[...counts].map(([l, n]) => `${n} × ${l}`).join(', ')}`);

  const file = requirementsFileSchema.parse({
    bron: { repository: REPOSITORY, commit, syncedAt: new Date().toISOString() },
    restricted,
    items,
  });
  const lines = Object.entries(file.items).map(
    ([id, reqs]) => `${JSON.stringify(id)}:${JSON.stringify(reqs)}`,
  );
  await writeFile(
    OUT,
    `{"bron":${JSON.stringify(file.bron)},\n"restricted":${JSON.stringify(file.restricted)},\n` +
      `"items":{\n${lines.join(',\n')}\n}}\n`,
  );
  console.log(
    `Klaar: level-eisen van ${lines.length} van de ${ids.length} items en ` +
      `${Object.keys(file.restricted).length} items die alleen in een minigame werken, in ${OUT}.`,
  );
}

// Alleen als script: `import.meta.main`, of vóór Node 22.18 via het pad van het script. Bij een
// import van MAKE_LEVEL_SKILLS, parseDump of requirementsOf (bijv. om ze zonder downloaden op het
// bestaande requirements.json los te laten) downloadt en schrijft het niets.
if (import.meta.main ?? import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error: unknown) => {
    console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
    process.exitCode = 1;
  });
}
