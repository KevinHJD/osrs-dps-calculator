import { describe, expect, it } from 'vitest';
import { parseHiscores } from './hiscores';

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
});
