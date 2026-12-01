import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { decodeSetup, encodeSetup, setupLink } from './deeplink';
import { createDefaultSetup } from './setup';

const data = readGameData();

describe('deeplinks', () => {
  it('zet een instelling om naar een link en weer terug', () => {
    const setup = { ...createDefaultSetup(data), monster: { name: 'Zebak', version: 'Normal' } };
    const link = setupLink(setup, {
      origin: 'https://kevinhjd.github.io',
      pathname: '/osrs-dps-calculator/',
    });
    expect(link).toMatch(/^https:\/\/kevinhjd\.github\.io\/osrs-dps-calculator\/#s=/);
    expect(link.length).toBeLessThan(1200);
    expect(decodeSetup(`#s=${encodeSetup(setup)}`)).toEqual(setup);
  });

  it('negeert een kapotte of lege link', () => {
    expect(decodeSetup('#s=onzin')).toBeNull();
    expect(decodeSetup('')).toBeNull();
  });
});
