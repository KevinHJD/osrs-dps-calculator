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

  it('laat je RuneScape-naam weg; levels uit de hiscores gaan mee als ingevulde levels', () => {
    const setup = {
      ...createDefaultSetup(data),
      levelMode: 'hiscores' as const,
      username: 'Iemand',
      skills: { ...createDefaultSetup(data).skills, ranged: 87 },
    };
    const link = setupLink(setup, { origin: 'https://example.org', pathname: '/' });
    const shared = decodeSetup(link.slice(link.indexOf('#')));
    expect(shared?.username).toBe('');
    expect(shared?.levelMode).toBe('manual');
    expect(shared?.skills.ranged).toBe(87);
  });

  it('negeert een kapotte of lege link', () => {
    expect(decodeSetup('#s=onzin')).toBeNull();
    expect(decodeSetup('')).toBeNull();
  });
});
