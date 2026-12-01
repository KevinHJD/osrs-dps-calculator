import { describe, expect, it } from 'vitest';
import { xpPerHour, type CombatStyle, type Stance } from '../engine';
import { xpLabel, xpSummary } from './xp';

const style = (type: CombatStyle['type'], stance: Stance): CombatStyle => ({
  name: stance,
  type,
  stance,
});

describe('XP per uur in de app', () => {
  it('telt bij longrange Ranged en Defence samen, met Hitpoints apart', () => {
    // DPS 4: 4 × 3.600 = 14.400 schade per uur; longrange 2 Ranged + 2 Defence per schadepunt.
    const summary = xpSummary(xpPerHour(4, style('ranged', 'Longrange')));
    expect(summary.skills).toEqual(['ranged', 'def']);
    expect(summary.total).toBeCloseTo(57_600);
    expect(summary.hp).toBeCloseTo(19_200);
    expect(xpLabel(summary.skills)).toBe('Ranged- en Defence-XP per uur');
  });

  it('noemt één skill bij een gewone stijl', () => {
    const summary = xpSummary(xpPerHour(4, style('ranged', 'Rapid')));
    expect(summary.skills).toEqual(['ranged']);
    expect(summary.total).toBeCloseTo(57_600);
    expect(xpLabel(summary.skills)).toBe('Ranged-XP per uur');
  });

  it('noemt alle drie de skills bij controlled, in de volgorde van de game', () => {
    const summary = xpSummary(xpPerHour(3, style('slash', 'Controlled')));
    expect(summary.skills).toEqual(['atk', 'str', 'def']);
    expect(summary.total).toBeCloseTo(3 * 3600 * 4);
    expect(xpLabel(summary.skills)).toBe('Attack-, Strength- en Defence-XP per uur');
  });

  it('zet Defence achteraan, ook als die eerder in de uitkomst staat', () => {
    const summary = xpSummary({ def: 10, hp: 5, magic: 20 });
    expect(summary).toEqual({ skills: ['magic', 'def'], total: 30, hp: 5 });
    expect(xpLabel(summary.skills)).toBe('Magic- en Defence-XP per uur');
  });

  it('geeft 0 zonder XP (bijv. een stijl zonder aanvalstype)', () => {
    expect(xpSummary({})).toEqual({ skills: [], total: 0, hp: 0 });
    expect(xpLabel([])).toBe('XP per uur');
  });
});
