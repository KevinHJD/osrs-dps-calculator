import { useEffect, useState } from 'react';
import type { Encounter, Player, UpgradeAdvice } from '../engine';
import { askWorker } from './worker';

export type UpgradesState =
  | { status: 'busy'; advice: UpgradeAdvice | null }
  | { status: 'ready'; advice: UpgradeAdvice }
  | { status: 'error'; message: string };

/** Upgrade-advies voor de huidige setup; rekent opnieuw (met korte vertraging) bij elke wijziging. */
export function useUpgrades(
  player: Player,
  encounter: Encounter,
  ownedItemIds: readonly number[] | null,
  otherLevels: Readonly<Record<string, number>> | null,
): UpgradesState {
  const [state, setState] = useState<UpgradesState>({ status: 'busy', advice: null });

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      setState((previous) => ({
        status: 'busy',
        advice: previous.status === 'error' ? null : previous.advice,
      }));
      void askWorker(
        { kind: 'upgrades', player, encounter, ownedItemIds, otherLevels },
        'extra',
      ).then((response) => {
        if (cancelled) return;
        if (response.upgrades) setState({ status: 'ready', advice: response.upgrades });
        else setState({ status: 'error', message: response.error ?? 'Onbekende fout' });
      });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [player, encounter, ownedItemIds, otherLevels]);

  return state;
}
