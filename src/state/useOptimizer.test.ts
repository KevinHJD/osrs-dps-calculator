import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { OptimizeResult } from '../engine';
import type { WorkerResponse } from '../workers/ranking.worker';
import { useOptimizer, type OptimizerState } from './useOptimizer';

/*
 * useOptimizer zonder React-renderer: useState en useRef zijn hier eenvoudige stand-ins, zodat de
 * test elke nieuwe toestand ziet. De worker antwoordt pas als de test dat zegt.
 */

const { states, answers } = vi.hoisted(() => ({
  states: [] as OptimizerState[],
  answers: [] as ((response: Omit<WorkerResponse, 'id'>) => void)[],
}));

vi.mock('react', () => ({
  useState: (initial: unknown) => [initial, (next: OptimizerState) => states.push(next)],
  useRef: (initial: unknown) => ({ current: initial }),
}));

vi.mock('./worker', () => ({
  askWorker: () => new Promise((resolve) => answers.push(resolve)),
}));

type RunOptions = Parameters<ReturnType<typeof useOptimizer>['run']>[0];
const options = { style: 'ranged' } as unknown as RunOptions;
const result = (dps: number) => ({ dps }) as unknown as OptimizeResult;

/** Laat de worker antwoorden op zoekopdracht `index` (de eerste is 0). */
function answer(index: number, response: Omit<WorkerResponse, 'id'>) {
  const resolve = answers[index];
  if (!resolve) throw new Error(`Zoekopdracht ${index} is niet verstuurd`);
  resolve(response);
}

beforeEach(() => {
  states.length = 0;
  answers.length = 0;
});

describe('beste setup zoeken', () => {
  it('toont het antwoord op de zoekopdracht', async () => {
    const { run } = useOptimizer();
    const search = run(options);
    answer(0, { optimized: result(5) });
    await search;
    expect(states).toEqual([{ status: 'busy' }, { status: 'done', result: result(5) }]);
  });

  it('negeert het antwoord op een oudere zoekopdracht', async () => {
    const { run } = useOptimizer();
    const first = run(options);
    const second = run(options);
    answer(1, { optimized: result(8) });
    await second;
    answer(0, { optimized: result(5) });
    await first;
    expect(states.at(-1)).toEqual({ status: 'done', result: result(8) });
    expect(states).toHaveLength(3);
  });

  it('negeert een antwoord dat binnenkomt nadat je het voorstel hebt gesloten', async () => {
    const { run, reset } = useOptimizer();
    const search = run(options);
    reset();
    answer(0, { error: 'Te laat' });
    await search;
    expect(states).toEqual([{ status: 'busy' }, { status: 'idle' }]);
  });
});
