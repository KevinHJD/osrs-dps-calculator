/*
 * De XP-tabel van RuneScape: level L vraagt ⌊¼ · Σ_{n=1}^{L−1} ⌊n + 300 · 2^{n/7}⌋⌋ XP.
 * Level 99 = 13.034.431 XP; daarboven telt de planner niet (max 200 miljoen XP).
 */

export const MAX_LEVEL = 99;
export const MAX_XP = 200_000_000;

const TABLE: readonly number[] = (() => {
  const table = [0, 0]; // index = level; level 1 begint bij 0 XP
  let points = 0;
  for (let level = 1; level < MAX_LEVEL; level++) {
    points += Math.floor(level + 300 * 2 ** (level / 7));
    table.push(Math.floor(points / 4));
  }
  return table;
})();

/** Minimale XP voor een level (1–99). */
export function xpForLevel(level: number): number {
  const clamped = Math.min(MAX_LEVEL, Math.max(1, Math.trunc(level)));
  return TABLE[clamped] ?? 0;
}

/** Level bij een hoeveelheid XP (1–99). */
export function levelForXp(xp: number): number {
  let level = 1;
  while (level < MAX_LEVEL && xpForLevel(level + 1) <= xp) level++;
  return level;
}

/** Hoeveel XP er nog nodig is tot een level (0 als je er al bent). */
export const xpToLevel = (xp: number, level: number): number => Math.max(0, xpForLevel(level) - xp);
