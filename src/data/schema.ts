import { z } from 'zod';
import {
  ELEMENTS,
  EQUIPMENT_SLOTS,
  MONSTER_ATTRIBUTES,
  SPELLBOOKS,
  WEAPON_CATEGORIES,
} from '../engine/types';

/*
 * Zod-schema's voor de data in public/data/. Ze worden gebruikt door `npm run sync-data`
 * (validatie vóór het opslaan) en door de tests. tests/data/schema-types.test.ts bewaakt dat
 * de uitkomst van elk schema exact overeenkomt met de typen in src/engine/types.
 */

const styleBonusesSchema = z.object({
  stab: z.number(),
  slash: z.number(),
  crush: z.number(),
  magic: z.number(),
  ranged: z.number(),
});

export const equipmentPieceSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  version: z.string(),
  slot: z.enum(EQUIPMENT_SLOTS),
  image: z.string(),
  speed: z.number().int(),
  category: z.union([z.enum(WEAPON_CATEGORIES), z.literal('')]),
  isTwoHanded: z.boolean(),
  weight: z.number(),
  offensive: styleBonusesSchema,
  defensive: styleBonusesSchema,
  bonuses: z.object({
    str: z.number(),
    ranged_str: z.number(),
    magic_str: z.number(),
    prayer: z.number(),
  }),
});

export const monsterSchema = z.object({
  id: z.number().int(),
  name: z.string().min(1),
  version: z.string(),
  image: z.string(),
  level: z.number(),
  size: z.number(),
  speed: z.number(),
  style: z.array(z.string()).nullable(),
  max_hit: z.string(),
  skills: z.object({
    atk: z.number(),
    def: z.number(),
    hp: z.number(),
    magic: z.number(),
    ranged: z.number(),
    str: z.number(),
  }),
  offensive: z.object({
    atk: z.number(),
    str: z.number(),
    magic: z.number(),
    magic_str: z.number(),
    ranged: z.number(),
    ranged_str: z.number(),
  }),
  defensive: z.object({
    stab: z.number(),
    slash: z.number(),
    crush: z.number(),
    magic: z.number(),
    light: z.number(),
    standard: z.number(),
    heavy: z.number(),
    flat_armour: z.number(),
  }),
  attributes: z.array(z.enum(MONSTER_ATTRIBUTES)),
  is_slayer_monster: z.boolean(),
  weakness: z.object({ element: z.enum(ELEMENTS), severity: z.number() }).nullable(),
  immunities: z.object({ burn: z.string().nullable() }),
});

export const spellSchema = z.object({
  name: z.string().min(1),
  image: z.string(),
  max_hit: z.number(),
  spellbook: z.enum(SPELLBOOKS),
  element: z.enum(ELEMENTS).nullable(),
});

export const equipmentFileSchema = z.array(equipmentPieceSchema);
export const monstersFileSchema = z.array(monsterSchema);
export const spellsFileSchema = z.array(spellSchema);
/** Koppeling van het id van een variant (als tekst) naar het id van het basisitem. */
export const aliasesFileSchema = z.record(z.string().regex(/^\d+$/), z.number().int());

const fileInfoSchema = z.object({
  bytes: z.number().int().nonnegative(),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});

/** Inhoud van public/data/meta.json. */
export const dataMetaSchema = z.object({
  syncedAt: z.iso.datetime(),
  upstream: z.object({
    repository: z.string(),
    ref: z.string(),
    commit: z.string().nullable(),
  }),
  counts: z.object({
    equipment: z.number().int(),
    monsters: z.number().int(),
    spells: z.number().int(),
    aliases: z.number().int(),
  }),
  files: z.record(z.string(), fileInfoSchema),
});
export type DataMeta = z.infer<typeof dataMetaSchema>;

/** Inhoud van public/data/requirements.json: per item-id de eisen als [skill, level]. */
export const requirementsFileSchema = z.object({
  bron: z.object({
    repository: z.string(),
    commit: z.string().nullable(),
    syncedAt: z.iso.datetime(),
  }),
  items: z.record(
    z.string().regex(/^\d+$/),
    z.array(z.tuple([z.string().min(1), z.number().int().min(2).max(120)])),
  ),
  /** Items die je alleen in een minigame of spelmodus kunt gebruiken, met de naam daarvan. */
  restricted: z.record(z.string().regex(/^\d+$/), z.string()),
});
export type RequirementsFile = z.infer<typeof requirementsFileSchema>;
