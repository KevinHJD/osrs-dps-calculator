import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { calculate, combatStylesFor, createEncounter, type Monster, type Player } from '../engine';
import { createDefaultSetup, findItemByName, resolvePlayer } from '../state/setup';
import { attackStyleText, monsterVersions, versionOf } from './monsterVersions';

const data = readGameData();
const versions = (name: string) => monsterVersions(data.monstersByName.get(name) ?? []);
const labels = (name: string) => versions(name).map((version) => version.label);

describe('versies van een monster in de keuzelijst', () => {
  it('monsters met dezelfde naam en versie maar andere stats zijn elk een keuze', () => {
    expect(labels('Metzli, Teokan of Ranul')).toEqual(['Standaard (magic)', 'Standaard (ranged)']);
    expect(versions('Metzli, Teokan of Ranul').map((version) => version.value)).toEqual([
      '14318|',
      '14313|',
    ]);
    expect(labels("Outlaw (Mudfoot's Big Adventure)")).toEqual([
      'Before confrontation (ranged)',
      'Before confrontation (magic)',
      'Before confrontation (slash)',
      'During confrontation (ranged)',
      'During confrontation (magic)',
      'During confrontation (slash)',
    ]);
    expect(versions("Outlaw (Mudfoot's Big Adventure)")[2]?.monster).toMatchObject({
      id: 16842,
      level: 8,
    });
    expect(labels("Totem (Phosani's Nightmare)")).toEqual([
      'Standaard (zwakte fire 70%)',
      'Standaard (geen zwakte)',
    ]);
  });

  it('monsters met precies dezelfde stats zijn één keuze', () => {
    expect(versions('Fortress Guard')).toEqual([
      expect.objectContaining({ label: 'Standaard', ids: [4773, 4774, 4775, 4776, 4772] }),
    ]);
    expect(versions('Xamphur').map((version) => version.ids)).toEqual([[10954, 10953]]);
    expect(versions('Assassin (A Kingdom Divided)').map((version) => version.ids)).toEqual([
      [10940, 10941],
    ]);
  });

  it('Jhallan staat twee keer met hetzelfde id: alleen de eerste is te kiezen', () => {
    expect(versions('Jhallan').map((version) => version.monster.skills.hp)).toEqual([1500]);
  });

  it('gewone versies houden hun naam', () => {
    expect(labels('Zulrah')).toEqual(['Magma', 'Serpentine', 'Tanzanite']);
    expect(labels('Vorkath')).toEqual(['Dragon Slayer II', 'Post-quest']);
    expect(labels('Gemstone Crab')).toEqual(['Standaard']);
  });

  it('elk monster valt onder een versie, met een eigen label en waarde', () => {
    for (const [name, list] of data.monstersByName) {
      const options = monsterVersions(list);
      expect(new Set(options.map((version) => version.label)).size, name).toBe(options.length);
      expect(new Set(options.map((version) => version.value)).size, name).toBe(options.length);
      for (const monster of list) {
        expect(versionOf(options, monster), `${name} (${monster.id})`).toBeDefined();
      }
    }
  });

  it('een monster dat wegvalt, rekent precies als de versie waaronder het valt', () => {
    // Ook regels die de rekenkern per id heeft, zouden hier een verschil geven.
    const base = createDefaultSetup(data);
    const weapon = (name: string) => findItemByName(data, name, 'weapon')!;
    const melee = resolvePlayer(
      { ...base, equipment: { weapon: weapon('Abyssal whip').id } },
      data,
    );
    const trident = weapon('Trident of the Swamp');
    const magic: Player = {
      ...resolvePlayer({ ...base, equipment: { weapon: trident.id } }, data),
      style: combatStylesFor(trident)[0]!,
    };
    const players = [resolvePlayer(base, data), melee, magic];
    const outcome = (monster: Monster) =>
      players.map((player) => {
        const result = calculate(player, createEncounter(monster), {
          steps: false,
          killTime: false,
        });
        return [result.maxHit, result.accuracy, result.dps];
      });
    let compared = 0;
    for (const list of data.monstersByName.values()) {
      for (const version of monsterVersions(list)) {
        for (const monster of list) {
          if (monster.id === version.monster.id || !version.ids.includes(monster.id)) continue;
          if (monster.version !== version.monster.version) continue;
          expect(outcome(monster), `${monster.name} (${monster.id})`).toEqual(
            outcome(version.monster),
          );
          compared++;
        }
      }
    }
    // Fortress Guard vier keer, Xamphur en Assassin elk één keer.
    expect(compared).toBe(6);
    // Ranged, melee en magic doen alle drie echt schade.
    expect(magic.style.type).toBe('magic');
    for (const name of ['Fortress Guard', 'Xamphur', 'Assassin (A Kingdom Divided)']) {
      for (const [, , dps] of outcome(versions(name)[0]!.monster)) expect(dps).toBeGreaterThan(0);
    }
  });

  it('kiest per groep het eerste veld dat verschilt, en zo nodig het volgende', () => {
    const template = data.monstersByName.get('Gemstone Crab')![0]!;
    const make = (id: number, change: Partial<Monster>): Monster => ({
      ...template,
      id,
      name: 'Proef',
      version: '',
      ...change,
    });
    const a = make(1, { style: ['Ranged'], level: 6 });
    const b = make(2, { style: ['Magic'], level: 6 });
    const c = make(3, { style: ['Magic'], level: 8 });
    expect(monsterVersions([a, b, c]).map((version) => version.label)).toEqual([
      'Standaard (ranged)',
      'Standaard (magic, level 6)',
      'Standaard (magic, level 8)',
    ]);
    const hp = (id: number, value: number) =>
      make(id, { skills: { ...template.skills, hp: value } });
    expect(monsterVersions([hp(1, 1500), hp(2, 1)]).map((version) => version.label)).toEqual([
      'Standaard (HP 1.500)',
      'Standaard (HP 1)',
    ]);
    const def = (id: number, value: number) =>
      make(id, { skills: { ...template.skills, def: value } });
    expect(monsterVersions([def(1, 250), def(2, 83)]).map((version) => version.label)).toEqual([
      'Standaard (Defence 250)',
      'Standaard (Defence 83)',
    ]);
    // Alleen de max hit verschilt: dat staat niet in de details, dan het id.
    const maxHit = (id: number, value: string) => make(id, { max_hit: value });
    expect(monsterVersions([maxHit(7, '10'), maxHit(9, '20')]).map((v) => v.label)).toEqual([
      'Standaard (id 7)',
      'Standaard (id 9)',
    ]);
    // Een andere versie krijgt geen detail.
    expect(
      monsterVersions([a, make(4, { style: ['Magic'], version: 'Hard' })]).map((v) => v.label),
    ).toEqual(['Standaard', 'Hard']);
  });

  it('vergelijkt de stats zonder te letten op de volgorde van de velden', () => {
    const template = data.monstersByName.get('Gemstone Crab')![0]!;
    const { skills, ...rest } = template;
    const reordered = {
      skills: Object.fromEntries(Object.entries(skills).reverse()),
      ...rest,
      id: 2,
      image: 'Ander plaatje.png',
    } as Monster;
    expect(monsterVersions([template, reordered])).toEqual([
      expect.objectContaining({ ids: [template.id, 2], label: 'Standaard' }),
    ]);
  });

  it('rekent de versies van een naam één keer uit', () => {
    const list = data.monstersByName.get('Metzli, Teokan of Ranul')!;
    expect(monsterVersions(list)).toBe(monsterVersions(list));
  });
});

describe('aanvalsstijl van een monster', () => {
  it('in kleine letters, meer stijlen met een schuine streep', () => {
    expect(attackStyleText({ style: ['Magic'] })).toBe('magic');
    expect(attackStyleText({ style: ['Crush', 'Magic'] })).toBe('crush/magic');
    expect(attackStyleText({ style: ['Magic', 'magic'] })).toBe('magic');
  });

  it('zonder opmaak en tekens uit de wiki', () => {
    expect(attackStyleText({ style: ['\u007f\u007f Magic'] })).toBe('magic');
    expect(attackStyleText({ style: ['Ranged <br/> Typeless'] })).toBe('ranged/typeless');
    expect(attackStyleText({ style: ['Typeless|Typeless Stab'] })).toBe('typeless/typeless stab');
  });

  it('niets als het monster niet aanvalt', () => {
    for (const style of [null, [], ['None'], ['N/A'], ['n/a'], [' ']]) {
      expect(attackStyleText({ style })).toBeNull();
    }
  });
});
