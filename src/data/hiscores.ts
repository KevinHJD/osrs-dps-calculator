import { z } from 'zod';

/*
 * Levels ophalen uit de officiële OSRS-hiscores. Jagex staat geen verzoeken uit een browser toe
 * (CORS), daarom gaat het verzoek, net als in de wiki-calculator, via de proxy van de OSRS Wiki.
 *
 * De hiscores tonen per skill alleen de beste 2 miljoen spelers. Een ironman valt op de gewone
 * hiscores bij veel skills daarbuiten, maar staat wel in de (veel kleinere) ironman-hiscores; daar
 * staan ook hardcore en ultimate ironmen in. We vragen daarom beide tabellen op en nemen per skill
 * de tabel waarin je wel gerankt bent. Group Ironmen staan in de gewone hiscores.
 */

const HISCORE_TABLES = ['hiscore_oldschool', 'hiscore_oldschool_ironman'] as const;

const tableUrl = (table: (typeof HISCORE_TABLES)[number], name: string): string =>
  `https://oldschool.runescape.wiki/cors/m=${table}/index_lite.json?player=${encodeURIComponent(name)}`;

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

export interface HiscoreLevels {
  /** Levels per skill, met de sleutels van de rekenkern (atk, str …) of de naam in kleine letters. */
  levels: Record<string, number>;
  /** Skills zonder level in de hiscores (geen XP); die blijven zoals ze waren. */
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
    levels[ENGINE_SKILLS[skill.name] ?? skill.name.toLowerCase()] = skill.level;
  }
  return { levels, unranked };
}

const tableSchema = z.object({
  skills: z.array(
    z.object({ name: z.string(), rank: z.number(), level: z.number(), xp: z.number() }),
  ),
});

type HiscoreTable = z.infer<typeof tableSchema>;

/**
 * Voegt de gewone en de ironman-hiscores samen: per skill de regel waarin je gerankt bent (in
 * beide tabellen zijn level en XP gelijk, alleen de rank verschilt).
 */
export function mergeHiscoreTables(tables: readonly unknown[]): HiscoreTable {
  const best = new Map<string, HiscoreTable['skills'][number]>();
  for (const table of tables) {
    // Een tabel met een onverwacht antwoord slaan we over; de andere kan nog bruikbaar zijn.
    const parsed = tableSchema.safeParse(table);
    if (!parsed.success) continue;
    for (const skill of parsed.data.skills) {
      const current = best.get(skill.name);
      if (!current || (current.rank < 1 && skill.rank > 0)) best.set(skill.name, skill);
    }
  }
  return { skills: [...best.values()] };
}

type TableResult =
  { kind: 'ok'; json: unknown } | { kind: 'missing' } | { kind: 'error'; message: string };

async function requestTable(url: string, signal?: AbortSignal): Promise<TableResult> {
  let response: Response;
  try {
    response = await fetch(url, { signal });
  } catch (error) {
    if (signal?.aborted) throw error;
    return {
      kind: 'error',
      message: 'De hiscores zijn niet bereikbaar. Vul je levels zelf in, of probeer het later.',
    };
  }
  if (response.status === 404) return { kind: 'missing' };
  if (!response.ok)
    return { kind: 'error', message: `De hiscores gaven een fout (HTTP ${response.status}).` };
  try {
    return { kind: 'ok', json: await response.json() };
  } catch {
    return { kind: 'error', message: 'De hiscores gaven een onleesbaar antwoord.' };
  }
}

async function requestHiscores(username: string, signal?: AbortSignal): Promise<HiscoreTable> {
  const name = username.trim().replace(/\s+/g, '_');
  if (!name) throw new Error('Vul eerst een naam in.');
  const results = await Promise.all(
    HISCORE_TABLES.map((table) => requestTable(tableUrl(table, name), signal)),
  );
  const found = results.flatMap((r) => (r.kind === 'ok' ? [r.json] : []));
  const merged = mergeHiscoreTables(found);
  if (merged.skills.length > 0) return merged;
  if (found.length > 0) throw new Error('De hiscores gaven een onleesbaar antwoord.');
  const error = results.find((r) => r.kind === 'error');
  if (error?.kind === 'error') throw new Error(error.message);
  throw new Error(`"${username.trim()}" staat niet in de hiscores.`);
}

export async function fetchHiscores(
  username: string,
  signal?: AbortSignal,
): Promise<HiscoreLevels> {
  return parseHiscores(await requestHiscores(username, signal));
}

export interface HiscoreStat {
  level: number;
  xp: number;
  /** False als de hiscores geen XP voor de skill geven; een rank is niet nodig. */
  ranked: boolean;
}

/** Level en XP per skill, met de skillnaam in kleine letters als sleutel (zonder Overall). */
export function parseHiscoreStats(json: unknown): Record<string, HiscoreStat> {
  const stats: Record<string, HiscoreStat> = {};
  for (const skill of tableSchema.parse(json).skills) {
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
