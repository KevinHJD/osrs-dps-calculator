import { useMemo, useState } from 'react';
import {
  hasInfiniteHp,
  missingRequirements,
  scaledMaxHp,
  type Encounter,
  type Player,
  type RankingStyle,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { CAST_STANCES, knownOtherLevels, updateSetup, useSetup } from '../../state/setup';
import { makeableItemIds, useOwnedItemIds } from '../../state/bank';
import { useRanking } from '../../state/useRanking';
import type { RankingRowData } from '../../workers/ranking.worker';
import { formatClock, formatDps, formatNumber } from '../format';
import { skillLabel } from '../labels';

const PAGE = 40;

const STYLE_TABS: { id: RankingStyle; label: string }[] = [
  { id: 'ranged', label: 'Ranged' },
  { id: 'melee', label: 'Melee' },
  { id: 'magic', label: 'Magic' },
];

const styleOf = (player: Player): RankingStyle =>
  player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee';

/** Regels die we tonen: met de ontbrekende eisen, gefilterd op dragen en één per wapen. */
function visibleRows(
  all: readonly RankingRowData[],
  skills: Player['skills'],
  otherLevels: Readonly<Record<string, number>>,
  onlyWearable: boolean,
  bestPerWeapon: boolean,
) {
  const seen = new Set<number>();
  return all
    .map((row) => ({ row, missing: missingRequirements(row.requirements, skills, otherLevels) }))
    .filter(({ row, missing }) => {
      if (onlyWearable && missing.length > 0) return false;
      if (!bestPerWeapon) return true;
      if (seen.has(row.weaponId)) return false;
      seen.add(row.weaponId);
      return true;
    });
}

/** Ranglijst van alle wapens (en ammo) voor ranged, melee of magic tegen het gekozen monster. */
export function RankingCard({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  // De tab volgt de vechtstijl van je wapen; met een klik kies je zelf een andere.
  const ownStyle = styleOf(player);
  const [chosen, setChosen] = useState<{ style: RankingStyle; for: RankingStyle } | null>(null);
  const rankStyle = chosen && chosen.for === ownStyle ? chosen.style : ownStyle;
  const setRankStyle = (style: RankingStyle) => setChosen({ style, for: ownStyle });
  const [onlyWearable, setOnlyWearable] = useState(true);
  const [bestPerWeapon, setBestPerWeapon] = useState(true);
  const [includeRestricted, setIncludeRestricted] = useState(false);
  const [onlyOwned, setOnlyOwned] = useState(false);
  const owned = useOwnedItemIds(data);
  const [orMakeable, setOrMakeable] = useState(false);
  const levelsForRecipes = knownOtherLevels(setup);
  const makeable = useMemo(
    () => (orMakeable ? makeableItemIds(data.recipes, player.skills, levelsForRecipes) : null),
    [orMakeable, data.recipes, player.skills, levelsForRecipes],
  );
  const ownedList = useMemo(() => {
    if (!onlyOwned || !owned) return null;
    return [...new Set([...owned, ...(makeable ?? [])])];
  }, [onlyOwned, owned, makeable]);
  const [limit, setLimit] = useState(PAGE);
  const otherLevels = knownOtherLevels(setup);
  const ranking = useRanking(player, encounter, includeRestricted, rankStyle, ownedList);
  const infinite = hasInfiniteHp(encounter.monster);
  const hp = useMemo(() => (infinite ? 0 : scaledMaxHp(encounter)), [encounter, infinite]);

  const rows =
    ranking.status === 'error' || !ranking.rows || ranking.style !== rankStyle
      ? []
      : visibleRows(ranking.rows, player.skills, otherLevels, onlyWearable, bestPerWeapon);
  // Sterkere wapens die "Alleen wat ik kan dragen" verbergt, zodat je ziet welk level je mist.
  const strongest = rows[0]?.row.dps ?? 0;
  const hiddenBetter =
    onlyWearable && ranking.status !== 'error' && ranking.rows && ranking.style === rankStyle
      ? visibleRows(ranking.rows, player.skills, otherLevels, false, true)
          .filter(({ row, missing }) => missing.length > 0 && row.dps > strongest + 1e-9)
          .slice(0, 3)
      : [];
  const busy =
    ranking.status === 'busy' || (ranking.status === 'ready' && ranking.style !== rankStyle);

  const weapon = player.equipment.weapon;
  const currentSecond =
    weapon && /blowpipe/i.test(weapon.name)
      ? player.blowpipeDartId
      : (player.equipment.ammo?.id ?? null);
  const top = rows[0]?.row.dps || 1;

  return (
    <section className="card rank" aria-label="Ranglijst">
      <div className="rhead">
        <h2>Snelste opties tegen {encounter.monster.name}</h2>
        <div className="tabs" role="group" aria-label="Vechtstijl">
          {STYLE_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={rankStyle === tab.id}
              onClick={() => {
                setRankStyle(tab.id);
                setLimit(PAGE);
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>
      <div className="rfilters">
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
          Alleen wat ik heb (Mijn bank)
        </label>
        <label
          className="chk"
          title="Met recepten van de wiki; Fletching, Crafting enz. uit de hiscores"
        >
          <input
            type="checkbox"
            checked={orMakeable}
            disabled={!onlyOwned || owned === null}
            onChange={(e) => setOrMakeable(e.target.checked)}
          />
          … of zelf kan maken
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={onlyWearable}
            onChange={(e) => setOnlyWearable(e.target.checked)}
          />
          Alleen wat ik kan dragen
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={bestPerWeapon}
            onChange={(e) => setBestPerWeapon(e.target.checked)}
          />
          Alleen de beste combinatie per wapen
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={includeRestricted}
            onChange={(e) => setIncludeRestricted(e.target.checked)}
          />
          Ook items uit minigames, Leagues en Deadman
        </label>
      </div>
      {rankStyle === 'magic' && !player.spell && (
        <p className="info">
          Alleen staves met een ingebouwde spell. Kies bij Speler een staff met "Spell"-stijl en een
          spell om ook gewone staves mee te nemen.
        </p>
      )}
      {ranking.status === 'error' && (
        <p className="info">De ranglijst kon niet worden berekend: {ranking.message}</p>
      )}
      {busy && <p className="info busy">Bezig met rekenen…</p>}
      {hiddenBetter.length > 0 && (
        <div className="hiddenbetter" role="note">
          <b>Sterker, maar daarvoor mis je nog levels:</b>
          <ul>
            {hiddenBetter.map(({ row, missing }) => (
              <li key={row.weaponId}>
                {data.itemsById.get(row.weaponId)?.name ?? 'Wapen'}: {formatDps(row.dps)} DPS,
                vereist {missing.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ')}
              </li>
            ))}
          </ul>
          <button type="button" className="link" onClick={() => setOnlyWearable(false)}>
            Toon ook wat ik nog niet kan dragen
          </button>
        </div>
      )}
      <div className="colh" aria-hidden="true">
        <span>{rankStyle === 'ranged' ? 'Wapen en ammo' : 'Wapen en stijl'}</span>
        <span />
        <span>DPS</span>
        <span>{infinite ? 'XP/uur' : 'Kill ≈'}</span>
      </div>
      <ol>
        {rows.slice(0, limit).map(({ row, missing }) => {
          const w = data.itemsById.get(row.weaponId);
          const a = row.ammoId === null ? null : data.itemsById.get(row.ammoId);
          if (!w) return null;
          const on =
            w.id === weapon?.id &&
            row.styleName === player.style.name &&
            (rankStyle !== 'ranged' || row.ammoId === currentSecond);
          const blowpipe = /blowpipe/i.test(w.name);
          const casts = CAST_STANCES.includes(row.stance as (typeof CAST_STANCES)[number]);
          const detail =
            rankStyle === 'ranged'
              ? (a?.name ?? 'geen ammo nodig')
              : casts
                ? `${row.spellName ?? player.spell?.name ?? 'spell'} (autocast)`
                : rankStyle === 'magic'
                  ? 'ingebouwde spell'
                  : `stijl ${row.styleName}`;
          return (
            <li key={`${row.weaponId}-${row.ammoId}-${row.styleName}`}>
              <button
                type="button"
                className={`row${on ? ' on' : ''}${missing.length > 0 ? ' off' : ''}`}
                aria-pressed={on}
                onClick={() =>
                  updateSetup((s) => ({
                    ...s,
                    styleName: row.styleName,
                    stance: row.stance as typeof s.stance,
                    spellName: casts ? (row.spellName ?? s.spellName) : s.spellName,
                    equipment: {
                      ...s.equipment,
                      weapon: w.id,
                      ...(w.isTwoHanded ? { shield: undefined } : {}),
                      ...(!blowpipe && row.ammoId !== null ? { ammo: row.ammoId } : {}),
                    },
                    dartId: blowpipe ? row.ammoId : s.dartId,
                  }))
                }
              >
                <span className="nm">
                  <b>{w.name}</b>
                  <small>{detail}</small>
                  {onlyOwned && owned && [w, a].some((item) => item && !owned.has(item.id)) && (
                    <i className="make">
                      zelf te maken:{' '}
                      {[w, a]
                        .filter((item) => item && !owned.has(item.id))
                        .flatMap((item) => data.recipes[String(item?.id)] ?? [])
                        .map(([skill, level]) => `${level} ${skillLabel(skill)}`)
                        .join(', ')}
                    </i>
                  )}
                  {missing.length > 0 && (
                    <i>
                      vereist {missing.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ')}
                    </i>
                  )}
                </span>
                <span className="track">
                  <span
                    className="fill"
                    style={{ width: `${Math.max(2, (row.dps / top) * 100).toFixed(1)}%` }}
                  />
                </span>
                <span className="v">{formatDps(row.dps)}</span>
                <span className="t">
                  {infinite
                    ? `${formatNumber(row.xp / 1000, 1)}k`
                    : formatClock(row.dps > 0 ? hp / row.dps : null)}
                </span>
              </button>
            </li>
          );
        })}
      </ol>
      {rows.length > limit && (
        <button type="button" className="more" onClick={() => setLimit(limit + PAGE)}>
          Toon meer ({rows.length - limit} over)
        </button>
      )}
      <p className="info">
        {rows.length} {bestPerWeapon ? 'wapens' : 'combinaties'}. Per wapen telt de beste
        aanvalsstijl. Kill ≈ is HP gedeeld door DPS (zonder overkill); de kill-tijd bovenaan is
        exact.
      </p>
    </section>
  );
}
