import { WikiImage } from '../../ui/components/ItemIcon';
import { formatInteger } from '../../ui/format';
import type { AccountType, Plan, PlanStep, RewardSource, TrainStep } from '../plan';
import { rateAt } from '../plan';
import type { TrainingMethod } from '../schema';
import { skillIcon, skillName } from '../skills';
import { updatePlanner, usePlannerStore } from '../store';
import { levelForXp } from '../xp';
import {
  EFFORT_LABELS,
  formatGain,
  formatGpPerXp,
  formatHours,
  INTENSITY_LABELS,
  requirementParts,
  wikiLink,
} from './format';

const SOURCE_LABELS: Record<RewardSource | 'train' | 'blocked', string> = {
  quest: 'Quest',
  lamp: 'Lamp',
  diary: 'Diary',
  tears: 'Tears',
  train: 'Trainen',
  blocked: 'Stop',
};

const stepClass = (step: PlanStep) =>
  step.type === 'reward' ? step.source : step.type === 'train' ? 'train' : 'blocked';

function excludeUntil(step: TrainStep, choice: TrainingMethod) {
  const excluded = usePlannerStore.getState().excluded;
  const before = [step.method, ...step.alternatives];
  const drop = before.slice(0, before.indexOf(choice)).map((m) => m.id);
  updatePlanner({ excluded: [...new Set([...excluded, ...drop])] });
}

function TrainDetails({ step, account }: { step: TrainStep; account: AccountType }) {
  const method = step.method;
  return (
    <>
      <b>{method.name}</b>
      <small>
        level {step.fromLevel} → {step.toLevel} · ±{formatInteger(rateAt(method, step.fromLevel))}{' '}
        XP/u · {INTENSITY_LABELS[method.intensity]}
        {account === 'main' && ` · ${formatGpPerXp(method.main.gpPerXp)}`}
      </small>
      {account === 'ironman' && method.ironman.supplyEffort > 0 && method.ironman.supplies && (
        <p>
          <span className="lbl">Supplies</span> {method.ironman.supplies}
        </p>
      )}
      <details className="more-info">
        <summary>Uitleg en eisen</summary>
        {method.notes && <p>{method.notes}</p>}
        {requirementParts(method).length > 0 && (
          <p>
            <span className="lbl">Eisen</span> {requirementParts(method).join(' · ')}
          </p>
        )}
        {method.consumes && (
          <p>
            <span className="lbl">Verbruikt</span> {method.consumes}
          </p>
        )}
        {account === 'ironman' && (
          <p>
            <span className="lbl">Ironman</span> {EFFORT_LABELS[method.ironman.supplyEffort]}
          </p>
        )}
        {method.yields && (
          <p>
            <span className="lbl">Levert op</span> {method.yields}
          </p>
        )}
      </details>
      {step.warnings.map((warning) => (
        <p key={warning} className="warn">
          {warning}
        </p>
      ))}
      <p className="alts">
        {step.alternatives.length > 0 && <span className="lbl">Liever iets anders?</span>}
        {step.alternatives.map((alternative) => (
          <button
            key={alternative.id}
            type="button"
            className="chip"
            title={`Kies ${alternative.name}: de methodes erboven gaan uit`}
            onClick={() => excludeUntil(step, alternative)}
          >
            {alternative.name}
            <small>{formatInteger(rateAt(alternative, step.fromLevel))}/u</small>
          </button>
        ))}
        <a href={wikiLink(method.source)} target="_blank" rel="noreferrer">
          wiki
        </a>
      </p>
    </>
  );
}

function StepItem({ step, account }: { step: PlanStep; account: AccountType }) {
  return (
    <li className={`pstep ${stepClass(step)}`}>
      <span className="badge">
        {SOURCE_LABELS[step.type === 'reward' ? step.source : step.type]}
      </span>
      <div className="pbody">
        {step.type === 'reward' && (
          <>
            <b>
              {step.page ? (
                <a href={wikiLink(step.page)} target="_blank" rel="noreferrer">
                  {step.title}
                </a>
              ) : (
                step.title
              )}
            </b>
            {step.note && <small>{step.note}</small>}
            {step.missing.length > 0 && (
              <p className="warn">
                Je haalt nog niet:{' '}
                {step.missing
                  .map((r) => `${r.level} ${r.skill === 'combat' ? 'Combat' : skillName(r.skill)}`)
                  .join(', ')}
              </p>
            )}
          </>
        )}
        {step.type === 'train' && <TrainDetails step={step} account={account} />}
        {step.type === 'blocked' && <p className="warn">{step.reason}</p>}
      </div>
      <div className="pxp">
        {step.xp > 0 && <b>{formatGain(step.xp)}</b>}
        <small>
          {step.fromLevel === step.toLevel
            ? `level ${step.toLevel}`
            : `${step.fromLevel} → ${step.toLevel}`}
        </small>
        {step.type === 'train' && (
          <small>
            {formatHours(step.hours)}
            {step.actions !== null &&
              ` · ${formatInteger(step.actions)}× ${step.method.actionLabel ?? 'actie'}`}
          </small>
        )}
      </div>
    </li>
  );
}

/** Samenvatting en de route stap voor stap. */
export function RouteCard({
  plan,
  account,
  levelsKnown,
  startKnown,
}: {
  plan: Plan;
  account: AccountType;
  /** Zijn de levels van (bijna) alle skills bekend, bijvoorbeeld uit de hiscores? */
  levelsKnown: boolean;
  /** Is de huidige XP van deze skill bekend (ingevuld of uit de hiscores)? */
  startKnown: boolean;
}) {
  const excluded = usePlannerStore((s) => s.excluded);
  const free = plan.totals.quest + plan.totals.lamp + plan.totals.diary + plan.totals.tears;
  const startLevel = levelForXp(plan.startXp);
  const endLevel = levelForXp(plan.endXp);
  const targetLevel = levelForXp(plan.targetXp);
  const later = plan.remaining.filter((r) => !r.blocked);
  const blocked = plan.remaining.filter((r) => r.blocked);
  const trains = plan.steps.filter((s): s is TrainStep => s.type === 'train');
  const actions = trains
    .filter((s) => s.actions !== null)
    .map((s) => `${formatInteger(s.actions ?? 0)}× ${s.method.actionLabel ?? s.method.name}`);
  const supplyBound =
    account === 'ironman' && trains.some((s) => s.method.ironman.supplyEffort >= 2);
  const assumedRequirements =
    !levelsKnown &&
    trains.some(
      (s) =>
        (s.method.requirements.skills?.length ?? 0) > 0 ||
        s.method.requirements.combat !== undefined,
    );

  return (
    <>
      <section className="card phero" aria-live="polite">
        <div className="ptitle">
          <WikiImage file={skillIcon(plan.skill)} size={36} alt="" />
          <h2>
            {skillName(plan.skill)} {startLevel} → {targetLevel}
          </h2>
        </div>
        {plan.startXp >= plan.targetXp ? (
          <p className="vs">Je hebt dit level al. Kies een hoger doel.</p>
        ) : (
          <>
            <dl className="figs">
              <div className="primary">
                <dt>Gratis XP</dt>
                <dd>{formatInteger(free)}</dd>
              </div>
              <div>
                <dt>Trainen</dt>
                <dd>{formatInteger(plan.totals.train)} XP</dd>
              </div>
              <div>
                <dt>{supplyBound ? 'Tijd om te maken' : 'Speeltijd trainen'}</dt>
                <dd>{plan.totals.train > 0 ? formatHours(plan.hours) : '—'}</dd>
              </div>
            </dl>
            <ul className="notes">
              {!startKnown && (
                <li className="bad">
                  Je huidige {skillName(plan.skill)}-level is onbekend, dus de route begint bij
                  level {startLevel}. Vul je level links in of haal je XP op met je RuneScape-naam.
                </li>
              )}
              {actions.length > 0 && <li>Nodig: {actions.join(' · ')}.</li>}
              {assumedRequirements && (
                <li className="bad">
                  Je andere levels zijn onbekend, dus de planner neemt aan dat je de eisen van de
                  methodes haalt (zie "Uitleg en eisen" bij een stap). Haal je XP op met je
                  RuneScape-naam voor een route die bij je account past.
                </li>
              )}
              {supplyBound && (
                <li>
                  Bij deze methodes bepaalt het verzamelen van supplies je tempo; de tijd hierboven
                  is alleen het maken. Waar de supplies vandaan komen, staat bij elke stap.
                </li>
              )}
              {plan.checkpoints.map((c) => (
                <li key={`${c.step}-${c.level}`}>
                  De gids zegt: train {skillName(plan.skill)} tot {c.level} vóór {c.before} (stap{' '}
                  {c.step}).
                </li>
              ))}
              <li>
                Quests {formatInteger(plan.totals.quest)} · lampen {formatInteger(plan.totals.lamp)}{' '}
                · diaries {formatInteger(plan.totals.diary)} · Tears of Guthix{' '}
                {formatInteger(plan.totals.tears)} XP
              </li>
              {plan.reached ? (
                <li className="good">Doel gehaald: level {endLevel}.</li>
              ) : (
                <li className="bad">
                  Je komt tot level {endLevel}; nog {formatInteger(plan.targetXp - plan.endXp)} XP
                  nodig.
                  {!plan.steps.some((s) => s.type === 'blocked') &&
                    ' Zet "Trainen met methodes" aan voor de rest.'}
                </li>
              )}
              {blocked.length > 0 && (
                <li>
                  Pas op een hoger level:{' '}
                  {blocked
                    .map((r) => `${r.title} (+${formatInteger(r.xp)}, level ${r.needLevel})`)
                    .join('; ')}
                  .
                </li>
              )}
              {plan.reached && later.length > 0 && (
                <li>
                  Daarna nog {formatInteger(later.reduce((sum, r) => sum + r.xp, 0))} gratis XP uit{' '}
                  {later.length} {later.length === 1 ? 'stap' : 'stappen'} van de gids.
                </li>
              )}
            </ul>
          </>
        )}
      </section>

      <section className="card proute">
        <div className="rhead">
          <h2>Route</h2>
          {excluded.length > 0 && (
            <button type="button" className="link" onClick={() => updatePlanner({ excluded: [] })}>
              {excluded.length} {excluded.length === 1 ? 'methode' : 'methodes'} uitgezet, alles
              terugzetten
            </button>
          )}
        </div>
        {plan.steps.length === 0 ? (
          <p className="info">Geen stappen nodig.</p>
        ) : (
          <ol className="psteps">
            {plan.steps.map((step, index) => (
              <StepItem key={index} step={step} account={account} />
            ))}
          </ol>
        )}
        <p className="info">
          Gratis XP volgt de volgorde van de optimale questgids; een quest of lamp komt pas in de
          route als je level hoog genoeg is. Trainingstijden zijn richtwaarden van de wiki voor een
          gemiddelde speler; bij passieve methodes is het de tijd die je er actief aan besteedt.
        </p>
      </section>
    </>
  );
}
