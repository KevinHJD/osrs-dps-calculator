import { useMemo, useState } from 'react';
import {
  calculate,
  EQUIPMENT_SLOTS,
  hasInfiniteHp,
  weaponUsesAmmo,
  type Encounter,
  type Player,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { setupLink } from '../../state/deeplink';
import { useLoadoutStore, withLoadout } from '../../state/loadouts';
import { resolvePlayer, updateSetup, useSetup } from '../../state/setup';
import { formatClock, formatDps, formatInteger, formatNumber, formatPercent } from '../format';
import { itemLabel, SLOT_LABELS } from '../labels';
import { xpSummary } from '../xp';

/** De slots waarin een set iets anders draagt dan de huidige setup, met wat erin zit. */
function gearDifferences(player: Player, current: Player): string[] {
  return EQUIPMENT_SLOTS.filter(
    (slot) => player.equipment[slot]?.id !== current.equipment[slot]?.id,
  ).map((slot) => {
    const item = player.equipment[slot];
    return `${SLOT_LABELS[slot]}: ${item ? itemLabel(item) : 'leeg'}`;
  });
}

/** "+0,412 (+9,8%)": hoeveel DPS een set meer (of minder) doet dan de huidige setup. */
function differenceText(dps: number, current: number): string {
  const diff = dps - current;
  if (Math.abs(diff) < 0.0005) return 'gelijk';
  const sign = diff > 0 ? '+' : '−';
  const share = current > 0 ? Math.abs(diff / current) * 100 : null;
  const percent =
    share === null ? '' : share < 0.05 ? ' (<0,1%)' : ` (${sign}${formatNumber(share, 1)}%)`;
  return `${sign}${formatDps(Math.abs(diff))}${percent}`;
}

/** Loadouts opslaan, laden en naast elkaar vergelijken, plus de instelling delen via een link. */
export function LoadoutsCard({ encounter }: { encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const { loadouts, save, remove } = useLoadoutStore();
  const [name, setName] = useState('');
  const [copied, setCopied] = useState<string | null>(null);
  // Alleen bij het openen van de pagina: open als je al loadouts hebt. Daarna open of dicht je hem
  // zelf (of opent "Vergelijk met een andere set" hem); de laatste loadout verwijderen klapt hem
  // niet dicht.
  const [startOpen] = useState(() => loadouts.length > 0);
  const infinite = hasInfiniteHp(encounter.monster);

  const rows = useMemo(() => {
    const all = [
      { id: 'huidig', name: 'Huidige setup', setup },
      ...loadouts.map((l) => ({ ...l, setup: withLoadout(setup, l.setup) })),
    ];
    return all.map((row) => {
      const player = resolvePlayer(row.setup, data);
      const result = calculate(player, encounter, { steps: false, killTime: !infinite });
      const weapon = player.equipment.weapon;
      const second =
        player.spell?.name ?? (weaponUsesAmmo(weapon) ? player.equipment.ammo?.name : undefined);
      return {
        ...row,
        player,
        result,
        label: weapon ? `${itemLabel(weapon)}${second ? ` + ${second}` : ''}` : 'Zonder wapen',
      };
    });
  }, [setup, loadouts, data, encounter, infinite]);
  const best = Math.max(...rows.map((r) => r.result.dps));
  // De eerste regel is altijd de huidige setup.
  const [current] = rows as [(typeof rows)[number], ...typeof rows];

  const copyLink = async () => {
    const link = setupLink(setup, window.location);
    try {
      await navigator.clipboard.writeText(link);
      setCopied('De link staat op je klembord.');
    } catch {
      setCopied(link);
    }
  };

  return (
    <details id="sets-vergelijken" className="card loadouts" open={startOpen}>
      <summary>
        Sets vergelijken <small>({loadouts.length} opgeslagen)</small>
      </summary>
      <div className="rhead">
        <button type="button" className="act" onClick={() => void copyLink()}>
          Link naar deze instelling kopiëren
        </button>
      </div>
      {copied && (
        <p className="info" role="status">
          {copied}
        </p>
      )}
      <form
        className="bankbar"
        onSubmit={(e) => {
          e.preventDefault();
          if (!name.trim()) return;
          save(name.trim(), setup);
          setName('');
        }}
      >
        <input
          type="search"
          value={name}
          placeholder="Naam, bijv. Zulrah ranged"
          aria-label="Naam van de loadout"
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="act" disabled={!name.trim()}>
          Huidige setup opslaan
        </button>
      </form>
      <div className="tablewrap">
        <table className="compare">
          <thead>
            <tr>
              <th scope="col">Set</th>
              <th scope="col">Max hit</th>
              <th scope="col">Accuracy</th>
              <th scope="col">DPS</th>
              <th scope="col">Verschil met nu</th>
              <th scope="col">{infinite ? 'XP/uur' : 'Kill-tijd'}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr
                key={row.id}
                className={row.result.dps === best && rows.length > 1 ? 'best' : undefined}
              >
                <th scope="row">
                  {row.name}
                  <small>{row.label}</small>
                  {row.id !== 'huidig' && (
                    <small className="diffs">
                      {gearDifferences(row.player, current.player).join(' · ') ||
                        'Zelfde uitrusting als nu'}
                    </small>
                  )}
                </th>
                <td>{row.result.maxHit}</td>
                <td>{formatPercent(row.result.accuracy)}</td>
                <td>{formatDps(row.result.dps)}</td>
                <td
                  className={
                    row.id === 'huidig'
                      ? undefined
                      : row.result.dps > current.result.dps + 0.0005
                        ? 'up'
                        : row.result.dps < current.result.dps - 0.0005
                          ? 'down'
                          : undefined
                  }
                >
                  {row.id === 'huidig' ? '—' : differenceText(row.result.dps, current.result.dps)}
                </td>
                <td>
                  {infinite
                    ? formatInteger(Math.round(xpSummary(row.result.xpPerHour).total))
                    : formatClock(row.result.killTime)}
                </td>
                <td className="acts">
                  {row.id !== 'huidig' && (
                    <>
                      <button
                        type="button"
                        className="link"
                        onClick={() => {
                          const loadout = loadouts.find((l) => l.id === row.id);
                          if (loadout) updateSetup((s) => withLoadout(s, loadout.setup));
                        }}
                      >
                        Laden
                      </button>
                      <button type="button" className="link" onClick={() => remove(row.id)}>
                        Verwijderen
                      </button>
                    </>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="info">
        Alle sets tegen {encounter.monster.name}, met de levels van elke set. "Verschil met nu" is
        de DPS van die set min die van je huidige setup. Sets blijven in deze browser bewaard; de
        link bevat alleen de huidige instelling.
      </p>
    </details>
  );
}
