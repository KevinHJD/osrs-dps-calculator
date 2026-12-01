import { expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type { equipmentPieceSchema, monsterSchema, spellSchema } from '../../src/data/schema';
import type { EquipmentPiece, Monster, Spell } from '../../src/engine/types';

// Deze controle gebeurt door de typecheck: wijkt een schema af van het engine-type, dan faalt
// `npm run typecheck`.
it('de zod-schema’s leveren exact de engine-typen op', () => {
  expectTypeOf<z.infer<typeof equipmentPieceSchema>>().toEqualTypeOf<EquipmentPiece>();
  expectTypeOf<z.infer<typeof monsterSchema>>().toEqualTypeOf<Monster>();
  expectTypeOf<z.infer<typeof spellSchema>>().toEqualTypeOf<Spell>();
});
