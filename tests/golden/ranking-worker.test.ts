import { afterEach, describe, expect, it, vi } from 'vitest';
import type { GameData } from '../../src/data/gameData';
import { createDefaultPlayer, createEncounter } from '../../src/engine';
import type { RankingRequest, WorkerResponse } from '../../src/workers/ranking.worker';
import { findMonster } from './build';

/* De worker laadt de data één keer; mislukt dat, dan moet een volgende opdracht het opnieuw proberen. */

const { loadGameData } = vi.hoisted(() => ({ loadGameData: vi.fn<() => Promise<GameData>>() }));
vi.mock('../../src/data/gameData', () => ({ loadGameData }));

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('worker voor de ranglijst', () => {
  it('laadt de data opnieuw als het laden eerder mislukte', async () => {
    const postMessage = vi.fn<(response: WorkerResponse) => void>();
    const worker: { postMessage: typeof postMessage; onmessage?: (event: unknown) => unknown } = {
      postMessage,
    };
    vi.stubGlobal('self', worker);
    await import('../../src/workers/ranking.worker');

    const request: RankingRequest = {
      id: 1,
      kind: 'rank',
      player: createDefaultPlayer(),
      encounter: createEncounter(findMonster(['Abyssal demon', 'Standard'])),
      style: 'ranged',
      includeRestricted: false,
      ownedItemIds: null,
    };
    // Eerst een netwerkfout, daarna lukt het (zonder uitrusting: een lege ranglijst).
    loadGameData.mockRejectedValueOnce(new Error('equipment.json kon niet worden geladen'));
    loadGameData.mockResolvedValueOnce({
      equipment: [],
      restricted: {},
      requirements: {},
    } as unknown as GameData);

    await worker.onmessage?.({ data: request });
    expect(postMessage).toHaveBeenLastCalledWith({
      id: 1,
      error: 'equipment.json kon niet worden geladen',
    });

    await worker.onmessage?.({ data: { ...request, id: 2 } });
    expect(loadGameData).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenLastCalledWith({ id: 2, rows: [] });

    // Na een gelukte lading blijft de data bewaard.
    await worker.onmessage?.({ data: { ...request, id: 3 } });
    expect(loadGameData).toHaveBeenCalledTimes(2);
    expect(postMessage).toHaveBeenLastCalledWith({ id: 3, rows: [] });
  });
});
