import type { WorkerRequest, WorkerResponse } from '../workers/ranking.worker';

/* Eén gedeelde worker voor de ranglijst en de beste setup. */

type Body = WorkerRequest extends infer R
  ? R extends WorkerRequest
    ? Omit<R, 'id'>
    : never
  : never;

let worker: Worker | null = null;
let nextId = 0;
const listeners = new Map<number, (response: WorkerResponse) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/ranking.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
      listeners.get(event.data.id)?.(event.data);
      listeners.delete(event.data.id);
    };
  }
  return worker;
}

/** Stuurt een opdracht naar de worker en geeft het antwoord terug. */
export function askWorker(body: Body): Promise<WorkerResponse> {
  const id = ++nextId;
  return new Promise((resolve) => {
    listeners.set(id, resolve);
    getWorker().postMessage({ ...body, id } as WorkerRequest);
  });
}
