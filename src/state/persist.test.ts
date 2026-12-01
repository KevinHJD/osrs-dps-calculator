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
  const [setup, loadouts] = await Promise.all([import('./setup'), import('./loadouts')]);
  return { storage, ...setup, ...loadouts };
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
