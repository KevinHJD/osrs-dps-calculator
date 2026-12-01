import { describe, expect, it } from 'vitest';
import { findUnknownKeys, normalizeEquipment, normalizeMonsters } from './normalize';

describe('normalizeEquipment', () => {
  it('zet een wapencategorie met afwijkende hoofdletters recht', () => {
    const { data, fixes } = normalizeEquipment([{ name: 'X', category: 'blunt', weight: 1 }]);
    expect(data).toEqual([{ name: 'X', category: 'Blunt', weight: 1 }]);
    expect(fixes).toEqual({ "wapencategorie 'blunt' → 'Blunt'": 1 });
  });

  it('laat onbekende categorieën staan, zodat de validatie ze meldt', () => {
    const { data } = normalizeEquipment([{ category: 'Laser', weight: 1 }]);
    expect(data).toEqual([{ category: 'Laser', weight: 1 }]);
  });

  it('vult een ontbrekend gewicht aan met 0', () => {
    const { data, fixes } = normalizeEquipment([{ name: 'Snail shell', category: '' }]);
    expect(data).toEqual([{ name: 'Snail shell', category: '', weight: 0 }]);
    expect(fixes).toEqual({ 'weight ontbreekt → standaardwaarde': 1 });
  });
});

describe('normalizeMonsters', () => {
  it('vult ontbrekende optionele velden aan en maakt max_hit tekst', () => {
    const { data } = normalizeMonsters([{ name: 'Y', max_hit: 12 }]);
    expect(data).toEqual([
      {
        name: 'Y',
        max_hit: '12',
        style: null,
        attributes: [],
        is_slayer_monster: false,
        weakness: null,
        immunities: { burn: null },
      },
    ]);
  });

  it("zet een zwakte 'none' om naar geen zwakte", () => {
    const monster = {
      max_hit: '1',
      style: null,
      attributes: [],
      is_slayer_monster: false,
      weakness: { element: 'none', severity: 0 },
      immunities: { burn: null },
    };
    const { data, fixes } = normalizeMonsters([monster]);
    expect(data).toEqual([{ ...monster, weakness: null }]);
    expect(fixes).toEqual({ "weakness 'none' → geen zwakte": 1 });
  });
});

describe('findUnknownKeys', () => {
  it('meldt velden die niet in het schema staan', () => {
    expect(
      findUnknownKeys(
        [
          { id: 1, nieuw: true },
          { id: 2, ander: 1 },
        ],
        ['id'],
      ),
    ).toEqual(['ander', 'nieuw']);
  });
});
