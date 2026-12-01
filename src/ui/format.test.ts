import { describe, expect, it } from 'vitest';
import { formatDate, formatDps, formatInteger, formatPercent } from './format';

describe('Nederlandse getalnotatie', () => {
  it('toont DPS met drie decimalen en een komma', () => {
    expect(formatDps(4.0929)).toBe('4,093');
    expect(formatDps(3.771)).toBe('3,771');
  });

  it('toont accuracy als percentage met twee decimalen', () => {
    expect(formatPercent(0.97181)).toBe('97,18%');
    expect(formatPercent(0.9496)).toBe('94,96%');
  });

  it('gebruikt een punt voor duizendtallen', () => {
    expect(formatInteger(5100)).toBe('5.100');
    expect(formatInteger(2927)).toBe('2.927');
  });

  it('toont de datum voluit in het Nederlands', () => {
    expect(formatDate('2026-12-01T11:14:57Z')).toBe('1 december 2026');
    // Net na middernacht in Nederland, nog 30 november in UTC.
    expect(formatDate('2026-11-30T23:30:00Z')).toBe('1 december 2026');
  });
});
