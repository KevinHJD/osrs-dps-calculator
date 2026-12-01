import { describe, expect, it } from 'vitest';
import { combinedRequirements, missingRequirements, optimizeGear } from '../../src/engine';
import { readGameData } from '../helpers/gameData';
import { buildEncounter, buildPlayer, equipment } from './build';
import { SCENARIOS, WEBSITE_ANCHORS } from './scenarios';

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
    const buckler = bank(['Twisted buckler']).find((item) => item.slot === 'shield')!;
    const withShield = { ...base, equipment: { ...base.equipment, shield: buckler } };
    const twoHanded = optimizeGear(
      withShield,
      encounter,
      bank(['Toxic blowpipe', 'Dragon dart', 'Twisted buckler']),
      'ranged',
    );
    expect(twoHanded.player.equipment.weapon?.name).toBe('Toxic blowpipe');
    expect(twoHanded.player.equipment.weapon?.isTwoHanded).toBe(true);
    expect(twoHanded.player.equipment.shield).toBeNull();
    expect(twoHanded.changes).toContainEqual({ slot: 'shield', from: buckler, to: null });
  });
});

describe('best in slot voor je levels (alle items die je kunt dragen)', () => {
  it(
    'kiest alleen items die je kunt dragen en geeft minstens zoveel DPS',
    { timeout: 60_000 },
    () => {
      const game = readGameData();
      const scenario = SCENARIOS.find((s) => s.name.startsWith('Abyssal whip (Lash)'))!;
      const base = buildPlayer(scenario);
      const levels = { atk: 70, str: 70, def: 70, ranged: 70, magic: 70, hp: 70, prayer: 70 };
      const player = { ...base, skills: { ...base.skills, ...levels } };
      const wearable = (id: number) =>
        missingRequirements(combinedRequirements([id], game.requirements), player.skills, {})
          .length === 0;
      const items = game.equipment.filter(
        (item) => !game.restricted[String(item.id)] && wearable(item.id),
      );

      const result = optimizeGear(player, buildEncounter(scenario), items, 'melee');

      expect(result.dps).toBeGreaterThan(result.baseDps);
      for (const item of Object.values(result.player.equipment)) {
        if (!item) continue;
        expect(wearable(item.id), item.name).toBe(true);
        expect(game.restricted[String(item.id)], item.name).toBeUndefined();
      }
    },
  );
});

describe('beste setup als je huidige wapen niet in de lijst staat', () => {
  it('loopt niet vast en kiest een wapen uit je bank', () => {
    const scenario = SCENARIOS.find((s) => s.name.startsWith('Toxic blowpipe + Dragon dart'))!;
    const base = buildPlayer(scenario); // ranged-stijl met een blowpipe
    const items = bank(['Magic shortbow', 'Rune arrow', 'Dragon longsword', "Black d'hide body"]);

    const result = optimizeGear(base, buildEncounter(scenario), items, 'ranged');

    expect(result.player.equipment.weapon?.name).toBe('Magic shortbow');
    expect(result.dps).toBeGreaterThan(0);
  });
});
