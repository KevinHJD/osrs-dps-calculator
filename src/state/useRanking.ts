import { useEffect, useState } from 'react';
import type { Encounter, Player } from '../engine';
import type { RankingRequest, RankingResponse, RankingRowData } from '../workers/ranking.worker';

export type RankingState =
  | { status: 'busy'; rows: RankingRowData[] | null }
  | { status: 'ready'; rows: RankingRowData[] }
  | { status: 'error'; message: string };

let worker: Worker | null = null;
let nextId = 0;
const listeners = new Map<number, (response: RankingResponse) => void>();

function getWorker(): Worker {
  if (!worker) {
    worker = new Worker(new URL('../workers/ranking.worker.ts', import.meta.url), {
      type: 'module',
    });
    worker.onmessage = (event: MessageEvent<RankingResponse>) => {
      listeners.get(event.data.id)?.(event.data);
      listeners.delete(event.data.id);
    };
  }
  return worker;
}

/** Ranglijst voor de huidige speler en het monster; rekent opnieuw (met korte vertraging) bij elke wijziging. */
export function useRanking(
  player: Player,
  encounter: Encounter,
  includeRestricted: boolean,
): RankingState {
  const [state, setState] = useState<RankingState>({ status: 'busy', rows: null });

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setState((previous) => ({
        status: 'busy',
        rows: previous.status === 'error' ? null : previous.rows,
      }));
      const id = ++nextId;
      listeners.set(id, (response) => {
        if (cancelled) return;
        if (response.rows) setState({ status: 'ready', rows: response.rows });
        else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
      });
      getWorker().postMessage({
        id,
        player,
        encounter,
        includeRestricted,
      } satisfies RankingRequest);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [player, encounter, includeRestricted]);

  return state;
}
