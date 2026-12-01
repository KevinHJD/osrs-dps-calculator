/**
 * npm run sync-requirements [-- --ref <commit>]
 *
 * Haalt de level-eisen van items uit de game-cache (export in Joshua-F/osrs-dumps,
 * config/dump.obj) en schrijft ze naar public/data/requirements.json, alleen voor de items die in
 * public/data/equipment.json staan. In de cache staan per item maximaal zeven eisen om het item te
 * dragen (skill + level), plus bij ranged-items het Ranged-level om het te gebruiken (ammo).
 * Sommige items hebben daar geen eis, terwijl ze er in de game wel een hebben (bijv. de Hueycoatl
 * hide coif: 70 Ranged, 40 Defence). Voor die items komt de eis uit de Skill Guide van de game
 * (config/dump.dbrow, tabel skill_features), en voor losse stukken van bekende sets uit een korte
 * lijst die op de wiki is nagekeken.
 * Daarnaast markeert het items die je in de gewone game niet kunt gebruiken: uit een minigame of
 * spelmodus (interne naam in de cache) en uit Leagues, Deadman Mode of content die niet meer
 * bestaat (categorieën op de OSRS Wiki).
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { readFile, writeFile } from 'node:fs/promises';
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
  // Bounty Hunter-varianten (bh): PvP-winkelitems die na korte tijd verslijten.
  ['bh_', 'Bounty Hunter'],
];

/**
 * Uitzonderingen op de voorvoegsels hierboven: de beloningen uit Barbarian Assault (de
 * Penance-uitrusting, zoals de fighter torso) draag je overal. Alleen de BA-pijlen werken alleen
 * in de minigame.
 */
const UNRESTRICTED_PREFIXES: readonly string[] = ['barbassault_penance_'];

/**
 * Namen die altijd buiten de gewone game vallen, ook met dezelfde stats als een gewoon item:
 * (bh)-items werken alleen in PvP-gebieden, echo-items komen uit Leagues, en (beta)-items uit een
 * bètawereld.
 */
const RESTRICTED_NAMES: readonly [pattern: RegExp, label: string][] = [
  [/\(bh\)/i, 'Bounty Hunter'],
  [/^Echo /, 'Leagues'],
  [/\(beta\)/i, 'Niet meer verkrijgbaar'],
  [/\(unobtainable item\)/i, 'Niet meer verkrijgbaar'],
];

/**
 * Skillcapes en max capes hebben hun eis niet als draag-eis in de cache; die volgt uit de naam:
 * "Ranging cape" vraagt 99 Ranged, een max cape vraagt 99 in alle skills.
 */
const CAPE_SKILLS: Record<string, string> = {
  Attack: 'atk',
  Strength: 'str',
  Defence: 'def',
  Ranging: 'ranged',
  Prayer: 'prayer',
  Magic: 'magic',
  Runecraft: 'runecraft',
  Hitpoints: 'hp',
  Agility: 'agility',
  Herblore: 'herblore',
  Thieving: 'thieving',
  Crafting: 'crafting',
  Fletching: 'fletching',
  Slayer: 'slayer',
  'Construct.': 'construction',
  Mining: 'mining',
  Smithing: 'smithing',
  Fishing: 'fishing',
  Cooking: 'cooking',
  Firemaking: 'firemaking',
  'Woodcut.': 'woodcutting',
  Farming: 'farming',
  Hunter: 'hunter',
  Sailing: 'sailing',
};

function capeRequirements(name: string): [string, number][] {
  if (/\bmax (cape|hood)\b/i.test(name)) {
    return Object.values(CAPE_SKILLS).map((skill) => [skill, 99]);
  }
  const skill = /^(\S+) (cape|hood)$/.exec(name)?.[1];
  const key = skill === undefined ? undefined : CAPE_SKILLS[skill];
  return key ? [[key, 99]] : [];
}

/**
 * De Skill Guide van de game (tabel skill_features in dump.dbrow) noemt per skill de uitrusting met
 * de levels om die te dragen. Alleen de gidsen van combat-skills gaan over dragen, en alleen eisen in
 * deze skills tellen (een Crafting-level in de gids is om het item te maken). Nummers zoals in de gids.
 */
const GUIDE_SKILLS: Record<string, string> = {
  '1': 'atk',
  '2': 'str',
  '3': 'ranged',
  '4': 'magic',
  '5': 'def',
  '6': 'hp',
  '7': 'prayer',
  '8': 'agility',
  '20': 'slayer',
};
const GUIDE_ENTRY = /^skill_feature_(attack|strength|defence|ranged|magic|prayer|hitpoints)_(.+)$/;
/** Regels die niet over dragen gaan: overzicht, skillcape, bolts betoveren, zegenen, maken. */
const GUIDE_SKIP = /^(overview|skillcape)|^bolts_|stringstar|_make$|fortified/;

const VOID: [string, number][] = [
  ['atk', 42],
  ['str', 42],
  ['def', 42],
  ['hp', 42],
  ['ranged', 42],
  ['magic', 42],
  ['prayer', 22],
];

/**
 * Stukken van bekende sets zonder eis in de params en in de Skill Guide (die noemt per set één
 * icoon, bijv. alleen Ahrim's robetop). Nagekeken op de itempagina's van de OSRS Wiki, 1 december
 * 2026. Een eis kopiëren naar de hele set kan niet: binnen een set verschillen de eisen soms (de
 * Guthix d'hide body vraagt 40 Defence, de chaps en bracers niet).
 */
const WIKI_REQUIREMENTS: Record<string, [string, number][]> = {
  "Ahrim's hood": [
    ['magic', 70],
    ['def', 70],
  ],
  "Ahrim's robeskirt": [
    ['magic', 70],
    ['def', 70],
  ],
  "Karil's coif": [
    ['ranged', 70],
    ['def', 70],
  ],
  "Karil's leatherskirt": [
    ['ranged', 70],
    ['def', 70],
  ],
  "Dharok's platebody": [['def', 70]],
  "Dharok's platelegs": [['def', 70]],
  "Guthan's platebody": [['def', 70]],
  "Guthan's chainskirt": [['def', 70]],
  "Torag's platebody": [['def', 70]],
  "Torag's platelegs": [['def', 70]],
  "Verac's brassard": [['def', 70]],
  "Verac's plateskirt": [['def', 70]],
  'Void melee helm': VOID,
  'Void ranger helm': VOID,
  'Void mage helm': VOID,
  'Void knight robe': VOID,
  'Void knight gloves': VOID,
  'Mystic gloves': [
    ['magic', 40],
    ['def', 20],
  ],
  'Mystic boots': [
    ['magic', 40],
    ['def', 20],
  ],
  'Granite body': [
    ['def', 50],
    ['str', 50],
  ],
  'Granite legs': [
    ['def', 50],
    ['str', 50],
  ],
  'Lunar helm': [
    ['magic', 65],
    ['def', 40],
  ],
  'Lunar legs': [
    ['magic', 65],
    ['def', 40],
  ],
  "Dagon'hai hat": [
    ['magic', 70],
    ['def', 40],
  ],
  "Dagon'hai robe bottom": [
    ['magic', 70],
    ['def', 40],
  ],
  'Splitbark helm': [
    ['magic', 40],
    ['def', 40],
  ],
  'Splitbark legs': [
    ['magic', 40],
    ['def', 40],
  ],
};

interface GuideEntry {
  icon: string;
  text: string;
  requirements: [string, number][];
}

/** Leest de regels van de Skill Guide die over het dragen van uitrusting gaan. */
function parseSkillGuide(dump: string): GuideEntry[] {
  const entries: GuideEntry[] = [];
  for (const block of dump.split(/\r?\n\s*\r?\n/)) {
    if (!/^table=skill_features\s*$/m.test(block)) continue;
    const match = GUIDE_ENTRY.exec(/^\[(.+)\]\s*$/m.exec(block)?.[1] ?? '');
    if (!match || GUIDE_SKIP.test(match[2]!)) continue;
    const icon = /^data=icon,(.+?)\s*$/m.exec(block)?.[1];
    if (!icon) continue;
    const requirements: [string, number][] = [];
    for (const [, skill, level] of block.matchAll(/^data=skill,(\d+),(\d+),\d+\s*$/gm)) {
      const key = GUIDE_SKILLS[skill!];
      if (key && Number(level) > 1) requirements.push([key, Number(level)]);
    }
    const text = /^data=text,(.+?)\s*$/m.exec(block)?.[1] ?? '';
    if (requirements.length > 0) entries.push({ icon, text, requirements });
  }
  return entries;
}

/**
 * De items waarvoor een regel uit de gids geldt: het item van het icoon, en de stukken die de tekst
 * opsomt. "Mixed hide top, cape, and boots" (icoon: Mixed hide top) geldt ook voor de cape en boots.
 */
function guideItemNames(iconName: string, text: string): string[] {
  const names = [iconName];
  const prefix = iconName.replace(/ \S+$/, '');
  if (prefix !== iconName && text.startsWith(`${prefix} `)) {
    const parts = text.slice(prefix.length + 1).split(/,\s*(?:and\s+)?|\s+and\s+/);
    if (parts.length > 1 && parts.every((part) => /^[a-z]+$/.test(part))) {
      names.push(...parts.map((part) => `${prefix} ${part}`));
    }
  }
  return [...new Set(names)];
}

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

const { values: args } = parseArgs({ options: { ref: { type: 'string', default: 'master' } } });

const isRangedItem = (item: Item): boolean =>
  item.slot === 'ammo' || (item.slot === 'weapon' && RANGED_CATEGORIES.has(item.category));

/** Leest per item-id de interne naam en de params uit dump.obj (`// <id>` opent een nieuw item). */
function parseDump(dump: string): Map<number, CacheItem> {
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

function requirementsOf(params: Map<number, string>, item: Item): [string, number][] {
  const requirements: [string, number][] = [];
  for (const [skillParam, levelParam] of WEAR_REQUIREMENT_PARAMS) {
    const skill = params.get(skillParam);
    const level = Number(params.get(levelParam));
    if (skill && Number.isInteger(level) && level > 1) {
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
  const commit = await resolveCommit(REPOSITORY, args.ref);
  console.log(`Bron: ${REPOSITORY} (${commit ?? args.ref})`);
  const response = await fetchWithRetry(
    `https://raw.githubusercontent.com/${REPOSITORY}/${commit ?? args.ref}/config/dump.obj`,
  );
  const cache = parseDump(await response.text());
  if (cache.size < 10_000) {
    throw new SyncError(`Onverwacht weinig items in dump.obj (${cache.size})`);
  }
  const guide = parseSkillGuide(
    await (
      await fetchWithRetry(
        `https://raw.githubusercontent.com/${REPOSITORY}/${commit ?? args.ref}/config/dump.dbrow`,
      )
    ).text(),
  );
  if (guide.length < 200) {
    throw new SyncError(`Onverwacht weinig regels in de Skill Guide (${guide.length})`);
  }

  const equipment = JSON.parse(await readFile('public/data/equipment.json', 'utf8')) as Item[];
  const byId = new Map(equipment.map((item) => [item.id, item]));
  const ids = [...byId.keys()].sort((a, b) => a - b);
  const items: RequirementsFile['items'] = {};
  const restricted: RequirementsFile['restricted'] = {};
  const labels = await wikiLabels(equipment);
  // Eisen uit de Skill Guide, per itemnaam (alle versies van een item hebben dezelfde eis).
  const idByInternalName = new Map([...cache].map(([id, entry]) => [entry.internalName, id]));
  const guideByName = new Map<string, [string, number][]>();
  for (const entry of guide) {
    const icon = byId.get(idByInternalName.get(entry.icon) ?? -1);
    if (!icon) continue;
    for (const name of guideItemNames(icon.name, entry.text)) {
      if (!guideByName.has(name)) guideByName.set(name, entry.requirements);
    }
  }
  let fromGuide = 0;
  let fromWiki = 0;
  for (const id of ids) {
    const entry = cache.get(id);
    const item = byId.get(id)!;
    const requirements = requirementsOf(entry?.params ?? new Map(), item);
    // Geen eis in de params: dan uit de Skill Guide (bijv. de Hueycoatl hide coif), of anders
    // uit de nagekeken lijst van de wiki (bijv. Ahrim's hood).
    if (requirements.length === 0) {
      const fromSkillGuide = guideByName.get(item.name);
      const fromWikiList = WIKI_REQUIREMENTS[item.name];
      if (fromSkillGuide) fromGuide++;
      else if (fromWikiList) fromWiki++;
      requirements.push(...structuredClone(fromSkillGuide ?? fromWikiList ?? []));
    }
    for (const [skill, level] of capeRequirements(item.name)) {
      const existing = requirements.find(([s]) => s === skill);
      if (existing) existing[1] = Math.max(existing[1], level);
      else requirements.push([skill, level]);
    }
    if (requirements.length > 0) items[String(id)] = requirements;
    const internalName = entry?.internalName ?? '';
    for (const [pattern, label] of RESTRICTED_NAMES) {
      if (pattern.test(item.name)) labels.set(id, (labels.get(id) ?? new Set()).add(label));
    }
    const match = UNRESTRICTED_PREFIXES.some((prefix) => internalName.startsWith(prefix))
      ? undefined
      : RESTRICTED_PREFIXES.find(([prefix]) => internalName.startsWith(prefix));
    if (match) labels.set(id, (labels.get(id) ?? new Set()).add(match[1]));
  }
  // Een versie zonder eigen eis (bijv. Locked of Broken) krijgt de eis van een andere versie met
  // dezelfde naam, en een variant zoals "Void knight top (or)" of "Rune platebody (g)" die van het
  // basisitem ("Void knight top"). Niet bij Castle Wars: "Saradomin cloak (Castle Wars)" is een
  // gratis teamcape, geen variant van de Saradomin cloak (40 Prayer).
  const requirementsByName = new Map<string, [string, number][]>();
  for (const id of ids) {
    const name = byId.get(id)!.name;
    const own = items[String(id)];
    if (own && !requirementsByName.has(name)) requirementsByName.set(name, own);
  }
  let fromBase = 0;
  for (const id of ids) {
    if (items[String(id)]) continue;
    const name = byId.get(id)!.name;
    const base = /\(Castle Wars\)$/.test(name) ? undefined : /^(.+) \([^()]+\)$/.exec(name)?.[1];
    const inherited =
      requirementsByName.get(name) ??
      (base === undefined ? undefined : requirementsByName.get(base));
    if (inherited) {
      items[String(id)] = structuredClone(inherited);
      fromBase++;
    }
  }
  console.log(`Eisen van een andere versie of het basisitem overgenomen voor ${fromBase} items.`);

  // Een League- of Bounty Hunter-item met een tweeling uit de gewone game (dezelfde stats, bijv.
  // een ornament-variant) bestaat ook gewoon; alleen echte League- en BH-items vallen af.
  const regular = new Set(
    equipment.filter((item) => !labels.has(item.id)).map((item) => statsKey(item)),
  );
  for (const [id, set] of labels) {
    // Een variant met precies dezelfde stats als een gewoon item (ornament, recolour) doet mee,
    // behalve (bh)-, echo- en bèta-items: die bestaan in de gewone game niet.
    const item = byId.get(id)!;
    if (
      regular.has(statsKey(item)) &&
      !RESTRICTED_NAMES.some(([pattern]) => pattern.test(item.name))
    ) {
      set.delete(LEAGUES);
      set.delete('Bounty Hunter');
    }
    // Volgorde: minigame of spelmodus uit de cache, dan Deadman, verdwenen content, Leagues.
    const label =
      [...set].find((l) => ![LEAGUES, DEADMAN, DISCONTINUED].includes(l)) ??
      [DEADMAN, DISCONTINUED, LEAGUES].find((l) => set.has(l));
    if (label) restricted[String(id)] = label;
  }
  console.log(
    `Eisen aangevuld: ${fromGuide} items uit de Skill Guide, ${fromWiki} uit de wiki-lijst.`,
  );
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

main().catch((error: unknown) => {
  console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
  process.exitCode = 1;
});
