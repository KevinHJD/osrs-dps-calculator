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

/** Een worker en de opdrachten die nog op zijn antwoord wachten. */
interface Connection {
  worker: Worker;
  pending: Map<number, (response: WorkerResponse) => void>;
}

// De kaarten tonen deze meldingen na "… kon niet worden berekend:".
const CRASHED =
  'de berekening op de achtergrond kon niet starten of is vastgelopen. Wijzig iets om het opnieuw te proberen, of laad de pagina opnieuw.';
const UNREADABLE =
  'het antwoord van de berekening op de achtergrond kon niet worden gelezen. Wijzig iets om het opnieuw te proberen.';
const NOT_STARTED = 'de berekening op de achtergrond kon niet worden gestart';

let nextId = 0;
const connections = new Map<WorkerChannel, Connection>();

function connect(channel: WorkerChannel): Connection {
  const existing = connections.get(channel);
  if (existing) return existing;
  const worker = new Worker(new URL('../workers/ranking.worker.ts', import.meta.url), {
    type: 'module',
  });
  const connection: Connection = { worker, pending: new Map() };
  worker.onmessage = (event: MessageEvent<WorkerResponse>) => {
    const listener = connection.pending.get(event.data.id);
    connection.pending.delete(event.data.id);
    listener?.(event.data);
  };
  // Laadt het script van de worker niet, of crasht de worker, dan komt er geen antwoord meer en
  // zouden de kaarten blijven rekenen. Alle wachtende opdrachten krijgen dan een foutmelding, en de
  // volgende opdracht start een nieuwe worker.
  const fail = (error: string) => {
    worker.terminate();
    if (connections.get(channel) === connection) connections.delete(channel);
    const waiting = [...connection.pending];
    connection.pending.clear();
    for (const [id, listener] of waiting) listener({ id, error });
  };
  worker.onerror = () => fail(CRASHED);
  worker.onmessageerror = () => fail(UNREADABLE);
  connections.set(channel, connection);
  return connection;
}

/** Stuurt een opdracht naar een worker en geeft het antwoord (of een foutmelding) terug. */
export function askWorker(body: Body, channel: WorkerChannel = 'main'): Promise<WorkerResponse> {
  const id = ++nextId;
  return new Promise((resolve) => {
    try {
      const connection = connect(channel);
      connection.pending.set(id, resolve);
      connection.worker.postMessage({ ...body, id } as WorkerRequest);
    } catch (error) {
      connections.get(channel)?.pending.delete(id);
      resolve({
        id,
        error: `${NOT_STARTED} (${error instanceof Error ? error.message : String(error)})`,
      });
    }
  });
}
