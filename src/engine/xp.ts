import type { CombatStyle, Monster, XpSkill } from './types';

/**
 * XP-factor per monster. De Gemstone Crab geeft 12,5% minder XP (bron: de geteste
 * ranged-calculator in reference/ranged-calculator.html). Andere monsters: factor 1.
 */
const MONSTER_XP_MODIFIERS: Readonly<Record<string, number>> = {
  'Gemstone Crab': 0.875,
};

export const monsterXpModifier = (monster: Pick<Monster, 'name'>): number =>
  MONSTER_XP_MODIFIERS[monster.name] ?? 1;

/** XP per schadepunt (zonder de basis-XP van spells en zonder monster-specifieke bonussen). */
export function xpPerDamage(style: CombatStyle): Partial<Record<XpSkill, number>> {
  const hp = 4 / 3;
  switch (style.type) {
    case 'ranged':
      return style.stance === 'Longrange' ? { ranged: 2, def: 2, hp } : { ranged: 4, hp };
    case 'magic':
      // Defensief casten, en Longrange bij powered staves, geeft ook Defence-XP (OSRS Wiki).
      return style.stance === 'Defensive Autocast' || style.stance === 'Longrange'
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
