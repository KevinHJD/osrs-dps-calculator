import { describe, expect, it } from 'vitest';
import {
  averageHit,
  calculate,
  createEncounter,
  damagePerSecond,
  scaledMaxHp,
} from '../../src/engine';
import expectedFile from './expected.json';
import { buildEncounter, buildPlayer, findMonster } from './build';
import { SCENARIOS, TOA_HP_ANCHORS, WEBSITE_ANCHORS } from './scenarios';

const expected = expectedFile.scenarios as Record<
  string,
  { maxHit: number; maxHitWithEffects: number; accuracy: number; dps: number }
>;

const round = (value: number, decimals: number): number =>
  Math.round(value * 10 ** decimals) / 10 ** decimals;

describe('startwaarden van de website', () => {
  for (const anchor of WEBSITE_ANCHORS) {
    it(`${anchor.name}: max hit en accuracy`, () => {
      const result = calculate(buildPlayer(anchor), buildEncounter(anchor));
      expect(result.maxHit).toBe(anchor.expected.maxHit);
      expect(round(result.accuracy * 100, 2)).toBe(anchor.expected.accuracyPercent);
    });

    it(`${anchor.name}: DPS sluit aan zonder de regel "geslaagde hit minimaal 1"`, () => {
      // De startwaarden zijn berekend zonder Kandarin diary en zonder de regel die de wiki sinds
      // april 2026 toepast: een geslaagde hit van 0 telt als 1. Zonder die twee sluit de DPS exact.
      const player = buildPlayer(anchor);
      player.buffs.kandarinDiary = false;
      const result = calculate(player, buildEncounter(anchor));
      let damage = averageHit(result.accuracy, result.maxHit, false);
      if (result.maxHitWithEffects !== result.maxHit) {
        // Ruby bolts (e): 6% kans op het effect (60 schade tegen de Gemstone Crab).
        damage = 0.06 * result.maxHitWithEffects + 0.94 * damage;
      }
      expect(round(damagePerSecond(damage, result.attackSpeed), 3)).toBe(anchor.expected.dps);
    });
  }

  for (const anchor of TOA_HP_ANCHORS) {
    it(`ToA raid level 150, solo, path level 0: ${String(anchor.monster)} heeft ${anchor.hp} HP`, () => {
      const encounter = {
        ...createEncounter(findMonster(anchor.monster)),
        toa: { raidLevel: 150, pathLevel: 0 },
      };
      expect(scaledMaxHp(encounter)).toBe(anchor.hp);
    });
  }
});

describe('golden scenario’s (vastgelegd met de referentieberekening van de wiki)', () => {
  it('bevat minstens 20 scenario’s, allemaal met vastgelegde waarden', () => {
    expect(SCENARIOS.length).toBeGreaterThanOrEqual(20);
    for (const scenario of SCENARIOS) expect(expected[scenario.name], scenario.name).toBeDefined();
  });

  for (const scenario of SCENARIOS) {
    it(scenario.name, () => {
      const want = expected[scenario.name]!;
      const result = calculate(buildPlayer(scenario), buildEncounter(scenario), {
        killTime: false,
      });
      expect(result.maxHit).toBe(want.maxHit);
      expect(result.maxHitWithEffects).toBe(want.maxHitWithEffects);
      expect(result.accuracy).toBeCloseTo(want.accuracy, 12);
      expect(result.dps).toBeCloseTo(want.dps, 12);
    });
  }
});
