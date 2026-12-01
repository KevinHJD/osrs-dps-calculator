import { describe, expect, it } from 'vitest';
import { rankCombos, rankRangedCombos } from '../../src/engine';
import { defaultSpells } from '../../src/engine/ranking';
import { buildEncounter, buildPlayer, equipment } from './build';
import { SCENARIOS, WEBSITE_ANCHORS } from './scenarios';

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

  it('melee: per wapen de beste stijl, gesorteerd op DPS', () => {
    const rows = rankCombos(base, encounter, equipment, { style: 'melee' });
    expect(rows.length).toBeGreaterThan(100);
    expect(rows[0]!.result.dps).toBeGreaterThanOrEqual(rows[1]!.result.dps);
    const whip = rows.find((r) => r.weapon.name === 'Abyssal whip')!;
    expect(['stab', 'slash', 'crush']).toContain(whip.style.type);
  });

  it('magic: powered staves altijd, gewone staves zonder gekozen spell met de sterkste standaard-spells', () => {
    const without = rankCombos(base, encounter, equipment, { style: 'magic' });
    expect(without.some((r) => r.weapon.name === 'Sanguinesti staff')).toBe(true);
    const autocast = without.filter((r) => r.style.stance === 'Autocast');
    expect(autocast.length).toBeGreaterThan(0);
    // Met 99 Magic: per element de surge-spell.
    const defaults = defaultSpells(base.skills.magic).map((s) => s.name);
    expect(defaults).toEqual(['Wind Surge', 'Water Surge', 'Earth Surge', 'Fire Surge']);
    for (const row of autocast) expect(defaults).toContain(row.spell?.name);
    // Powered staves hebben een ingebouwde spell, dus geen gekozen spell in de regel.
    expect(without.find((r) => r.weapon.name === 'Sanguinesti staff')!.spell).toBeNull();
  });

  it('magic: met een gekozen spell rekent autocast alleen met die spell', () => {
    const fireSurge = spells.find((s) => s.name === 'Fire Surge')!;
    const withSpell = rankCombos({ ...base, spell: fireSurge }, encounter, equipment, {
      style: 'magic',
    });
    const autocast = withSpell.filter((r) => r.style.stance === 'Autocast');
    expect(autocast.length).toBeGreaterThan(0);
    for (const row of autocast) expect(row.spell?.name).toBe('Fire Surge');
  });

  it('magic: standaard-spells passen bij het Magic-level', () => {
    expect(defaultSpells(1).map((s) => s.name)).toEqual(['Wind Strike']);
    expect(defaultSpells(60).map((s) => s.name)).toEqual([
      'Wind Blast',
      'Water Blast',
      'Earth Blast',
      'Fire Blast',
    ]);
    // Op 90: Fire Surge nog niet, dus Fire Wave.
    expect(defaultSpells(90).map((s) => s.name)).toEqual([
      'Wind Surge',
      'Water Surge',
      'Earth Surge',
      'Fire Wave',
    ]);
  });

  it('magic: zonder zwakte bij gelijke DPS de goedkoopste spell (wind)', () => {
    const rows = rankCombos(base, encounter, equipment, { style: 'magic' });
    const staff = rows.find((r) => r.weapon.name === 'Mystic air staff')!;
    expect(staff.spell?.name).toBe('Wind Surge');
  });

  it('magic: tegen een monster dat zwak is tegen vuur wint fire', () => {
    const vorkath = SCENARIOS.find((s) => s.name.includes('Vorkath'))!;
    const rows = rankCombos(base, buildEncounter(vorkath), equipment, { style: 'magic' });
    const staff = rows.find((r) => r.weapon.name === 'Mystic air staff')!;
    expect(staff.spell?.name).toBe('Fire Surge');
  });
});

describe('gelijke DPS', () => {
  it('zet het gewone item vóór een variant met dezelfde stats (dragon vs dragon fire arrows)', () => {
    const scenario = SCENARIOS.find((s) => s.name.startsWith('Twisted bow, max ranged, Vorkath'))!;
    const rows = rankCombos(buildPlayer(scenario), buildEncounter(scenario), equipment, {
      style: 'ranged',
    });
    const index = (ammo: string) =>
      rows.findIndex((row) => row.weapon.name === 'Twisted bow' && row.ammo?.name === ammo);
    const dragon = index('Dragon arrow');
    const fire = index('Dragon fire arrow');
    expect(dragon).toBeGreaterThanOrEqual(0);
    expect(fire).toBeGreaterThanOrEqual(0);
    expect(rows[dragon]!.result.dps).toBeCloseTo(rows[fire]!.result.dps, 12);
    expect(dragon).toBeLessThan(fire);
  });
});
