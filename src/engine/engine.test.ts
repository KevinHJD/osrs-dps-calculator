import { describe, expect, it } from 'vitest';
import { toWikiPotion, toWikiPrayer } from './adapter';
import {
  combatStylesFor,
  createDefaultPlayer,
  createSkills,
  monsterPhases,
  playerBoosts,
  potionBoosts,
  POTIONS,
  PRAYERS,
  xpPerDamage,
  xpPerHour,
} from './index';

describe('koppeling met de rekenkern', () => {
  it('kent elke prayer en potion aan een waarde van de wiki-calculator toe', () => {
    for (const prayer of PRAYERS) expect(toWikiPrayer(prayer), prayer).toBeTypeOf('number');
    for (const potion of POTIONS) expect(toWikiPotion(potion), potion).toBeTypeOf('number');
  });

  it('berekent potion-boosts zoals de wiki (per skill de hoogste)', () => {
    const skills = createSkills(99);
    expect(potionBoosts(skills, ['ranging']).ranged).toBe(13); // 4 + floor(99 × 0,10)
    expect(potionBoosts(skills, ['ranging', 'super_ranging']).ranged).toBe(19); // 5 + floor(99 × 0,15)
    expect(potionBoosts({ ...skills, ranged: 66 }, ['ranging']).ranged).toBe(10);
  });

  it('laat een handmatige boost voorgaan op die van de potion', () => {
    const player = {
      ...createDefaultPlayer(),
      potions: ['ranging' as const],
      boostOverrides: { ranged: 5 },
    };
    expect(playerBoosts(player).ranged).toBe(5);
  });

  it('kent de standaard-aanvalsstijlen en fases', () => {
    expect(combatStylesFor(null).map((s) => s.name)).toContain('Punch');
    expect(monsterPhases({ id: 12596 })).toContain('Out of Melee Range');
    expect(monsterPhases({ id: 415 })).toEqual([]);
  });
});

describe('XP per uur', () => {
  const style = (stance: 'Rapid' | 'Longrange') => ({
    name: stance,
    type: 'ranged' as const,
    stance,
  });

  it('rapid: 4 ranged-XP en 1,33 HP-XP per schadepunt', () => {
    const xp = xpPerHour(4, style('Rapid'));
    expect(xp.ranged).toBe(57_600);
    expect(xp.hp).toBeCloseTo(19_200, 6);
  });

  it('longrange: verdeeld over ranged en defence', () => {
    expect(xpPerHour(4, style('Longrange'))).toMatchObject({ ranged: 28_800, def: 28_800 });
  });

  it('powered staff op longrange: magic, defence en hitpoints, zoals defensief casten', () => {
    const longrange = { name: 'Longrange', type: 'magic' as const, stance: 'Longrange' as const };
    const defensive = {
      name: 'Spell',
      type: 'magic' as const,
      stance: 'Defensive Autocast' as const,
    };
    expect(xpPerDamage(longrange)).toEqual({ magic: 4 / 3, def: 1, hp: 4 / 3 });
    expect(xpPerDamage(longrange)).toEqual(xpPerDamage(defensive));
    const xp = xpPerHour(3, longrange);
    expect(xp.magic).toBeCloseTo(14_400, 6);
    expect(xp.def).toBeCloseTo(10_800, 6);
  });
});
