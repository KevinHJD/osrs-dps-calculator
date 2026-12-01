import { useState } from 'react';
import {
  combatStylesFor,
  type Encounter,
  type OptimizeResult,
  type Player,
  type RankingStyle,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { makeableItemIds, useOwnedItemIds } from '../../state/bank';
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

/**
 * Neemt alleen over wat het voorstel noemt: de gewijzigde slots, en de stijl en dart als die
 * anders zijn. De rest van je instelling blijft staan.
 */
function applyProposal(setup: Setup, proposal: OptimizeResult): Setup {
  let equipment: Setup['equipment'] = { ...setup.equipment };
  for (const { slot, to } of proposal.changes) equipment = { ...equipment, [slot]: to?.id };
  const { styleChange, dartChange } = proposal;
  return {
    ...setup,
    // Lege slots laten we weg, zoals elders in de app.
    equipment: Object.fromEntries(Object.entries(equipment).filter(([, id]) => id !== undefined)),
    ...(styleChange ? { styleName: styleChange.to.name, stance: styleChange.to.stance } : {}),
    ...(dartChange ? { dartId: dartChange.to } : {}),
  };
}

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
  // Het voorstel hoort bij de speler en het monster van de zoekopdracht. Verander je daarna iets
  // (ook tijdens het zoeken), dan past het niet meer en verdwijnt het.
  const [searchedFor, setSearchedFor] = useState<{ player: Player; encounter: Encounter } | null>(
    null,
  );
  const fresh = searchedFor?.player === player && searchedFor.encounter === encounter;
  const proposal = fresh && state.status === 'done' ? state.result : null;
  const failure = fresh && state.status === 'error' ? state.message : null;
  const changed =
    proposal !== null &&
    (proposal.changes.length > 0 || proposal.styleChange !== null || proposal.dartChange !== null);
  const better = changed && proposal.dps > proposal.baseDps + 1e-9;
  const dartName = (id: number | null) =>
    id === null ? 'geen' : (data.itemsById.get(id)?.name ?? `item ${id}`);

  const start = () => {
    if (!owned) return;
    setSearchedFor({ player, encounter });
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
    if (!proposal || !better) return;
    updateSetup((s) => applyProposal(s, proposal));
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
      {failure && <p className="info err">{failure}</p>}
      {proposal && (
        <div className="proposal">
          {proposal.noWeaponForStyle && (
            <p className="info">Je bank heeft geen wapen voor deze vechtstijl.</p>
          )}
          {better ? (
            <>
              <p className="info">
                DPS <b>{formatDps(proposal.baseDps)}</b> → <b>{formatDps(proposal.dps)}</b> (+
                {formatDps(proposal.dps - proposal.baseDps)}). Alleen items die je kunt dragen;
                alleen DPS telt, niet je defence.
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
              <p className="info">Je huidige setup is al de beste uit je bank voor deze stijl.</p>
            )
          )}
          <div className="inline">
            {better && (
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
