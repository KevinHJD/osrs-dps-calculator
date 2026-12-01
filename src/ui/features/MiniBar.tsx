import { hasInfiniteHp, type CalcResult, type Encounter } from '../../engine';
import { formatClock, formatDps, formatInteger, formatPercent } from '../format';

/** Smalle balk met de uitkomst, vast bovenaan op een telefoon. */
export function MiniBar({ result, encounter }: { result: CalcResult; encounter: Encounter }) {
  const infinite = hasInfiniteHp(encounter.monster);
  const xp = Object.entries(result.xpPerHour).find(([skill]) => skill !== 'hp')?.[1] ?? 0;
  return (
    <div className="mini" aria-hidden="true">
      <span>
        Max <b>{result.maxHit}</b>
      </span>
      <span>
        Acc <b>{formatPercent(result.accuracy)}</b>
      </span>
      <span>
        DPS <b>{formatDps(result.dps)}</b>
      </span>
      <span>
        {infinite ? 'XP/u' : 'Kill'}{' '}
        <b>{infinite ? formatInteger(Math.round(xp)) : formatClock(result.killTime)}</b>
      </span>
    </div>
  );
}
