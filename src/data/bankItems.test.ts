import { describe, expect, it } from 'vitest';
import { parseBankItems } from './bankItems';

describe('bank met aantallen', () => {
  it('leest de export van RuneLite Bank Memory', () => {
    const { items, skipped } = parseBankItems(
      [
        'Item id\tItem name\tItem quantity',
        '207\tGrimy ranarr weed\t1500',
        '231\tSnape grass\t320',
        '995\tCoins\t2,500,000',
      ].join('\n'),
    );
    expect(items).toEqual({ 'Grimy ranarr weed': 1500, 'Snape grass': 320, Coins: 2500000 });
    expect(skipped).toEqual([]);
  });

  it('leest een lijst met aantallen in verschillende schrijfwijzen', () => {
    const { items, skipped } = parseBankItems(
      '250 x Grimy guam leaf\nSnape grass x 120\nEye of newt: 300\n3rd age amulet x 1\nVial of water\t40\nZomaar tekst',
    );
    expect(items).toEqual({
      'Grimy guam leaf': 250,
      'Snape grass': 120,
      'Eye of newt': 300,
      '3rd age amulet': 1,
      'Vial of water': 40,
    });
    expect(skipped).toEqual(['Zomaar tekst']);
  });
});
