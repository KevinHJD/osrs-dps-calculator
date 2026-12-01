import { useState } from 'react';
import type { Encounter, Player, RankingStyle } from '../../engine';
import { useGameData } from '../../data/gameData';
import { expandOwned } from '../../data/bankImport';
import { makeableItemIds, useBankStore, useOwnedItemIds } from '../../state/bank';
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

/** Opent "Mijn bank" en springt ernaartoe, zodat je je bank kunt importeren. */
function showBank() {
  const card = document.getElementById('mijn-bank');
  if (!(card instanceof HTMLDetailsElement)) return;
  card.open = true;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
  document.getElementById('bank-text')?.focus({ preventScroll: true });
}

/**
 * Zoekt de uitrusting met de hoogste DPS: "Voor mijn levels" uit alles wat je kunt dragen (best in
 * slot, of je het hebt of niet), "Uit mijn bank" alleen uit wat je hebt. Alleen DPS telt.
 */
export function OptimizerBox({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const owned = useOwnedItemIds(data);
  const bankSize = useBankStore((s) => s.itemIds.length);
  const bankOff = useBankStore((s) => s.mode === 'off');
  const [bankHint, setBankHint] = useState(false);
  const { state, run, reset } = useOptimizer();
  const [withMakeable, setWithMakeable] = useState(false);
  const [source, setSource] = useState<Source>('levels');
  const [style, setStyle] = useState<RankingStyle>(
    player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee',
  );

  const start = (from: Source) => {
    let ids = owned;
    if (from === 'bank' && !ids) {
      const bank = useBankStore.getState();
      if (bank.itemIds.length === 0) {
        // Nog geen bank in deze browser: open "Mijn bank" met de stappen om te importeren.
        setBankHint(true);
        showBank();
        return;
      }
      // Je bank is bewaard, maar stond op "Niet gebruiken": zet hem weer aan en zoek meteen.
      bank.setMode('runelite');
      ids = expandOwned(bank.itemIds, data);
    }
    setBankHint(false);
    setSource(from);
    void run({
      player,
      encounter,
      style,
      ownedItemIds:
        from === 'levels' || !ids
          ? null
          : [
              ...new Set([
                ...ids,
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
        <button type="button" disabled={state.status === 'busy'} onClick={() => start('bank')}>
          {state.status === 'busy' && source === 'bank' ? 'Zoeken…' : 'Uit mijn bank'}
        </button>
      </div>
      <p className="info">
        <b>Voor mijn levels</b>: de beste combinatie uit alles wat je kunt dragen, of je het hebt of
        niet (best in slot). <b>Uit mijn bank</b>: alleen wat je hebt
        {owned
          ? '.'
          : bankOff && bankSize > 0
            ? '. Je bank staat nu op "Niet gebruiken"; de knop zet hem weer aan.'
            : '. Je bank is in deze browser nog leeg; de knop opent "Mijn bank" om hem te importeren.'}
      </p>
      {bankHint && !owned && (
        <p className="info err" role="status">
          Importeer eerst je bank bij "Mijn bank" (hieronder). Klik daarna opnieuw op "Uit mijn
          bank".
        </p>
      )}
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
