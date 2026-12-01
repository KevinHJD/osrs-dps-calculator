import { skillMethodsFileSchema, type SkillMethodsFile, type TrainingMethod } from '../schema';
import type { SkillId } from '../skills';
import agility from './agility.json';
import attack from './attack.json';
import construction from './construction.json';
import cooking from './cooking.json';
import crafting from './crafting.json';
import defence from './defence.json';
import farming from './farming.json';
import firemaking from './firemaking.json';
import fishing from './fishing.json';
import fletching from './fletching.json';
import herblore from './herblore.json';
import hitpoints from './hitpoints.json';
import hunter from './hunter.json';
import magic from './magic.json';
import mining from './mining.json';
import prayer from './prayer.json';
import ranged from './ranged.json';
import runecraft from './runecraft.json';
import sailing from './sailing.json';
import slayer from './slayer.json';
import smithing from './smithing.json';
import strength from './strength.json';
import thieving from './thieving.json';
import woodcutting from './woodcutting.json';

/*
 * Trainingsmethodes per skill, samengesteld uit de trainingsgidsen en de Ironman Guide van de OSRS
 * Wiki (december 2026), één JSON-bestand per skill. Zie docs/trainingsplanner.md voor de velden en
 * docs/trainingsplanner-onderzoek.md voor de bronnen en onzekerheden.
 */

const FILES: Record<SkillId, unknown> = {
  agility,
  attack,
  construction,
  cooking,
  crafting,
  defence,
  farming,
  firemaking,
  fishing,
  fletching,
  herblore,
  hitpoints,
  hunter,
  magic,
  mining,
  prayer,
  ranged,
  runecraft,
  sailing,
  slayer,
  smithing,
  strength,
  thieving,
  woodcutting,
};

export const SKILL_METHODS: ReadonlyMap<SkillId, SkillMethodsFile> = new Map(
  (Object.entries(FILES) as [SkillId, unknown][]).map(([skill, json]) => {
    const parsed = skillMethodsFileSchema.safeParse(json);
    if (!parsed.success) throw new Error(`methods/${skill}.json: ${parsed.error.message}`);
    if (parsed.data.skill !== skill) throw new Error(`methods/${skill}.json: verkeerde skill`);
    return [skill, parsed.data] as const;
  }),
);

export const ALL_METHODS: readonly TrainingMethod[] = [...SKILL_METHODS.values()].flatMap(
  (file) => file.methods,
);
