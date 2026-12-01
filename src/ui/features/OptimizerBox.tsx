import { useState } from 'react';
import type { Encounter, Player, RankingStyle } from '../../engine';
import { useGameData } from '../../data/gameData';
import { makeableItemIds, useOwnedItemIds } from '../../state/bank';
import { knownOtherLevels, recipeLevels, updateSetup, useSetup } from '../../state/setup';
import { useOptimizer } from '../../state/useOptimizer';
import { formatDps } from '../format';
import { itemLabel, SLOT_LABELS } from '../labels';

const STYLES: { id: RankingStyle; label: string }[] = [
  { id: 'ranged', label: 'Ranged' },
  { id: 'melee', label: 'Melee' },
  { id: 'magic', label: 'Magic' },
];

/** Zoekt de uitrusting met de hoogste DPS uit "Mijn bank" en laat je die overnemen. */
export function OptimizerBox({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const owned = useOwnedItemIds(data);
  const { state, run, reset } = useOptimizer();
  const [withMakeable, setWithMakeable] = useState(false);
  const [style, setStyle] = useState<RankingStyle>(
    player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee',
  );

  const start = () => {
    if (!owned) return;
    void run({
      player,
      encounter,
      style,
      ownedItemIds: [
        ...new Set([
          ...owned,
          ...(withMakeable
            ? makeableItemIds(data.recipes, player.skills, recipeLevels(setup))
            : []),
        ]),
      ],
      includeRestricted: false,
      otherLevels: setup.levelMode === 'none' ? null : knownOtherLevels(setup),
    });
  };

  const apply = () => {
    if (state.status !== 'done') return;
    const best = state.result.player;
    updateSetup((s) => ({
      ...s,
      styleName: best.style.name,
      stance: best.style.stance,
      dartId: best.blowpipeDartId,
      equipment: Object.fromEntries(
        Object.entries(best.equipment).flatMap(([slot, item]) => (item ? [[slot, item.id]] : [])),
      ),
    }));
    reset();
  };

  return (
    <div className="optim">
      <span className="sl">Beste setup uit mijn bank</span>
      {owned ? (
        <div className="inline">
          <select
            value={style}
            aria-label="Vechtstijl"
            onChange={(e) => setStyle(e.target.value as RankingStyle)}
          >
            {STYLES.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          <button type="button" disabled={state.status === 'busy'} onClick={start}>
            {state.status === 'busy' ? 'Zoeken…' : 'Zoek beste setup'}
          </button>
        </div>
      ) : (
        <p className="info">
          Importeer eerst je bank bij "Mijn bank"; dan zoekt de app per slot je beste gear.
        </p>
      )}
      {owned && (
        <label className="chk">
          <input
            type="checkbox"
            checked={withMakeable}
            onChange={(e) => setWithMakeable(e.target.checked)}
          />
          Ook wat ik zelf kan maken
        </label>
      )}
      {state.status === 'error' && <p className="info err">{state.message}</p>}
      {state.status === 'done' && (
        <div className="proposal">
          {state.result.changes.length === 0 ? (
            <p className="info">Je huidige setup is al de beste uit je bank voor deze stijl.</p>
          ) : (
            <>
              <p className="info">
                DPS <b>{formatDps(state.result.baseDps)}</b> → <b>{formatDps(state.result.dps)}</b>{' '}
                ({state.result.dps >= state.result.baseDps ? '+' : ''}
                {formatDps(state.result.dps - state.result.baseDps)}). Alleen items die je kunt
                dragen; alleen DPS telt, niet je defence.
              </p>
              <ul>
                {state.result.changes.map((change) => (
                  <li key={change.slot}>
                    <b>{SLOT_LABELS[change.slot]}:</b>{' '}
                    {change.from ? itemLabel(change.from) : 'leeg'} →{' '}
                    {change.to ? itemLabel(change.to) : 'leeg'}
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="inline">
            {state.result.changes.length > 0 && (
              <button type="button" onClick={apply}>
                Overnemen
              </button>
            )}
            <button type="button" onClick={reset}>
              Sluiten
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
