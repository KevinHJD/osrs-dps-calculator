import { useMemo } from 'react';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import { expandOwned, type BankSource } from '../data/bankImport';
import type { RequirementsTable, Skills } from '../engine';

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

const BANK_MODES: readonly BankMode[] = ['runelite', 'manual', 'off'];

/**
 * Opgeslagen bank, gecontroleerd bij het laden: alleen geldige item-id's (zonder dubbele), een
 * bekende manier van gebruiken en een datum als tekst. Een kapotte opslag laat de bankkaart anders
 * crashen, en de knop om opnieuw te beginnen herstelt alleen de instelling.
 */
export function sanitizeBank(raw: unknown): Pick<BankStore, 'mode' | 'itemIds' | 'updatedAt'> {
  const state = typeof raw === 'object' && raw !== null ? (raw as Record<string, unknown>) : {};
  const itemIds = Array.isArray(state.itemIds)
    ? state.itemIds.filter((id): id is number => Number.isSafeInteger(id) && Number(id) >= 0)
    : [];
  return {
    mode: BANK_MODES.find((mode) => mode === state.mode) ?? 'runelite',
    itemIds: [...new Set(itemIds)],
    updatedAt: typeof state.updatedAt === 'string' ? state.updatedAt : null,
  };
}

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
    {
      name: 'osrsdps.bank.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Bij elke keer laden (ook als een ander tabblad de bank opslaat, zie sync.ts).
      merge: (persisted, current) => ({ ...current, ...sanitizeBank(persisted) }),
    },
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

/**
 * Items die je zelf kunt maken: er is een recept en je haalt alle maak-eisen. Een skill waarvan we
 * het level niet weten (bijv. Fletching zonder hiscores), telt als niet gehaald. Met `otherLevels`
 * null geef je geen levels op ("Niet opgeven"): dan telt elk recept, net als level 99 overal.
 */
export function makeableItemIds(
  recipes: RequirementsTable,
  skills: Skills,
  otherLevels: Readonly<Record<string, number>> | null,
): Set<number> {
  const result = new Set<number>();
  for (const [id, requirements] of Object.entries(recipes)) {
    const ok =
      otherLevels === null ||
      requirements.every(([skill, level]) => {
        const known = skill in skills ? skills[skill as keyof Skills] : otherLevels[skill];
        return known !== undefined && known >= level;
      });
    if (ok) result.add(Number(id));
  }
  return result;
}
