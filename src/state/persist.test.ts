import { afterEach, describe, expect, it, vi } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { calculate } from '../engine';
import { playerPart, withLoadout } from './loadouts';
import { createDefaultSetup, resolveEncounter, resolvePlayer, type Setup } from './setup';

/*
 * De stores lezen localStorage op het moment dat ze worden aangemaakt. Daarom zet elke test eerst
 * een localStorage klaar en laadt daarna de store opnieuw (vi.resetModules).
 */

const data = readGameData();

function memoryStorage(entries: Record<string, string>): Storage {
  const items = new Map(Object.entries(entries));
  return {
    getItem: (key) => items.get(key) ?? null,
    setItem: (key, value) => void items.set(key, value),
    removeItem: (key) => void items.delete(key),
    clear: () => items.clear(),
    key: (index) => [...items.keys()][index] ?? null,
    get length() {
      return items.size;
    },
  };
}

async function freshStores(entries: Record<string, string>) {
  const storage = memoryStorage(entries);
  vi.stubGlobal('localStorage', storage);
  vi.resetModules();
  const [setup, loadouts, bank, inventory, sync] = await Promise.all([
    import('./setup'),
    import('./loadouts'),
    import('./bank'),
    import('./inventory'),
    import('./sync'),
  ]);
  return { storage, ...setup, ...loadouts, ...bank, ...inventory, ...sync };
}

const stored = (state: unknown, version: number) => JSON.stringify({ state, version });

/** Rekent met de rekenkern van deze testfile (die heeft de data al). */
const dps = (setup: Setup) =>
  calculate(resolvePlayer(setup, data), resolveEncounter(setup, data)).dps;

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('opgeslagen instelling bij het laden', () => {
  it('controleert ook een kapotte instelling van dezelfde versie', async () => {
    const broken = {
      ...createDefaultSetup(data),
      monster: { name: 'Vorkath', version: '' },
      potion: 'divine_ranging',
      prayer: 'rigour_v2',
      toa: undefined,
      buffs: null,
    };
    const { useSetupStore } = await freshStores({
      'osrsdps.setup.v1': stored({ setup: broken }, 3),
    });
    const setup = useSetupStore.getState().setup;
    expect(setup).toMatchObject({
      monster: { name: 'Vorkath', version: '' },
      potion: null,
      prayer: null,
      toa: { raidLevel: 150, pathLevel: 0 },
      buffs: { kandarinDiary: true, soulreaperStacks: 5 },
    });
    expect(dps(setup!)).toBeGreaterThan(0);
  });

  it('begint opnieuw als de opgeslagen instelling onbruikbaar is', async () => {
    const { useSetupStore } = await freshStores({
      'osrsdps.setup.v1': stored({ setup: { ...createDefaultSetup(data), equipment: null } }, 3),
    });
    expect(useSetupStore.getState().setup).toBeNull();
  });

  it('vult een instelling van een oudere versie aan', async () => {
    const old: Partial<Setup> = { ...createDefaultSetup(data) };
    delete old.levelMode;
    delete old.otherLevels;
    const { useSetupStore } = await freshStores({ 'osrsdps.setup.v1': stored({ setup: old }, 1) });
    expect(useSetupStore.getState().setup).toMatchObject({ levelMode: 'manual', otherLevels: {} });
  });
});

describe('opgeslagen loadouts bij het laden', () => {
  it('herstelt wat kan en laat onbruikbare loadouts weg', async () => {
    const player = playerPart(createDefaultSetup(data));
    const { useLoadoutStore } = await freshStores({
      'osrsdps.loadouts.v1': stored(
        {
          loadouts: [
            { id: 'a', name: 'Goed', setup: player },
            { id: 'b', name: 'Onbekende potion', setup: { ...player, potion: 'divine_ranging' } },
            { id: 'c', name: 'Zonder uitrusting', setup: { ...player, equipment: null } },
            { id: 'd', setup: player },
            { id: 'a', name: 'Dubbele id', setup: player },
            null,
            'Zulrah',
          ],
        },
        1,
      ),
    });
    const { loadouts } = useLoadoutStore.getState();
    expect(loadouts.map((l) => l.name)).toEqual(['Goed', 'Onbekende potion']);
    expect(loadouts[1]?.setup.potion).toBeNull();
    for (const loadout of loadouts) {
      expect(dps(withLoadout(createDefaultSetup(data), loadout.setup))).toBeGreaterThan(0);
    }
  });

  it('start met een lege lijst als er iets anders dan een lijst is opgeslagen', async () => {
    const { useLoadoutStore } = await freshStores({
      'osrsdps.loadouts.v1': stored({ loadouts: { a: 1 } }, 1),
    });
    expect(useLoadoutStore.getState().loadouts).toEqual([]);
  });
});

describe('opgeslagen bank bij het laden', () => {
  it("houdt alleen geldige item-id's en een bekende manier van gebruiken", async () => {
    const { useBankStore } = await freshStores({
      'osrsdps.bank.v1': stored(
        { mode: 'iets', itemIds: [4151, '9185', null, 4151, -1, 1.5, 9185], updatedAt: 3 },
        1,
      ),
    });
    expect(useBankStore.getState()).toMatchObject({
      mode: 'runelite',
      itemIds: [4151, 9185],
      updatedAt: null,
    });
  });

  it('start met een lege bank als er geen lijst is opgeslagen', async () => {
    const { useBankStore } = await freshStores({
      'osrsdps.bank.v1': stored({ mode: 'manual', itemIds: 'kapot' }, 1),
    });
    expect(useBankStore.getState()).toMatchObject({ mode: 'manual', itemIds: [] });
  });
});

describe('de app in twee tabbladen', () => {
  /** Het event dat een tabblad krijgt als een ander tabblad localStorage wijzigt. */
  const storageEvent = (key: string | null) => Object.assign(new Event('storage'), { key });

  it('leest loadouts, bank en inventaris opnieuw in als een ander tabblad ze opslaat', async () => {
    const stores = await freshStores({});
    const tab = new EventTarget();
    const stop = stores.syncStoresBetweenTabs(tab);
    const mine = createDefaultSetup(data);
    stores.useSetupStore.getState().init(mine);
    stores.useLoadoutStore.getState().save('Uit dit tabblad', mine);

    // Het andere tabblad schrijft rechtstreeks in de gedeelde localStorage.
    const other = { ...mine, monster: { name: 'Vorkath', version: '' } };
    stores.storage.setItem(
      'osrsdps.loadouts.v1',
      stored(
        { loadouts: [{ id: 'b', name: 'Uit het andere tabblad', setup: playerPart(other) }] },
        1,
      ),
    );
    stores.storage.setItem(
      'osrsdps.bank.v1',
      stored({ mode: 'manual', itemIds: [4151], updatedAt: null }, 1),
    );
    stores.storage.setItem('osrsdps.inventory.v1', stored({ slots: [4151] }, 1));
    stores.storage.setItem('osrsdps.setup.v1', stored({ setup: other }, 3));
    const writes = vi.spyOn(stores.storage, 'setItem');
    for (const key of [
      'osrsdps.loadouts.v1',
      'osrsdps.bank.v1',
      'osrsdps.inventory.v1',
      'osrsdps.setup.v1',
    ]) {
      tab.dispatchEvent(storageEvent(key));
    }

    expect(stores.useLoadoutStore.getState().loadouts.map((l) => l.name)).toEqual([
      'Uit het andere tabblad',
    ]);
    expect(stores.useBankStore.getState()).toMatchObject({ mode: 'manual', itemIds: [4151] });
    expect(stores.useInventoryStore.getState().slots[0]).toBe(4151);
    // Elk tabblad houdt zijn eigen instelling.
    expect(stores.useSetupStore.getState().setup?.monster.name).toBe(mine.monster.name);
    // Opnieuw inlezen schrijft niets terug (anders zouden de tabbladen elkaar blijven sturen).
    expect(writes).not.toHaveBeenCalled();

    // Na het opheffen van de koppeling gebeurt er niets meer.
    stop();
    stores.storage.setItem('osrsdps.loadouts.v1', stored({ loadouts: [] }, 1));
    tab.dispatchEvent(storageEvent('osrsdps.loadouts.v1'));
    expect(stores.useLoadoutStore.getState().loadouts).toHaveLength(1);
  });

  it('leest alles opnieuw in als een ander tabblad localStorage leegmaakt', async () => {
    const stores = await freshStores({
      'osrsdps.loadouts.v1': stored(
        { loadouts: [{ id: 'a', name: 'Oud', setup: playerPart(createDefaultSetup(data)) }] },
        1,
      ),
    });
    const tab = new EventTarget();
    stores.syncStoresBetweenTabs(tab);
    stores.storage.clear();
    tab.dispatchEvent(storageEvent(null));
    expect(stores.useLoadoutStore.getState().loadouts).toEqual([]);
  });
});
