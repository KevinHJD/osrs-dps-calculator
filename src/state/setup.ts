import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import {
  combatStylesFor,
  createDefaultPlayer,
  createEncounter,
  createSkills,
  EQUIPMENT_SLOTS,
  monsterPhases,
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
  skills: Skills;
  potion: PotionId | null;
  prayer: PrayerId | null;
  /** Gekozen aanvalsstijl (naam) en de stance, voor als het nieuwe wapen die naam niet kent. */
  styleName: string;
  stance: Stance;
  equipment: Partial<Record<EquipmentSlot, number>>;
  dartId: number | null;
  buffs: Pick<
    PlayerBuffs,
    'onSlayerTask' | 'kandarinDiary' | 'inWilderness' | 'chinchompaDistance'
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
  if (matches.length === 0) return null;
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
    skills: { ...createSkills(99), ranged: 66 },
    potion: 'ranging',
    prayer: 'eagle_eye',
    styleName: 'Rapid',
    stance: 'Rapid',
    equipment,
    dartId: findItemByName(data, 'Adamant dart')?.id ?? null,
    buffs: {
      onSlayerTask: false,
      kandarinDiary: buffs.kandarinDiary,
      inWilderness: false,
      chinchompaDistance: buffs.chinchompaDistance,
    },
  };
}

/** Bouwt de speler voor de rekenkern uit de opgeslagen instelling. */
export function resolvePlayer(setup: Setup, data: GameData): Player {
  const player = createDefaultPlayer();
  player.skills = { ...player.skills, ...setup.skills };
  player.potions = setup.potion ? [setup.potion] : [];
  player.prayers = setup.prayer ? [setup.prayer] : [];
  for (const slot of EQUIPMENT_SLOTS) {
    const id = setup.equipment[slot];
    player.equipment[slot] = id === undefined ? null : (data.itemsById.get(id) ?? null);
  }
  if (player.equipment.weapon?.isTwoHanded) player.equipment.shield = null;
  player.blowpipeDartId = setup.dartId;
  player.buffs = { ...player.buffs, ...setup.buffs };
  const styles = combatStylesFor(player.equipment.weapon);
  player.style =
    styles.find((s) => s.name === setup.styleName) ??
    styles.find((s) => s.stance === setup.stance) ??
    styles[0] ??
    player.style;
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
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ setup: state.setup }),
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
