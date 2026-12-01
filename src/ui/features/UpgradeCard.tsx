import { useMemo, useState } from 'react';
import {
  combinedRequirements,
  missingRequirements,
  potionInfo,
  prayerInfo,
  type BoostUpgrade,
  type Encounter,
  type LevelUpgrade,
  type Player,
  type Requirement,
  type SlotUpgrades,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { useOwnedItemIds } from '../../state/bank';
import { knownOtherLevels, updateSetup, useSetup } from '../../state/setup';
import { useUpgrades } from '../../state/useUpgrades';
import { WikiImage } from '../components/ItemIcon';
import { formatDps, formatNumber } from '../format';
import { SLOT_LABELS, skillLabel } from '../labels';

const PAGE = 6;

/** Winst als "+0,312 DPS (+7,8%)". */
const gainText = (gain: number, base: number): string =>
  `+${formatDps(gain)}${base > 0 ? ` (+${formatNumber((gain / base) * 100, 1)}%)` : ''}`;

const requirementText = (requirements: readonly Requirement[]): string =>
  requirements.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ');

/** Upgrade-advies: welk item, level of welke boost levert de meeste DPS op? */
export function UpgradeCard({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const owned = useOwnedItemIds(data);
  const [onlyWearable, setOnlyWearable] = useState(true);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const ownedList = useMemo(() => (onlyOwned && owned ? [...owned] : null), [onlyOwned, owned]);
  const levels = knownOtherLevels(setup);
  const state = useUpgrades(player, encounter, ownedList, onlyWearable ? levels : null);
  const advice = state.status === 'error' ? null : state.advice;

  return (
    <section className="card upg" aria-label="Upgrade-advies">
      <h2>Wat levert de meeste DPS op?</h2>
      <div className="rfilters">
        <label className="chk">
          <input
            type="checkbox"
            checked={onlyWearable}
            onChange={(e) => setOnlyWearable(e.target.checked)}
          />
          Alleen wat ik kan dragen
        </label>
        <label
          className="chk"
          title={owned ? undefined : 'Importeer eerst je bank bij "Mijn bank"'}
        >
          <input
            type="checkbox"
            checked={onlyOwned && owned !== null}
            disabled={owned === null}
            onChange={(e) => setOnlyOwned(e.target.checked)}
          />
          Alleen uit mijn bank
        </label>
      </div>
      {state.status === 'error' && (
        <p className="info">Het advies kon niet worden berekend: {state.message}</p>
      )}
      {!advice && state.status === 'busy' && <p className="info busy">Bezig met rekenen…</p>}
      {advice && (
        <div className={state.status === 'busy' ? 'upg-body stale' : 'upg-body'}>
          <h3>Gear: één item wisselen</h3>
          {advice.slots.length === 0 ? (
            <p className="info">Met deze filters is er geen item dat meer DPS geeft.</p>
          ) : (
            <ol className="upg-list">
              {advice.slots.slice(0, limit).map((entry) => (
                <SlotRow
                  key={entry.slot}
                  entry={entry}
                  base={advice.baseDps}
                  player={player}
                  levels={levels}
                />
              ))}
            </ol>
          )}
          {advice.slots.length > limit && (
            <button type="button" className="more" onClick={() => setLimit(limit + PAGE)}>
              Toon meer slots ({advice.slots.length - limit} over)
            </button>
          )}
          {advice.levels.length > 0 && (
            <>
              <h3>Levels</h3>
              <ul className="upg-levels">
                {groupLevels(advice.levels).map(([skill, rows]) => (
                  <li key={skill}>
                    <b>
                      {skillLabel(skill)} {rows[0]?.from}
                    </b>
                    {rows.map((row) => (
                      <span key={row.to}>
                        naar {row.to}: <b>{gainText(row.gain, advice.baseDps)}</b>
                      </span>
                    ))}
                  </li>
                ))}
              </ul>
            </>
          )}
          {advice.boosts.length > 0 && (
            <>
              <h3>Prayer en potion</h3>
              <ol className="upg-list">
                {advice.boosts.map((boost) => (
                  <BoostRow
                    key={boost.kind === 'prayer' ? boost.prayers.join('+') : boost.potion}
                    boost={boost}
                    base={advice.baseDps}
                    player={player}
                  />
                ))}
              </ol>
            </>
          )}
          <p className="info">
            Elke regel is één wijziging ten opzichte van nu; samen tellen de winsten niet precies
            op. Wapens vergelijk je in de ranglijst. Items uit minigames, Leagues en Deadman doen
            niet mee.
          </p>
        </div>
      )}
    </section>
  );
}

function groupLevels(levels: readonly LevelUpgrade[]): [string, LevelUpgrade[]][] {
  const groups = new Map<string, LevelUpgrade[]>();
  for (const level of levels) groups.set(level.skill, [...(groups.get(level.skill) ?? []), level]);
  return [...groups];
}

function SlotRow({
  entry,
  base,
  player,
  levels,
}: {
  entry: SlotUpgrades;
  base: number;
  player: Player;
  levels: Readonly<Record<string, number>>;
}) {
  const data = useGameData();
  const [best, ...others] = entry.options;
  if (!best) return null;
  const dart = entry.slot === 'ammo' && best.item.slot === 'weapon';
  const missing = missingRequirements(
    combinedRequirements([best.item.id], data.requirements),
    player.skills,
    levels,
  );
  return (
    <li>
      <WikiImage file={best.item.image} alt="" />
      <span className="nm">
        <small>
          {dart ? 'Dart' : SLOT_LABELS[entry.slot]}
          {entry.current ? ` · nu ${entry.current.name}` : ' · nu leeg'}
        </small>
        <b>{best.item.name}</b>
        {others.length > 0 && (
          <small className="alt">
            Ook goed: {others.map((o) => `${o.item.name} (+${formatDps(o.gain)})`).join(', ')}
          </small>
        )}
        {missing.length > 0 && <i>vereist {requirementText(missing)}</i>}
      </span>
      <span className="gain">{gainText(best.gain, base)}</span>
      <button
        type="button"
        onClick={() =>
          updateSetup((s) =>
            dart
              ? { ...s, dartId: best.item.id }
              : { ...s, equipment: { ...s.equipment, [entry.slot]: best.item.id } },
          )
        }
      >
        Aantrekken
      </button>
    </li>
  );
}

function BoostRow({ boost, base, player }: { boost: BoostUpgrade; base: number; player: Player }) {
  const name =
    boost.kind === 'prayer'
      ? boost.prayers.map((id) => prayerInfo(id).name).join(' + ')
      : potionInfo(boost.potion).name;
  const missing = missingRequirements(boost.requirements, player.skills);
  return (
    <li>
      <span className="nm">
        <small>{boost.kind === 'prayer' ? 'Prayer' : 'Potion'}</small>
        <b>{name}</b>
        {boost.requirements.length > 0 && (
          <small className="alt">
            {boost.kind === 'potion' ? 'Maken: ' : 'Nodig: '}
            {requirementText(boost.requirements)}
            {boost.kind === 'prayer' && boost.unlock && ', eerst vrijspelen'}
          </small>
        )}
        {missing.length > 0 && <i>je mist {requirementText(missing)}</i>}
      </span>
      <span className="gain">{gainText(boost.gain, base)}</span>
      <button
        type="button"
        onClick={() =>
          updateSetup((s) =>
            boost.kind === 'prayer'
              ? { ...s, prayer: boost.prayers[0] ?? s.prayer }
              : { ...s, potion: boost.potion },
          )
        }
      >
        Gebruiken
      </button>
    </li>
  );
}
