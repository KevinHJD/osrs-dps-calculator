import type {
  Encounter,
  EquipmentPiece,
  Monster,
  Player,
  PotionId,
  PrayerId,
  Skills,
  Spell,
} from './types';
import { SKILL_KEYS } from './types';
import Potion from './wiki/enums/Potion';
import { Prayer, PrayerMap } from './wiki/enums/Prayer';
import {
  calculateAttackSpeed,
  calculateEquipmentBonusesFromGear,
  equipmentAliases,
  getCanonicalItem,
} from './wiki/lib/Equipment';
import { CAST_STANCES } from './wiki/lib/constants';
import { getMonsters, INITIAL_MONSTER_INPUTS } from './wiki/lib/Monsters';
import { scaleMonster } from './wiki/lib/MonsterScaling';
import { equipmentData, registerData, type RawMonster } from './wiki/shims/data';
import { createEmptyPlayer } from './wiki/shims/PlayerStore';
import { PotionMap } from './wiki/shims/utils';
import type { Monster as WikiMonster } from './wiki/types/Monster';
import type {
  EquipmentPiece as WikiEquipmentPiece,
  Player as WikiPlayer,
  PlayerEquipment as WikiPlayerEquipment,
} from './wiki/types/Player';
import type { Spell as WikiSpell } from './wiki/types/Spell';

/*
 * Koppeling tussen onze typen en de overgenomen rekenkern van de wiki-calculator (src/engine/wiki).
 * De rekenkern gebruikt zijn eigen typen en enums; hier vertalen we die één op één.
 */

type WikiMonsterDefinition = Omit<WikiMonster, 'inputs'>;

let definitions: Map<string, WikiMonsterDefinition> | null = null;

const monsterKey = (monster: Pick<Monster, 'id' | 'name' | 'version'>): string =>
  `${monster.id}|${monster.name}|${monster.version}`;

/** Geeft de rekenkern de data uit public/data. Moet vóór de eerste berekening gebeuren. */
export function registerEngineData(data: {
  equipment: readonly EquipmentPiece[];
  monsters: readonly Monster[];
  spells: readonly Spell[];
}): void {
  registerData({
    equipment: data.equipment as unknown as readonly WikiEquipmentPiece[],
    monsters: data.monsters as readonly RawMonster[],
    spells: data.spells as unknown as readonly WikiSpell[],
  });
  definitions = null;
}

/**
 * Een item uit alle geregistreerde uitrusting, of null. Voor items die niet in een voorselectie
 * (zoals je bank) staan, bijvoorbeeld de dart die in je blowpipe zit.
 */
export const registeredItem = (id: number): EquipmentPiece | null =>
  (equipmentData.find((item) => item.id === id) as unknown as EquipmentPiece | undefined) ?? null;

let canonicalIds: Map<number, number> | null = null;

/**
 * Id van het basisitem van een variant (Barrows 0–100, (or), kleuren …), zoals getCanonicalItemId
 * van de wiki. Die doorzoekt bij elke aanroep alle varianten; dit gebruikt een opzoektabel.
 */
export function canonicalItemId(id: number): number {
  if (!canonicalIds) {
    canonicalIds = new Map();
    // Dezelfde volgorde als getCanonicalItemId: het eerste basisitem met deze variant wint.
    for (const [base, variants] of Object.entries(equipmentAliases)) {
      for (const variant of variants) {
        if (!canonicalIds.has(variant)) canonicalIds.set(variant, Number(base));
      }
    }
  }
  return canonicalIds.get(id) ?? id;
}

/**
 * Hetzelfde als getCanonicalEquipment van de wiki: elk item vervangen door zijn basisitem. De wiki
 * zoekt daarvoor bij elk item alle varianten door (getCanonicalItemId, zo'n 40 µs per item); dit
 * gebruikt de opzoektabel van canonicalItemId en roept getCanonicalItem van de wiki alleen aan voor
 * een variant. Voor een item dat geen variant is, geeft getCanonicalItem het item zelf terug en
 * verandert er dus niets.
 */
export function canonicalEquipment(equipment: WikiPlayerEquipment): WikiPlayerEquipment {
  let canonicalized = equipment;
  for (const slot of Object.keys(equipment) as (keyof WikiPlayerEquipment)[]) {
    const piece = equipment[slot];
    if (!piece || canonicalItemId(piece.id) === piece.id) continue;
    const canonical = getCanonicalItem(piece);
    if (canonical.id !== piece.id) canonicalized = { ...canonicalized, [slot]: canonical };
  }
  return canonicalized;
}

export const toWikiPrayer = (id: PrayerId): Prayer =>
  Prayer[id.toUpperCase() as keyof typeof Prayer] as Prayer;

export const toWikiPotion = (id: PotionId): Potion =>
  Potion[id.toUpperCase() as keyof typeof Potion] as Potion;

/** Naam, volgorde en vechtstijl van een prayer, zoals in de wiki-calculator. */
export function prayerInfo(id: PrayerId): {
  name: string;
  order: number;
  combatStyle: 'magic' | 'ranged' | 'melee' | null;
  offensive: boolean;
} {
  const prayer = PrayerMap[toWikiPrayer(id)];
  return {
    name: prayer.name,
    order: prayer.renderOrder,
    combatStyle: prayer.combatStyle ?? null,
    offensive: prayer.factorAccuracy !== undefined || prayer.factorStrength !== undefined,
  };
}

/** Naam en volgorde van een potion, zoals in de wiki-calculator. */
export function potionInfo(id: PotionId): { name: string; order: number } {
  const potion = PotionMap[toWikiPotion(id)];
  return { name: potion.name, order: potion.order };
}

/** Boosts van de potions: per skill de hoogste boost (zoals de wiki-calculator). */
export function potionBoosts(skills: Skills, potions: readonly PotionId[]): Skills {
  const boosts = Object.fromEntries(SKILL_KEYS.map((skill) => [skill, 0])) as unknown as Skills;
  for (const potion of potions) {
    const result: Partial<Skills> = PotionMap[toWikiPotion(potion)].calculateFn(skills);
    for (const skill of SKILL_KEYS) boosts[skill] = Math.max(boosts[skill], result[skill] ?? 0);
  }
  return boosts;
}

/** Boosts zoals de berekening ze gebruikt: potions, met handmatige aanpassingen daaroverheen. */
export const playerBoosts = (player: Player): Skills => ({
  ...potionBoosts(player.skills, player.potions),
  ...player.boostOverrides,
});

const isBlowpipe = (weapon: EquipmentPiece | null): boolean =>
  weapon !== null && /blowpipe/i.test(weapon.name);

function toWikiEquipment(player: Player): WikiPlayerEquipment {
  const equipment = { ...player.equipment } as unknown as WikiPlayerEquipment;
  const weapon = equipment.weapon;
  if (weapon && isBlowpipe(player.equipment.weapon) && player.blowpipeDartId !== null) {
    const dart = equipmentData.find((item) => item.id === player.blowpipeDartId);
    equipment.weapon = {
      ...weapon,
      itemVars: { blowpipeDartId: player.blowpipeDartId, blowpipeDartName: dart?.name },
    };
  }
  return equipment;
}

/** De bonussen die toWikiPlayer van calculateEquipmentBonusesFromGear gebruikt. */
type GearBonuses = Pick<WikiPlayer, 'bonuses' | 'offensive' | 'defensive'>;

/**
 * Bonussen per uitrusting, om ze bij veel berekeningen (ranglijst, beste setup, upgrade-advies) niet
 * steeds opnieuw uit te rekenen: calculateEquipmentBonusesFromGear zoekt net als BaseCalc voor elk
 * item het basisitem op (zo'n 40 µs per item). Zie gearKey.
 */
export type GearBonusCache = Map<string, GearBonuses>;

const objectIds = new WeakMap<object, number>();
let nextObjectId = 1;

/** Een vast volgnummer per object (0 voor null), om objecten in een sleutel te gebruiken. */
function objectId(value: object | null): number {
  if (value === null) return 0;
  let id = objectIds.get(value);
  if (id === undefined) {
    id = nextObjectId++;
    objectIds.set(value, id);
  }
  return id;
}

/**
 * Alles waarvan de bonussen van calculateEquipmentBonusesFromGear afhangen: de items zelf (als
 * object; bij een blowpipe ook de dart), het monster (alleen het id telt), de spell (alleen het
 * spellbook telt) en van de aanvalsstijl alleen of het Manual Cast is (Tumeken's shadow) en of het
 * een cast-stance is (Virtus bij Ancient Magicks). De aanvalssnelheid die de functie ook uitrekent,
 * hangt van meer af, maar die rekent toWikiPlayer apart uit. Zo delen bijvoorbeeld Accurate, Rapid
 * en Longrange van hetzelfde wapen met dezelfde ammo de bonussen. Een test controleert dat de
 * functie in de overgenomen code niets anders van de speler leest.
 */
function gearKey(player: Player, monster: WikiMonster): string {
  const { stance } = player.style;
  const cast = stance === 'Manual Cast' ? 2 : CAST_STANCES.includes(stance) ? 1 : 0;
  let key = `${objectId(monster)}|${cast}|${objectId(player.spell)}|${player.blowpipeDartId}`;
  for (const [slot, item] of Object.entries(player.equipment)) key += `|${slot}:${objectId(item)}`;
  return key;
}

function gearBonuses(
  player: Player,
  wikiPlayer: WikiPlayer,
  monster: WikiMonster,
  cache: GearBonusCache | undefined,
): GearBonuses {
  if (!cache) return calculateEquipmentBonusesFromGear(wikiPlayer, monster);
  const key = gearKey(player, monster);
  let bonuses = cache.get(key);
  if (!bonuses) {
    const all = calculateEquipmentBonusesFromGear(wikiPlayer, monster);
    bonuses = { bonuses: all.bonuses, offensive: all.offensive, defensive: all.defensive };
    cache.set(key, bonuses);
  }
  // Elke speler zijn eigen kopie, zoals zonder cache.
  return {
    bonuses: { ...bonuses.bonuses },
    offensive: { ...bonuses.offensive },
    defensive: { ...bonuses.defensive },
  };
}

/**
 * Bouwt de speler voor de rekenkern, inclusief de afgeleide bonussen en aanvalssnelheid. Met `gear`
 * worden de bonussen per uitrusting onthouden (voor veel berekeningen tegen hetzelfde monster).
 */
export function toWikiPlayer(
  player: Player,
  monster: WikiMonster,
  gear?: GearBonusCache,
): WikiPlayer {
  const base = createEmptyPlayer();
  const wikiPlayer: WikiPlayer = {
    ...base,
    style: player.style as WikiPlayer['style'],
    skills: { ...player.skills },
    boosts: playerBoosts(player),
    equipment: toWikiEquipment(player),
    prayers: player.prayers.map(toWikiPrayer),
    buffs: { ...base.buffs, ...player.buffs, potions: player.potions.map(toWikiPotion) },
    spell: player.spell as WikiPlayer['spell'],
  };
  const bonuses = gearBonuses(player, wikiPlayer, monster, gear);
  wikiPlayer.bonuses = bonuses.bonuses;
  wikiPlayer.offensive = bonuses.offensive;
  wikiPlayer.defensive = bonuses.defensive;
  wikiPlayer.attackSpeed = calculateAttackSpeed(wikiPlayer, monster);
  return wikiPlayer;
}

function definitionFor(monster: Monster): WikiMonsterDefinition {
  if (!definitions) {
    definitions = new Map();
    // Staat een monster dubbel in de data (zelfde id, naam en versie, met andere stats; alleen
    // Jhallan), dan telt het eerste, net als bij resolveMonster in de app en in de referentieroute
    // van de wiki. Op objectidentiteit kan het niet: in de worker is het monster een kopie.
    for (const definition of getMonsters()) {
      const key = monsterKey(definition as never);
      if (!definitions.has(key)) definitions.set(key, definition);
    }
  }
  const definition = definitions.get(monsterKey(monster));
  if (!definition) {
    throw new Error(
      `Monster ${monster.name} (${monster.version}) ontbreekt in de geregistreerde data`,
    );
  }
  return definition;
}

function withInputs(encounter: Encounter, currentHp: number): WikiMonster {
  const definition = definitionFor(encounter.monster);
  const reductions = encounter.defenceReductions;
  return {
    ...structuredClone(definition),
    inputs: {
      ...structuredClone(INITIAL_MONSTER_INPUTS),
      isFromCoxCm: encounter.cox.challengeMode,
      toaInvocationLevel: encounter.toa.raidLevel,
      toaPathLevel: encounter.toa.pathLevel,
      partyMaxCombatLevel: encounter.cox.partyMaxCombatLevel,
      partySumMiningLevel: encounter.cox.partySumMiningLevel,
      partyMaxHpLevel: encounter.cox.partyMaxHpLevel,
      partySize: encounter.partySize,
      monsterCurrentHp: currentHp,
      defenceReductions: { ...reductions },
      ...(encounter.phase === null ? {} : { phase: encounter.phase }),
    },
  };
}

/** Maximale HP na schaling (ToA, CoX, ToB …), zoals de wiki-calculator die toont. */
export function scaledMaxHp(encounter: Encounter): number {
  const unscaled = definitionFor(encounter.monster).skills.hp;
  return scaleMonster(withInputs(encounter, unscaled)).skills.hp;
}

/** Monster voor de rekenkern; nog niet geschaald (dat doet de rekenkern zelf). */
export const toWikiMonster = (encounter: Encounter): WikiMonster =>
  withInputs(encounter, encounter.currentHp ?? scaledMaxHp(encounter));

function deepFreeze<T>(value: T): T {
  if (typeof value === 'object' && value !== null && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const child of Object.values(value)) deepFreeze(child);
  }
  return value;
}

/**
 * Het monster van toWikiMonster, bevroren, om te delen tussen veel berekeningen. De rekenkern maakt
 * altijd een kopie als hij iets aan het monster verandert (schaling, huidige HP, demonbane); zou hij
 * het toch rechtstreeks wijzigen, dan geeft dat door het bevriezen een fout in plaats van een
 * verkeerde uitkomst bij de volgende berekening.
 */
export const sharedWikiMonster = (encounter: Encounter): WikiMonster =>
  deepFreeze(toWikiMonster(encounter));

/** Het geschaalde monster (ToA, CoX, ToB, fases, defence-verlagingen) voor weergave. */
export const scaledMonster = (encounter: Encounter): WikiMonster =>
  scaleMonster(toWikiMonster(encounter));
