import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { WorkerResponse } from '../workers/ranking.worker';
import type { askWorker as AskWorker } from './worker';

/** Nep-worker: de test bepaalt of er een antwoord, een fout of een onleesbaar bericht komt. */
class FakeWorker {
  static created: FakeWorker[] = [];
  onmessage: ((event: { data: WorkerResponse }) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onmessageerror: ((event: Event) => void) | null = null;
  readonly received: { id: number }[] = [];
  terminated = false;

  constructor() {
    FakeWorker.created.push(this);
  }

  postMessage(message: { id: number }) {
    this.received.push(message);
  }

  terminate() {
    this.terminated = true;
  }

  /** Antwoordt op de laatst ontvangen opdracht. */
  reply(response: Omit<WorkerResponse, 'id'>) {
    const id = this.received.at(-1)?.id ?? -1;
    this.onmessage?.({ data: { id, ...response } });
  }
}

// Elke test laadt worker.ts opnieuw, met een lege lijst workers.
let askWorker: typeof AskWorker;
type Body = Parameters<typeof AskWorker>[0];
const killTime = { kind: 'killTime', player: {}, encounter: {} } as unknown as Body;

beforeEach(async () => {
  FakeWorker.created = [];
  vi.stubGlobal('Worker', FakeWorker);
  vi.resetModules();
  ({ askWorker } = await import('./worker'));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

/** Het antwoord, of 'wacht nog' als er na even wachten nog steeds geen antwoord is. */
const settled = <T>(promise: Promise<T>) =>
  Promise.race([
    promise,
    new Promise<'wacht nog'>((resolve) => setTimeout(() => resolve('wacht nog'), 20)),
  ]);

const worker = (index: number): FakeWorker => {
  const found = FakeWorker.created[index];
  if (!found) throw new Error(`Worker ${index} is niet gestart`);
  return found;
};

describe('opdrachten aan de worker', () => {
  it('geeft het antwoord van de worker door', async () => {
    const answer = askWorker(killTime, 'extra');
    worker(0).reply({ killTime: [] });
    expect(await settled(answer)).toMatchObject({ killTime: [] });
  });

  it('geeft alle wachtende opdrachten een foutmelding als de worker niet laadt of crasht', async () => {
    const first = askWorker(killTime, 'extra');
    const second = askWorker(killTime, 'extra');
    const other = askWorker(killTime, 'main');
    expect(FakeWorker.created).toHaveLength(2);

    worker(0).onerror?.(new Event('error'));
    for (const answer of [first, second]) {
      expect(await settled(answer)).toMatchObject({
        error: expect.stringContaining('kon niet starten of is vastgelopen'),
      });
    }
    expect(worker(0).terminated).toBe(true);
    // De andere worker rekent gewoon door.
    expect(await settled(other)).toBe('wacht nog');
    expect(worker(1).terminated).toBe(false);

    // De volgende opdracht start een nieuwe worker.
    const retry = askWorker(killTime, 'extra');
    expect(FakeWorker.created).toHaveLength(3);
    worker(2).reply({ killTime: [] });
    expect(await settled(retry)).toMatchObject({ killTime: [] });
  });

  it('geeft een foutmelding bij een onleesbaar antwoord', async () => {
    const answer = askWorker(killTime);
    worker(0).onmessageerror?.(new Event('messageerror'));
    expect(await settled(answer)).toMatchObject({
      error: expect.stringContaining('kon niet worden gelezen'),
    });
    expect(worker(0).terminated).toBe(true);
    void askWorker(killTime);
    expect(FakeWorker.created).toHaveLength(2);
  });

  it('geeft een foutmelding als de worker niet kan worden aangemaakt', async () => {
    vi.stubGlobal('Worker', function NoWorker() {
      throw new Error('Workers zijn hier niet toegestaan');
    });
    expect(await settled(askWorker(killTime))).toMatchObject({
      error: expect.stringContaining('kon niet worden gestart'),
    });
  });
});
