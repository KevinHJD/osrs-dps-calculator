import { useMemo, useState, type KeyboardEvent, type PointerEvent } from 'react';
import {
  hasInfiniteHp,
  type CalcResult,
  type Encounter,
  type KillTimePoint,
  type Player,
} from '../../engine';
import { useKillTime } from '../../state/useKillTime';
import { formatClock, formatInteger, formatPercent } from '../format';
import { useElementWidth } from '../useElementWidth';

const SECONDS_PER_TICK = 0.6;
const PERCENTILES = [0.1, 0.25, 0.5, 0.75, 0.9, 0.99] as const;
const HEIGHT = 210;
const MARGIN = { top: 14, right: 18, bottom: 32, left: 46 };
/** Stappen voor de tijd-as in seconden: altijd ronde tijden. */
const STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200];
/**
 * De rekenkern stopt als er minder dan 0,01% kans over is, of na 1.000 aanvallen. Komt de
 * verdeling niet tot deze kans, dan is ze bij 1.000 aanvallen afgekapt.
 */
const COMPLETE = 1 - 1e-4;

interface Point {
  ticks: number;
  seconds: number;
  /** Kans dat het monster precies op deze tick doodgaat. */
  probability: number;
  /** Kans dat het monster op of vóór deze tick dood is. */
  cumulative: number;
}

/** Tel de kansen op: per tick de kans dat het monster dan al dood is. */
function cumulate(points: readonly KillTimePoint[]): Point[] {
  const out: Point[] = [];
  let cumulative = 0;
  for (const point of points) {
    cumulative += point.probability;
    out.push({
      ticks: point.ticks,
      seconds: point.ticks * SECONDS_PER_TICK,
      probability: point.probability,
      cumulative,
    });
  }
  return out;
}

/**
 * Eerste punt waarop de kans om klaar te zijn minstens `fraction` is; undefined als de verdeling
 * die kans niet haalt (afgekapt na 1.000 aanvallen). Dan is die tijd onbekend: langer dan het eind.
 */
const percentile = (points: readonly Point[], fraction: number): Point | undefined =>
  points.find((point) => point.cumulative >= fraction - 1e-12);

/** Ronde streepjes op de tijd-as, ongeveer `count` stuks. */
function timeTicks(maxSeconds: number, count: number): number[] {
  const step = STEPS.find((s) => maxSeconds / s <= count) ?? STEPS.at(-1) ?? 3600;
  const end = Math.max(step, Math.ceil(maxSeconds / step) * step);
  const ticks: number[] = [];
  for (let t = 0; t <= end + 1e-9; t += step) ticks.push(t);
  return ticks;
}

const percentLabel = (fraction: number): string => `${Math.round(fraction * 100)}%`;

/** Verdeling van de kill-tijd: de kans dat het monster binnen een bepaalde tijd dood is. */
export function KillTimeCard({
  player,
  encounter,
  result,
}: {
  player: Player;
  encounter: Encounter;
  result: CalcResult;
}) {
  const infinite = hasInfiniteHp(encounter.monster);
  if (infinite || result.dps === 0) return null;
  return <KillTimeContent player={player} encounter={encounter} />;
}

function KillTimeContent({ player, encounter }: { player: Player; encounter: Encounter }) {
  const state = useKillTime(player, encounter);
  const raw = state.status === 'error' ? null : state.points;
  const points = useMemo(() => cumulate(raw ?? []), [raw]);

  const median = percentile(points, 0.5);
  const p90 = percentile(points, 0.9);
  const p10 = percentile(points, 0.1);
  const firstHit = points[0]?.ticks === 1 ? points[0].probability : 0;
  // Het laatste punt als de rekenkern daar stopte terwijl nog niet alle kills klaar waren.
  const last = points.at(-1);
  const cutOff = last && last.cumulative < COMPLETE ? last : undefined;
  const rows = PERCENTILES.flatMap((fraction) => {
    const point = percentile(points, fraction);
    return point ? [{ fraction, point }] : [];
  });
  const marks = [
    { fraction: 0.5, point: median },
    { fraction: 0.9, point: p90 },
  ].filter((mark): mark is Mark => mark.point !== undefined);

  return (
    <section className="card ttk" aria-label="Verdeling van de kill-tijd">
      <h2>Hoe lang duurt een kill?</h2>
      {state.status === 'error' && (
        <p className="info">De verdeling kon niet worden berekend: {state.message}</p>
      )}
      {points.length === 0 && state.status === 'busy' && (
        <p className="info busy ttk-wait">Bezig met rekenen…</p>
      )}
      {points.length > 0 && (
        <>
          <p className="ttk-sum">
            {median && p90 && p10 ? (
              <>
                De helft van je kills duurt hooguit <b>{formatClock(median.seconds)}</b>; 9 van de
                10 zijn binnen <b>{formatClock(p90.seconds)}</b> klaar en de snelste 10% binnen{' '}
                <b>{formatClock(p10.seconds)}</b>.
              </>
            ) : median && p10 ? (
              <>
                De helft van je kills duurt hooguit <b>{formatClock(median.seconds)}</b> en de
                snelste 10% is binnen <b>{formatClock(p10.seconds)}</b> klaar.
              </>
            ) : (
              p10 && (
                <>
                  De snelste 10% van je kills is binnen <b>{formatClock(p10.seconds)}</b> klaar.
                </>
              )
            )}
            {cutOff && (
              <>
                {' '}
                Verder dan <b>{formatClock(cutOff.seconds)}</b> (1.000 aanvallen) rekent de
                wiki-rekenkern niet; tot dan is{' '}
                {cutOff.cumulative >= 0.00005 ? (
                  <>
                    <b>{formatPercent(cutOff.cumulative)}</b> van je kills klaar.
                  </>
                ) : (
                  'vrijwel geen kill klaar.'
                )}
              </>
            )}
            {firstHit >= 0.005 &&
              ` Kans op een kill met je eerste aanval: ${formatPercent(firstHit)}.`}
          </p>
          {/* Komt minder dan 10% van de kills binnen de berekende tijd, dan valt er niets te tonen. */}
          {p10 && (
            <>
              <div className={state.status === 'busy' ? 'ttk-chart stale' : 'ttk-chart'}>
                <Chart points={points} marks={marks} />
              </div>
              <details className="ttk-table">
                <summary>Als tabel</summary>
                <table>
                  <thead>
                    <tr>
                      <th scope="col">Deel van de kills</th>
                      <th scope="col">Klaar binnen</th>
                      <th scope="col">Ticks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(({ fraction, point }) => (
                      <tr key={fraction}>
                        <th scope="row">{percentLabel(fraction)}</th>
                        <td>{formatClock(point.seconds)}</td>
                        <td>{formatInteger(point.ticks)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </details>
            </>
          )}
          <p className="info">
            Gerekend vanaf je eerste aanval, met overkill en alle effecten van de wiki-rekenkern.
            Ticks van 0,6 seconde.
          </p>
        </>
      )}
    </section>
  );
}

/** Lijngrafiek (trapjes) van de kans om klaar te zijn, met hover- en toetsenbordbediening. */
interface Mark {
  fraction: number;
  point: Point;
}

function Chart({ points, marks }: { points: readonly Point[]; marks: readonly Mark[] }) {
  const [ref, width] = useElementWidth<HTMLDivElement>();
  const [active, setActive] = useState<number | null>(null);

  const innerWidth = Math.max(120, width - MARGIN.left - MARGIN.right);
  const innerHeight = HEIGHT - MARGIN.top - MARGIN.bottom;
  const last = percentile(points, 0.995) ?? points.at(-1);
  const xTicks = timeTicks(last?.seconds ?? 1, Math.max(3, Math.floor(innerWidth / 70)));
  const xMax = xTicks.at(-1) ?? 1;
  const x = (seconds: number) => MARGIN.left + (Math.min(seconds, xMax) / xMax) * innerWidth;
  const y = (fraction: number) => MARGIN.top + (1 - fraction) * innerHeight;

  let line = `M${x(0)},${y(0)}`;
  for (const point of points) {
    if (point.seconds > xMax) break;
    line += `H${x(point.seconds)}V${y(point.cumulative)}`;
  }
  line += `H${x(xMax)}`;
  const area = `${line}V${y(0)}H${x(0)}Z`;

  const visible = points.filter((point) => point.seconds <= xMax);
  const current = active === null ? null : (visible[active] ?? null);

  const pick = (event: PointerEvent<SVGSVGElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const seconds = ((event.clientX - box.left - MARGIN.left) / innerWidth) * xMax;
    let best = 0;
    for (let i = 1; i < visible.length; i++) {
      if (
        Math.abs((visible[i]?.seconds ?? 0) - seconds) <
        Math.abs((visible[best]?.seconds ?? 0) - seconds)
      )
        best = i;
    }
    setActive(visible.length > 0 ? best : null);
  };

  const home = Math.max(0, marks[0] ? visible.indexOf(marks[0].point) : 0);
  const onKey = (event: KeyboardEvent<SVGSVGElement>) => {
    if (visible.length === 0) return;
    const start = active ?? home;
    const next =
      event.key === 'ArrowRight'
        ? Math.min(visible.length - 1, start + 1)
        : event.key === 'ArrowLeft'
          ? Math.max(0, start - 1)
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? visible.length - 1
              : null;
    if (next === null) return;
    event.preventDefault();
    setActive(next);
  };

  const shown = current ?? visible[home];
  const readout = shown
    ? `${formatPercent(shown.cumulative)} van de kills is binnen ${formatClock(shown.seconds)} klaar (${formatInteger(shown.ticks)} ticks)`
    : '';
  const tipLeft = current ? Math.min(Math.max(x(current.seconds), 88), width - 88) : 0;

  return (
    <div ref={ref} className="chartbox">
      {width > 0 && (
        <svg
          width={width}
          height={HEIGHT}
          role="slider"
          tabIndex={0}
          aria-label="Kans dat het monster dood is, per tijd (pijltjestoetsen: door de tijd)"
          aria-valuemin={0}
          aria-valuemax={Math.max(0, visible.length - 1)}
          aria-valuenow={active ?? home}
          aria-valuetext={readout}
          onPointerMove={pick}
          onPointerLeave={() => setActive(null)}
          onKeyDown={onKey}
          onFocus={() => setActive(home)}
          onBlur={() => setActive(null)}
        >
          {[0, 0.25, 0.5, 0.75, 1].map((fraction) => (
            <g key={fraction}>
              <line
                className="grid"
                x1={MARGIN.left}
                x2={MARGIN.left + innerWidth}
                y1={y(fraction)}
                y2={y(fraction)}
              />
              <text
                className="axis"
                x={MARGIN.left - 8}
                y={y(fraction)}
                dy="0.32em"
                textAnchor="end"
              >
                {percentLabel(fraction)}
              </text>
            </g>
          ))}
          {xTicks.map((seconds) => (
            <text
              key={seconds}
              className="axis"
              x={x(seconds)}
              y={HEIGHT - MARGIN.bottom + 18}
              textAnchor={seconds === 0 ? 'start' : 'middle'}
            >
              {formatClock(seconds)}
            </text>
          ))}
          <path className="area" d={area} />
          <path className="line" d={line} />
          {marks.map(({ fraction, point }) => {
            // Links van de stip ligt de lijn lager, dus daar is ruimte; anders rechts.
            const left = x(point.seconds) - MARGIN.left > 124;
            return (
              <g key={fraction}>
                <circle className="dot" cx={x(point.seconds)} cy={y(point.cumulative)} r={5} />
                <text
                  className="label"
                  x={x(point.seconds) + (left ? -11 : 11)}
                  y={y(point.cumulative)}
                  dy="0.32em"
                  textAnchor={left ? 'end' : 'start'}
                >
                  {`${percentLabel(fraction)} binnen ${formatClock(point.seconds)}`}
                </text>
              </g>
            );
          })}
          {current && (
            <g>
              <line
                className="cross"
                x1={x(current.seconds)}
                x2={x(current.seconds)}
                y1={MARGIN.top}
                y2={MARGIN.top + innerHeight}
              />
              <circle className="dot" cx={x(current.seconds)} cy={y(current.cumulative)} r={5} />
            </g>
          )}
        </svg>
      )}
      {current && (
        <div className="tip" style={{ left: tipLeft }} aria-hidden="true">
          <b>{formatPercent(current.cumulative)}</b>
          <span>
            klaar binnen {formatClock(current.seconds)} ({formatInteger(current.ticks)} ticks)
          </span>
        </div>
      )}
    </div>
  );
}
