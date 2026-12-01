import { describe, expect, it } from 'vitest';
import type { CalcResult, Encounter } from '../engine';
import { discordText } from './share';

const result = {
  dps: 4.0229,
  maxHit: 30,
  accuracy: 0.6422,
  killTime: 40.2,
  xpPerHour: { str: 57924, hp: 19300 },
} as unknown as CalcResult;

const encounter = (id: number, name: string) => ({ monster: { id, name } }) as unknown as Encounter;

describe('tekst voor Discord', () => {
  it('noemt setup, monster, uitkomst en de link', () => {
    expect(
      discordText('Dragon claws', encounter(415, 'Abyssal demon'), result, 'https://x/#s=abc'),
    ).toBe(
      [
        '**Dragon claws** tegen **Abyssal demon**',
        'DPS **4,023** · max hit **30** · accuracy 64,22% · kill ≈ 0:40',
        'https://x/#s=abc',
      ].join('\n'),
    );
  });

  it('toont XP per uur bij een monster met oneindig HP', () => {
    // 14779 = Gemstone Crab (oneindig HP in de wiki-rekenkern)
    const text = discordText('Rune crossbow', encounter(14779, 'Gemstone Crab'), result, 'link');
    expect(text).toContain('57.924 XP/uur');
    expect(text).not.toContain('kill');
  });

  it('telt bij longrange Ranged- en Defence-XP op, net als de uitkomstkaart', () => {
    const longrange = {
      ...result,
      xpPerHour: { ranged: 27_117.6, def: 27_117.6, hp: 18_078.4 },
    } as unknown as CalcResult;
    const text = discordText('Rune crossbow', encounter(14779, 'Gemstone Crab'), longrange, 'link');
    expect(text).toContain('54.235 XP/uur');
  });
});
