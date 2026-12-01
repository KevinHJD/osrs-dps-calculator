import { describe, expect, it } from 'vitest';
import { readGameData } from '../../tests/helpers/gameData';
import { calculate, type CalcIssue } from '../engine';
import {
  CAST_STANCES,
  createDefaultSetup,
  findItemByName,
  resolveEncounter,
  resolvePlayer,
  type Setup,
} from '../state/setup';
import { damageNotes, IMMUNE, issueNote, SPELL_MISSING } from './issues';

const issue = (type: string, message = 'English text'): CalcIssue => ({ type, message });

describe('meldingen bij de uitkomst', () => {
  it('verklaart 0 schade met de melding van de rekenkern, niet met "immuun"', () => {
    expect(
      damageNotes({ dps: 0, issues: [issue('equipment_slot_ammo_wrong')], spellMissing: false }),
    ).toEqual([
      { tone: 'bad', text: 'Deze ammo past niet bij je wapen: kies ammo die erbij hoort.' },
    ]);
    expect(
      damageNotes({ dps: 0, issues: [issue('equipment_slot_ammo_missing')], spellMissing: false }),
    ).toEqual([{ tone: 'bad', text: 'Je wapen heeft ammo nodig: kies ammo in het ammo-slot.' }]);
    for (const type of [
      'spell_wrong_weapon',
      'spell_wrong_monster',
      'equipment_slot_weapon_wrong_monster',
    ]) {
      const notes = damageNotes({ dps: 0, issues: [issue(type)], spellMissing: false });
      expect(notes).toHaveLength(1);
      expect(notes[0]?.tone).toBe('bad');
      expect(notes[0]?.text).not.toBe(IMMUNE);
      expect(notes[0]?.text).not.toContain('English');
    }
  });

  it('vraagt om een spell bij een cast-stijl zonder spell', () => {
    expect(damageNotes({ dps: 0, issues: [], spellMissing: true })).toEqual([
      { tone: 'bad', text: SPELL_MISSING },
    ]);
  });

  it('noemt "immuun" alleen als niets anders de 0 schade verklaart', () => {
    expect(damageNotes({ dps: 0, issues: [], spellMissing: false })).toEqual([
      { tone: 'bad', text: IMMUNE },
    ]);
    // Een melding over iets wat niet meetelt, verklaart de 0 schade niet.
    expect(
      damageNotes({ dps: 0, issues: [issue('equipment_slot_ring_recoil')], spellMissing: false }),
    ).toEqual([
      { tone: 'bad', text: IMMUNE },
      { text: 'Schade door recoil telt de rekenkern niet mee.' },
    ]);
    expect(damageNotes({ dps: 3.2, issues: [], spellMissing: false })).toEqual([]);
  });

  it('toont overige meldingen neutraal en elke tekst één keer', () => {
    const notes = damageNotes({
      dps: 3.2,
      issues: [issue('equipment_slot_ring_recoil'), issue('equipment_slot_feet_recoil')],
      spellMissing: false,
    });
    expect(notes).toEqual([{ text: 'Schade door recoil telt de rekenkern niet mee.' }]);
  });

  it('slaat de niet-ondersteunde special attack over en toont onbekende meldingen van de wiki', () => {
    expect(issueNote(issue('pvm_results_weapon_unsupported_spec'))).toBeNull();
    expect(issueNote(issue('iets_nieuws', 'Something new.'))).toEqual({
      text: 'De rekenkern meldt: Something new.',
    });
  });
});

describe('meldingen met de echte rekenkern', () => {
  const data = readGameData();
  const base = createDefaultSetup(data);
  const item = (name: string) => {
    const found = findItemByName(data, name);
    if (!found) throw new Error(`${name} niet gevonden`);
    return found;
  };
  const notesFor = (setup: Setup) => {
    const player = resolvePlayer(setup, data);
    const result = calculate(player, resolveEncounter(setup, data), { steps: false });
    const spellMissing = CAST_STANCES.includes(player.style.stance) && !player.spell;
    return { dps: result.dps, notes: damageNotes({ ...result, spellMissing }) };
  };

  it('een bow met bolts: verkeerde ammo', () => {
    const { dps, notes } = notesFor({
      ...base,
      equipment: { ...base.equipment, weapon: item('Magic shortbow').id },
    });
    expect(dps).toBe(0);
    expect(notes.map((n) => n.text)).toEqual([
      'Deze ammo past niet bij je wapen: kies ammo die erbij hoort.',
    ]);
  });

  it('een crossbow zonder ammo: ammo ontbreekt', () => {
    const { ammo: _, ...equipment } = base.equipment;
    const { dps, notes } = notesFor({ ...base, equipment });
    expect(dps).toBe(0);
    expect(notes.map((n) => n.text)).toEqual([
      'Je wapen heeft ammo nodig: kies ammo in het ammo-slot.',
    ]);
  });

  it('een staff op autocast zonder spell: kies een spell', () => {
    const { dps, notes } = notesFor({
      ...base,
      equipment: { weapon: item("Slayer's staff").id },
      styleName: 'Spell',
      stance: 'Autocast',
      spellName: null,
    });
    expect(dps).toBe(0);
    expect(notes.map((n) => n.text)).toEqual([SPELL_MISSING]);
  });

  it('melee tegen een vliegend monster: immuun', () => {
    const { dps, notes } = notesFor({
      ...base,
      monster: { name: 'Aviansie', version: 'Level 131' },
      equipment: { weapon: item('Abyssal whip').id },
      styleName: 'Lash',
      stance: 'Controlled',
    });
    expect(dps).toBe(0);
    expect(notes.map((n) => n.text)).toEqual([IMMUNE]);
  });
});
