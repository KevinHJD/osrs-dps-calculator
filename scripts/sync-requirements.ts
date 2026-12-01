/**
 * npm run sync-requirements [-- --ref <commit>]
 *
 * Haalt de level-eisen van items uit de game-cache (export in Joshua-F/osrs-dumps,
 * config/dump.obj) en schrijft ze naar public/data/requirements.json, alleen voor de items die in
 * public/data/equipment.json staan. In de cache staan per item maximaal zeven eisen om het item te
 * dragen (skill + level), plus bij ranged-items het Ranged-level om het te gebruiken (ammo). Bij
 * gemaakte items staat in dezelfde params soms het level om ze te maken; dat laat het script weg
 * (zie MAKE_LEVEL_SKILLS). Geeft de cache een item geen eis, dan vult het script die aan uit een
 * lijst die met de hand op de OSRS Wiki is nagekeken (MANUAL_REQUIREMENTS: battlestaves, mystic
 * staves, ongeladen varianten en een selectie veelgebruikte items); de wiki heeft deze eisen niet
 * als gestructureerde data. Skillcapes en max capes krijgen hun eis uit de naam (capeRequirements).
 * Daarnaast markeert het items die je in de gewone game niet kunt gebruiken: uit een minigame,
 * spelmodus of Bounty Hunter (interne naam in de cache), een paar quest-items (RESTRICTED_ITEMS)
 * en items uit Leagues, Deadman Mode of content die niet meer bestaat (categorieën op de OSRS Wiki).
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

/**
 * Interne namen (in de cache) van items die je alleen in een minigame, spelmodus of PvP-gebied kunt
 * gebruiken, met de naam daarvan.
 */
const RESTRICTED_NAMES: readonly [pattern: RegExp, label: string][] = [
  [/^gauntlet_/, 'The Gauntlet'],
  // Barbarian Assault: de pijlen en andere spelitems. De beloningen van Commander Connad
  // (barbassault_penance_…: Fighter torso, Penance skirt, de hats, Runner boots, Penance gloves) zijn
  // gewone uitrusting die je overal draagt (OSRS Wiki), dus die vallen hier niet onder.
  [/^barbassault_(?!penance_)/, 'Barbarian Assault'],
  [/^br_/, 'Last Man Standing'],
  [/^deadman_/, 'Deadman Mode'],
  [/^pvpa_/, 'PvP Arena'],
  [/^league_/, 'Leagues'],
  [/^trailblazer_/, 'Leagues'],
  // Bounty Hunter: de (bh)-versies werken alleen in Daimon's Crater, Castle Wars, Clan Wars, Soul
  // Wars, de TzHaar Fight Pit en de gevechtsringen in een huis of Clan Hall, Vesta's blighted
  // longsword alleen op Bounty Hunter-werelden (OSRS Wiki). Niet alles met bh_ ervoor: de Bounty
  // hunter hats en de cosmetische (cr)- en (or)-items (bh_dragon_scimitar_corrupted …) werken overal.
  [/_bh$/, 'Bounty Hunter'], // wapens van de Ancient Warriors, bijv. vestas_longsword_bh
  [/^bh_.+_imbue$/, 'Bounty Hunter'], // met een imbue scroll, bijv. bh_abyssal_dagger_imbue
  [/^bh_(vestas|statius|morrigans|zuriels)_/, 'Bounty Hunter'], // armour en blighted longsword
];

/**
 * Items die je alleen tijdens een quest gebruikt, met de hand. Hun interne naam (myq6_…) hebben
 * alle items van die quest, ook een beloning, dus daar herkent een regel ze niet aan.
 */
export const RESTRICTED_ITEMS: Readonly<Record<number, string>> = {
  33800: 'The Blood Moon Rises', // Silvthrill ballista: alleen tijdens de quest (OSRS Wiki)
  33801: 'The Blood Moon Rises', // Silvthrill javelin
};

/** Waarom een item in de gewone game niet bruikbaar is: op de interne naam, of RESTRICTED_ITEMS. */
export function restrictedLabelOf(id: number, internalName: string): string | undefined {
  return (
    RESTRICTED_NAMES.find(([pattern]) => pattern.test(internalName))?.[1] ?? RESTRICTED_ITEMS[id]
  );
}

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

export function capeRequirements(name: string): [string, number][] {
  if (/\bmax (cape|hood)\b/i.test(name)) {
    return Object.values(CAPE_SKILLS).map((skill) => [skill, 99]);
  }
  const skill = /^(\S+) (cape|hood)$/.exec(name)?.[1];
  const key = skill === undefined ? undefined : CAPE_SKILLS[skill];
  return key ? [[key, 99]] : [];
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
const ENHANCED_ANCIENT_SCEPTRE: Requirements = [
  ['magic', 75],
  ['str', 60],
  ['atk', 50],
];
const IBANS_STAFF: Requirements = [
  ['magic', 50],
  ['atk', 50],
];
const MYSTIC_ARMOUR: Requirements = [
  ['magic', 40],
  ['def', 20],
];
const BLESSED_DHIDE_BODY: Requirements = [
  ['ranged', 70],
  ['def', 40],
];
const GRANITE_ARMOUR: Requirements = [
  ['def', 50],
  ['str', 50],
];
/** Salamanders: hetzelfde level in Attack, Ranged en Magic. */
const salamander = (level: number): Requirements => [
  ['atk', level],
  ['ranged', level],
  ['magic', level],
];

/**
 * Draag-eisen die niet in de cache staan, met de hand aangevuld. Bron: de pagina van elk item op de
 * OSRS Wiki (https://oldschool.runescape.wiki/w/<naam>; de eis staat in de eerste alinea, bijv.
 * "requiring 30 Attack and 30 Magic to wield"), nagekeken op 1 december 2026. Alleen voor items
 * waaraan de cache geen eis geeft (withManualRequirements); geeft de cache er na een sync wel een,
 * dan wint de cache en meldt het script dat de regel hier weg kan. De wiki heeft deze eisen niet
 * als gestructureerde data (geen veld in een Bucket of infobox), dus een tweede automatische bron
 * is er niet; alleen skill-eisen, geen quest- of diary-eisen.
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
  // Items waarvoor de cache ook in de gewone versie geen eis heeft. Een selectie: veelgebruikte
  // items met de hoogste bonussen; wat nog ontbreekt staat in docs/rekenregels.md (Level-eisen).
  // Magic.
  27624: [
    ['magic', 70],
    ['str', 60],
    ['atk', 50],
  ], // Ancient sceptre
  28260: ENHANCED_ANCIENT_SCEPTRE, // Blood ancient sceptre
  28262: ENHANCED_ANCIENT_SCEPTRE, // Ice ancient sceptre
  28264: ENHANCED_ANCIENT_SCEPTRE, // Smoke ancient sceptre
  28266: ENHANCED_ANCIENT_SCEPTRE, // Shadow ancient sceptre
  1409: IBANS_STAFF, // Iban's staff
  12658: IBANS_STAFF, // Iban's staff (u)
  4095: MYSTIC_ARMOUR, // Mystic gloves
  4097: MYSTIC_ARMOUR, // Mystic boots
  // Melee.
  23987: [
    ['atk', 70],
    ['str', 35],
    ['agility', 50],
  ], // Crystal halberd (active)
  3204: [
    ['atk', 60],
    ['str', 30],
  ], // Dragon halberd
  1377: [['atk', 60]], // Dragon battleaxe
  23528: [['atk', 65]], // Sarachnis cudgel
  1303: [['atk', 40]], // Rune longsword
  1347: [['str', 40]], // Rune warhammer (Strength, geen Attack)
  1373: [['atk', 40]], // Rune battleaxe
  3202: [
    ['atk', 40],
    ['str', 20],
  ], // Rune halberd
  1432: [['atk', 40]], // Rune mace
  3101: [['atk', 40]], // Rune claws
  1213: [['atk', 40]], // Rune dagger
  1229: [['atk', 40]], // Rune dagger (p)
  5678: [['atk', 40]], // Rune dagger (p+)
  5696: [['atk', 40]], // Rune dagger (p++)
  1247: [['atk', 40]], // Rune spear
  1261: [['atk', 40]], // Rune spear (p)
  5714: [['atk', 40]], // Rune spear (p+)
  5728: [['atk', 40]], // Rune spear (p++)
  3175: [['atk', 40]], // Rune spear (kp)
  // Vergiftigde versies; de onvergiftigde versie heeft de eis wel in de cache.
  1231: [['atk', 60]], // Dragon dagger (p)
  5680: [['atk', 60]], // Dragon dagger (p+)
  1263: [['atk', 60]], // Dragon spear (p)
  5716: [['atk', 60]], // Dragon spear (p+)
  5730: [['atk', 60]], // Dragon spear (p++)
  3176: [['atk', 60]], // Dragon spear (kp)
  22743: [['atk', 60]], // Dragon hasta (kp)
  13267: [['atk', 70]], // Abyssal dagger (p)
  13269: [['atk', 70]], // Abyssal dagger (p+)
  13271: [['atk', 70]], // Abyssal dagger (p++)
  27863: [['atk', 70]], // Abyssal dagger (bh)(p)
  27865: [['atk', 70]], // Abyssal dagger (bh)(p+)
  27867: [['atk', 70]], // Abyssal dagger (bh)(p++)
  // Bounty Hunter (bh), geactiveerd (alleen te gebruiken in PvP-gebieden zoals Daimon's Crater).
  27920: [
    ['magic', 75],
    ['atk', 30],
  ], // Zuriel's staff (bh)
  27900: [['atk', 75]], // Vesta's spear (bh)
  27904: [['atk', 75]], // Vesta's longsword (bh)
  27908: [['str', 75]], // Statius's warhammer (bh)
  // Salamanders.
  10149: salamander(30), // Swamp lizard
  10146: salamander(50), // Orange salamander
  10147: salamander(60), // Red salamander
  10148: salamander(70), // Black salamander
  28834: salamander(80), // Tecu salamander
  // Armour.
  23991: CRYSTAL_ARMOUR, // Crystal shield (active): 70 Defence en 50 Agility
  23993: CRYSTAL_ARMOUR, // Crystal shield (inactive)
  12508: BLESSED_DHIDE_BODY, // Armadyl d'hide body (de Ancient d'hide body staat in de cache)
  12500: BLESSED_DHIDE_BODY, // Bandos d'hide body
  10378: BLESSED_DHIDE_BODY, // Guthix d'hide body
  10386: BLESSED_DHIDE_BODY, // Saradomin d'hide body
  10370: BLESSED_DHIDE_BODY, // Zamorak d'hide body
  10564: GRANITE_ARMOUR, // Granite body
  21643: GRANITE_ARMOUR, // Granite boots
  11864: [['def', 10]], // Slayer helmet (de kleuren via het basisitem)
  1157: [['def', 5]], // Steel full helm
  1165: [['def', 10]], // Black full helm
  1159: [['def', 20]], // Mithril full helm
  1161: [['def', 30]], // Adamant full helm
};

/** De eisen uit de cache, of als de cache het item geen eis geeft die uit MANUAL_REQUIREMENTS. */
export function withManualRequirements(
  id: number,
  fromCache: [string, number][],
): [string, number][] {
  if (fromCache.length > 0) return fromCache;
  return (MANUAL_REQUIREMENTS[id] ?? []).map(([skill, level]) => [skill, level]);
}

/**
 * De eisen met die van een skillcape of max cape erbij (zie capeRequirements); staat een skill er al
 * in, dan telt het hoogste level. Een cape-eis is een echte draag-eis, ook voor een skill uit
 * MAKE_LEVEL_SKILLS (een Crafting cape vraagt 99 Crafting).
 */
export function withCapeRequirements(
  name: string,
  requirements: [string, number][],
): [string, number][] {
  const result = requirements.map(([skill, level]): [string, number] => [skill, level]);
  for (const [skill, level] of capeRequirements(name)) {
    const existing = result.find(([s]) => s === skill);
    if (existing) existing[1] = Math.max(existing[1], level);
    else result.push([skill, level]);
  }
  return result;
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
    const item = byId.get(id)!;
    const fromCache = requirementsOf(entry?.params ?? new Map(), item);
    if (fromCache.length === 0 && MANUAL_REQUIREMENTS[id]) manual.add(id);
    const requirements = withCapeRequirements(item.name, withManualRequirements(id, fromCache));
    if (requirements.length > 0) items[String(id)] = requirements;
    const label = restrictedLabelOf(id, entry?.internalName ?? '');
    if (label) labels.set(id, (labels.get(id) ?? new Set()).add(label));
  }
  // Een League- of Bounty Hunter-item met een tweeling uit de gewone game (dezelfde stats, bijv.
  // een ornament-variant) bestaat ook gewoon; alleen echte League- en BH-items vallen af. Voor
  // Bounty Hunter is dit een vangnet: de regels in RESTRICTED_NAMES laten de cosmetische bh_-items
  // al meedoen, en geen (bh)-item heeft nu een gewone tweeling.
  const regular = new Set(
    equipment.filter((item) => !labels.has(item.id)).map((item) => statsKey(item)),
  );
  for (const [id, set] of labels) {
    // Een variant met precies dezelfde stats als een gewoon item (ornament, recolour) doet mee.
    if (regular.has(statsKey(byId.get(id)!))) {
      set.delete(LEAGUES);
      set.delete('Bounty Hunter');
    }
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
