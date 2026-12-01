import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { ALL_METHODS, SKILL_METHODS } from '../../src/planner/methods';
import { buildPlan, rankMethods, type PlanInput } from '../../src/planner/plan';
import { questsFileSchema } from '../../src/planner/schema';
import { SKILL_IDS } from '../../src/planner/skills';

/* Bewaakt de zelf samengestelde trainingsmethodes in src/planner/methods/*.json. */

const base: Omit<PlanInput, 'skill' | 'account' | 'strategy'> = {
  startXp: 0,
  targetLevel: 99,
  f2p: false,
  sources: { quests: false, diaries: false, tears: false, training: true },
  lampMode: 'geen',
  guide: 'ironman',
  guideDone: 0,
  extraDiaries: { hard: 0, elite: 0 },
  tears: { weeks: 0, questPoints: 0, lumbridgeHard: false },
  kinds: { skilling: true, minigame: true, passief: true, combat: true },
  excluded: [],
  levels: {},
};

describe('trainingsmethodes', () => {
  it('heeft een bestand voor elke skill', () => {
    expect([...SKILL_METHODS.keys()].sort()).toEqual([...SKILL_IDS].sort());
  });

  it('heeft unieke id’s die bij de skill horen', () => {
    const ids = ALL_METHODS.map((m) => m.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const method of ALL_METHODS)
      expect(method.id.startsWith(`${method.skill}-`), method.id).toBe(true);
  });

  it('heeft XP-punten op volgorde, vanaf het minimumlevel', () => {
    for (const method of ALL_METHODS) {
      const levels = method.rates.map((r) => r.level);
      expect(
        [...levels].sort((a, b) => a - b),
        method.id,
      ).toEqual(levels);
      expect(levels[0], method.id).toBeGreaterThanOrEqual(method.minLevel);
      if (method.maxLevel !== undefined)
        expect(method.maxLevel, method.id).toBeGreaterThan(method.minLevel);
      for (const rate of method.rates) expect(rate.xpPerHour, method.id).toBeLessThan(2_000_000);
    }
  });

  it('dekt elk level van 1 tot 99, voor ironmen en voor normale accounts', () => {
    for (const skill of SKILL_IDS) {
      for (const account of ['ironman', 'main'] as const) {
        const gaps: number[] = [];
        // Herblore begint na Druidic Ritual op level 3 (levels 1–2 haal je alleen met de quest);
        // Hitpoints begint op level 10.
        const start = skill === 'herblore' ? 3 : skill === 'hitpoints' ? 10 : 1;
        for (let level = start; level < 99; level++) {
          const ranked = rankMethods(ALL_METHODS, skill, level, {
            ...base,
            account,
            strategy: 'snelst',
          });
          if (ranked.length === 0) gaps.push(level);
        }
        expect(gaps, `${skill} (${account})`).toEqual([]);
      }
    }
  });
});

describe('route met de echte data', () => {
  const quests = questsFileSchema.parse(
    JSON.parse(readFileSync(new URL('../../public/data/quests.json', import.meta.url), 'utf8')),
  );

  it('haalt voor elke skill en strategie level 99, met quests, diaries en trainen', () => {
    for (const skill of SKILL_IDS) {
      for (const strategy of ['snelst', 'goedkoopst', 'ironman', 'afk'] as const) {
        for (const account of ['ironman', 'main'] as const) {
          const plan = buildPlan(
            {
              ...base,
              skill,
              account,
              strategy,
              startXp: skill === 'hitpoints' ? 1154 : 0,
              sources: { quests: true, diaries: true, tears: false, training: true },
              lampMode: 'gids',
            },
            { quests, methods: ALL_METHODS },
          );
          expect(plan.reached, `${skill} ${strategy} ${account}`).toBe(true);
          expect(plan.hours, `${skill} ${strategy} ${account}`).toBeGreaterThan(0);
        }
      }
    }
  });
});
