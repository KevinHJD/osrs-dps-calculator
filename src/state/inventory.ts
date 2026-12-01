import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { EquipmentPiece, EquipmentSlot } from '../engine';
import type { Setup } from './setup';

/** Zoals in de game: 28 vakjes. */
export const INVENTORY_SIZE = 28;

/** Een vakje bevat een item-id of is leeg. */
export type InventorySlots = readonly (number | null)[];

export const emptyInventory = (): (number | null)[] =>
  Array.from({ length: INVENTORY_SIZE }, () => null);

export interface GameAction {
  setup: Setup;
  slots: (number | null)[];
  /** Waarom er niets is veranderd (bijv. een volle inventaris). */
  message?: string;
}

const FULL = 'Je inventaris is vol: haal eerst iets weg.';

/** Zet items in de eerste lege vakjes; null als er niet genoeg plek is. */
function putInFreeSlots(
  slots: (number | null)[],
  ids: readonly number[],
): (number | null)[] | null {
  const next = [...slots];
  for (const id of ids) {
    const free = next.indexOf(null);
    if (free === -1) return null;
    next[free] = id;
  }
  return next;
}

const withoutEmpty = (equipment: Setup['equipment']): Setup['equipment'] =>
  Object.fromEntries(Object.entries(equipment).filter(([, id]) => id !== undefined));

/**
 * Item uit de inventaris aantrekken, met de regels van de game: wat je in dat slot droeg, gaat
 * naar het vakje waar het nieuwe item lag. Een tweehandig wapen doet ook je schild uit; een schild
 * doet een tweehandig wapen uit. Past wat vrijkomt niet, dan verandert er niets.
 */
export function wearFromInventory(
  setup: Setup,
  slots: InventorySlots,
  index: number,
  itemsById: ReadonlyMap<number, EquipmentPiece>,
): GameAction {
  const id = slots[index];
  const item = id === null || id === undefined ? undefined : itemsById.get(id);
  if (!item) return { setup, slots: [...slots] };
  const worn = (slot: EquipmentSlot) => {
    const wornId = setup.equipment[slot];
    return wornId === undefined ? undefined : itemsById.get(wornId);
  };

  const off: number[] = [];
  const current = setup.equipment[item.slot];
  if (current !== undefined) off.push(current);
  let equipment: Setup['equipment'] = { ...setup.equipment, [item.slot]: item.id };
  if (item.slot === 'weapon' && item.isTwoHanded && setup.equipment.shield !== undefined) {
    off.push(setup.equipment.shield);
    equipment = { ...equipment, shield: undefined };
  }
  if (
    item.slot === 'shield' &&
    worn('weapon')?.isTwoHanded &&
    setup.equipment.weapon !== undefined
  ) {
    off.push(setup.equipment.weapon);
    equipment = { ...equipment, weapon: undefined };
  }

  const [first, ...rest] = off;
  const next = [...slots];
  next[index] = first ?? null;
  const placed = putInFreeSlots(next, rest);
  if (!placed) return { setup, slots: [...slots], message: FULL };
  return { setup: { ...setup, equipment: withoutEmpty(equipment) }, slots: placed };
}

/** Een gedragen item uitdoen: het gaat naar het eerste lege vakje van de inventaris. */
export function removeToInventory(
  setup: Setup,
  slots: InventorySlots,
  slot: EquipmentSlot,
): GameAction {
  const id = setup.equipment[slot];
  if (id === undefined) return { setup, slots: [...slots] };
  const placed = putInFreeSlots([...slots], [id]);
  if (!placed) return { setup, slots: [...slots], message: FULL };
  return {
    setup: { ...setup, equipment: withoutEmpty({ ...setup.equipment, [slot]: undefined }) },
    slots: placed,
  };
}

/** Items toevoegen aan de eerste lege vakjes (wat niet past, valt af); geeft het aantal terug. */
export function addToInventory(
  slots: InventorySlots,
  ids: readonly number[],
): { slots: (number | null)[]; added: number } {
  const next = [...slots];
  let added = 0;
  for (const id of ids) {
    const free = next.indexOf(null);
    if (free === -1) break;
    next[free] = id;
    added++;
  }
  return { slots: next, added };
}

interface InventoryStore {
  slots: (number | null)[];
  setSlots: (slots: (number | null)[]) => void;
}

/** De inventaris van de spelweergave; blijft in je browser bewaard. */
export const useInventoryStore = create<InventoryStore>()(
  persist(
    (set) => ({
      slots: emptyInventory(),
      setSlots: (slots) => set({ slots }),
    }),
    {
      name: 'osrsdps.inventory.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      // Altijd precies 28 vakjes, ook als er iets vreemds is opgeslagen.
      merge: (persisted, current) => {
        const saved = (persisted as Partial<InventoryStore> | undefined)?.slots ?? [];
        const slots = emptyInventory().map((_, i) => {
          const id = saved[i];
          return typeof id === 'number' ? id : null;
        });
        return { ...current, slots };
      },
    },
  ),
);
