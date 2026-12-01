// Overgenomen uit weirdgloop/osrs-dps-calc@69eb3b4 (GPL-3.0): src/tests/calc/DefenceRolls.test.ts
// Niet met de hand wijzigen: werk bij met `npm run vendor-engine`.
import { expect, test } from 'vitest';
import {
  calculatePlayerVsNpc, findResult, getTestMonster, getTestPlayer,
} from '../utils/TestUtils';
import { DetailKey } from '../../lib/CalcDetails';

test('Abyssal demon', () => {
  const monster = getTestMonster('Abyssal demon', 'Standard');
  const player = getTestPlayer(monster);
  const { npcDefRoll, details } = calculatePlayerVsNpc(monster, player);

  expect(npcDefRoll).toBe(12096);
  expect(findResult(details, DetailKey.NPC_DEFENCE_ROLL_LEVEL)).toBe(135);
  expect(findResult(details, DetailKey.NPC_DEFENCE_ROLL_EFFECTIVE_LEVEL)).toBe(144);
  expect(findResult(details, DetailKey.NPC_DEFENCE_ROLL_BASE)).toBe(12096);
  expect(findResult(details, DetailKey.NPC_DEFENCE_ROLL_FINAL)).toBe(12096);
  expect(findResult(details, DetailKey.NPC_DEFENCE_ROLL_TOA)).toBeUndefined();
});
