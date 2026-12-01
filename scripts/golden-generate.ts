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
import { SCENARIOS, type Ref } from '../tests/golden/scenarios';

const read = (file: string): never =>
  JSON.parse(readFileSync(`public/data/${file}`, 'utf8')) as never;

registerData({
  equipment: read('equipment.json'),
  monsters: read('monsters.json'),
  spells: read('spells.json'),
});

// Pas na het registreren van de data importeren: TestUtils leest de monsters bij het laden.
const { calculatePlayerVsNpc, findEquipment, findSpell, getTestMonster, getTestPlayer } =
  await import('../src/engine/wiki/tests/utils/TestUtils');
const { FeatureStatus, getCombatStylesForCategory, PotionMap } =
  await import('../src/engine/wiki/shims/utils');
const { Prayer } = await import('../src/engine/wiki/enums/Prayer');
const { default: Potion } = await import('../src/engine/wiki/enums/Potion');
const { scaleMonster } = await import('../src/engine/wiki/lib/MonsterScaling');
const { createSkills } = await import('../src/engine/wiki/shims/PlayerStore');
const { default: PlayerVsNPCCalc } = await import('../src/engine/wiki/lib/PlayerVsNPCCalc');
const { INFINITE_HEALTH_MONSTERS } = await import('../src/engine/wiki/lib/constants');

const split = (ref: Ref): [string, string] =>
  typeof ref === 'string' ? [ref, ''] : [ref[0], ref[1]];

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
  const monster = getTestMonster(...split(scenario.monster), {
    inputs: {
      partySize: scenario.partySize ?? 1,
      toaInvocationLevel: scenario.toa?.raidLevel ?? 0,
      toaPathLevel: scenario.toa?.pathLevel ?? 0,
      ...(scenario.phase ? { phase: scenario.phase } : {}),
    },
  });
  // Zoals de website: de huidige HP is de maximale HP na schaling.
  monster.inputs.monsterCurrentHp = monster.skills.hp;
  monster.inputs.monsterCurrentHp = scaleMonster(structuredClone(monster)).skills.hp;

  const equipment = Object.fromEntries(
    Object.entries(scenario.equipment).map(([slot, ref]) => [slot, findEquipment(...split(ref))]),
  );
  if (scenario.dart) {
    const dart = findEquipment(...split(scenario.dart));
    equipment.weapon = {
      ...equipment.weapon!,
      itemVars: { blowpipeDartId: dart.id, blowpipeDartName: dart.name },
    };
  }

  const skills = { ...createSkills(99), ...scenario.skills };
  const potions = (scenario.potions ?? []).map(
    (id) => Potion[id.toUpperCase() as keyof typeof Potion] as number,
  );
  const boosts = createSkills(0);
  for (const potion of potions) {
    const result = PotionMap[potion as keyof typeof PotionMap].calculateFn(skills);
    for (const [skill, value] of Object.entries(result)) {
      const key = skill as keyof typeof boosts;
      boosts[key] = Math.max(boosts[key], value ?? 0);
    }
  }

  const style = getCombatStylesForCategory(equipment.weapon!.category).find(
    (s) => s.stance === scenario.stance && (!scenario.styleName || s.name === scenario.styleName),
  );
  const player = getTestPlayer(monster, {
    skills,
    boosts,
    prayers: (scenario.prayers ?? []).map(
      (id) => Prayer[id.toUpperCase() as keyof typeof Prayer] as number,
    ),
    style,
    spell: scenario.spell ? findSpell(scenario.spell) : null,
    equipment,
    buffs: { ...scenario.buffs, potions },
  });

  const result = calculatePlayerVsNpc(monster, player);
  // Dezelfde velden als de worker van de wiki-calculator (src/worker/worker.ts upstream).
  const calc = new PlayerVsNPCCalc(player, monster, { loadoutName: 'test' });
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
