import { useEffect, useState } from 'react';
import type { Encounter, Player, RankingStyle } from '../engine';
import type { RankingRequest, RankingResponse, RankingRowData } from '../workers/ranking.worker';

/** Ranglijst; `style` hoort bij de getoonde regels (tijdens het rekenen kan die nog oud zijn). */
export type RankingState =
  | { status: 'busy'; rows: RankingRowData[] | null; style: RankingStyle | null }
  | { status: 'ready'; rows: RankingRowData[]; style: RankingStyle }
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
  style: RankingStyle,
  ownedItemIds: readonly number[] | null = null,
): RankingState {
  const [state, setState] = useState<RankingState>({
    status: 'busy',
    rows: null,
    style: null,
  });

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setState((previous) =>
        previous.status === 'error'
          ? { status: 'busy', rows: null, style: null }
          : { status: 'busy', rows: previous.rows, style: previous.style },
      );
      const id = ++nextId;
      listeners.set(id, (response) => {
        if (cancelled) return;
        if (response.rows) setState({ status: 'ready', rows: response.rows, style });
        else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
      });
      getWorker().postMessage({
        id,
        player,
        encounter,
        includeRestricted,
        style,
        ownedItemIds,
      } satisfies RankingRequest);
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [player, encounter, includeRestricted, style, ownedItemIds]);

  return state;
}
