import type { CalcResult, XpSkill } from '../engine';
import { skillLabel } from './labels';

export type CombatXpSkill = Exclude<XpSkill, 'hp'>;

/** Volgorde waarin we de skills noemen: eerst de aanvalsskill, Defence als laatste. */
const ORDER: readonly CombatXpSkill[] = ['ranged', 'magic', 'atk', 'str', 'def'];

export interface XpSummary {
  /** Skills die XP krijgen, zonder Hitpoints (bij longrange bijv. Ranged én Defence). */
  skills: CombatXpSkill[];
  /** XP per uur van die skills samen. */
  total: number;
  /** Hitpoints-XP per uur. */
  hp: number;
}

/**
 * XP per uur uit de uitkomst: alle skills die XP krijgen (zonder Hitpoints) bij elkaar opgeteld,
 * en Hitpoints apart. Overal in de app (uitkomst, balk, loadouts, Discord) hetzelfde getal.
 */
export function xpSummary(xpPerHour: CalcResult['xpPerHour']): XpSummary {
  const skills = ORDER.filter((skill) => xpPerHour[skill] !== undefined);
  return {
    skills,
    total: skills.reduce((sum, skill) => sum + (xpPerHour[skill] ?? 0), 0),
    hp: xpPerHour.hp ?? 0,
  };
}

/** "Ranged-XP per uur", "Ranged- en Defence-XP per uur", "Attack-, Strength- en Defence-XP per uur". */
export function xpLabel(skills: readonly CombatXpSkill[]): string {
  const names = skills.map(skillLabel);
  const last = names.pop();
  if (last === undefined) return 'XP per uur';
  const first = names.map((name) => `${name}-`).join(', ');
  return `${first ? `${first} en ` : ''}${last}-XP per uur`;
}
