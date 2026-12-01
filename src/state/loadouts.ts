import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { Setup } from './setup';

/** De speler-kant van een instelling: alles behalve het monster en de raid-instellingen. */
export type PlayerSetup = Omit<
  Setup,
  'monster' | 'partySize' | 'toa' | 'coxChallengeMode' | 'phase'
>;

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
    { name: 'osrsdps.loadouts.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);
