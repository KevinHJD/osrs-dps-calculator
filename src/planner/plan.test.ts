import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  buildPlan,
  guideQuestPoints,
  rankMethods,
  rateAt,
  tearsSkill,
  type PlanInput,
} from './plan';
import { questGoal } from './questGoal';
import { tearsPerVisit, tearsXp, tearsXpPerTear } from './rewards';
import { questsFileSchema, type QuestsFile, type TrainingMethod } from './schema';
import { SKILL_IDS } from './skills';
import { levelForXp, xpForLevel } from './xp';

const quests = questsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/quests.json', import.meta.url), 'utf8')),
);

function method(partial: Partial<TrainingMethod> & Pick<TrainingMethod, 'id'>): TrainingMethod {
  return {
    skill: 'herblore',
    name: partial.id,
    kind: 'skilling',
    members: true,
    minLevel: 1,
    rates: [{ level: 1, xpPerHour: 10000 }],
    intensity: 2,
    requirements: {},
    main: { gpPerXp: 10 },
    ironman: { viable: true, recommended: false, supplyEffort: 2 },
    notes: '',
    source: 'test',
    ...partial,
  };
}

const METHODS: TrainingMethod[] = [
  method({ id: 'langzaam', rates: [{ level: 1, xpPerHour: 5000 }], intensity: 1 }),
  method({
    id: 'snel',
    minLevel: 10,
    rates: [
      { level: 10, xpPerHour: 20000 },
      { level: 50, xpPerHour: 60000 },
    ],
    main: { gpPerXp: 25 },
    ironman: { viable: true, recommended: true, supplyEffort: 3 },
    xpPerAction: 100,
  }),
  method({
    id: 'goedkoop',
    minLevel: 5,
    rates: [{ level: 5, xpPerHour: 15000 }],
    main: { gpPerXp: -2 },
    ironman: { viable: true, recommended: true, supplyEffort: 1 },
    feeds: ['farming'],
  }),
  method({
    id: 'main-only',
    minLevel: 1,
    rates: [{ level: 1, xpPerHour: 90000 }],
    ironman: { viable: false, recommended: false, supplyEffort: 3 },
  }),
];

const EMPTY: QuestsFile = {
  bron: { wiki: '', syncedAt: '', pages: {} },
  quests: {},
  guides: { ironman: [], main: [] },
};

function input(partial: Partial<PlanInput> = {}): PlanInput {
  return {
    skill: 'herblore',
    startXp: 0,
    targetLevel: 30,
    account: 'ironman',
    f2p: false,
    strategy: 'snelst',
    sources: { quests: true, diaries: true, tears: false, training: true },
    lampMode: 'gids',
    guide: 'ironman',
    guideDone: 0,
    extraDiaries: { hard: 0, elite: 0 },
    tears: { weeks: 0, questPoints: 0, lumbridgeHard: false },
    kinds: { skilling: true, minigame: true, passief: true, combat: true },
    excluded: [],
    levels: {},
    ...partial,
  };
}

describe('XP-tabel', () => {
  it('klopt op bekende punten', () => {
    expect(xpForLevel(1)).toBe(0);
    expect(xpForLevel(2)).toBe(83);
    expect(xpForLevel(70)).toBe(737627);
    expect(xpForLevel(92)).toBe(6517253);
    expect(xpForLevel(99)).toBe(13034431);
    expect(levelForXp(737626)).toBe(69);
    expect(levelForXp(737627)).toBe(70);
  });
});

describe('Tears of Guthix', () => {
  it('rekent tranen en XP volgens de wiki', () => {
    expect(tearsXpPerTear(0)).toBe(10);
    expect(tearsXpPerTear(xpForLevel(30))).toBe(59.4); // 13.363 XP: ⌊13363/27⌋ = 494
    expect(tearsXpPerTear(13500)).toBe(60);
    expect(tearsXpPerTear(xpForLevel(40))).toBe(60);
    expect(tearsPerVisit(200)).toBe(171); // ⌊196/16×13⌋ + 12
    expect(tearsXp(xpForLevel(40), 200, false)).toBe(10260);
    expect(tearsXp(xpForLevel(40), 200, true)).toBe(11286);
  });

  it('gaat naar de skill met de minste XP, bij gelijke XP de eerste in de lijst', () => {
    const xp = Object.fromEntries(SKILL_IDS.map((s) => [s, 5000]));
    expect(tearsSkill({ ...xp, herblore: 100 })).toBe('herblore');
    expect(tearsSkill(xp)).toBe('attack');
    expect(tearsSkill({ herblore: 1 })).toBeNull();
  });
});

describe('methodes kiezen', () => {
  it('interpoleert XP per uur tussen de opgegeven levels', () => {
    expect(rateAt(METHODS[1]!, 30)).toBe(40000);
    expect(rateAt(METHODS[1]!, 99)).toBe(60000);
  });

  it('kiest per strategie een andere methode', () => {
    const at = (strategy: PlanInput['strategy'], account: PlanInput['account'] = 'ironman') =>
      rankMethods(METHODS, 'herblore', 20, input({ strategy, account }))[0]?.id;
    expect(at('snelst')).toBe('snel');
    expect(at('snelst', 'main')).toBe('main-only');
    expect(at('goedkoopst', 'main')).toBe('goedkoop');
    // goedkoop: 15.000 × 0,6 = 9.000; snel: 30.000 × 0,12 = 3.600; langzaam: 5.000 × 0,3 = 1.500
    expect(at('goedkoopst')).toBe('goedkoop');
    // snel: 30.000 × 0,55 × 1,3 = 21.450; goedkoop: 15.000 × 0,9 × 1,3 × 1,08 = 18.954
    expect(at('ironman')).toBe('snel');
    expect(rankMethods(METHODS, 'herblore', 12, input({ strategy: 'ironman' }))[0]?.id).toBe(
      'goedkoop',
    );
    expect(at('afk')).toBe('langzaam');
  });

  it('respecteert uitsluitingen, soorten en eisen', () => {
    const ranked = rankMethods(
      [
        ...METHODS,
        method({ id: 'eis', requirements: { skills: [{ skill: 'farming', level: 60 }] } }),
      ],
      'herblore',
      20,
      input({ excluded: ['snel'], levels: { farming: 40 } }),
    ).map((m) => m.id);
    expect(ranked).not.toContain('snel');
    expect(ranked).not.toContain('eis');
    expect(ranked).not.toContain('main-only');
  });
});

describe('route', () => {
  it('traint level voor level en voegt dezelfde methode samen', () => {
    const plan = buildPlan(input({ targetLevel: 30 }), { quests: EMPTY, methods: METHODS });
    expect(plan.reached).toBe(true);
    expect(plan.endXp).toBe(xpForLevel(30));
    const trains = plan.steps.filter((s) => s.type === 'train');
    expect(trains.map((s) => [s.method.id, s.fromLevel, s.toLevel])).toEqual([
      ['langzaam', 1, 5],
      ['goedkoop', 5, 10],
      ['snel', 10, 30],
    ]);
    expect(trains[2]?.actions).toBe(Math.ceil((xpForLevel(30) - xpForLevel(10)) / 100));
    expect(plan.totals.train).toBe(xpForLevel(30));
    expect(plan.hours).toBeGreaterThan(0);
  });

  it('meldt het als geen enkele methode past', () => {
    const plan = buildPlan(
      input({ kinds: { skilling: false, minigame: false, passief: false, combat: false } }),
      {
        quests: EMPTY,
        methods: METHODS,
      },
    );
    expect(plan.reached).toBe(false);
    expect(plan.steps.at(-1)?.type).toBe('blocked');
  });
});

describe('Herblore voor een nieuwe ironman, met de echte questdata', () => {
  const freeOnly = input({
    targetLevel: 70,
    sources: { quests: true, diaries: true, tears: false, training: false },
  });

  it('komt met alleen quests en lampen (zoals de gids) tot rond level 67', () => {
    const plan = buildPlan(freeOnly, { quests, methods: [] });
    expect(plan.reached).toBe(false);
    const level = levelForXp(plan.endXp);
    expect(level).toBeGreaterThanOrEqual(64);
    expect(level).toBeLessThan(70);
    // Song of the Elves vraagt zelf 70 Herblore; de tomes van The Blood Moon Rises vanaf 70.
    const blocked = plan.remaining.filter((r) => r.blocked).map((r) => r.title);
    expect(blocked).toContain('Song of the Elves');
    expect(blocked).toContain('The Blood Moon Rises');
    expect(plan.steps.some((s) => s.type === 'train')).toBe(false);
  });

  it('wacht met een quest tot het Herblore-level hoog genoeg is', () => {
    const plan = buildPlan(freeOnly, { quests, methods: [] });
    const eadgar = plan.steps.find((s) => s.type === 'reward' && s.title === "Eadgar's Ruse");
    expect(eadgar?.fromLevel).toBeGreaterThanOrEqual(31);
  });

  it('vult het gat met trainen tot het volgende quest-level en daarna tot 70', () => {
    const plan = buildPlan(input({ targetLevel: 70 }), { quests, methods: METHODS });
    expect(plan.reached).toBe(true);
    expect(plan.totals.train).toBeGreaterThan(0);
    expect(plan.totals.quest + plan.totals.lamp + plan.totals.diary).toBeGreaterThan(300000);
  });

  it('telt zonder lampen alleen de vaste quest-XP', () => {
    const plan = buildPlan({ ...freeOnly, lampMode: 'geen' }, { quests, methods: [] });
    expect(plan.totals.lamp).toBe(0);
    expect(plan.totals.diary).toBe(0);
    expect(plan.totals.quest).toBeGreaterThan(20000);
  });

  it('begint na de stappen die al klaar zijn', () => {
    const done = quests.guides.ironman.findIndex((s) => s.id === "Eadgar's Ruse") + 1;
    const plan = buildPlan(
      { ...freeOnly, guideDone: done, startXp: xpForLevel(41) },
      { quests, methods: [] },
    );
    expect(plan.steps.some((s) => s.type === 'reward' && s.title === "Eadgar's Ruse")).toBe(false);
    expect(guideQuestPoints(quests.guides.ironman, done)).toBeGreaterThan(150);
  });
});

describe('lampmodi', () => {
  it('telt XP uit de gids zonder lamp in elke modus als vaste XP', () => {
    // Temple of the Eye: de gids noemt meer Runecraft-XP dan de vaste beloning, zonder lamp.
    const step = quests.guides.ironman.find((s) => s.id === 'Temple of the Eye')!;
    expect(step.lamps).toEqual([]);
    const totalFor = (lampMode: PlanInput['lampMode']) => {
      const plan = buildPlan(
        input({
          skill: 'runecraft',
          lampMode,
          targetLevel: 99,
          sources: { quests: true, diaries: false, tears: false, training: false },
        }),
        { quests, methods: [] },
      );
      return plan.steps.find((s) => s.type === 'reward' && s.title === 'Temple of the Eye')?.xp;
    };
    expect(totalFor('gids')).toBe(step.xp.runecraft);
    expect(totalFor('doel')).toBe(step.xp.runecraft);
    expect(totalFor('geen')).toBe(step.xp.runecraft);
  });
});

describe('quest als doel', () => {
  it('telt de eisen van alle voorgaande quests mee', () => {
    const goal = questGoal(quests.quests, "Eadgar's Ruse")!;
    expect(goal.quests).toEqual(
      expect.arrayContaining(['Druidic Ritual', 'Troll Stronghold', 'Death Plateau']),
    );
    expect(goal.skills.find((s) => s.skill === 'herblore')).toMatchObject({
      level: 31,
      from: "Eadgar's Ruse",
    });
    expect(goal.skills.find((s) => s.skill === 'agility')?.level).toBeGreaterThanOrEqual(15); // Troll Stronghold
    expect(questGoal(quests.quests, 'Bestaat niet')).toBeNull();
  });
});
