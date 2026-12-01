import { useState } from 'react';
import type { Encounter, Player, RankingStyle } from '../../engine';
import { useGameData } from '../../data/gameData';
import { makeableItemIds, useOwnedItemIds } from '../../state/bank';
import { knownOtherLevels, updateSetup, useSetup } from '../../state/setup';
import { useOptimizer } from '../../state/useOptimizer';
import { formatDps } from '../format';
import { itemLabel, SLOT_LABELS } from '../labels';

const STYLES: { id: RankingStyle; label: string }[] = [
  { id: 'ranged', label: 'Ranged' },
  { id: 'melee', label: 'Melee' },
  { id: 'magic', label: 'Magic' },
];

type Source = 'levels' | 'bank';

/**
 * Zoekt de uitrusting met de hoogste DPS: "Voor mijn levels" uit alles wat je kunt dragen (best in
 * slot, of je het hebt of niet), "Uit mijn bank" alleen uit wat je hebt. Alleen DPS telt.
 */
export function OptimizerBox({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const owned = useOwnedItemIds(data);
  const { state, run, reset } = useOptimizer();
  const [withMakeable, setWithMakeable] = useState(false);
  const [source, setSource] = useState<Source>('levels');
  const [style, setStyle] = useState<RankingStyle>(
    player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee',
  );

  const start = (from: Source) => {
    if (from === 'bank' && !owned) return;
    setSource(from);
    void run({
      player,
      encounter,
      style,
      ownedItemIds:
        from === 'levels' || !owned
          ? null
          : [
              ...new Set([
                ...owned,
                ...(withMakeable
                  ? makeableItemIds(data.recipes, player.skills, knownOtherLevels(setup))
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
      spellName: best.spell?.name ?? s.spellName,
      dartId: best.blowpipeDartId,
      equipment: Object.fromEntries(
        Object.entries(best.equipment).flatMap(([slot, item]) => (item ? [[slot, item.id]] : [])),
      ),
    }));
    reset();
  };

  return (
    <div className="optim">
      <span className="sl">Beste setup (alleen op DPS)</span>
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
        <button type="button" disabled={state.status === 'busy'} onClick={() => start('levels')}>
          {state.status === 'busy' && source === 'levels' ? 'Zoeken…' : 'Voor mijn levels'}
        </button>
        <button
          type="button"
          disabled={state.status === 'busy' || !owned}
          title={owned ? undefined : 'Importeer eerst je bank bij "Mijn bank"'}
          onClick={() => start('bank')}
        >
          {state.status === 'busy' && source === 'bank' ? 'Zoeken…' : 'Uit mijn bank'}
        </button>
      </div>
      <p className="info">
        <b>Voor mijn levels</b>: de beste combinatie uit alles wat je kunt dragen, of je het hebt of
        niet (best in slot). <b>Uit mijn bank</b>: alleen wat je hebt
        {owned ? '' : ' (importeer eerst je bank)'}.
      </p>
      {owned && (
        <label className="chk">
          <input
            type="checkbox"
            checked={withMakeable}
            onChange={(e) => setWithMakeable(e.target.checked)}
          />
          Bij "Uit mijn bank" ook wat ik zelf kan maken
        </label>
      )}
      {state.status === 'error' && <p className="info err">{state.message}</p>}
      {state.status === 'done' && (
        <div className="proposal">
          {state.result.changes.length === 0 ? (
            <p className="info">
              Je huidige setup is al de beste {source === 'bank' ? 'uit je bank' : 'voor je levels'}{' '}
              voor deze stijl.
            </p>
          ) : (
            <>
              <p className="info">
                DPS <b>{formatDps(state.result.baseDps)}</b> → <b>{formatDps(state.result.dps)}</b>{' '}
                ({state.result.dps >= state.result.baseDps ? '+' : ''}
                {formatDps(state.result.dps - state.result.baseDps)}).{' '}
                {source === 'bank' ? 'Uit je bank' : 'Best in slot voor je levels'}; alleen DPS
                telt, niet je defence. Items uit minigames, Leagues en Deadman doen niet mee.
                {state.result.dps < state.result.baseDps &&
                  (source === 'bank'
                    ? ' Lager dan nu: je draagt nu items die niet in je bank staan of die je niet kunt dragen.'
                    : ' Lager dan nu: je draagt nu items die je met je levels niet kunt dragen.')}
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
