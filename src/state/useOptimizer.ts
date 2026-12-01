import { useRef, useState } from 'react';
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
  // Elke zoekopdracht en elke reset krijgt een nieuw nummer. Een antwoord op een oudere opdracht
  // (je zocht opnieuw, of sloot het voorstel) verandert niets meer.
  const latest = useRef(0);

  const run = async (options: {
    player: Player;
    encounter: Encounter;
    style: RankingStyle;
    /** Alleen deze items (je bank); null = alle items (best in slot voor je levels). */
    ownedItemIds: readonly number[] | null;
    includeRestricted: boolean;
    otherLevels: Readonly<Record<string, number>> | null;
  }) => {
    const request = ++latest.current;
    setState({ status: 'busy' });
    const response = await askWorker({ kind: 'optimize', ...options });
    if (request !== latest.current) return;
    if (response.optimized) setState({ status: 'done', result: response.optimized });
    else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
  };

  const reset = () => {
    latest.current++;
    setState({ status: 'idle' });
  };

  return { state, run, reset };
}
