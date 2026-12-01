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

describe('ranglijst voor melee en magic', async () => {
  const { rankCombos } = await import('../../src/engine');
  const { SCENARIOS } = await import('./scenarios');
  const { spells } = await import('./build');
  const scenario = SCENARIOS.find((s) => s.name.startsWith('Abyssal whip'))!;
  const base = buildPlayer(scenario);
  const encounter = buildEncounter(scenario);

  // Rekent alle melee-wapens door: op een drukke machine duurt dat langer dan de standaard 5 s.
  it('melee: per wapen de beste stijl, gesorteerd op DPS', { timeout: 20_000 }, () => {
    const rows = rankCombos(base, encounter, equipment, { style: 'melee' });
    expect(rows.length).toBeGreaterThan(100);
    expect(rows[0]!.result.dps).toBeGreaterThanOrEqual(rows[1]!.result.dps);
    const whip = rows.find((r) => r.weapon.name === 'Abyssal whip')!;
    expect(['stab', 'slash', 'crush']).toContain(whip.style.type);
  });

  it('magic: powered staves altijd, gewone staves alleen met een gekozen spell', () => {
    const without = rankCombos(base, encounter, equipment, { style: 'magic' });
    expect(without.some((r) => r.weapon.name === 'Sanguinesti staff')).toBe(true);
    expect(without.some((r) => r.style.stance === 'Autocast')).toBe(false);
    const withSpell = rankCombos(
      { ...base, spell: spells.find((s) => s.name === 'Fire Surge')! },
      encounter,
      equipment,
      {
        style: 'magic',
      },
    );
    expect(withSpell.some((r) => r.style.stance === 'Autocast')).toBe(true);
  });
});
