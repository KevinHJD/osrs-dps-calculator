import { z } from 'zod';

/*
 * Levels ophalen uit de officiële OSRS-hiscores. Jagex staat geen verzoeken uit een browser toe
 * (CORS), daarom gaat het verzoek, net als in de wiki-calculator, via de proxy van de OSRS Wiki.
 * Group Ironmen staan gewoon in de hoofdhiscores.
 */

const HISCORES_URL = 'https://oldschool.runescape.wiki/cors/m=hiscore_oldschool/index_lite.json';

/** Skills die de rekenkern zelf gebruikt; de rest bewaren we onder hun eigen naam (bijv. slayer). */
const ENGINE_SKILLS: Record<string, string> = {
  Attack: 'atk',
  Strength: 'str',
  Defence: 'def',
  Ranged: 'ranged',
  Magic: 'magic',
  Hitpoints: 'hp',
  Prayer: 'prayer',
  Mining: 'mining',
  Herblore: 'herblore',
  Farming: 'farming',
};

const hiscoresSchema = z.object({
  skills: z.array(
    z.object({ name: z.string(), rank: z.number(), level: z.number(), xp: z.number() }),
  ),
});

/**
 * Staat het level van deze skill in de hiscores? Een rank krijgen alleen de beste 2 miljoen spelers
 * per skill; daarbuiten is de rank -1, maar staan het level en de XP er wel gewoon in (bijv. Magic
 * 66 met rank -1). Alleen zonder XP (-1) is het level onbekend.
 */
const hasLevel = (skill: { level: number; xp: number }): boolean =>
  skill.xp >= 0 && skill.level >= 1;

/** Sleutel van een skill uit de hiscores: die van de rekenkern (atk, str …) of de naam in kleine letters. */
export const hiscoreSkillKey = (name: string): string => ENGINE_SKILLS[name] ?? name.toLowerCase();

export interface HiscoreLevels {
  /** Levels per skill, met de sleutels van de rekenkern (atk, str …) of de naam in kleine letters. */
  levels: Record<string, number>;
  /** Skills zonder level in de hiscores (geen XP), met hun naam in de hiscores. */
  unranked: string[];
}

export function parseHiscores(json: unknown): HiscoreLevels {
  const { skills } = hiscoresSchema.parse(json);
  const levels: Record<string, number> = {};
  const unranked: string[] = [];
  for (const skill of skills) {
    if (skill.name === 'Overall') continue;
    if (!hasLevel(skill)) {
      unranked.push(skill.name);
      continue;
    }
    levels[hiscoreSkillKey(skill.name)] = skill.level;
  }
  return { levels, unranked };
}

async function requestHiscores(username: string, signal?: AbortSignal): Promise<unknown> {
  const name = username.trim().replace(/\s+/g, '_');
  if (!name) throw new Error('Vul eerst een naam in.');
  let response: Response;
  try {
    response = await fetch(`${HISCORES_URL}?player=${encodeURIComponent(name)}`, { signal });
  } catch {
    throw new Error(
      'De hiscores zijn niet bereikbaar. Vul je levels zelf in, of probeer het later.',
    );
  }
  if (response.status === 404) throw new Error(`"${username.trim()}" staat niet in de hiscores.`);
  if (!response.ok) throw new Error(`De hiscores gaven een fout (HTTP ${response.status}).`);
  return response.json();
}

export async function fetchHiscores(
  username: string,
  signal?: AbortSignal,
): Promise<HiscoreLevels> {
  return parseHiscores(await requestHiscores(username, signal));
}

const statsSchema = z.object({
  skills: z.array(
    z.object({ name: z.string(), rank: z.number(), level: z.number(), xp: z.number() }),
  ),
});

export interface HiscoreStat {
  level: number;
  xp: number;
  /** False als de hiscores geen XP voor de skill geven; een rank is niet nodig. */
  ranked: boolean;
}

/** Level en XP per skill, met de skillnaam in kleine letters als sleutel (zonder Overall). */
export function parseHiscoreStats(json: unknown): Record<string, HiscoreStat> {
  const stats: Record<string, HiscoreStat> = {};
  for (const skill of statsSchema.parse(json).skills) {
    if (skill.name === 'Overall') continue;
    const ranked = hasLevel(skill);
    stats[skill.name.toLowerCase()] = {
      level: Math.max(1, skill.level),
      xp: ranked ? skill.xp : 0,
      ranked,
    };
  }
  return stats;
}

export async function fetchHiscoreStats(
  username: string,
  signal?: AbortSignal,
): Promise<Record<string, HiscoreStat>> {
  return parseHiscoreStats(await requestHiscores(username, signal));
}
