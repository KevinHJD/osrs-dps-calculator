import { describe, expect, it } from 'vitest';
import { optimizeGear } from '../../src/engine';
import { buildEncounter, buildPlayer, equipment } from './build';
import { WEBSITE_ANCHORS } from './scenarios';

const bank = (names: string[]) => equipment.filter((item) => names.includes(item.name));

describe('beste setup uit je bank', () => {
  const anchor = WEBSITE_ANCHORS[0]!; // 66 Ranged, Rune crossbow + Ruby bolts (e), Gemstone Crab
  const base = buildPlayer(anchor);
  const encounter = buildEncounter(anchor);
  const items = bank([
    'Rune crossbow',
    'Adamant crossbow',
    'Ruby bolts (e)',
    'Runite bolts',
    'Coif',
    'Archer helm',
    "Green d'hide body",
    "Black d'hide body",
    'Amulet of power',
    'Amulet of glory',
    'Magic shortbow (i)',
    'Rune arrow',
    'Twisted buckler',
  ]);

  const result = optimizeGear(base, encounter, items, 'ranged');

  it('vindt een setup met minstens zoveel DPS en kiest per slot het betere item', () => {
    expect(result.dps).toBeGreaterThan(result.baseDps);
    expect(result.player.equipment.head?.name).toBe('Archer helm');
    expect(result.player.equipment.body?.name).toBe("Black d'hide body");
    expect(result.player.equipment.neck?.name).toBe('Amulet of glory');
  });

  it('combineert een tweehandig wapen niet met een schild', () => {
    const weapon = result.player.equipment.weapon;
    if (weapon?.isTwoHanded) expect(result.player.equipment.shield).toBeNull();
    expect(result.changes.length).toBeGreaterThan(0);
  });
});
