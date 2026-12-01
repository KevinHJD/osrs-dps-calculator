import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  combatStylesFor,
  createDefaultPlayer,
  createEncounter,
  createSkills,
  EQUIPMENT_SLOTS,
  fittingDartId,
  monsterPhases,
  POTIONS,
  PRAYERS,
  SKILL_KEYS,
  type CombatStyle,
  type EquipmentPiece,
  type EquipmentSlot,
  type Encounter,
  type Monster,
  type Player,
  type PlayerBuffs,
  type PotionId,
  type PrayerId,
  type Skills,
  type Stance,
} from '../engine';
import type { GameData } from '../data/gameData';

export type LevelMode = 'manual' | 'hiscores' | 'none';

/** Stances waarbij je een spell gebruikt (autocast of handmatig). */
export const CAST_STANCES: readonly Stance[] = ['Autocast', 'Defensive Autocast', 'Manual Cast'];

/**
 * De instelling van de calculator in een vorm die je kunt opslaan (localStorage, later ook de URL):
 * alleen namen, id's en getallen. De volledige objecten maken we met resolvePlayer/resolveEncounter.
 */
export interface Setup {
  /**
   * Het monster. Sommige monsters staan meer dan eens met dezelfde naam en versie in de data
   * (Metzli met magic of ranged …); het id kiest dan welke. Oudere links en opgeslagen instellingen
   * hebben geen id: dan telt de eerste met deze versie.
   */
  monster: { name: string; version: string; id?: number };
  partySize: number;
  toa: { raidLevel: number; pathLevel: number };
  coxChallengeMode: boolean;
  phase: string | null;
  /** Waar de levels vandaan komen: zelf ingevuld, uit de hiscores, of niet opgegeven (alles 99). */
  levelMode: LevelMode;
  /** RuneScape-naam voor de hiscores. */
  username: string;
  skills: Skills;
  /** Levels buiten combat uit de hiscores (bijv. slayer, hunter), voor de level-eisen. */
  otherLevels: Record<string, number>;
  potion: PotionId | null;
  prayer: PrayerId | null;
  /** Gekozen aanvalsstijl (naam + stance; bij staves bestaan twee stijlen met de naam "Spell"). */
  styleName: string;
  stance: Stance;
  /** Gekozen spell (bij autocast of handmatig casten). */
  spellName: string | null;
  equipment: Partial<Record<EquipmentSlot, number>>;
  dartId: number | null;
  buffs: Pick<
    PlayerBuffs,
    | 'onSlayerTask'
    | 'kandarinDiary'
    | 'inWilderness'
    | 'chinchompaDistance'
    | 'chargeSpell'
    | 'markOfDarknessSpell'
    | 'usingSunfireRunes'
    | 'soulreaperStacks'
  >;
}

/** De speler-kant van een instelling: alles behalve het monster en de raid-instellingen. */
export type PlayerSetup = Omit<
  Setup,
  'monster' | 'partySize' | 'toa' | 'coxChallengeMode' | 'phase'
>;

/** Startinstelling, gelijk aan de geteste ranged-calculator (reference/ranged-calculator.html). */
const DEFAULT_GEAR: Partial<Record<EquipmentSlot, string>> = {
  cape: 'Mixed hide cape',
  neck: 'Amulet of glory',
  body: 'Mixed hide top',
  legs: 'Mixed hide legs',
  hands: "Black d'hide vambraces",
  feet: 'Mixed hide boots',
  weapon: 'Rune crossbow',
  ammo: 'Ruby bolts (e)',
};

/** Voorkeursversie als een item meerdere versies heeft. */
const VERSION_PREFERENCE = [
  '',
  'Unpoisoned',
  'Normal',
  'Charged',
  'Active',
  'Regular',
  'Uncharged',
];

export function findItemByName(
  data: GameData,
  name: string,
  slot?: EquipmentSlot,
): EquipmentPiece | null {
  const matches = data.equipment.filter(
    (item) => item.name === name && (!slot || item.slot === slot),
  );
  const rank = (item: EquipmentPiece) => {
    const index = VERSION_PREFERENCE.indexOf(item.version);
    return index === -1 ? VERSION_PREFERENCE.length : index;
  };
  return [...matches].sort((a, b) => rank(a) - rank(b))[0] ?? null;
}

export function createDefaultSetup(data: GameData): Setup {
  const equipment: Setup['equipment'] = {};
  for (const [slot, name] of Object.entries(DEFAULT_GEAR)) {
    const item = findItemByName(data, name, slot as EquipmentSlot);
    if (item) equipment[slot as EquipmentSlot] = item.id;
  }
  const { buffs } = createDefaultPlayer();
  return {
    monster: { name: 'Gemstone Crab', version: '' },
    partySize: 1,
    toa: { raidLevel: 150, pathLevel: 0 },
    coxChallengeMode: false,
    phase: null,
    levelMode: 'manual',
    username: '',
    skills: { ...createSkills(99), ranged: 66 },
    otherLevels: {},
    potion: 'ranging',
    prayer: 'eagle_eye',
    styleName: 'Rapid',
    stance: 'Rapid',
    spellName: null,
    equipment,
    dartId: findItemByName(data, 'Adamant dart')?.id ?? null,
    buffs: {
      onSlayerTask: false,
      kandarinDiary: buffs.kandarinDiary,
      inWilderness: false,
      chinchompaDistance: buffs.chinchompaDistance,
      chargeSpell: false,
      markOfDarknessSpell: false,
      usingSunfireRunes: false,
      soulreaperStacks: buffs.soulreaperStacks,
    },
  };
}

/** Kiest de stijl op naam én stance, en anders op naam of stance (bijv. na een ander wapen). */
export function pickStyle(
  styles: readonly CombatStyle[],
  name: string,
  stance: Stance,
): CombatStyle | undefined {
  return (
    styles.find((s) => s.name === name && s.stance === stance) ??
    styles.find((s) => s.name === name) ??
    styles.find((s) => s.stance === stance) ??
    styles[0]
  );
}

/** Bouwt de speler voor de rekenkern uit de opgeslagen instelling. */
export function resolvePlayer(setup: Setup, data: GameData): Player {
  const player = createDefaultPlayer();
  player.skills =
    setup.levelMode === 'none' ? createSkills(99) : { ...player.skills, ...setup.skills };
  player.potions = setup.potion ? [setup.potion] : [];
  player.prayers = setup.prayer ? [setup.prayer] : [];
  for (const slot of EQUIPMENT_SLOTS) {
    const id = setup.equipment[slot];
    player.equipment[slot] = id === undefined ? null : (data.itemsById.get(id) ?? null);
  }
  if (player.equipment.weapon?.isTwoHanded) player.equipment.shield = null;
  // Past de gekozen dart niet in deze blowpipe, dan de sterkste die wel past.
  player.blowpipeDartId = fittingDartId(player.equipment.weapon, setup.dartId, data.equipment);
  player.buffs = { ...player.buffs, ...setup.buffs };
  player.style =
    pickStyle(combatStylesFor(player.equipment.weapon), setup.styleName, setup.stance) ??
    player.style;
  player.spell =
    CAST_STANCES.includes(player.style.stance) && setup.spellName
      ? (data.spells.find((spell) => spell.name === setup.spellName) ?? null)
      : null;
  return player;
}

/** Wat de instelling van een gekozen monster bewaart: naam, versie en id. */
export const monsterChoice = (monster: Monster): Setup['monster'] => ({
  name: monster.name,
  version: monster.version,
  id: monster.id,
});

/**
 * Het monster van de instelling: het eerste met deze naam, versie en id. Zonder id (oudere links
 * en opgeslagen instellingen) of met een id dat niet (meer) bij deze versie hoort, het eerste met
 * deze versie, en anders de eerste versie.
 */
export function resolveMonster(setup: Setup, data: GameData): Monster {
  const { name, version, id } = setup.monster;
  const versions = data.monstersByName.get(name) ?? data.monsters;
  const monster =
    (id === undefined ? undefined : versions.find((m) => m.id === id && m.version === version)) ??
    versions.find((m) => m.version === version) ??
    versions[0];
  if (!monster) throw new Error('Er zijn geen monsters geladen');
  return monster;
}

export function resolveEncounter(setup: Setup, data: GameData): Encounter {
  const monster = resolveMonster(setup, data);
  const encounter = createEncounter(monster);
  const phases = monsterPhases(monster);
  // De HP van de Guardians in CoX hangt af van de Mining-levels van de hele party (151 + de som
  // gedeeld door de partygrootte). We nemen aan dat iedereen jouw Mining-level heeft (99 als je
  // geen levels opgeeft).
  const mining = setup.levelMode === 'none' ? 99 : setup.skills.mining;
  return {
    ...encounter,
    partySize: setup.partySize,
    toa: { ...setup.toa },
    cox: {
      ...encounter.cox,
      challengeMode: setup.coxChallengeMode,
      partySumMiningLevel: setup.partySize * mining,
    },
    phase: setup.phase !== null && phases.includes(setup.phase) ? setup.phase : (phases[0] ?? null),
  };
}

/*
 * Controle van een instelling uit localStorage of een link. Daar kan van alles in staan: een link
 * met ontbrekende velden, een potion die de rekenkern niet kent, of opgeslagen gegevens van een
 * oudere versie. Zonder controle crasht de pagina daarop, en omdat de instelling wordt bewaard,
 * blijft die daarna leeg.
 */

type UnknownRecord = Record<string, unknown>;

const isRecord = (value: unknown): value is UnknownRecord =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Een geheel getal tussen `min` en `max`; geen getal, dan `fallback`. */
const integer = (value: unknown, min: number, max: number, fallback: number): number =>
  typeof value === 'number' && Number.isFinite(value)
    ? Math.min(max, Math.max(min, Math.trunc(value)))
    : fallback;

const flag = (value: unknown, fallback: boolean): boolean =>
  typeof value === 'boolean' ? value : fallback;

const text = (value: unknown, fallback: string): string =>
  typeof value === 'string' ? value : fallback;

/** Een id van een item of monster: een geheel getal van 0 of meer. */
const isId = (value: unknown): value is number => Number.isSafeInteger(value) && Number(value) >= 0;

const pick = <T extends string>(options: readonly T[], value: unknown): T | null =>
  options.find((option) => option === value) ?? null;

// Records in plaats van lijsten: TypeScript meldt het als er een stance of keuze bijkomt.
const LEVEL_MODES: Record<LevelMode, true> = { manual: true, hiscores: true, none: true };
const STANCES: Record<Stance, true> = {
  Accurate: true,
  Aggressive: true,
  Controlled: true,
  Defensive: true,
  Rapid: true,
  Longrange: true,
  Autocast: true,
  'Defensive Autocast': true,
  'Manual Cast': true,
};
const keyOf = <T extends string>(record: Record<T, true>, value: unknown): T | null =>
  typeof value === 'string' && Object.hasOwn(record, value) ? (value as T) : null;

/** Standaard voor de overige effecten (als bij createDefaultSetup). */
const DEFAULT_BUFFS: Readonly<Setup['buffs']> = {
  onSlayerTask: false,
  kandarinDiary: true,
  inWilderness: false,
  chinchompaDistance: 4,
  chargeSpell: false,
  markOfDarknessSpell: false,
  usingSunfireRunes: false,
  soulreaperStacks: 5,
};

/**
 * De speler-kant van een opgeslagen instelling (ook een loadout), gecontroleerd en aangevuld. null
 * als `skills` of `equipment` geen object is: dan valt er niets te herstellen. Een ontbrekend level
 * wordt 99 (zoals resolvePlayer al aanvulde); een onbekende potion, prayer of stance valt weg;
 * getallen worden begrensd zoals in de invoervelden.
 */
export function sanitizePlayerSetup(raw: unknown): PlayerSetup | null {
  if (!isRecord(raw) || !isRecord(raw.skills) || !isRecord(raw.equipment)) return null;
  const { skills: rawSkills, equipment: rawEquipment } = raw;
  const skills = createSkills(99);
  for (const skill of SKILL_KEYS) skills[skill] = integer(rawSkills[skill], 1, 99, 99);
  const equipment: Setup['equipment'] = {};
  for (const slot of EQUIPMENT_SLOTS) {
    const id = rawEquipment[slot];
    if (isId(id)) equipment[slot] = id;
  }
  const otherLevels = Object.fromEntries(
    Object.entries(isRecord(raw.otherLevels) ? raw.otherLevels : {}).flatMap(([skill, level]) =>
      typeof level === 'number' && Number.isFinite(level)
        ? [[skill, integer(level, 1, 99, 1)] as const]
        : [],
    ),
  );
  const buffs = isRecord(raw.buffs) ? raw.buffs : {};
  return {
    levelMode: keyOf(LEVEL_MODES, raw.levelMode) ?? 'manual',
    username: text(raw.username, ''),
    skills,
    otherLevels,
    potion: pick(POTIONS, raw.potion),
    prayer: pick(PRAYERS, raw.prayer),
    styleName: text(raw.styleName, 'Rapid'),
    stance: keyOf(STANCES, raw.stance) ?? 'Rapid',
    spellName: typeof raw.spellName === 'string' ? raw.spellName : null,
    equipment,
    dartId: isId(raw.dartId) ? raw.dartId : null,
    buffs: {
      onSlayerTask: flag(buffs.onSlayerTask, DEFAULT_BUFFS.onSlayerTask),
      kandarinDiary: flag(buffs.kandarinDiary, DEFAULT_BUFFS.kandarinDiary),
      inWilderness: flag(buffs.inWilderness, DEFAULT_BUFFS.inWilderness),
      chinchompaDistance: integer(
        buffs.chinchompaDistance,
        1,
        10,
        DEFAULT_BUFFS.chinchompaDistance,
      ),
      chargeSpell: flag(buffs.chargeSpell, DEFAULT_BUFFS.chargeSpell),
      markOfDarknessSpell: flag(buffs.markOfDarknessSpell, DEFAULT_BUFFS.markOfDarknessSpell),
      usingSunfireRunes: flag(buffs.usingSunfireRunes, DEFAULT_BUFFS.usingSunfireRunes),
      soulreaperStacks: integer(buffs.soulreaperStacks, 0, 5, DEFAULT_BUFFS.soulreaperStacks),
    },
  };
}

/**
 * Een opgeslagen instelling (localStorage of een link), gecontroleerd en aangevuld tot een geldige
 * instelling. null als er niets van te maken is: geen monster met een naam, of geen object voor
 * `skills` of `equipment`. Velden die ontbreken of niet kloppen, krijgen de standaardwaarde; een
 * ongeldig monster-id valt weg (dan telt de eerste met deze versie, zie resolveMonster).
 */
export function sanitizeSetup(raw: unknown): Setup | null {
  if (!isRecord(raw) || !isRecord(raw.monster) || typeof raw.monster.name !== 'string') return null;
  const player = sanitizePlayerSetup(raw);
  if (!player) return null;
  const toa = isRecord(raw.toa) ? raw.toa : {};
  const { id } = raw.monster;
  return {
    monster: {
      name: raw.monster.name,
      version: text(raw.monster.version, ''),
      ...(isId(id) ? { id } : {}),
    },
    partySize: integer(raw.partySize, 1, 100, 1),
    toa: {
      raidLevel: integer(toa.raidLevel, 0, 600, 150),
      pathLevel: integer(toa.pathLevel, 0, 6, 0),
    },
    coxChallengeMode: flag(raw.coxChallengeMode, false),
    phase: typeof raw.phase === 'string' ? raw.phase : null,
    ...player,
  };
}

/**
 * Leest een opgeslagen instelling, van elke versie. Versie 2 (fase 4) voegde de naam voor de
 * hiscores, overige levels, de spell en de magic- en melee-effecten toe, versie 3 de keuze waar de
 * levels vandaan komen; wat ontbreekt, vult sanitizeSetup aan.
 */
export function migrateSetup(persisted: unknown): { setup: Setup | null } {
  return { setup: sanitizeSetup(isRecord(persisted) ? persisted.setup : null) };
}

const NO_LEVELS: Readonly<Record<string, number>> = Object.freeze({});

/** Levels buiten combat die meetellen voor de level-eisen (niets als je geen levels opgeeft). */
export const knownOtherLevels = (setup: Setup): Readonly<Record<string, number>> =>
  setup.levelMode === 'none' ? NO_LEVELS : setup.otherLevels;

/**
 * Levels buiten combat voor de maak-eisen ("… of zelf kan maken"). null als je geen levels opgeeft:
 * dan telt elk recept, zoals de app ook met level 99 in alle skills rekent.
 */
export const recipeLevels = (setup: Setup): Readonly<Record<string, number>> | null =>
  setup.levelMode === 'none' ? null : setup.otherLevels;

interface SetupStore {
  setup: Setup | null;
  /** Past de instelling aan met een functie die een nieuwe instelling teruggeeft. */
  update: (change: (setup: Setup) => Setup) => void;
  init: (setup: Setup) => void;
}

export const useSetupStore = create<SetupStore>()(
  persist(
    (set) => ({
      setup: null,
      update: (change) => set((state) => (state.setup ? { setup: change(state.setup) } : state)),
      init: (setup) => set({ setup }),
    }),
    {
      name: 'osrsdps.setup.v1',
      version: 3,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ setup: state.setup }),
      migrate: migrateSetup,
      // zustand roept migrate alleen aan bij een andere versie; merge draait bij elke keer laden.
      // Zo wordt ook een kapotte instelling van dezelfde versie gecontroleerd.
      merge: (persisted, current) => ({ ...current, ...migrateSetup(persisted) }),
    },
  ),
);

/** Huidige instelling; alleen gebruiken nadat de app die heeft geïnitialiseerd. */
export function useSetup(): Setup {
  const setup = useSetupStore((state) => state.setup);
  if (!setup) throw new Error('De instelling is nog niet geladen');
  return setup;
}

export const updateSetup = (change: (setup: Setup) => Setup): void =>
  useSetupStore.getState().update(change);
