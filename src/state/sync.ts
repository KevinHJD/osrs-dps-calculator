import { useBankStore } from './bank';
import { useInventoryStore } from './inventory';
import { useLoadoutStore } from './loadouts';

/*
 * Tabbladen met de app delen localStorage, maar een store leest die alleen bij het opstarten.
 * Zonder koppeling overschrijft een tabblad dat al openstond wat een ander tabblad intussen heeft
 * opgeslagen, bijvoorbeeld een nieuwe loadout of een geïmporteerde bank.
 */

/** Stores die alle tabbladen delen. */
const SHARED_STORES = [useLoadoutStore, useBankStore, useInventoryStore];

/**
 * Leest loadouts, bank en inventaris opnieuw in zodra een ander tabblad ze opslaat (het
 * `storage`-event komt alleen in de andere tabbladen). rehydrate schrijft niets terug, dus de
 * tabbladen sturen elkaar niet eindeloos door.
 *
 * De instelling zelf (monster, levels, gear) lezen we bewust níet opnieuw in: elk tabblad houdt
 * zijn eigen instelling, zodat je in twee tabbladen twee setups naast elkaar kunt bekijken. Wat
 * je het laatst wijzigt, zie je na het herladen.
 *
 * Geeft een functie terug die de koppeling weer opheft.
 */
export function syncStoresBetweenTabs(target: EventTarget = window): () => void {
  const onStorage = (event: Event) => {
    const { key } = event as StorageEvent;
    for (const store of SHARED_STORES) {
      // key null: een ander tabblad heeft localStorage helemaal leeggemaakt.
      if (key === null || key === store.persist.getOptions().name) {
        void store.persist.rehydrate();
      }
    }
  };
  target.addEventListener('storage', onStorage);
  return () => target.removeEventListener('storage', onStorage);
}
