import type { CalcResult } from '../../engine';
import { formatClock, formatDps, formatNumber, formatPercent } from '../format';

/** De special attack van het wapen: energiebalk, max hit, accuracy en schade per spec. */
export function SpecialAttackBox({ result }: { result: CalcResult }) {
  const special = result.special;
  if (!special) return null;

  if (special.support === 'unsupported') {
    return (
      <section className="spec" aria-label="Special attack">
        <h3>Special attack</h3>
        <p className="info">
          Dit wapen heeft een special attack, maar die rekent de wiki-calculator nog niet uit.
          Daarom tonen we hier geen getallen.
        </p>
      </section>
    );
  }

  const ratio = result.expectedHit > 0 ? special.expectedHit / result.expectedHit : null;
  // De wiki rekent DPS over het opladen = schade per spec ÷ tijd tussen twee specs.
  const secondsPerSpec =
    special.dpsOverRegen > 0 ? special.expectedHit / special.dpsOverRegen : null;
  return (
    <section className="spec" aria-label="Special attack">
      <div className="spechead">
        <h3>Special attack</h3>
        {special.cost !== null && (
          <div
            className="specbar"
            role="img"
            aria-label={`Kost ${special.cost}% special attack-energie`}
          >
            <span style={{ width: `${special.cost}%` }} />
            <b>{special.cost}% energie</b>
          </div>
        )}
      </div>
      <dl className="figs small">
        <div>
          <dt>Max hit</dt>
          <dd>{special.maxHit}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{formatPercent(special.accuracy)}</dd>
        </div>
        <div>
          <dt>Gemiddeld per spec</dt>
          <dd>{formatNumber(special.expectedHit, 2)}</dd>
        </div>
      </dl>
      <p className="info">
        {ratio !== null &&
          `Eén spec doet gemiddeld ${formatNumber(ratio, 1)}× zoveel schade als een gewone aanval. `}
        {secondsPerSpec !== null &&
          special.cost !== null &&
          `Je energie laadt ${special.cost}% op in ${formatClock(secondsPerSpec)}, dus zo vaak kun je speccen. `}
        Alleen de specs leveren dan gemiddeld {formatDps(special.dpsOverRegen)} DPS; met onbeperkt
        energie zou je {formatDps(special.dps)} DPS halen.
        {special.support === 'partial' &&
          ' Let op: de wiki rekent een deel van het effect van deze special attack niet mee.'}
      </p>
    </section>
  );
}
