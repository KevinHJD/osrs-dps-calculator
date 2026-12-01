import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  combatStylesFor,
  createDefaultPlayer,
  createEncounter,
  createSkills,
  EQUIPMENT_SLOTS,
  monsterPhases,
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
  monster: { name: string; version: string };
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
  player.blowpipeDartId = setup.dartId;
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

export function resolveMonster(setup: Setup, data: GameData): Monster {
  const versions = data.monstersByName.get(setup.monster.name) ?? data.monsters;
  const monster = versions.find((m) => m.version === setup.monster.version) ?? versions[0];
  if (!monster) throw new Error('Er zijn geen monsters geladen');
  return monster;
}

export function resolveEncounter(setup: Setup, data: GameData): Encounter {
  const monster = resolveMonster(setup, data);
  const encounter = createEncounter(monster);
  const phases = monsterPhases(monster);
  return {
    ...encounter,
    partySize: setup.partySize,
    toa: { ...setup.toa },
    cox: { ...encounter.cox, challengeMode: setup.coxChallengeMode },
    phase: setup.phase !== null && phases.includes(setup.phase) ? setup.phase : (phases[0] ?? null),
  };
}

/**
 * Vult een opgeslagen instelling van een eerdere versie aan. Versie 2 (fase 4) voegt de naam voor de
 * hiscores, overige levels, de spell en de magic- en melee-effecten toe; versie 3 de keuze waar de
 * levels vandaan komen.
 */
export function migrateSetup(persisted: unknown, version: number): { setup: Setup | null } {
  const state = (persisted ?? {}) as { setup?: Partial<Setup> | null };
  const setup = state.setup;
  if (!setup) return { setup: null };
  if (version >= 3) return { setup: setup as Setup };
  return {
    setup: {
      ...(setup as Setup),
      levelMode: setup.levelMode ?? 'manual',
      username: setup.username ?? '',
      otherLevels: setup.otherLevels ?? {},
      spellName: setup.spellName ?? null,
      buffs: {
        onSlayerTask: false,
        kandarinDiary: true,
        inWilderness: false,
        chinchompaDistance: 4,
        chargeSpell: false,
        markOfDarknessSpell: false,
        usingSunfireRunes: false,
        soulreaperStacks: 5,
        ...(setup.buffs as Partial<Setup['buffs']> | undefined),
      },
    },
  };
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
      migrate: (persisted, version) => migrateSetup(persisted, version),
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
