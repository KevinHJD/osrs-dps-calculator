import { useEffect, useState } from 'react';
import type { Encounter, KillTimePoint, Player } from '../engine';
import { askWorker } from './worker';

export type KillTimeState =
  | { status: 'busy'; points: KillTimePoint[] | null }
  | { status: 'ready'; points: KillTimePoint[] }
  | { status: 'error'; message: string };

/**
 * Verdeling van de kill-tijd voor de huidige speler en het monster. Rekent in een eigen worker,
 * met een korte vertraging, zodat snel achter elkaar wijzigen geen wachtrij oplevert.
 */
export function useKillTime(player: Player, encounter: Encounter): KillTimeState {
  const [state, setState] = useState<KillTimeState>({ status: 'busy', points: null });

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setState((previous) => ({
        status: 'busy',
        points: previous.status === 'error' ? null : previous.points,
      }));
      void askWorker({ kind: 'killTime', player, encounter }, 'killTime').then((response) => {
        if (cancelled) return;
        if (response.killTime) setState({ status: 'ready', points: response.killTime });
        else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [player, encounter]);

  return state;
}
