import { describe, expect, it } from 'vitest';
import {
  averageHit,
  calculate,
  createEncounter,
  damagePerSecond,
  killTimeDistribution,
  scaledMaxHp,
} from '../../src/engine';
import expectedFile from './expected.json';
import { buildEncounter, buildPlayer, findMonster } from './build';
import { SCENARIOS, TOA_HP_ANCHORS, WEBSITE_ANCHORS } from './scenarios';

interface ExpectedSpecial {
  support: string;
  cost?: number | null;
  maxHit?: number;
  accuracy?: number;
  expectedHit?: number;
  dps?: number;
  dpsOverRegen?: number;
}

const expected = expectedFile.scenarios as Record<
  string,
  {
    maxHit: number;
    maxHitWithEffects: number;
    accuracy: number;
    dps: number;
    special: ExpectedSpecial | null;
    killTime: number | null;
    killTimeDistribution: { points: number; total: number; meanTicks: number; medianTicks: number };
  }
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

describe('monsters die dubbel in de data staan', () => {
  it('rekent met hetzelfde monster als de app: het eerste (Jhallan, 1500 HP)', () => {
    // monsters.json heeft Jhallan twee keer met dezelfde id, naam en versie: 1500 en 1 HP.
    const jhallan = findMonster('Jhallan');
    expect(jhallan.skills.hp).toBe(1500);
    expect(scaledMaxHp(createEncounter(jhallan))).toBe(1500);
  });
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

describe('special attacks (vastgelegd met de referentieberekening van de wiki)', () => {
  const withSpecial = SCENARIOS.filter((scenario) => expected[scenario.name]?.special);

  it('dekt volledige en niet-ondersteunde special attacks', () => {
    const supports = new Set(withSpecial.map((s) => expected[s.name]?.special?.support));
    expect(supports).toContain('full');
    expect(supports).toContain('unsupported');
    expect(withSpecial.length).toBeGreaterThanOrEqual(12);
  });

  for (const scenario of SCENARIOS) {
    it(`${scenario.name}: special attack`, () => {
      const want = expected[scenario.name]!.special;
      const { special } = calculate(buildPlayer(scenario), buildEncounter(scenario), {
        killTime: false,
        steps: false,
      });
      if (!want) {
        expect(special).toBeNull();
        return;
      }
      expect(special?.support).toBe(want.support);
      if (special?.support === 'unsupported' || want.support === 'unsupported') return;
      expect(special?.cost).toBe(want.cost);
      expect(special?.maxHit).toBe(want.maxHit);
      expect(special?.accuracy).toBeCloseTo(want.accuracy!, 12);
      expect(special?.expectedHit).toBeCloseTo(want.expectedHit!, 12);
      expect(special?.dps).toBeCloseTo(want.dps!, 12);
      expect(special?.dpsOverRegen).toBeCloseTo(want.dpsOverRegen!, 12);
    });
  }
});

describe('kill-tijd en de verdeling ervan (vastgelegd met de referentieberekening van de wiki)', () => {
  for (const scenario of SCENARIOS) {
    it(`${scenario.name}: kill-tijd`, () => {
      const want = expected[scenario.name]!;
      const player = buildPlayer(scenario);
      const encounter = buildEncounter(scenario);
      const { killTime } = calculate(player, encounter, { steps: false, special: false });
      if (want.killTime === null) expect(killTime).toBeNull();
      else expect(killTime).toBeCloseTo(want.killTime, 9);

      const points = killTimeDistribution(player, encounter);
      const total = points.reduce((sum, p) => sum + p.probability, 0);
      expect(points).toHaveLength(want.killTimeDistribution.points);
      expect(total).toBeCloseTo(want.killTimeDistribution.total, 12);
      if (points.length === 0) return;
      // De verdeling stopt pas als er minder dan 0,01% kans over is.
      expect(total).toBeGreaterThan(0.9998);
      expect(total).toBeLessThanOrEqual(1 + 1e-9);
      const mean = points.reduce((sum, p) => sum + p.ticks * p.probability, 0) / total;
      expect(mean).toBeCloseTo(want.killTimeDistribution.meanTicks, 9);
      let cumulative = 0;
      const median = points.find((p) => (cumulative += p.probability) >= total / 2)?.ticks;
      expect(median).toBe(want.killTimeDistribution.medianTicks);
    });
  }

  it('het gemiddelde van de verdeling past bij de gemiddelde kill-tijd (eerste aanval op tick 1)', () => {
    // Zonder effecten die van de HP van het monster afhangen geldt: gemiddelde in ticks =
    // kill-tijd in ticks − (aanvalssnelheid − 1).
    const scenario = SCENARIOS.find((s) => s.name.startsWith('Abyssal whip (Lash)'))!;
    const player = buildPlayer(scenario);
    const encounter = buildEncounter(scenario);
    const result = calculate(player, encounter, { steps: false, special: false });
    const points = killTimeDistribution(player, encounter);
    const total = points.reduce((sum, p) => sum + p.probability, 0);
    const mean = points.reduce((sum, p) => sum + p.ticks * p.probability, 0) / total;
    expect(mean).toBeCloseTo(result.killTime! / 0.6 - (result.attackSpeed - 1), 1);
  });
});
