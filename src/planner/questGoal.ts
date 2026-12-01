import type { Quest } from './schema';
import type { SkillId } from './skills';

/*
 * Een quest als doel: welke skill-levels heb je nodig, inclusief de eisen van alle quests die je
 * eerst moet doen? De wiki noemt per quest alleen de eigen eisen en de directe voorgangers.
 */

export interface GoalRequirement {
  skill: SkillId | 'combat';
  level: number;
  boostable: boolean;
  /** De quest met de hoogste eis voor deze skill. */
  from: string;
}

export interface QuestGoal {
  quest: string;
  skills: GoalRequirement[];
  /** Quests die eerst moeten, voorgangers eerst. */
  quests: string[];
  questPoints: number;
}

export function questGoal(quests: Readonly<Record<string, Quest>>, name: string): QuestGoal | null {
  if (!quests[name]) return null;
  const skills = new Map<string, GoalRequirement>();
  const order: string[] = [];
  const seen = new Set<string>();
  let questPoints = 0;

  const visit = (current: string) => {
    if (seen.has(current)) return;
    seen.add(current);
    const quest = quests[current];
    if (!quest) return;
    for (const previous of quest.quests) visit(previous);
    questPoints = Math.max(questPoints, quest.qp);
    for (const req of quest.skills) {
      const known = skills.get(req.skill);
      if (!known || req.level > known.level) skills.set(req.skill, { ...req, from: current });
      else if (req.level === known.level && !req.boostable) known.boostable = false;
    }
    if (current !== name) order.push(current);
  };
  visit(name);

  return {
    quest: name,
    skills: [...skills.values()].sort(
      (a, b) => b.level - a.level || a.skill.localeCompare(b.skill),
    ),
    quests: order,
    questPoints,
  };
}
