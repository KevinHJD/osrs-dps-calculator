import type { CalcStep } from '../../engine';

/** Alle tussenstappen van de berekening, met de namen die de wiki-calculator gebruikt. */
export function StepsCard({ steps }: { steps: readonly CalcStep[] }) {
  return (
    <details className="card steps">
      <summary>Zo is er gerekend ({steps.length} stappen)</summary>
      <p className="info">
        Stappen en namen zoals in de wiki-calculator. Na elke stap wordt naar beneden afgerond; de
        gemarkeerde regels bepalen de uitkomst.
      </p>
      <dl>
        {steps.map((step, index) => (
          <div key={`${step.key}-${index}`} className={step.highlight ? 'hl' : undefined}>
            <dt>{step.key}</dt>
            <dd>{step.value}</dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
