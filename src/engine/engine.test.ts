import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  canonicalEquipment,
  canonicalItemId,
  toWikiMonster,
  toWikiPlayer,
  toWikiPotion,
  toWikiPrayer,
  type GearBonusCache,
} from './adapter';
import {
  combatStylesFor,
  createDefaultPlayer,
  createEncounter,
  createSkills,
  monsterPhases,
  playerBoosts,
  potionBoosts,
  POTIONS,
  PRAYERS,
  xpPerDamage,
  xpPerHour,
  type Encounter,
  type EquipmentPiece,
  type EquipmentSlot,
  type Monster,
  type Player,
  type Spell,
} from './index';
import { getCanonicalEquipment } from './wiki/lib/Equipment';
import { equipmentData, monstersData, spellsData } from './wiki/shims/data';
import { createEquipment } from './wiki/shims/PlayerStore';
import type { PlayerEquipment } from './wiki/types/Player';

describe('koppeling met de rekenkern', () => {
  it('kent elke prayer en potion aan een waarde van de wiki-calculator toe', () => {
    for (const prayer of PRAYERS) expect(toWikiPrayer(prayer), prayer).toBeTypeOf('number');
    for (const potion of POTIONS) expect(toWikiPotion(potion), potion).toBeTypeOf('number');
  });

  it('berekent potion-boosts zoals de wiki (per skill de hoogste)', () => {
    const skills = createSkills(99);
    expect(potionBoosts(skills, ['ranging']).ranged).toBe(13); // 4 + floor(99 × 0,10)
    expect(potionBoosts(skills, ['ranging', 'super_ranging']).ranged).toBe(19); // 5 + floor(99 × 0,15)
    expect(potionBoosts({ ...skills, ranged: 66 }, ['ranging']).ranged).toBe(10);
  });

  it('laat een handmatige boost voorgaan op die van de potion', () => {
    const player = {
      ...createDefaultPlayer(),
      potions: ['ranging' as const],
      boostOverrides: { ranged: 5 },
    };
    expect(playerBoosts(player).ranged).toBe(5);
  });

  it('kent de standaard-aanvalsstijlen en fases', () => {
    expect(combatStylesFor(null).map((s) => s.name)).toContain('Punch');
    expect(monsterPhases({ id: 12596 })).toContain('Out of Melee Range');
    expect(monsterPhases({ id: 415 })).toEqual([]);
  });

  it('zoekt de basisitems van de uitrusting op zoals de wiki (getCanonicalEquipment)', () => {
    // Elk item los in zijn slot: dezelfde uitkomst, en zonder variant hetzelfde object terug.
    for (const item of equipmentData) {
      const equipment: PlayerEquipment = { ...createEquipment(), [item.slot]: item };
      const wiki = getCanonicalEquipment(equipment);
      const ours = canonicalEquipment(equipment);
      expect(ours, item.name).toEqual(wiki);
      expect(ours === equipment, item.name).toBe(wiki === equipment);
    }
    // Een volledige uitrusting met in elk slot een variant (met itemVars, zoals een blowpipe).
    const full = createEquipment();
    for (const slot of Object.keys(full) as (keyof PlayerEquipment)[]) {
      const variant = equipmentData.find(
        (item) => item.slot === slot && canonicalItemId(item.id) !== item.id,
      );
      if (variant) full[slot] = { ...variant, itemVars: { blowpipeDartId: 11230 } };
    }
    expect(Object.values(full).filter(Boolean).length).toBeGreaterThan(5);
    expect(canonicalEquipment(full)).toEqual(getCanonicalEquipment(full));
  });
});

describe('XP per uur', () => {
  const style = (stance: 'Rapid' | 'Longrange') => ({
    name: stance,
    type: 'ranged' as const,
    stance,
  });

  it('rapid: 4 ranged-XP en 1,33 HP-XP per schadepunt', () => {
    const xp = xpPerHour(4, style('Rapid'));
    expect(xp.ranged).toBe(57_600);
    expect(xp.hp).toBeCloseTo(19_200, 6);
  });

  it('longrange: verdeeld over ranged en defence', () => {
    expect(xpPerHour(4, style('Longrange'))).toMatchObject({ ranged: 28_800, def: 28_800 });
  });

  it('powered staff op longrange: magic, defence en hitpoints, zoals defensief casten', () => {
    const longrange = { name: 'Longrange', type: 'magic' as const, stance: 'Longrange' as const };
    const defensive = {
      name: 'Spell',
      type: 'magic' as const,
      stance: 'Defensive Autocast' as const,
    };
    expect(xpPerDamage(longrange)).toEqual({ magic: 4 / 3, def: 1, hp: 4 / 3 });
    expect(xpPerDamage(longrange)).toEqual(xpPerDamage(defensive));
    const xp = xpPerHour(3, longrange);
    expect(xp.magic).toBeCloseTo(14_400, 6);
    expect(xp.def).toBeCloseTo(10_800, 6);
  });
});

describe('bonussen per uitrusting onthouden (ranglijst, beste setup, upgrade-advies)', () => {
  const item = (name: string, version?: string): EquipmentPiece => {
    const found = equipmentData.find(
      (candidate) =>
        candidate.name === name && (version === undefined || candidate.version === version),
    );
    if (!found) throw new Error(`${name} niet gevonden`);
    return found as unknown as EquipmentPiece;
  };
  const spell = (name: string): Spell => spellsData.find((s) => s.name === name) as Spell;
  const encounter = (name: string, version: string, change: Partial<Encounter> = {}) => ({
    ...createEncounter(
      monstersData.find((m) => m.name === name && m.version === version) as unknown as Monster,
    ),
    ...change,
  });

  it('geeft dezelfde speler voor de rekenkern als zonder cache, ook over stijlen en spells heen', () => {
    // Wapens en uitrusting met een eigen regel in calculateEquipmentBonusesFromGear (stance, spell,
    // ToA, dart, defensieve bonussen, Virtus, void mage, Dizana's quiver), en een paar gewone.
    const weapons = [
      item("Tumeken's shadow", 'Charged'),
      item('Keris partisan of amascut'),
      item("Dinh's bulwark"),
      item('Toxic blowpipe', 'Charged'),
      item('Ancient sceptre', 'Normal'),
      item('Harmonised Nightmare staff'),
      item('Twisted bow'),
      item('Rune crossbow'),
      item('Abyssal whip'),
      item('Eclipse atlatl'),
    ];
    const gears: Partial<Record<EquipmentSlot, EquipmentPiece>>[] = [
      {
        head: item('Virtus mask'),
        body: item('Virtus robe top'),
        legs: item('Virtus robe bottom'),
        cape: item("Dizana's quiver", 'Charged'),
        ammo: item('Dragon arrow', 'Unpoisoned'),
      },
      {
        head: item('Void mage helm', 'Normal'),
        body: item('Elite void top', 'Normal'),
        legs: item('Elite void robe', 'Normal'),
        hands: item('Void knight gloves', 'Normal'),
        ammo: item('Ruby bolts (e)'),
      },
    ];
    const spells = [null, spell('Ice Barrage'), spell('Fire Surge')];
    const encounters = [
      encounter('Zebak', 'Normal', { toa: { raidLevel: 300, pathLevel: 2 } }),
      encounter('Abyssal demon', 'Standard'),
    ];
    for (const fight of encounters) {
      const monster = toWikiMonster(fight);
      const cache: GearBonusCache = new Map();
      let players = 0;
      for (const gear of gears) {
        for (const weapon of weapons) {
          for (const style of combatStylesFor(weapon)) {
            for (const chosen of spells) {
              const base = createDefaultPlayer();
              const player: Player = {
                ...base,
                style,
                spell: chosen,
                blowpipeDartId: item('Dragon dart').id,
                equipment: { ...base.equipment, ...gear, weapon },
              };
              const label = `${weapon.name}, ${style.name} (${style.stance}), ${chosen?.name}`;
              expect(toWikiPlayer(player, monster, cache), label).toEqual(
                toWikiPlayer(player, monster),
              );
              players++;
            }
          }
        }
      }
      // De stijlen en spells van een wapen delen meestal dezelfde bonussen.
      expect(cache.size).toBeLessThanOrEqual(players / 2);
    }
  });

  it('kent alles wat calculateEquipmentBonusesFromGear van speler en monster leest', () => {
    // De sleutel van de cache (gearKey in adapter.ts) gaat ervan uit dat de bonussen alleen van de
    // uitrusting, het monster-id, het spellbook en twee vragen over de stance afhangen. Verandert
    // de overgenomen functie, controleer dan gearKey en werk deze lijst bij.
    const source = readFileSync(new URL('./wiki/lib/Equipment.ts', import.meta.url), 'utf8');
    const start = source.indexOf('export const calculateEquipmentBonusesFromGear');
    const body = source.slice(start, source.indexOf('\nexport ', start + 1));
    expect(start).toBeGreaterThan(0);
    expect(
      [...body.matchAll(/\b(?:player|monster)\b(?:\??\.\w+)*/g)].map(([read]) => read),
    ).toEqual([
      'player',
      'monster',
      'player.equipment',
      'player.style.stance',
      'monster.id',
      'monster.id',
      'player.spell?.spellbook',
      'player.style.stance',
      'player.equipment.weapon?.id',
      'player.equipment.ammo?.id',
      // Alleen voor de aanvalssnelheid, die toWikiPlayer apart uitrekent.
      'player',
      'monster',
    ]);
    expect(body).toContain("player.style.stance !== 'Manual Cast'");
    expect(body).toContain('CAST_STANCES.includes(player.style.stance)');
    expect(body).toContain('totals.attackSpeed = calculateAttackSpeed(player, monster);');
  });
});
