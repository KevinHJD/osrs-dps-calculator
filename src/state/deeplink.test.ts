import { compressToEncodedURIComponent } from 'lz-string';
import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { calculate } from '../engine';
import { decodeSetup, encodeSetup, setupLink } from './deeplink';
import {
  createDefaultSetup,
  resolveEncounter,
  resolveMonster,
  resolvePlayer,
  type Setup,
} from './setup';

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

  const link = (body: unknown) => `#s=${compressToEncodedURIComponent(JSON.stringify(body))}`;

  it('vult een link met ontbrekende velden aan', () => {
    const setup = decodeSetup(
      link({
        v: 3,
        setup: { monster: { name: 'Vorkath', version: '' }, skills: {}, equipment: {} },
      }),
    );
    expect(setup).toMatchObject({
      monster: { name: 'Vorkath', version: '' },
      toa: { raidLevel: 150, pathLevel: 0 },
      otherLevels: {},
      buffs: { kandarinDiary: true },
    });
    expect(
      calculate(resolvePlayer(setup!, data), resolveEncounter(setup!, data)).dps,
    ).toBeGreaterThan(0);
  });

  it('neemt het id van het monster mee: de ranged Metzli blijft de ranged Metzli', () => {
    const setup: Setup = {
      ...createDefaultSetup(data),
      monster: { name: 'Metzli, Teokan of Ranul', version: '', id: 14313 },
    };
    const shared = decodeSetup(`#s=${encodeSetup(setup)}`);
    expect(shared).toStrictEqual(setup);
    expect(resolveMonster(shared!, data)).toMatchObject({ id: 14313, style: ['Ranged'] });
  });

  it('een oudere link zonder id opent de eerste met die versie', () => {
    const monster = { name: 'Metzli, Teokan of Ranul', version: '' };
    const setup = decodeSetup(link({ v: 3, setup: { ...createDefaultSetup(data), monster } }));
    expect(setup?.monster).toStrictEqual(monster);
    expect(resolveMonster(setup!, data)).toMatchObject({ id: 14318, style: ['Magic'] });
  });

  it('laat een onbekende potion of prayer uit een link weg', () => {
    const setup = { ...createDefaultSetup(data), potion: 'divine_ranging', prayer: 'rigour_v2' };
    expect(decodeSetup(link({ v: 3, setup }))).toMatchObject({ potion: null, prayer: null });
  });

  it('negeert een link zonder bruikbare uitrusting of levels', () => {
    const setup = createDefaultSetup(data);
    expect(decodeSetup(link({ v: 3, setup: { ...setup, equipment: null } }))).toBeNull();
    expect(decodeSetup(link({ v: 3, setup: { ...setup, skills: null } }))).toBeNull();
    expect(decodeSetup(link({ v: 3 }))).toBeNull();
    expect(decodeSetup(link(null))).toBeNull();
  });
});
