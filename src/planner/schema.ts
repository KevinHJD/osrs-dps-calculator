import { z } from 'zod';
import { SKILL_IDS } from './skills';

/*
 * Zod-schema's van de trainingsplanner:
 * - public/data/quests.json, geschreven door `npm run sync-quests` (bron: de OSRS Wiki);
 * - de trainingsmethodes in src/planner/methods/*.json (zelf samengesteld uit de wiki-gidsen).
 */

export const skillIdSchema = z.enum(SKILL_IDS);

/** XP per skill, alleen de skills die iets krijgen. */
export const xpRewardSchema = z.partialRecord(skillIdSchema, z.number().positive());

/**
 * Een keuzebeloning (lamp, tome, boek): `count` keer `xp` in één skill naar keuze. `skills` is null
 * als elke skill mag; `minLevel` is het level dat die skill al moet hebben.
 */
export const lampSchema = z.object({
  xp: z.number().positive(),
  count: z.number().int().positive(),
  minLevel: z.number().int().min(0).max(99),
  skills: z.array(skillIdSchema).nullable(),
});

export const questSkillRequirementSchema = z.object({
  skill: z.union([skillIdSchema, z.literal('combat')]),
  level: z.number().int().min(1).max(126),
  boostable: z.boolean(),
});

export const questSchema = z.object({
  name: z.string().min(1),
  members: z.boolean(),
  miniquest: z.boolean(),
  /** Vaste XP-beloningen (zonder lampen). */
  xp: xpRewardSchema,
  lamps: z.array(lampSchema),
  /** Skill-eisen van de quest zelf. */
  skills: z.array(questSkillRequirementSchema),
  /** Quests die je eerst moet doen (direct; hun eigen eisen staan bij die quests). */
  quests: z.array(z.string()),
  /** Benodigde quest points (0 = geen eis). */
  qp: z.number().int().min(0),
});

export const GUIDE_STEP_KINDS = ['quest', 'miniquest', 'diary', 'partial', 'other'] as const;

export const guideStepSchema = z.object({
  /** Vaste sleutel van de rij in de wiki-gids. */
  id: z.string().min(1),
  title: z.string().min(1),
  /** Wiki-pagina (zonder #-deel), of null als de stap geen eigen pagina heeft. */
  page: z.string().nullable(),
  kind: z.enum(GUIDE_STEP_KINDS),
  qp: z.number().int().min(0),
  /** XP zoals de gids hem verdeelt, inclusief de lampen op de skill die de gids kiest. */
  xp: xpRewardSchema,
  /** Het vaste deel van die XP (zonder keuzebeloningen). */
  fixed: xpRewardSchema,
  lamps: z.array(lampSchema),
  /** Trainingsdoelen die de gids vóór deze stap noemt. */
  train: z.array(z.object({ skill: skillIdSchema, level: z.number().int().min(1).max(99) })),
});

export const questsFileSchema = z.object({
  bron: z.object({
    wiki: z.string(),
    syncedAt: z.string(),
    /** Gebruikte wiki-pagina's met hun revisienummer. */
    pages: z.record(z.string(), z.number().int()),
  }),
  quests: z.record(z.string(), questSchema),
  guides: z.object({
    ironman: z.array(guideStepSchema).min(50),
    main: z.array(guideStepSchema).min(50),
  }),
});

export type Lamp = z.infer<typeof lampSchema>;
export type XpReward = z.infer<typeof xpRewardSchema>;
export type Quest = z.infer<typeof questSchema>;
export type QuestSkillRequirement = z.infer<typeof questSkillRequirementSchema>;
export type GuideStep = z.infer<typeof guideStepSchema>;
export type GuideStepKind = (typeof GUIDE_STEP_KINDS)[number];
export type QuestsFile = z.infer<typeof questsFileSchema>;

/* ---------- Trainingsmethodes ---------- */

export const METHOD_KINDS = ['skilling', 'minigame', 'passief', 'combat'] as const;

export const methodSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  skill: skillIdSchema,
  name: z.string().min(1),
  kind: z.enum(METHOD_KINDS),
  members: z.boolean(),
  minLevel: z.number().int().min(1).max(99),
  maxLevel: z.number().int().min(1).max(99).optional(),
  rates: z
    .array(z.object({ level: z.number().int().min(1).max(99), xpPerHour: z.number().positive() }))
    .min(1),
  xpPerAction: z.number().positive().optional(),
  actionLabel: z.string().optional(),
  intensity: z.union([z.literal(1), z.literal(2), z.literal(3)]),
  requirements: z.object({
    skills: z
      .array(z.object({ skill: skillIdSchema, level: z.number().int().min(1).max(99) }))
      .optional(),
    quests: z.array(z.string()).optional(),
    /** Minimaal combat level (bijvoorbeeld voor een Slayer-master). */
    combat: z.number().int().min(3).max(126).optional(),
    other: z.string().optional(),
  }),
  main: z.object({ gpPerXp: z.number().nullable() }),
  ironman: z.object({
    viable: z.boolean(),
    recommended: z.boolean(),
    supplyEffort: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3)]),
    supplies: z.string().optional(),
  }),
  consumes: z.string().optional(),
  yields: z.string().optional(),
  feeds: z.array(skillIdSchema).optional(),
  needsFrom: z.array(skillIdSchema).optional(),
  alsoXp: xpRewardSchema.optional(),
  notes: z.string(),
  source: z.string().min(1),
});

export const skillMethodsFileSchema = z.object({
  skill: skillIdSchema,
  summaryIronman: z.string().min(1),
  summaryMain: z.string().min(1),
  methods: z.array(methodSchema).min(1),
});

export type TrainingMethod = z.infer<typeof methodSchema>;
export type MethodKind = (typeof METHOD_KINDS)[number];
export type SkillMethodsFile = z.infer<typeof skillMethodsFileSchema>;

/* ---------- Banked XP: recepten en shops (npm run sync-banked) ---------- */

/** Skills waarvoor de wiki recepten met XP heeft die je bank kan omzetten in XP. */
export const BANKED_SKILLS = [
  'herblore',
  'cooking',
  'crafting',
  'fletching',
  'smithing',
  'construction',
] as const;

export const bankedRecipeSchema = z.object({
  /** null bij een hulprecept zonder skill, zoals fijnmaken met een pestle and mortar. */
  skill: z.enum(BANKED_SKILLS).nullable(),
  level: z.number().int().min(1).max(99),
  xp: z.number().min(0),
  output: z.string().nullable(),
  outputQty: z.number().positive(),
  /** [naam, aantal] */
  materials: z.array(z.tuple([z.string().min(1), z.number().positive()])).min(1),
});

export const shopItemSchema = z.object({
  /** Laagste prijs in coins. */
  price: z.number().min(0),
  shops: z.array(z.string()).min(1),
});

export const bankedFileSchema = z.object({
  bron: z.object({ wiki: z.string(), syncedAt: z.string() }),
  recipes: z.array(bankedRecipeSchema).min(100),
  /** Items die je in een shop voor coins kunt kopen, met de naam in kleine letters als sleutel. */
  shops: z.record(z.string(), shopItemSchema),
});

export type BankedSkill = (typeof BANKED_SKILLS)[number];
export type BankedRecipe = z.infer<typeof bankedRecipeSchema>;
export type BankedFile = z.infer<typeof bankedFileSchema>;
