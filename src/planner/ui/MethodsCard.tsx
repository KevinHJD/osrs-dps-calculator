import { formatInteger } from '../../ui/format';
import { SKILL_METHODS } from '../methods';
import { methodBlocker, rankMethods, rateAt, type PlanInput } from '../plan';
import { skillName, type SkillId } from '../skills';
import { updatePlanner, usePlannerStore } from '../store';
import {
  EFFORT_LABELS,
  formatGpPerXp,
  INTENSITY_LABELS,
  KIND_LABELS,
  requirementParts,
  wikiLink,
} from './format';

const BLOCKER_TEXT: Record<string, string> = {
  uitgezet: 'zelf uitgezet',
  'soort uitgezet': 'soort staat uit',
  members: 'alleen members',
  'niet voor ironmen': 'niet voor ironmen',
};

/** Alle methodes van de skill, met advies van de wiki en een knop om ze uit of aan te zetten. */
export function MethodsCard({
  skill,
  level,
  input,
}: {
  skill: SkillId;
  level: number;
  input: PlanInput;
}) {
  const excluded = usePlannerStore((s) => s.excluded);
  const file = SKILL_METHODS.get(skill);
  if (!file) {
    return (
      <section className="card pmethods">
        <h2>Methodes</h2>
        <p className="info">Voor {skillName(skill)} zijn nog geen trainingsmethodes vastgelegd.</p>
      </section>
    );
  }
  const ranked = rankMethods(file.methods, skill, level, input);
  const order = new Map(ranked.map((m, i) => [m.id, i]));
  const methods = [...file.methods].sort(
    (a, b) =>
      (order.get(a.id) ?? 999) - (order.get(b.id) ?? 999) ||
      a.minLevel - b.minLevel ||
      a.name.localeCompare(b.name),
  );
  const toggle = (id: string, on: boolean) =>
    updatePlanner({
      excluded: on ? excluded.filter((e) => e !== id) : [...new Set([...excluded, id])],
    });

  return (
    <section className="card pmethods">
      <h2>Methodes voor {skillName(skill)}</h2>
      <div className="advice">
        <p>
          <span className="lbl">{input.account === 'ironman' ? 'Ironman' : 'Normaal account'}</span>
          {input.account === 'ironman' ? file.summaryIronman : file.summaryMain}
        </p>
        <details>
          <summary>
            {input.account === 'ironman' ? 'Advies voor normale accounts' : 'Advies voor ironmen'}
          </summary>
          <p>{input.account === 'ironman' ? file.summaryMain : file.summaryIronman}</p>
        </details>
      </div>
      <p className="info">
        Gesorteerd op je strategie, op level {level}. Vink een methode uit om hem uit de route te
        halen.
      </p>
      <ul className="mlist">
        {methods.map((method) => {
          const blocker = methodBlocker(method, Math.max(level, method.minLevel), input);
          const usable =
            blocker === null || blocker.startsWith('vanaf') || blocker.startsWith('tot');
          const on = !excluded.includes(method.id);
          const rate = rateAt(method, Math.max(level, method.minLevel));
          return (
            <li key={method.id} className={usable && on ? '' : 'off'}>
              <label className="chk" title={on ? 'Gebruiken in de route' : 'Uitgezet'}>
                <input
                  type="checkbox"
                  checked={on}
                  onChange={(e) => toggle(method.id, e.target.checked)}
                />
                <span className="sr">{method.name} gebruiken</span>
              </label>
              <details>
                <summary>
                  <b>{method.name}</b>
                  <small>
                    level {method.minLevel}
                    {method.maxLevel ? `–${method.maxLevel}` : '+'} · ±{formatInteger(rate)} XP/u ·{' '}
                    {KIND_LABELS[method.kind]} · {INTENSITY_LABELS[method.intensity]}
                    {method.ironman.recommended && ' · aanbevolen voor ironmen'}
                    {!usable && blocker && ` · ${BLOCKER_TEXT[blocker] ?? blocker}`}
                  </small>
                </summary>
                <div className="mbody">
                  {method.notes && <p>{method.notes}</p>}
                  {requirementParts(method).length > 0 && (
                    <p>
                      <span className="lbl">Eisen</span>
                      {requirementParts(method).join(' · ')}
                    </p>
                  )}
                  {method.consumes && (
                    <p>
                      <span className="lbl">Verbruikt</span> {method.consumes}
                    </p>
                  )}
                  {method.yields && (
                    <p>
                      <span className="lbl">Levert op</span> {method.yields}
                    </p>
                  )}
                  <p>
                    <span className="lbl">Ironman</span>
                    {method.ironman.viable
                      ? EFFORT_LABELS[method.ironman.supplyEffort]
                      : 'niet geschikt'}
                    {method.ironman.supplies ? `: ${method.ironman.supplies}` : ''}
                  </p>
                  <p>
                    <span className="lbl">Normaal</span> {formatGpPerXp(method.main.gpPerXp)}
                    {method.xpPerAction
                      ? ` · ${formatInteger(method.xpPerAction)} XP per ${method.actionLabel ?? 'actie'}`
                      : ''}
                  </p>
                  {method.feeds && method.feeds.length > 0 && (
                    <p>
                      <span className="lbl">Helpt ook</span>
                      {method.feeds.map(skillName).join(', ')}
                    </p>
                  )}
                  {method.alsoXp && Object.keys(method.alsoXp).length > 0 && (
                    <p>
                      <span className="lbl">Ook XP in</span>
                      {Object.entries(method.alsoXp)
                        .map(([s, xp]) => `${skillName(s as SkillId)} ±${formatInteger(xp ?? 0)}/u`)
                        .join(', ')}
                    </p>
                  )}
                  <p>
                    <a href={wikiLink(method.source)} target="_blank" rel="noreferrer">
                      Bron: {method.source}
                    </a>
                  </p>
                </div>
              </details>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
