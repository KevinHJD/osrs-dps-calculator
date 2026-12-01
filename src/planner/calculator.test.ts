import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { estimateMethod, skillUnlocks } from './calculator';
import { ALL_METHODS } from './methods';
import { questsFileSchema, type TrainingMethod } from './schema';
import { xpForLevel } from './xp';

const quests = questsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/quests.json', import.meta.url), 'utf8')),
);

const potion: TrainingMethod = {
  id: 'herblore-test',
  skill: 'herblore',
  name: 'Test potions',
  kind: 'skilling',
  members: true,
  minLevel: 38,
  rates: [{ level: 38, xpPerHour: 100_000 }],
  xpPerAction: 100,
  intensity: 2,
  requirements: {},
  main: { gpPerXp: 2.5 },
  ironman: { viable: true, recommended: true, supplyEffort: 2 },
  notes: '',
  source: 'test',
};

describe('skill calculator', () => {
  it('rekent acties, tijd en kosten van je level tot je doel', () => {
    const estimate = estimateMethod(potion, xpForLevel(50), xpForLevel(70))!;
    const xp = xpForLevel(70) - xpForLevel(50);
    expect(estimate).toMatchObject({ fromLevel: 50, toLevel: 70, xp, covers: true });
    expect(estimate.actions).toBe(Math.ceil(xp / 100));
    expect(estimate.hours).toBeCloseTo(xp / 100_000, 6);
    expect(estimate.gp).toBe(Math.round(xp * 2.5));
  });

  it('begint pas op het minimumlevel en stopt bij maxLevel', () => {
    const early = estimateMethod(potion, 0, xpForLevel(70))!;
    expect(early.fromLevel).toBe(38);
    expect(early.covers).toBe(false);
    expect(early.xp).toBe(xpForLevel(70) - xpForLevel(38));
    const capped = estimateMethod({ ...potion, maxLevel: 60 }, xpForLevel(50), xpForLevel(70))!;
    expect(capped.toLevel).toBe(60);
    expect(estimateMethod(potion, 0, xpForLevel(38))).toBeNull();
  });

  it('heeft voor Herblore 3 → 70 een schatting per potion', () => {
    const herblore = ALL_METHODS.filter((m) => m.skill === 'herblore');
    const prayer = herblore.find((m) => m.id === 'herblore-prayer-potions')!;
    const estimate = estimateMethod(prayer, xpForLevel(3), xpForLevel(70))!;
    expect(estimate.fromLevel).toBe(38);
    expect(estimate.actions).toBeGreaterThan(7000);
  });
});

describe('skill guide', () => {
  it('zet methodes, quest-eisen en trainingsdoelen van de gids op volgorde van level', () => {
    const unlocks = skillUnlocks('herblore', ALL_METHODS, quests, 'ironman');
    const levels = unlocks.map((u) => u.level);
    expect([...levels].sort((a, b) => a - b)).toEqual(levels);
    expect(unlocks).toContainEqual(
      expect.objectContaining({
        level: 31,
        kind: 'quest',
        title: "Eadgar's Ruse",
        note: 'boostbaar',
      }),
    );
    expect(unlocks).toContainEqual(
      expect.objectContaining({ level: 70, kind: 'quest', title: 'Song of the Elves' }),
    );
    expect(unlocks).toContainEqual(
      expect.objectContaining({ level: 38, kind: 'methode', title: 'Prayer potions maken' }),
    );
    expect(unlocks.some((u) => u.kind === 'gids' && u.level === 70)).toBe(true);
  });
});
