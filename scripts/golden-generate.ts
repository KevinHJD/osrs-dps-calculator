/**
 * npm run golden:generate
 *
 * Berekent de verwachte waarden voor tests/golden/expected.json met de referentieroute van de
 * wiki-calculator zelf: de testhulpmiddelen van upstream (getTestPlayer, getTestMonster) op de
 * overgenomen rekenkern. De golden tests controleren daarna dat onze publieke API (met onze eigen
 * typen en koppeling) exact dezelfde uitkomsten geeft.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { registerData } from '../src/engine/wiki/shims/data';
import { SCENARIOS } from '../tests/golden/scenarios';

const read = (file: string): never =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as never;

registerData({
  equipment: read('equipment.json'),
  monsters: read('monsters.json'),
  spells: read('spells.json'),
});

// Pas na het registreren van de data importeren: TestUtils leest de monsters bij het laden.
const { referenceCalc } = await import('../tests/golden/reference');
const { FeatureStatus } = await import('../src/engine/wiki/shims/utils');
const { INFINITE_HEALTH_MONSTERS } = await import('../src/engine/wiki/lib/constants');

interface ExpectedSpecial {
  support: string;
  cost?: number | null;
  maxHit?: number;
  accuracy?: number;
  expectedHit?: number;
  dps?: number;
  dpsOverRegen?: number;
}

const scenarios: Record<
  string,
  {
    maxHit: number;
    maxHitWithEffects: number;
    accuracy: number;
    dps: number;
    special: ExpectedSpecial | null;
    /** Gemiddelde kill-tijd in seconden (getTtk), null bij oneindig HP of zonder schade. */
    killTime: number | null;
    /** Samenvatting van de verdeling van de kill-tijd (getTtkDistribution). */
    killTimeDistribution: { points: number; total: number; meanTicks: number; medianTicks: number };
  }
> = {};

for (const scenario of SCENARIOS) {
  // Dezelfde velden als de worker van de wiki-calculator (src/worker/worker.ts upstream).
  const { monster, result, calc } = referenceCalc(scenario);
  const maxHit = Math.min(calc.getMinAndMax()[1], result.maxHit);
  const support = calc.isSpecSupported();
  const spec = calc.getSpecCalc();
  const special: ExpectedSpecial | null =
    support === FeatureStatus.UNIMPLEMENTED
      ? { support: 'unsupported' }
      : spec
        ? {
            support: support === FeatureStatus.PARTIALLY_IMPLEMENTED ? 'partial' : 'full',
            cost: calc.getSpecCost() ?? null,
            maxHit: spec.getMax(),
            accuracy: spec.getDisplayHitChance(),
            expectedHit: spec.getExpectedDamage(),
            dps: spec.getDps(),
            dpsOverRegen: spec.getSpecDps(),
          }
        : null;
  const infinite = INFINITE_HEALTH_MONSTERS.includes(monster.id);
  const ttkDist = infinite ? new Map<number, number>() : calc.getTtkDistribution();
  const points = [...ttkDist.entries()].sort(([a], [b]) => a - b);
  const total = points.reduce((sum, [, p]) => sum + p, 0);
  let cumulative = 0;
  const median = points.find(([, p]) => (cumulative += p) >= total / 2)?.[0] ?? 0;
  scenarios[scenario.name] = {
    maxHit,
    maxHitWithEffects: result.maxHit,
    accuracy: calc.getDisplayHitChance(),
    dps: result.dps,
    special,
    killTime: infinite || result.dps === 0 ? null : calc.getTtk(),
    killTimeDistribution: {
      points: points.length,
      total,
      meanTicks: total > 0 ? points.reduce((sum, [t, p]) => sum + t * p, 0) / total : 0,
      medianTicks: median,
    },
  };
  console.log(
    `${scenario.name}: max hit ${maxHit} (${result.maxHit}), accuracy ${(calc.getDisplayHitChance() * 100).toFixed(2)}%, DPS ${result.dps.toFixed(3)}${special?.maxHit !== undefined ? `, spec max ${special.maxHit} (${special.cost ?? '?'}%)` : special ? `, spec ${special.support}` : ''}`,
  );
}

const version = JSON.parse(readFileSync('src/engine/wiki/VERSION.json', 'utf8')) as {
  commit: string;
};
writeFileSync(
  'tests/golden/expected.json',
  `${JSON.stringify(
    {
      bron: `Referentieberekening van de wiki-calculator (weirdgloop/osrs-dps-calc@${version.commit.slice(0, 7)}), via npm run golden:generate`,
      scenarios,
    },
    null,
    2,
  )}\n`,
);
console.log(
  `\n${Object.keys(scenarios).length} scenario's vastgelegd in tests/golden/expected.json`,
);
