import { describe, expect, it } from 'vitest';
import {
  dartFitsBlowpipe,
  fittingDartId,
  rankCombos,
  upgradeAdvice,
  type EquipmentPiece,
} from '../../src/engine';
import { buildEncounter, buildPlayer, equipment } from './build';
import { WEBSITE_ANCHORS } from './scenarios';

const item = (name: string, version: string): EquipmentPiece => {
  const found = equipment.find((i) => i.name === name && i.version === version);
  if (!found) throw new Error(`${name} (${version}) bestaat niet`);
  return found;
};
const dart = (tier: string) => item(`${tier} dart`, 'Unpoisoned');
const blowpipe = (name: string) => item(name, 'Charged');

/** Bron: OSRS Wiki, "Blowpipe" (tabel Ammo) en de itempagina's. */
describe('darts in blowpipes', () => {
  it.each([
    ['Camphor blowpipe', 'Mithril', 'Adamant'],
    ['Ironwood blowpipe', 'Adamant', 'Rune'],
    ['Rosewood blowpipe', 'Rune', 'Amethyst'],
  ])('%s: tot en met %s darts, geen %s darts', (name, max, tooStrong) => {
    expect(dartFitsBlowpipe(blowpipe(name), dart('Bronze'))).toBe(true);
    expect(dartFitsBlowpipe(blowpipe(name), dart(max))).toBe(true);
    expect(dartFitsBlowpipe(blowpipe(name), dart(tooStrong))).toBe(false);
    expect(dartFitsBlowpipe(blowpipe(name), dart('Dragon'))).toBe(false);
  });

  it('de toxic blowpipe (ook de blazing-variant) kan alle darts aan', () => {
    for (const name of ['Toxic blowpipe', 'Blazing blowpipe']) {
      expect(dartFitsBlowpipe(blowpipe(name), dart('Dragon'))).toBe(true);
    }
  });

  it('rekent met de sterkste dart die past als de gekozen dart niet past', () => {
    const rosewood = blowpipe('Rosewood blowpipe');
    expect(fittingDartId(rosewood, dart('Dragon').id, equipment)).toBe(dart('Rune').id);
    expect(fittingDartId(rosewood, dart('Adamant').id, equipment)).toBe(dart('Adamant').id);
    expect(fittingDartId(blowpipe('Camphor blowpipe'), dart('Rune').id, equipment)).toBe(
      dart('Mithril').id,
    );
    expect(fittingDartId(blowpipe('Toxic blowpipe'), dart('Dragon').id, equipment)).toBe(
      dart('Dragon').id,
    );
  });

  it('de ranglijst zet alleen darts in een blowpipe die erin passen', () => {
    const anchor = WEBSITE_ANCHORS[0]!;
    const rows = rankCombos(buildPlayer(anchor), buildEncounter(anchor), equipment, {
      style: 'ranged',
    });
    const dartsIn = (name: string) =>
      rows.filter((row) => row.weapon.name === name).map((row) => row.ammo?.name);
    expect(dartsIn('Rosewood blowpipe')).toContain('Rune dart');
    expect(dartsIn('Rosewood blowpipe')).not.toContain('Amethyst dart');
    expect(dartsIn('Rosewood blowpipe')).not.toContain('Dragon dart');
    expect(dartsIn('Ironwood blowpipe')).not.toContain('Rune dart');
    expect(dartsIn('Camphor blowpipe')).toContain('Mithril dart');
    expect(dartsIn('Camphor blowpipe')).not.toContain('Adamant dart');
    expect(dartsIn('Toxic blowpipe')).toContain('Dragon dart');
  });

  it('het upgrade-advies stelt voor een rosewood blowpipe hooguit rune darts voor', () => {
    const anchor = WEBSITE_ANCHORS.find((a) => a.name.startsWith('Rosewood blowpipe'))!;
    const player = { ...buildPlayer(anchor), blowpipeDartId: dart('Bronze').id };
    const advice = upgradeAdvice(player, buildEncounter(anchor), equipment);
    const options = advice.slots.find((entry) => entry.slot === 'ammo')?.options ?? [];
    expect(options[0]?.item.name).toBe('Rune dart');
    expect(options.map((option) => option.item.name)).not.toContain('Dragon dart');
    expect(options.map((option) => option.item.name)).not.toContain('Amethyst dart');
  });
});
