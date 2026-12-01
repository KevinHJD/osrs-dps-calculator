import { useMemo, useState } from 'react';
import {
  hasInfiniteHp,
  missingRequirements,
  monsterXpModifier,
  scaledMaxHp,
  type Encounter,
  type Player,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { updateSetup } from '../../state/setup';
import { useRanking } from '../../state/useRanking';
import { formatClock, formatDps, formatNumber } from '../format';
import { skillLabel } from '../labels';

const PAGE = 40;

/** Ranglijst van alle ranged wapen- en ammo-combinaties tegen het gekozen monster. */
export function RankingCard({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const [includeRestricted, setIncludeRestricted] = useState(false);
  const ranking = useRanking(player, encounter, includeRestricted);
  const [onlyWearable, setOnlyWearable] = useState(false);
  const [bestPerWeapon, setBestPerWeapon] = useState(true);
  const [limit, setLimit] = useState(PAGE);
  const infinite = hasInfiniteHp(encounter.monster);
  const hp = useMemo(() => (infinite ? 0 : scaledMaxHp(encounter)), [encounter, infinite]);

  const rows = useMemo(() => {
    if (ranking.status === 'error' || !ranking.rows) return [];
    const seen = new Set<number>();
    return ranking.rows
      .map((row) => ({ row, missing: missingRequirements(row.requirements, player.skills) }))
      .filter(({ row, missing }) => {
        if (onlyWearable && missing.length > 0) return false;
        if (!bestPerWeapon) return true;
        if (seen.has(row.weaponId)) return false;
        seen.add(row.weaponId);
        return true;
      });
  }, [ranking, player.skills, onlyWearable, bestPerWeapon]);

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
        <div>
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
            Alleen de beste ammo per wapen
          </label>
          <label className="chk">
            <input
              type="checkbox"
              checked={includeRestricted}
              onChange={(e) => setIncludeRestricted(e.target.checked)}
            />
            Ook items die alleen in een minigame werken
          </label>
        </div>
      </div>
      {ranking.status === 'error' && (
        <p className="info">De ranglijst kon niet worden berekend: {ranking.message}</p>
      )}
      {ranking.status === 'busy' && <p className="info busy">Bezig met rekenen…</p>}
      <div className="colh" aria-hidden="true">
        <span>Wapen en ammo</span>
        <span />
        <span>DPS</span>
        <span>{infinite ? 'XP/uur' : 'Kill ≈'}</span>
      </div>
      <ol>
        {rows.slice(0, limit).map(({ row, missing }) => {
          const w = data.itemsById.get(row.weaponId);
          const a = row.ammoId === null ? null : data.itemsById.get(row.ammoId);
          if (!w) return null;
          const on = w.id === weapon?.id && row.ammoId === currentSecond;
          const blowpipe = /blowpipe/i.test(w.name);
          const xp = row.dps * 3600 * 4 * monsterXpModifier(encounter.monster);
          return (
            <li key={`${row.weaponId}-${row.ammoId}`}>
              <button
                type="button"
                className={`row${on ? ' on' : ''}${missing.length > 0 ? ' off' : ''}`}
                aria-pressed={on}
                onClick={() =>
                  updateSetup((s) => {
                    const equipment = {
                      ...s.equipment,
                      weapon: w.id,
                      ...(w.isTwoHanded ? { shield: undefined } : {}),
                      ...(!blowpipe && row.ammoId !== null ? { ammo: row.ammoId } : {}),
                    };
                    return { ...s, equipment, dartId: blowpipe ? row.ammoId : s.dartId };
                  })
                }
              >
                <span className="nm">
                  <b>{w.name}</b>
                  <small>{a ? a.name : 'geen ammo nodig'}</small>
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
                    ? `${formatNumber(xp / 1000, 1)}k`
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
        {rows.length} combinaties. Kill ≈ is HP gedeeld door DPS (zonder overkill); de kill-tijd
        bovenaan is exact.
      </p>
    </section>
  );
}
