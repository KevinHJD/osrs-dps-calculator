import { canonicalItemId } from './adapter';
import type { Skills } from './types';

/** Eén level-eis, bijv. { skill: 'ranged', level: 61 }. Skills buiten combat behouden hun naam. */
export interface Requirement {
  skill: string;
  level: number;
}

/** Level-eisen per item-id, zoals in public/data/requirements.json. */
export type RequirementsTable = Readonly<Record<string, readonly (readonly [string, number])[]>>;

/**
 * Gecombineerde eisen van meerdere items: per skill het hoogste level. Een variant zonder eigen
 * eisen (Barrows 0–100, Dragon claws (or), Black d'hide body (g) …) krijgt die van het basisitem.
 */
export function combinedRequirements(
  itemIds: readonly (number | null | undefined)[],
  table: RequirementsTable,
): Requirement[] {
  const levels = new Map<string, number>();
  for (const id of itemIds) {
    if (id === null || id === undefined) continue;
    const entry = table[String(id)] ?? table[String(canonicalItemId(id))] ?? [];
    for (const [skill, level] of entry) {
      levels.set(skill, Math.max(levels.get(skill) ?? 0, level));
    }
  }
  return [...levels].map(([skill, level]) => ({ skill, level }));
}

const isTrackedSkill = (skill: string, skills: Skills): skill is keyof Skills => skill in skills;

/**
 * Eisen waaraan de speler niet voldoet. Voor skills buiten combat (bijv. Slayer of Hunter) kijken
 * we in `otherLevels` (uit de hiscores); onbekende skills tellen als behaald.
 */
export function missingRequirements(
  requirements: readonly Requirement[],
  skills: Skills,
  otherLevels: Readonly<Record<string, number>> = {},
): Requirement[] {
  return requirements.filter((r) => {
    if (isTrackedSkill(r.skill, skills)) return skills[r.skill] < r.level;
    const level = otherLevels[r.skill];
    return level !== undefined && level < r.level;
  });
}
