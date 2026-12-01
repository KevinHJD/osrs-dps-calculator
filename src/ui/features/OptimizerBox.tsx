import { useState } from 'react';
import {
  combatStylesFor,
  type Encounter,
  type OptimizeResult,
  type Player,
  type RankingStyle,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { expandOwned } from '../../data/bankImport';
import { makeableItemIds, useBankStore, useOwnedItemIds } from '../../state/bank';
import {
  knownOtherLevels,
  recipeLevels,
  updateSetup,
  useSetup,
  type Setup,
} from '../../state/setup';
import { useOptimizer } from '../../state/useOptimizer';
import { formatDps } from '../format';
import { itemLabel, SLOT_LABELS, styleLabel } from '../labels';

const STYLES: { id: RankingStyle; label: string }[] = [
  { id: 'ranged', label: 'Ranged' },
  { id: 'melee', label: 'Melee' },
  { id: 'magic', label: 'Magic' },
];

type Source = 'levels' | 'bank';

const styleOf = (player: Player): RankingStyle =>
  player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee';

/**
 * Neemt alleen over wat het voorstel noemt: de gewijzigde slots, en de stijl, dart en spell als die
 * anders zijn. De rest van je instelling blijft staan.
 */
function applyProposal(setup: Setup, proposal: OptimizeResult): Setup {
  let equipment: Setup['equipment'] = { ...setup.equipment };
  for (const { slot, to } of proposal.changes) equipment = { ...equipment, [slot]: to?.id };
  const { styleChange, dartChange, spellChange } = proposal;
  return {
    ...setup,
    // Lege slots laten we weg, zoals elders in de app.
    equipment: Object.fromEntries(Object.entries(equipment).filter(([, id]) => id !== undefined)),
    ...(styleChange ? { styleName: styleChange.to.name, stance: styleChange.to.stance } : {}),
    ...(dartChange ? { dartId: dartChange.to } : {}),
    ...(spellChange ? { spellName: spellChange.to.name } : {}),
  };
}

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
  const [style, setStyle] = useState<RankingStyle>(styleOf(player));
  // Het voorstel hoort bij de speler en het monster van de zoekopdracht. Verander je daarna iets
  // (ook tijdens het zoeken), dan past het niet meer en verdwijnt het.
  const [searchedFor, setSearchedFor] = useState<{
    player: Player;
    encounter: Encounter;
    style: RankingStyle;
    source: Source;
  } | null>(null);
  const source = searchedFor?.source ?? 'levels';
  const fresh = searchedFor?.player === player && searchedFor.encounter === encounter;
  const proposal = fresh && state.status === 'done' ? state.result : null;
  const failure = fresh && state.status === 'error' ? state.message : null;
  const changed =
    proposal !== null &&
    (proposal.changes.length > 0 ||
      proposal.styleChange !== null ||
      proposal.dartChange !== null ||
      proposal.spellChange !== null);
  // Lager dan nu kan alleen door een andere vechtstijl, of doordat je nu iets draagt wat niet mee
  // mag doen (het voorstel begint zonder die items).
  const lower = !proposal
    ? null
    : proposal.dps >= proposal.baseDps
      ? null
      : searchedFor?.style !== styleOf(player)
        ? 'Lager dan nu: je huidige wapen is voor een andere vechtstijl.'
        : source === 'bank'
          ? 'Lager dan nu: je draagt nu items die niet in je bank staan of die je niet kunt dragen.'
          : 'Lager dan nu: je draagt nu items die je met je levels niet kunt dragen.';
  const dartName = (id: number | null) =>
    id === null ? 'geen' : (data.itemsById.get(id)?.name ?? `item ${id}`);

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
    setSearchedFor({ player, encounter, style, source: from });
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
                  ? makeableItemIds(data.recipes, player.skills, recipeLevels(setup))
                  : []),
              ]),
            ],
      includeRestricted: false,
      otherLevels: setup.levelMode === 'none' ? null : knownOtherLevels(setup),
    });
  };

  const apply = () => {
    if (!proposal || !changed) return;
    updateSetup((s) => applyProposal(s, proposal));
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
      {failure && <p className="info err">{failure}</p>}
      {proposal && (
        <div className="proposal">
          {proposal.noWeaponForStyle && (
            <p className="info">
              {source === 'bank'
                ? 'Je bank heeft geen wapen voor deze vechtstijl.'
                : 'Er is geen wapen voor deze vechtstijl dat je met je levels kunt dragen.'}
            </p>
          )}
          {changed ? (
            <>
              <p className="info">
                DPS <b>{formatDps(proposal.baseDps)}</b> → <b>{formatDps(proposal.dps)}</b> (
                {proposal.dps >= proposal.baseDps ? '+' : ''}
                {formatDps(proposal.dps - proposal.baseDps)}).{' '}
                {source === 'bank' ? 'Uit je bank' : 'Best in slot voor je levels'}; alleen DPS
                telt, niet je defence. Items uit minigames, Leagues en Deadman doen niet mee.
                {lower && ` ${lower}`}
              </p>
              <ul>
                {proposal.changes.map((change) => (
                  <li key={change.slot}>
                    <b>{SLOT_LABELS[change.slot]}:</b>{' '}
                    {change.from ? itemLabel(change.from) : 'leeg'} →{' '}
                    {change.to ? itemLabel(change.to) : 'leeg'}
                  </li>
                ))}
                {proposal.styleChange && (
                  <li>
                    <b>Aanvalsstijl:</b>{' '}
                    {styleLabel(
                      proposal.styleChange.from,
                      combatStylesFor(player.equipment.weapon),
                    )}{' '}
                    →{' '}
                    {styleLabel(
                      proposal.styleChange.to,
                      combatStylesFor(proposal.player.equipment.weapon),
                    )}
                  </li>
                )}
                {proposal.spellChange && (
                  <li>
                    <b>Spell:</b> {proposal.spellChange.from?.name ?? 'geen'} →{' '}
                    {proposal.spellChange.to.name}
                  </li>
                )}
                {proposal.dartChange && (
                  <li>
                    <b>Dart:</b> {dartName(proposal.dartChange.from)} →{' '}
                    {dartName(proposal.dartChange.to)}
                  </li>
                )}
              </ul>
            </>
          ) : (
            !proposal.noWeaponForStyle && (
              <p className="info">
                Je huidige setup is al de beste{' '}
                {source === 'bank' ? 'uit je bank' : 'voor je levels'} voor deze stijl.
              </p>
            )
          )}
          <div className="inline">
            {changed && (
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
