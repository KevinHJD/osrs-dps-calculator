/*
 * De referentieroute van de wiki-calculator: speler en monster gebouwd met de testhulpmiddelen van
 * upstream (getTestPlayer, getTestMonster) en doorgerekend met de overgenomen rekenkern. Onze eigen
 * API (adapter, typen) moet exact hetzelfde uitrekenen.
 *
 * Let op: de data moet al geregistreerd zijn voordat dit bestand wordt geladen (TestUtils leest de
 * monsters bij het laden). In Vitest doet tests/setup/register-data.ts dat; in een script eerst
 * registerData() en daarna `await import(...)`.
 */
import Potion from '../../src/engine/wiki/enums/Potion';
import { Prayer } from '../../src/engine/wiki/enums/Prayer';
import { scaleMonster } from '../../src/engine/wiki/lib/MonsterScaling';
import PlayerVsNPCCalc from '../../src/engine/wiki/lib/PlayerVsNPCCalc';
import { createSkills } from '../../src/engine/wiki/shims/PlayerStore';
import { getCombatStylesForCategory, PotionMap } from '../../src/engine/wiki/shims/utils';
import {
  calculatePlayerVsNpc,
  findEquipment,
  findSpell,
  getTestMonster,
  getTestPlayer,
} from '../../src/engine/wiki/tests/utils/TestUtils';
import type { GoldenScenario, Ref } from './scenarios';

const split = (ref: Ref): [string, string] =>
  typeof ref === 'string' ? [ref, ''] : [ref[0], ref[1]];

/** Rekent een scenario door zoals de wiki-calculator het zelf doet. */
export function referenceCalc(scenario: GoldenScenario) {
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
  const calc = new PlayerVsNPCCalc(player, monster, { loadoutName: 'test' });
  return { monster, player, result, calc };
}
