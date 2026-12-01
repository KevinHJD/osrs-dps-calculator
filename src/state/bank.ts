import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { expandOwned, type BankSource } from '../data/bankImport';

/** Hoe je de bank gebruikt: importeren uit RuneLite, zelf afvinken, of helemaal niet. */
export type BankMode = 'runelite' | 'manual' | 'off';

/** "Mijn bank": de uitrustingsitems die je hebt, bewaard in de browser (localStorage). */
interface BankStore {
  mode: BankMode;
  setMode: (mode: BankMode) => void;
  itemIds: number[];
  updatedAt: string | null;
  replace: (itemIds: readonly number[]) => void;
  add: (itemIds: readonly number[]) => void;
  /** Haalt alle items met deze id's weg. */
  remove: (itemIds: readonly number[]) => void;
  clear: () => void;
}

const now = () => new Date().toISOString();

export const useBankStore = create<BankStore>()(
  persist(
    (set) => ({
      mode: 'runelite',
      setMode: (mode) => set({ mode }),
      itemIds: [],
      updatedAt: null,
      replace: (itemIds) => set({ itemIds: [...new Set(itemIds)], updatedAt: now() }),
      add: (itemIds) =>
        set((state) => ({
          itemIds: [...new Set([...state.itemIds, ...itemIds])],
          updatedAt: now(),
        })),
      remove: (itemIds) =>
        set((state) => {
          const drop = new Set(itemIds);
          return { itemIds: state.itemIds.filter((id) => !drop.has(id)), updatedAt: now() };
        }),
      clear: () => set({ itemIds: [], updatedAt: now() }),
    }),
    { name: 'osrsdps.bank.v1', version: 1, storage: createJSONStorage(() => localStorage) },
  ),
);

/**
 * Alle uitrustings-id's die je hebt (alle versies van dezelfde naam), of null als de bank leeg is of
 * als je de bank niet gebruikt.
 */
export function useOwnedItemIds(source: BankSource): Set<number> | null {
  const itemIds = useBankStore((state) => state.itemIds);
  const mode = useBankStore((state) => state.mode);
  return useMemo(
    () => (mode !== 'off' && itemIds.length > 0 ? expandOwned(itemIds, source) : null),
    [itemIds, mode, source],
  );
}
