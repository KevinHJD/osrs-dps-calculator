import { describe, expect, it } from 'vitest';
import { mergeHiscoreTables, parseHiscores, parseHiscoreStats } from './hiscores';

describe('hiscores', () => {
  it('zet de levels om naar de sleutels van de rekenkern en slaat ongerankte skills over', () => {
    const result = parseHiscores({
      skills: [
        { id: 0, name: 'Overall', rank: 1000, level: 1500, xp: 1 },
        { id: 1, name: 'Attack', rank: 50, level: 70, xp: 1 },
        { id: 5, name: 'Ranged', rank: 60, level: 80, xp: 1 },
        { id: 19, name: 'Slayer', rank: 70, level: 72, xp: 1 },
        { id: 22, name: 'Hunter', rank: -1, level: 1, xp: -1 },
      ],
      activities: [],
    });
    expect(result.levels).toEqual({ atk: 70, ranged: 80, slayer: 72 });
    expect(result.unranked).toEqual(['Hunter']);
  });

  it('gebruikt ook levels buiten de top 2 miljoen (rank -1, maar met level en XP)', () => {
    // Zo geven de hiscores een skill waarin je niet bij de beste 2 miljoen spelers hoort.
    const json = {
      skills: [
        { id: 0, name: 'Overall', rank: -1, level: 1149, xp: 9_000_000 },
        { id: 1, name: 'Attack', rank: 1_500_000, level: 80, xp: 2_000_000 },
        { id: 4, name: 'Ranged', rank: -1, level: 60, xp: 273_742 },
        { id: 5, name: 'Prayer', rank: -1, level: 49, xp: 86_000 },
        { id: 6, name: 'Magic', rank: -1, level: 66, xp: 496_254 },
        { id: 21, name: 'Construction', rank: -1, level: 8, xp: 801 },
        { id: 24, name: 'Sailing', rank: -1, level: 1, xp: 0 },
      ],
      activities: [],
    };
    const result = parseHiscores(json);
    expect(result.levels).toEqual({
      atk: 80,
      ranged: 60,
      prayer: 49,
      magic: 66,
      construction: 8,
      sailing: 1,
    });
    expect(result.unranked).toEqual([]);
    expect(parseHiscoreStats(json).magic).toEqual({ level: 66, xp: 496_254, ranked: true });
  });

  it('geeft voor de trainingsplanner de XP per skill', () => {
    const stats = parseHiscoreStats({
      skills: [
        { id: 0, name: 'Overall', rank: 1000, level: 1500, xp: 9 },
        { id: 16, name: 'Herblore', rank: 5000, level: 38, xp: 31000 },
        { id: 22, name: 'Hunter', rank: -1, level: 1, xp: -1 },
      ],
      activities: [],
    });
    expect(stats).toEqual({
      herblore: { level: 38, xp: 31000, ranked: true },
      hunter: { level: 1, xp: 0, ranked: false },
    });
  });

  it('vult skills die op de gewone hiscores ontbreken aan uit de ironman-hiscores', () => {
    const main = {
      skills: [
        { id: 0, name: 'Overall', rank: 1_900_000, level: 1150, xp: 4_000_000 },
        { id: 1, name: 'Attack', rank: 900_000, level: 80, xp: 2_000_000 },
        { id: 16, name: 'Herblore', rank: -1, level: 1, xp: -1 },
      ],
      activities: [],
    };
    const ironman = {
      skills: [
        { id: 0, name: 'Overall', rank: 150_000, level: 1150, xp: 4_000_000 },
        { id: 1, name: 'Attack', rank: 120_000, level: 80, xp: 2_000_000 },
        { id: 16, name: 'Herblore', rank: 200_000, level: 28, xp: 11_243 },
      ],
      activities: [],
    };
    const merged = mergeHiscoreTables([main, ironman]);
    expect(parseHiscoreStats(merged)).toEqual({
      attack: { level: 80, xp: 2_000_000, ranked: true },
      herblore: { level: 28, xp: 11_243, ranked: true },
    });
    expect(parseHiscores(merged).unranked).toEqual([]);
    // Alleen de gewone hiscores: Herblore blijft onbekend.
    expect(parseHiscores(mergeHiscoreTables([main])).unranked).toEqual(['Herblore']);
  });

  it('slaat een tabel met een onverwacht antwoord over', () => {
    const main = {
      skills: [{ id: 1, name: 'Attack', rank: 900_000, level: 80, xp: 2_000_000 }],
    };
    const merged = mergeHiscoreTables([main, { error: 'tijdelijk niet beschikbaar' }]);
    expect(parseHiscoreStats(merged)).toEqual({
      attack: { level: 80, xp: 2_000_000, ranked: true },
    });
    expect(mergeHiscoreTables([{ error: 'x' }]).skills).toEqual([]);
  });
});
