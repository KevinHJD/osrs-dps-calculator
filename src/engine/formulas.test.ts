import { describe, expect, it } from 'vitest';
import {
  attackRoll,
  averageHit,
  damagePerSecond,
  effectiveLevel,
  hitChance,
  maxHitFromStrength,
  npcDefenceRoll,
} from './formulas';

describe('basisformules', () => {
  it('effectief level: rapid geeft geen stijlbonus, accurate +3', () => {
    expect(effectiveLevel(66, 0, 1, 0)).toBe(74);
    expect(effectiveLevel(66, 0, 1, 3)).toBe(77);
  });

  it('effectief level: prayer-factor wordt eerst naar beneden afgerond', () => {
    // Eagle Eye (+15%): floor(99 × 1,15) = 113; + 0 + 8 = 121
    expect(effectiveLevel(99, 0, 1.15, 0)).toBe(121);
    // Ranging potion bij 99: +13 → floor(112 × 1,15) = 128; + 8 = 136
    expect(effectiveLevel(99, 13, 1.15, 0)).toBe(136);
  });

  it('effectief level: void-factor na de +8, naar beneden afgerond', () => {
    // floor((99 + 0 + 8) × 1,1) = floor(117,7) = 117
    expect(effectiveLevel(99, 0, 1, 0, 1.1)).toBe(117);
  });

  it('attack roll en defence roll', () => {
    expect(attackRoll(74, 90)).toBe(11_396);
    expect(npcDefenceRoll(1, 0)).toBe(640);
  });

  it('hit chance in beide richtingen', () => {
    expect(hitChance(11_396, 640)).toBeCloseTo(1 - 642 / 22_794, 12);
    expect(hitChance(1_000, 4_000)).toBeCloseTo(1_000 / 8_002, 12);
  });

  it('max hit: (74 × (103 + 64) + 320) / 640 = 19,8 → 19', () => {
    expect(maxHitFromStrength(74, 103)).toBe(19);
  });

  it('gemiddelde hit, met en zonder de regel "geslaagde hit minimaal 1"', () => {
    expect(averageHit(1, 10, false)).toBe(5);
    expect(averageHit(1, 10, true)).toBeCloseTo(56 / 11, 12);
  });

  it('DPS: schade per aanval gedeeld door ticks × 0,6 s', () => {
    expect(damagePerSecond(6, 5)).toBe(2);
  });
});
