import { useState } from 'react';
import type { Encounter, OptimizeResult, Player, RankingStyle } from '../engine';
import { askWorker } from './worker';

export type OptimizerState =
  | { status: 'idle' }
  | { status: 'busy' }
  | { status: 'done'; result: OptimizeResult }
  | { status: 'error'; message: string };

/** Zoekt in de worker de beste setup: uit je bank, of uit alle items die je kunt dragen. */
export function useOptimizer() {
  const [state, setState] = useState<OptimizerState>({ status: 'idle' });

  const run = async (options: {
    player: Player;
    encounter: Encounter;
    style: RankingStyle;
    /** Alleen deze items (je bank); null = alle items (best in slot voor je levels). */
    ownedItemIds: readonly number[] | null;
    includeRestricted: boolean;
    otherLevels: Readonly<Record<string, number>> | null;
  }) => {
    setState({ status: 'busy' });
    const response = await askWorker({ kind: 'optimize', ...options });
    if (response.optimized) setState({ status: 'done', result: response.optimized });
    else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
  };

  return { state, run, reset: () => setState({ status: 'idle' }) };
}
