import { useEffect, useState } from 'react';
import { hasInfiniteHp, type CalcResult, type Encounter } from '../../engine';
import { useLayoutStore } from '../../state/layout';
import { formatClock, formatDps, formatInteger, formatPercent } from '../format';

/**
 * Smalle balk met de uitkomst. Verschijnt bovenaan zodra de cijfers in de uitkomstkaart uit beeld
 * zijn, zodat je ze ziet terwijl je verderop iets aanpast (op de computer en op de telefoon).
 */
export function MiniBar({
  title,
  result,
  encounter,
}: {
  title: string;
  result: CalcResult;
  encounter: Encounter;
}) {
  const layout = useLayoutStore((state) => state.layout);
  const [show, setShow] = useState(false);

  useEffect(() => {
    const figures = document.querySelector('.hero .figs');
    if (!figures || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry) setShow(!entry.isIntersecting);
    });
    observer.observe(figures);
    return () => observer.disconnect();
  }, [layout]);

  const infinite = hasInfiniteHp(encounter.monster);
  const xp = Object.entries(result.xpPerHour).find(([skill]) => skill !== 'hp')?.[1] ?? 0;
  return (
    <div className={show ? 'mini show' : 'mini'} aria-hidden="true">
      <span className="wpn">{title}</span>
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
