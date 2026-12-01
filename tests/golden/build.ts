import { readFileSync } from 'node:fs';
import { combatStylesFor, createDefaultPlayer, createEncounter } from '../../src/engine';
import type {
  Encounter,
  EquipmentPiece,
  EquipmentSlot,
  Monster,
  Player,
  Spell,
} from '../../src/engine';
import type { GoldenScenario, Ref } from './scenarios';

/* Bouwt onze Player en Encounter uit een scenario, via de publieke API van de rekenkern. */

const read = <T>(file: string): T =>
  JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8')) as T;

export const equipment = read<EquipmentPiece[]>('equipment.json');
export const monsters = read<Monster[]>('monsters.json');
export const spells = read<Spell[]>('spells.json');

export const splitRef = (ref: Ref): [string, string] =>
  typeof ref === 'string' ? [ref, ''] : [ref[0], ref[1]];

export function findItem(ref: Ref): EquipmentPiece {
  const [name, version] = splitRef(ref);
  const item = equipment.find((i) => i.name === name && i.version === version);
  if (!item) throw new Error(`Item niet gevonden: ${name} (${version || 'geen versie'})`);
  return item;
}

export function findMonster(ref: Ref): Monster {
  const [name, version] = splitRef(ref);
  const monster = monsters.find((m) => m.name === name && m.version === version);
  if (!monster) throw new Error(`Monster niet gevonden: ${name} (${version || 'geen versie'})`);
  return monster;
}

export function buildPlayer(scenario: GoldenScenario): Player {
  const player = createDefaultPlayer();
  player.skills = { ...player.skills, ...scenario.skills };
  for (const [slot, ref] of Object.entries(scenario.equipment)) {
    player.equipment[slot as EquipmentSlot] = findItem(ref);
  }
  player.blowpipeDartId = scenario.dart ? findItem(scenario.dart).id : null;
  player.prayers = [...(scenario.prayers ?? [])];
  player.potions = [...(scenario.potions ?? [])];
  player.buffs = { ...player.buffs, ...scenario.buffs };
  const style = combatStylesFor(player.equipment.weapon).find(
    (s) => s.stance === scenario.stance && (!scenario.styleName || s.name === scenario.styleName),
  );
  if (!style) throw new Error(`Stijl ${scenario.stance} bestaat niet bij ${scenario.name}`);
  player.style = style;
  player.spell = scenario.spell ? (spells.find((s) => s.name === scenario.spell) ?? null) : null;
  if (scenario.spell && !player.spell) throw new Error(`Spell ${scenario.spell} niet gevonden`);
  return player;
}

export function buildEncounter(scenario: GoldenScenario): Encounter {
  const encounter = createEncounter(findMonster(scenario.monster));
  return {
    ...encounter,
    partySize: scenario.partySize ?? 1,
    toa: scenario.toa ?? encounter.toa,
    phase: scenario.phase ?? null,
  };
}
