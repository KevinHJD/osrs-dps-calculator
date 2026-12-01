/**
 * npm run sync-requirements [-- --ref <commit>]
 *
 * Haalt de level-eisen van items uit de game-cache (export in Joshua-F/osrs-dumps,
 * config/dump.obj) en schrijft ze naar public/data/requirements.json, alleen voor de items die in
 * public/data/equipment.json staan. In de cache staan per item maximaal zeven eisen om het item te
 * dragen (skill + level), plus bij ranged-items het Ranged-level om het te gebruiken (ammo). Bij
 * gemaakte items staat in dezelfde params soms het level om ze te maken; dat laat het script weg
 * (zie MAKE_LEVEL_SKILLS). Geeft de cache een item geen eis, dan vult het script die aan uit een
 * kleine lijst die met de hand op de OSRS Wiki is nagekeken (MANUAL_REQUIREMENTS: battlestaves,
 * mystic staves en ongeladen varianten).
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
 * dragen kan met 30 Attack en 30 Magic, en die eis staat niet in de cache maar in
 * MANUAL_REQUIREMENTS), bij de Jade ring 13 Crafting en bij de Camphor blowpipe (empty) 58
 * Fletching. In de cache (december 2026) staan deze skills alleen bij items die je maakt of
 * verwerkt (ook bars, unf potions, logs, unstrung bows en bird houses), nooit als draag-eis, dus
 * slaat het script ze over. Echte eisen buiten combat blijven: Agility (crystal armour, Bow of
 * Faerdhinen), Slayer (leaf-bladed wapens, Boots of Brimstone) en Firemaking (Bruma torch).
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

type Requirements = readonly (readonly [skill: string, level: number])[];

const BATTLESTAFF: Requirements = [
  ['magic', 30],
  ['atk', 30],
];
const MYSTIC_STAFF: Requirements = [
  ['magic', 40],
  ['atk', 40],
];
const CRYSTAL_ARMOUR: Requirements = [
  ['def', 70],
  ['agility', 50],
];

/**
 * Draag-eisen die niet in de cache staan, met de hand aangevuld. Bron: de pagina van elk item op de
 * OSRS Wiki (https://oldschool.runescape.wiki/w/<naam>; de eis staat in de eerste alinea, bijv.
 * "requiring 30 Attack and 30 Magic to wield"), nagekeken op 1 december 2026. Alleen voor items
 * waaraan de cache geen eis geeft (withManualRequirements); geeft de cache er na een sync wel een,
 * dan wint de cache en meldt het script dat de regel hier weg kan.
 *
 * Ornament- en kleurvarianten (Lava battlestaff (or), Mystic steam staff (or), Holy Scythe of Vitur
 * (uncharged), Crystal body (Hefin) (inactive) …) staan er niet in: die krijgen in de app via
 * canonicalItemId de eisen van het basisitem. Bewust niet opgenomen: de lege Camphor-, Ironwood- en
 * Rosewood-blowpipe kun je niet dragen (op de wiki en in de cache alleen "Drop", geen "Wield"), en
 * over de Sanguinesti staff (uncharged) spreekt de wiki zichzelf tegen ("equipable: No", maar wel
 * de optie "Wield").
 */
export const MANUAL_REQUIREMENTS: Readonly<Record<number, Requirements>> = {
  // Battlestaves, ook de elementaire en de combinatie-battlestaves: 30 Attack en 30 Magic.
  1391: BATTLESTAFF, // Battlestaff
  1393: BATTLESTAFF, // Fire battlestaff
  1395: BATTLESTAFF, // Water battlestaff
  1397: BATTLESTAFF, // Air battlestaff
  1399: BATTLESTAFF, // Earth battlestaff
  3053: BATTLESTAFF, // Lava battlestaff
  6562: BATTLESTAFF, // Mud battlestaff
  11787: BATTLESTAFF, // Steam battlestaff
  11998: BATTLESTAFF, // Smoke battlestaff
  20730: BATTLESTAFF, // Mist battlestaff
  20736: BATTLESTAFF, // Dust battlestaff
  // Mystic staves: 40 Attack en 40 Magic (de Mystic smoke staff heeft die eis al in de cache).
  1401: MYSTIC_STAFF, // Mystic fire staff
  1403: MYSTIC_STAFF, // Mystic water staff
  1405: MYSTIC_STAFF, // Mystic air staff
  1407: MYSTIC_STAFF, // Mystic earth staff
  3054: MYSTIC_STAFF, // Mystic lava staff
  6563: MYSTIC_STAFF, // Mystic mud staff
  11789: MYSTIC_STAFF, // Mystic steam staff
  20733: MYSTIC_STAFF, // Mystic mist staff
  20739: MYSTIC_STAFF, // Mystic dust staff
  // Ongeladen, lege en inactieve versies die je wel kunt dragen. De wiki noemt per item één eis voor
  // beide versies; de geladen versie (id tussen haakjes) heeft die eis wel in de cache.
  22368: [
    ['magic', 30],
    ['atk', 30],
  ], // Bryophyta's staff (uncharged) (22370)
  22486: [
    ['atk', 80],
    ['str', 90],
  ], // Scythe of Vitur (uncharged) (22325)
  22552: [['magic', 60]], // Thammaron's sceptre (u) (22555)
  27785: [['magic', 60]], // Thammaron's sceptre (au) (27788)
  27662: [['magic', 70]], // Accursed sceptre (u) (27665)
  27676: [['magic', 70]], // Accursed sceptre (au) (27679)
  22542: [['atk', 60]], // Viggora's chainmace (u) (22545)
  27657: [['atk', 70]], // Ursine chainmace (u) (27660)
  20716: [['magic', 50]], // Tome of Fire (empty) (20714)
  25576: [['magic', 50]], // Tome of Water (empty) (25574)
  30066: [['magic', 50]], // Tome of Earth (empty) (30064)
  23973: CRYSTAL_ARMOUR, // Crystal helm (inactive) (23971)
  23977: CRYSTAL_ARMOUR, // Crystal body (inactive) (23975)
  23981: CRYSTAL_ARMOUR, // Crystal legs (inactive) (23979)
};

/** De eisen uit de cache, of als de cache het item geen eis geeft die uit MANUAL_REQUIREMENTS. */
export function withManualRequirements(
  id: number,
  fromCache: [string, number][],
): [string, number][] {
  if (fromCache.length > 0) return fromCache;
  return (MANUAL_REQUIREMENTS[id] ?? []).map(([skill, level]) => [skill, level]);
}

/** Inhoud van requirements.json: één regel per item, zodat een diff per item leesbaar blijft. */
export function formatRequirementsFile(file: RequirementsFile): string {
  const lines = Object.entries(file.items).map(
    ([id, reqs]) => `${JSON.stringify(id)}:${JSON.stringify(reqs)}`,
  );
  return (
    `{"bron":${JSON.stringify(file.bron)},\n"restricted":${JSON.stringify(file.restricted)},\n` +
    `"items":{\n${lines.join(',\n')}\n}}\n`
  );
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
  const manual = new Set<number>();
  for (const id of ids) {
    const entry = cache.get(id);
    const fromCache = requirementsOf(entry?.params ?? new Map(), byId.get(id)!);
    if (fromCache.length === 0 && MANUAL_REQUIREMENTS[id]) manual.add(id);
    const requirements = withManualRequirements(id, fromCache);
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
  const unused = Object.keys(MANUAL_REQUIREMENTS).filter((id) => !manual.has(Number(id)));
  if (unused.length > 0) {
    console.log(
      `Niet gebruikt uit MANUAL_REQUIREMENTS (de cache geeft nu zelf een eis, of het item staat ` +
        `niet in equipment.json; haal ze daar weg): ${unused.join(', ')}`,
    );
  }

  const file = requirementsFileSchema.parse({
    bron: { repository: REPOSITORY, commit, syncedAt: new Date().toISOString() },
    restricted,
    items,
  });
  await writeFile(OUT, formatRequirementsFile(file));
  console.log(
    `Klaar: level-eisen van ${Object.keys(file.items).length} van de ${ids.length} items ` +
      `(${manual.size} met de hand aangevuld) en ${Object.keys(file.restricted).length} items ` +
      `die alleen in een minigame werken, in ${OUT}.`,
  );
}

// Alleen als script: `import.meta.main`, of vóór Node 22.18 via het pad van het script. Bij een
// import van bijv. parseDump, requirementsOf of withManualRequirements (om ze zonder downloaden op
// het bestaande requirements.json los te laten) downloadt en schrijft het niets.
if (import.meta.main ?? import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  main().catch((error: unknown) => {
    console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
    process.exitCode = 1;
  });
}
