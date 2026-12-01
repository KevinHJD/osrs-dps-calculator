import type { WorkerRequest, WorkerResponse } from '../workers/ranking.worker';

/*
 * Gedeelde workers: één voor de ranglijst en de beste setup, en een tweede voor de verdeling van
 * de kill-tijd en het upgrade-advies, zodat die berekeningen de ranglijst niet ophouden.
 */

type Body = WorkerRequest extends infer R
  ? R extends WorkerRequest
    ? Omit<R, 'id'>
    : never
  : never;

/** 'main': ranglijst en beste setup; 'extra': kill-tijdverdeling en upgrade-advies. */
export type WorkerChannel = 'main' | 'extra';

let nextId = 0;
const workers = new Map<WorkerChannel, Worker>();
const listeners = new Map<number, (response: WorkerResponse) => void>();

function getWorker(channel: WorkerChannel): Worker {
  let worker = workers.get(channel);
  if (!worker) {
    worker = new Worker(new URL('../workers/ranking.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      listeners.get(event.data.id)?.(event.data);
      listeners.delete(event.data.id);
    };
    workers.set(channel, worker);
  }
  return worker;
}

/** Stuurt een opdracht naar een worker en geeft het antwoord terug. */
export function askWorker(body: Body, channel: WorkerChannel = 'main'): Promise<WorkerResponse> {
  const id = ++nextId;
  return new Promise((resolve) => {
    listeners.set(id, resolve);
    getWorker(channel).postMessage({ ...body, id } as WorkerRequest);
  });
}
