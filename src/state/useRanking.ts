import { useEffect, useState } from 'react';
import type { Encounter, Player, RankingStyle } from '../engine';
import type { RankingRowData } from '../workers/ranking.worker';
import { askWorker } from './worker';

/** Ranglijst; `style` hoort bij de getoonde regels (tijdens het rekenen kan die nog oud zijn). */
export type RankingState =
  | { status: 'busy'; rows: RankingRowData[] | null; style: RankingStyle | null }
  | { status: 'ready'; rows: RankingRowData[]; style: RankingStyle }
  | { status: 'error'; message: string };

/** Ranglijst voor de huidige speler en het monster; rekent opnieuw (met korte vertraging) bij elke wijziging. */
export function useRanking(
  player: Player,
  encounter: Encounter,
  includeRestricted: boolean,
  style: RankingStyle,
  ownedItemIds: readonly number[] | null = null,
): RankingState {
  const [state, setState] = useState<RankingState>({ status: 'busy', rows: null, style: null });

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setState((previous) =>
        previous.status === 'error'
          ? { status: 'busy', rows: null, style: null }
          : { status: 'busy', rows: previous.rows, style: previous.style },
      );
      void askWorker({
        kind: 'rank',
        player,
        encounter,
        includeRestricted,
        style,
        ownedItemIds,
      }).then((response) => {
        if (cancelled) return;
        if (response.rows) setState({ status: 'ready', rows: response.rows, style });
        else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
      });
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [player, encounter, includeRestricted, style, ownedItemIds]);

  return state;
}
