import { useMemo } from 'react';
import { WikiImage } from '../../ui/components/ItemIcon';
import { guideQuestPoints } from '../plan';
import { questGoal } from '../questGoal';
import type { QuestsFile } from '../schema';
import { skillIcon, skillName } from '../skills';
import { currentXp, updatePlanner, usePlannerStore } from '../store';
import { levelForXp } from '../xp';
import { wikiLink } from './format';

/** Een quest als doel: welke levels mis je nog, en een route per skill met één klik. */
export function QuestGoalCard({ quests }: { quests: QuestsFile }) {
  const settings = usePlannerStore();
  const names = useMemo(
    () => Object.keys(quests.quests).sort((a, b) => a.localeCompare(b)),
    [quests],
  );
  const goal = settings.goalQuest ? questGoal(quests.quests, settings.goalQuest) : null;
  const questPoints =
    settings.tears.questPoints ??
    guideQuestPoints(quests.guides[settings.guide], settings.guideDone);
  const known = Object.keys(settings.xp).length > 0;

  return (
    <section className="card pgoal">
      <h2>Quest als doel</h2>
      <label>
        Welke quest wil je doen?
        <input
          type="search"
          list="planner-quests"
          value={settings.goalQuest ?? ''}
          placeholder="Bijv. Song of the Elves"
          onChange={(e) => updatePlanner({ goalQuest: e.target.value || null })}
        />
        <datalist id="planner-quests">
          {names.map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
      </label>
      {settings.goalQuest && !goal && <p className="info">Kies een quest uit de lijst.</p>}
      {goal && (
        <>
          <p className="info">
            <a href={wikiLink(goal.quest)} target="_blank" rel="noreferrer">
              {goal.quest}
            </a>{' '}
            vraagt, met alle quests die eerst moeten ({goal.quests.length}):
            {goal.questPoints > 0 && (
              <>
                {' '}
                {goal.questPoints} quest points (jij: {questPoints}).
              </>
            )}
          </p>
          {goal.skills.length === 0 ? (
            <p className="info">Geen skill-eisen.</p>
          ) : (
            <ul className="greqs">
              {goal.skills.map((req) => {
                if (req.skill === 'combat')
                  return (
                    <li key="combat">
                      <span>Combat level {req.level}</span>
                      <small>{req.from}</small>
                    </li>
                  );
                const skill = req.skill;
                const level = levelForXp(currentXp(settings, skill));
                const ok = level >= req.level;
                return (
                  <li key={skill} className={ok ? 'ok' : ''}>
                    <WikiImage file={skillIcon(skill)} size={20} alt="" />
                    <span>
                      {req.level} {skillName(skill)}
                      {req.boostable && <small> (boostbaar)</small>}
                    </span>
                    <small>{req.from}</small>
                    {ok ? (
                      <b>✓ {level}</b>
                    ) : (
                      <button
                        type="button"
                        className="chip"
                        onClick={() => {
                          updatePlanner({
                            skill,
                            targets: { ...settings.targets, [skill]: req.level },
                          });
                          window.scrollTo({ top: 0, behavior: 'smooth' });
                        }}
                      >
                        Plan {level} → {req.level}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
          {!known && (
            <p className="info">
              Haal je XP op met je RuneScape-naam om te zien welke levels je al hebt.
            </p>
          )}
          {goal.quests.length > 0 && (
            <details>
              <summary>Quests die eerst moeten ({goal.quests.length})</summary>
              <p className="info">{goal.quests.join(' · ')}</p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
