import { describe, expect, it } from 'vitest';
import { diffDataset } from './diff';

describe('diffDataset', () => {
  it('geeft nieuwe en verdwenen records, inclusief versie', () => {
    const previous = [
      { id: 1, name: 'Rune crossbow', version: '' },
      { id: 2, name: 'Zebak', version: 'Normal' },
    ];
    const next = [
      { id: 1, name: 'Rune crossbow', version: '' },
      { id: 3, name: 'Akkha', version: 'Phase 1' },
    ];
    expect(diffDataset(previous, next)).toEqual({
      added: ['Akkha (Phase 1)'],
      removed: ['Zebak (Normal)'],
    });
  });
});
