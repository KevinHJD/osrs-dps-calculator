import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { sanitizePlayerSetup, type PlayerSetup, type Setup } from './setup';

export type { PlayerSetup } from './setup';

export interface Loadout {
  id: string;
  name: string;
  setup: PlayerSetup;
}

export function playerPart(setup: Setup): PlayerSetup {
  const { monster, partySize, toa, coxChallengeMode, phase, ...player } = setup;
  return structuredClone(player);
}

/** Zet een loadout in de huidige instelling; het monster en de raid-instellingen blijven staan. */
export const withLoadout = (setup: Setup, loadout: PlayerSetup): Setup => ({
  ...setup,
  ...structuredClone(loadout),
});

/**
 * Opgeslagen loadouts, gecontroleerd zoals de instelling zelf (sanitizePlayerSetup). Een loadout
 * zonder id, naam of bruikbare instelling valt weg, net als een tweede loadout met dezelfde id.
 */
export function sanitizeLoadouts(raw: unknown): Loadout[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  return raw.flatMap((entry: unknown): Loadout[] => {
    if (typeof entry !== 'object' || entry === null) return [];
    const { id, name, setup } = entry as Partial<Record<keyof Loadout, unknown>>;
    const player = sanitizePlayerSetup(setup);
    if (typeof id !== 'string' || typeof name !== 'string' || !player || ids.has(id)) return [];
    ids.add(id);
    return [{ id, name, setup: player }];
  });
}

interface LoadoutStore {
  loadouts: Loadout[];
  save: (name: string, setup: Setup) => void;
  remove: (id: string) => void;
}

export const useLoadoutStore = create<LoadoutStore>()(
  persist(
    (set) => ({
      loadouts: [],
      save: (name, setup) =>
        set((state) => ({
          loadouts: [
            ...state.loadouts,
            {
              id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`,
              name,
              setup: playerPart(setup),
            },
          ],
        })),
      remove: (id) => set((state) => ({ loadouts: state.loadouts.filter((l) => l.id !== id) })),
    }),
    {
      name: 'osrsdps.loadouts.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Bij elke keer laden: een kapotte loadout zou anders de vergelijkingstabel laten crashen.
      merge: (persisted, current) => ({
        ...current,
        loadouts: sanitizeLoadouts(
          (persisted as { loadouts?: unknown } | null | undefined)?.loadouts,
        ),
      }),
    },
  ),
);
