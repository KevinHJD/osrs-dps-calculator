import type { Lamp } from './schema';
import type { SkillId } from './skills';

/*
 * Vaste spelregels voor beloningen die niet in de questdata staan. Bron: de OSRS Wiki-pagina's
 * "Antique lamp" (achievement diaries, Varrock Museum) en "Tears of Guthix (minigame)".
 */

export const DIARY_TIERS = ['easy', 'medium', 'hard', 'elite'] as const;
export type DiaryTier = (typeof DIARY_TIERS)[number];

export const DIARY_REGIONS = [
  'Ardougne',
  'Desert',
  'Falador',
  'Fremennik',
  'Kandarin',
  'Karamja',
  'Kourend & Kebos',
  'Lumbridge & Draynor',
  'Morytania',
  'Varrock',
  'Western Provinces',
  'Wilderness',
] as const;
export type DiaryRegion = (typeof DIARY_REGIONS)[number];

/** Lamp van een achievement diary: elke skill, vanaf een minimumlevel. Karamja wijkt af. */
export function diaryLamp(region: DiaryRegion | null, tier: DiaryTier): Lamp {
  if (region === 'Karamja') {
    const karamja: Record<DiaryTier, [number, number]> = {
      easy: [1000, 0],
      medium: [5000, 30],
      hard: [10000, 40],
      elite: [50000, 70],
    };
    const [xp, minLevel] = karamja[tier];
    return { xp, count: 1, minLevel, skills: null };
  }
  const regular: Record<DiaryTier, [number, number]> = {
    easy: [2500, 30],
    medium: [7500, 40],
    hard: [15000, 50],
    elite: [50000, 70],
  };
  const [xp, minLevel] = regular[tier];
  return { xp, count: 1, minLevel, skills: null };
}

/** Herkent "Medium Karamja Diary" of "All Easy Achievement Diaries" in de titel van een stap. */
export function parseDiaryTitle(
  title: string,
): { tier: DiaryTier; region: DiaryRegion | null } | null {
  const tier = DIARY_TIERS.find((t) => new RegExp(`\\b${t}\\b`, 'i').test(title));
  if (!tier || !/diar(y|ies)/i.test(title)) return null;
  const region = DIARY_REGIONS.find((r) => title.toLowerCase().includes(r.toLowerCase())) ?? null;
  return { tier, region };
}

/* ---------- Tears of Guthix ---------- */

/** De quest Tears of Guthix vraagt 43 quest points; daarvoor kun je de minigame niet spelen. */
export const TEARS_MIN_QP = 43;

/** XP per traan: min(60, 10 + ⌊XP/27⌋/10); vanaf level 30 altijd 60. */
export const tearsXpPerTear = (currentXp: number): number =>
  Math.min(60, 10 + Math.floor(currentXp / 27) / 10);

/**
 * Realistisch aantal tranen per keer bij een aantal quest points: je krijgt 1 tick per quest
 * point; de wiki noemt ⌊(QP − 4) / 16 × 13⌋ + 12 als haalbaar maximum.
 */
export const tearsPerVisit = (questPoints: number): number =>
  questPoints < 4 ? 0 : Math.floor(((questPoints - 4) / 16) * 13) + 12;

/** XP van één keer Tears of Guthix; +10% met de hard Lumbridge & Draynor Diary. */
export function tearsXp(currentXp: number, questPoints: number, lumbridgeHard: boolean): number {
  const xp = tearsPerVisit(questPoints) * tearsXpPerTear(currentXp);
  return Math.floor(lumbridgeHard ? xp * 1.1 : xp);
}

/** Mag de lamp op deze skill, gegeven het level dat je nu hebt? */
export const lampAllows = (lamp: Lamp, skill: SkillId, level: number): boolean =>
  (lamp.skills === null || lamp.skills.includes(skill)) && level >= lamp.minLevel;

/** Mag de lamp ooit op deze skill (los van het level)? */
export const lampAllowsSkill = (lamp: Lamp, skill: SkillId): boolean =>
  lamp.skills === null || lamp.skills.includes(skill);
