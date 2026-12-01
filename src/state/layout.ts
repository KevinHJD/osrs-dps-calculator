import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/** Opmaak van de pagina; alleen de indeling verschilt, de inhoud is overal gelijk. */
export type Layout = 'standaard' | 'horizontaal' | 'verticaal' | 'client';

export const LAYOUTS: { id: Layout; label: string; hint: string }[] = [
  { id: 'standaard', label: 'Standaard', hint: 'Bediening links, uitkomst en ranglijst rechts' },
  {
    id: 'horizontaal',
    label: 'Horizontaal',
    hint: 'Monster, speler en gear naast elkaar, de uitkomsten eronder',
  },
  { id: 'verticaal', label: 'Verticaal', hint: 'Alles onder elkaar in één smalle kolom' },
  {
    id: 'client',
    label: 'In het spel',
    hint: 'Zoals in het spel: inventaris en uitrusting in een zijpaneel; klik om gear aan of uit te doen',
  },
];

interface LayoutStore {
  layout: Layout;
  setLayout: (layout: Layout) => void;
}

export const useLayoutStore = create<LayoutStore>()(
  persist(
    (set) => ({
      layout: 'standaard',
      setLayout: (layout) => set({ layout }),
    }),
    { name: 'osrsdps.layout.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);
