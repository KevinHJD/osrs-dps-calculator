import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { combinedRequirements, type EquipmentSlot } from '../engine';
import { findItemByName } from '../state/setup';
import { PRESET_GROUPS } from './presets';

const data = readGameData();

describe('standaard-sets', () => {
  const all = PRESET_GROUPS.flatMap((group) => group.presets);

  it('heeft een unieke naam per set', () => {
    expect(new Set(all.map((preset) => preset.label)).size).toBe(all.length);
  });

  it.each(all.map((preset) => [preset.label, preset] as const))(
    '%s: elk stuk bestaat, past in zijn slot en hoort bij de gewone game',
    (_, preset) => {
      for (const [slot, name] of Object.entries(preset.items)) {
        const item = findItemByName(data, name, slot as EquipmentSlot);
        expect(item, `${name} (${slot})`).not.toBeNull();
        expect(data.restricted[String(item!.id)], name).toBeUndefined();
      }
    },
  );

  it('kent de level-eisen van een set, ook als de wiki-data er per stuk een mist', () => {
    const eisen = (label: string) => {
      const preset = all.find((p) => p.label === label)!;
      const ids = Object.entries(preset.items).map(
        ([slot, name]) => findItemByName(data, name, slot as EquipmentSlot)?.id,
      );
      return combinedRequirements(ids, data.requirements);
    };
    expect(eisen('Hueycoatl hide')).toEqual([
      { skill: 'ranged', level: 70 },
      { skill: 'def', level: 40 },
    ]);
    expect(eisen("Ahrim's")).toEqual([
      { skill: 'magic', level: 70 },
      { skill: 'def', level: 70 },
    ]);
    expect(eisen('Mixed hide')).toEqual([
      { skill: 'ranged', level: 60 },
      { skill: 'def', level: 50 },
    ]);
  });
});
