import type { CombatStyle, XpSkill } from './types';

/** XP per schadepunt (zonder de basis-XP van spells en zonder monster-specifieke bonussen). */
export function xpPerDamage(style: CombatStyle): Partial<Record<XpSkill, number>> {
  const hp = 4 / 3;
  switch (style.type) {
    case 'ranged':
      return style.stance === 'Longrange' ? { ranged: 2, def: 2, hp } : { ranged: 4, hp };
    case 'magic':
      return style.stance === 'Defensive Autocast'
        ? { magic: 4 / 3, def: 1, hp }
        : { magic: 2, hp };
    case 'stab':
    case 'slash':
    case 'crush':
      switch (style.stance) {
        case 'Accurate':
          return { atk: 4, hp };
        case 'Aggressive':
          return { str: 4, hp };
        case 'Defensive':
          return { def: 4, hp };
        case 'Controlled':
          return { atk: 4 / 3, str: 4 / 3, def: 4 / 3, hp };
        default:
          return { hp };
      }
    default:
      return {};
  }
}

/** XP per uur: DPS × 3.600 seconden × XP per schadepunt. */
export function xpPerHour(dps: number, style: CombatStyle): Partial<Record<XpSkill, number>> {
  return Object.fromEntries(
    Object.entries(xpPerDamage(style)).map(([skill, perDamage]) => [skill, dps * 3600 * perDamage]),
  );
}
