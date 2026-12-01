import type { Skills } from './types';

/** Eén level-eis, bijv. { skill: 'ranged', level: 61 }. Skills buiten combat behouden hun naam. */
export interface Requirement {
  skill: string;
  level: number;
}

/** Level-eisen per item-id, zoals in public/data/requirements.json. */
export type RequirementsTable = Readonly<Record<string, readonly (readonly [string, number])[]>>;

/** Gecombineerde eisen van meerdere items: per skill het hoogste level. */
export function combinedRequirements(
  itemIds: readonly (number | null | undefined)[],
  table: RequirementsTable,
): Requirement[] {
  const levels = new Map<string, number>();
  for (const id of itemIds) {
    if (id === null || id === undefined) continue;
    for (const [skill, level] of table[String(id)] ?? []) {
      levels.set(skill, Math.max(levels.get(skill) ?? 0, level));
    }
  }
  return [...levels].map(([skill, level]) => ({ skill, level }));
}

const isTrackedSkill = (skill: string, skills: Skills): skill is keyof Skills => skill in skills;

/**
 * Eisen waaraan de speler niet voldoet. Skills die we niet bijhouden (bijv. Slayer of Hunter)
 * tellen als behaald; de app toont ze wel.
 */
export const missingRequirements = (
  requirements: readonly Requirement[],
  skills: Skills,
): Requirement[] =>
  requirements.filter((r) => isTrackedSkill(r.skill, skills) && skills[r.skill] < r.level);
