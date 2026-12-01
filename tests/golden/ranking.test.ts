import { describe, expect, it } from 'vitest';
import { rankRangedCombos } from '../../src/engine';
import { buildEncounter, buildPlayer, equipment } from './build';
import { WEBSITE_ANCHORS } from './scenarios';

describe('ranglijst van ranged wapen- en ammo-combinaties', () => {
  const anchor = WEBSITE_ANCHORS[0]!;
  const player = buildPlayer(anchor);
  const rows = rankRangedCombos(player, buildEncounter(anchor), equipment);

  it('is gesorteerd van hoge naar lage DPS', () => {
    expect(rows.length).toBeGreaterThan(100);
    for (let i = 1; i < rows.length; i++) {
      expect(rows[i - 1]!.result.dps).toBeGreaterThanOrEqual(rows[i]!.result.dps);
    }
  });

  it('bevat de huidige combinatie met dezelfde DPS als de losse berekening', () => {
    const row = rows.find(
      (r) => r.weapon.name === 'Rune crossbow' && r.ammo?.name === 'Ruby bolts (e)',
    );
    expect(row?.result.dps).toBeCloseTo(4.2095, 3);
  });

  it('combineert blowpipes met darts en wapens zonder ammo met null', () => {
    const blowpipe = rows.find(
      (r) => r.weapon.name === 'Rosewood blowpipe' && r.ammo?.name === 'Adamant dart',
    );
    expect(blowpipe?.result.maxHit).toBe(10);
    expect(rows.some((r) => r.weapon.category === 'Thrown' && r.ammo === null)).toBe(true);
  });
});
