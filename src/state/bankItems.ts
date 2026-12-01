import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

/*
 * Je bank met aantallen (alle items), bewaard in de browser. Wordt gevuld vanuit "Mijn bank" in de
 * DPS-calculator én vanuit de skill calculator, zodat je je bank maar één keer hoeft in te lezen.
 */

interface BankItemsStore {
  items: Record<string, number>;
  updatedAt: string | null;
  replace: (items: Record<string, number>) => void;
  clear: () => void;
}

export const useBankItemsStore = create<BankItemsStore>()(
  persist(
    (set) => ({
      items: {},
      updatedAt: null,
      replace: (items) => set({ items, updatedAt: new Date().toISOString() }),
      clear: () => set({ items: {}, updatedAt: null }),
    }),
    {
      name: 'osrsdps.bankitems.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ items, updatedAt }) => ({ items, updatedAt }),
    },
  ),
);
