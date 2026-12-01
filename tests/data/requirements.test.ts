import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  capeRequirements,
  deriveRequirements,
  MANUAL_REQUIREMENTS,
  RESTRICTED_ITEMS,
  restrictedLabelOf,
  WIKI_REQUIREMENTS,
  withCapeRequirements,
  withManualRequirements,
} from '../../scripts/sync-requirements';
import { requirementsFileSchema } from '../../src/data/schema';
import { combinedRequirements } from '../../src/engine/requirements';

/*
 * Bewaakt public/data/requirements.json (npm run sync-requirements, bron: de game-cache, aangevuld
 * met MANUAL_REQUIREMENTS uit de OSRS Wiki).
 */

const file = requirementsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/requirements.json', import.meta.url), 'utf8')),
);
const of = (id: number) => file.items[String(id)];
const equipment = JSON.parse(
  readFileSync(new URL('../../public/data/equipment.json', import.meta.url), 'utf8'),
) as { id: number; name: string }[];

describe('level-eisen uit de game-cache', () => {
  it('kent de eisen van wapens, ammo en armour', () => {
    expect(of(9185)).toEqual([['ranged', 61]]); // Rune crossbow
    expect(of(21905)).toEqual([['ranged', 64]]); // Dragon bolts
    expect(of(9242)).toEqual([['ranged', 46]]); // Ruby bolts (e): Ranged-level om te gebruiken
    expect(of(27238)).toEqual([
      ['ranged', 80],
      ['def', 80],
    ]); // Masori body (f)
  });

  it('vult eisen aan uit de Skill Guide als de params in de cache ze missen', () => {
    expect(of(30073)).toEqual([
      ['ranged', 70],
      ['def', 40],
    ]); // Hueycoatl hide coif
    expect(of(29280)).toEqual([
      ['ranged', 60],
      ['def', 50],
    ]); // Mixed hide top
    expect(of(29286)).toEqual([
      ['ranged', 60],
      ['def', 50],
    ]); // Mixed hide boots: "Mixed hide top, cape, and boots"
    expect(of(29283)).toEqual([['ranged', 60]]); // Mixed hide legs
    expect(of(10499)).toEqual([['ranged', 50]]); // Ava's accumulator
    expect(of(1391)).toEqual([
      ['magic', 30],
      ['atk', 30],
    ]); // Battlestaff
  });

  it('vult losse stukken van sets aan uit de nagekeken wiki-lijst', () => {
    expect(of(4708)).toEqual([
      ['magic', 70],
      ['def', 70],
    ]); // Ahrim's hood (de Skill Guide noemt alleen de robetop)
    expect(of(4716)).toEqual([['def', 70]]); // Dharok's helm komt uit de Skill Guide
    expect(of(4720)).toEqual([['def', 70]]); // Dharok's platebody
  });

  it('geeft een variant zonder eigen eis de eis van het basisitem', () => {
    expect(of(26463)).toContainEqual(['prayer', 22]); // Void knight top (or)
    expect(of(12414)).toEqual([['def', 60]]); // Dragon chainbody (g)
    expect(of(4041)).toBeUndefined(); // Saradomin cloak (Castle Wars): een gratis teamcape
  });

  it('neemt alle zeven eisen van void mee', () => {
    expect(of(11664)).toContainEqual(['prayer', 22]); // Void ranger helm
    expect(of(11664)).toHaveLength(7);
  });

  it('neemt geen maak-levels over als eis om te dragen', () => {
    // De cache zet bij gemaakte items het level om ze te maken in dezelfde params.
    expect(of(1393)).toEqual([
      ['magic', 30],
      ['atk', 30],
    ]); // Fire battlestaff: niet 62 Crafting (om te maken), wel de eis uit MANUAL_REQUIREMENTS
    expect(of(21084)).toBeUndefined(); // Jade ring (13 Crafting)
    // Camphor blowpipe (empty): niet 58 Fletching, maar de eis van de geladen versie (zelfde naam).
    expect(of(31577)).toEqual([['ranged', 45]]);
    expect(of(31575)).toEqual([['ranged', 45]]); // Camphor blowpipe (geladen)
  });

  it('houdt de echte eisen buiten combat: Agility, Slayer en Firemaking', () => {
    const combat = new Set(['atk', 'str', 'def', 'hp', 'ranged', 'magic', 'prayer']);
    // Skillcapes en max capes krijgen hun eis uit de naam (99 in een of alle skills).
    const capes = new Set(
      equipment.filter((item) => capeRequirements(item.name).length > 0).map((item) => item.id),
    );
    const other = new Set(
      Object.entries(file.items)
        .filter(([id]) => !capes.has(Number(id)))
        .flatMap(([, requirements]) => requirements)
        .map(([skill]) => skill)
        .filter((skill) => !combat.has(skill)),
    );
    // Komt er na een sync een skill bij, kijk dan of het een maak-level is (MAKE_LEVEL_SKILLS in
    // scripts/sync-requirements.ts).
    expect([...other].sort()).toEqual(['agility', 'firemaking', 'slayer']);
    expect(of(23975)).toEqual([
      ['def', 70],
      ['agility', 50],
    ]); // Crystal body
    expect(of(4170)).toEqual([
      ['magic', 50],
      ['slayer', 55],
    ]); // Slayer's staff
    expect(of(20720)).toEqual([['firemaking', 50]]); // Bruma torch
  });

  it('markeert items die alleen in een minigame werken', () => {
    expect(file.restricted['22230']).toBe('Barbarian Assault'); // Barbed arrow
    expect(file.restricted['10551']).toBeUndefined(); // Fighter torso: beloning, overal te dragen
    expect(file.restricted['10555']).toBeUndefined(); // Penance skirt
    expect(Object.values(file.restricted)).toContain('The Gauntlet');
    expect(file.restricted['20997']).toBeUndefined(); // Twisted bow
  });

  it('leidt de eisen van skillcapes en max capes af uit de naam', () => {
    expect(of(9747)).toContainEqual(['atk', 99]); // Attack cape
    expect(of(28902)).toContainEqual(['ranged', 99]); // Dizana's max cape
    expect(of(28902)).toContainEqual(['sailing', 99]);
    expect(of(21285)).toContainEqual(['slayer', 99]); // Infernal max cape
    // Een cape-eis is een echte draag-eis, ook in een skill uit MAKE_LEVEL_SKILLS.
    expect(of(9780)).toEqual([['crafting', 99]]); // Crafting cape
    // Staat de skill al in de eisen, dan telt het hoogste level.
    expect(withCapeRequirements('Ranging cape', [['ranged', 50]])).toEqual([['ranged', 99]]);
    expect(withCapeRequirements('Fire cape', [])).toEqual([]);
  });

  it('markeert items uit Leagues, Deadman Mode en verdwenen content (wiki-categorieën)', () => {
    expect(file.restricted['33247']).toBe('Leagues'); // V's helm
    expect(file.restricted['30371']).toBe('Leagues'); // Devil's element
    expect(file.restricted['22616']).toBe('Deadman Mode'); // Vesta's chainbody (Deadman Mode)
    expect(file.restricted['21433']).toBe('Niet meer verkrijgbaar'); // Wilderness champion amulet
  });

  it('markeert Bounty Hunter-varianten (bh), die na korte tijd verslijten', () => {
    expect(file.restricted['27837']).toBe('Bounty Hunter'); // Morrigan's leather body (bh)
    expect(file.restricted['27238']).toBeUndefined(); // Masori body (f)
  });

  it('markeert (bh)-, echo- en bèta-items ook met dezelfde stats als een gewoon item', () => {
    expect(file.restricted['27904']).toBe('Bounty Hunter'); // Vesta's longsword (bh)
    expect(file.restricted['24617']).toBe('Bounty Hunter'); // Vesta's blighted longsword
    expect(file.restricted['30445']).toBe('Leagues'); // Echo ahrim's hood
    expect(file.restricted['4708']).toBeUndefined(); // Ahrim's hood
    expect(file.restricted['25496']).toBe('Niet meer verkrijgbaar'); // Crystal body (beta)
    expect(file.restricted['30302']).toBe('Niet meer verkrijgbaar'); // Torva full helm (unobtainable item)
  });

  it('laat League-varianten met dezelfde stats als een gewoon item meedoen', () => {
    expect(file.restricted['26482']).toBeUndefined(); // Abyssal whip (or)
    expect(file.restricted['4151']).toBeUndefined(); // Abyssal whip
  });

  it('laat de beloningen van Barbarian Assault meedoen, de pijlen uit het spel niet', () => {
    for (const id of [
      22227, // Bullet arrow
      22228, // Field arrow
      22229, // Blunt arrow
      22230, // Barbed arrow
    ]) {
      expect([id, file.restricted[String(id)]]).toEqual([id, 'Barbarian Assault']);
    }
    for (const id of [
      10551, // Fighter torso
      24175, // Fighter torso (l)
      10555, // Penance skirt
      10548, // Fighter hat
      10550, // Ranger hat
      10547, // Healer hat
      10549, // Runner hat
      10552, // Runner boots
      10554, // Penance gloves
    ]) {
      expect([id, file.restricted[String(id)]]).toEqual([id, undefined]);
    }
    expect(restrictedLabelOf(0, 'barbassault_penance_fighter_torso')).toBeUndefined();
    expect(restrictedLabelOf(0, 'barbassault_barbed_arrow')).toBe('Barbarian Assault');
  });

  it('markeert Bounty Hunter-items die alleen in PvP-gebieden werken', () => {
    for (const id of [
      27904, // Vesta's longsword (bh): interne naam vestas_longsword_bh
      27920, // Zuriel's staff (bh)
      27916, // Morrigan's javelin (bh)
      27840, // Zuriel's robe top (bh): bh_zuriels_robe_top
      27851, // Corrupted zuriel's robe top (bh)
      27861, // Abyssal dagger (bh): bh_abyssal_dagger_imbue
      27853, // Dark bow (bh)
      24617, // Vesta's blighted longsword: alleen op Bounty Hunter-werelden
    ]) {
      expect([id, file.restricted[String(id)]]).toEqual([id, 'Bounty Hunter']);
    }
  });

  it('markeert de Silvthrill ballista en javelin: alleen tijdens The Blood Moon Rises', () => {
    expect(file.restricted['33800']).toBe('The Blood Moon Rises'); // Silvthrill ballista
    expect(file.restricted['33801']).toBe('The Blood Moon Rises'); // Silvthrill javelin
  });

  it('laat de gewone versies en cosmetische Bounty Hunter-items meedoen', () => {
    for (const id of [
      4151, // Abyssal whip
      13265, // Abyssal dagger
      1305, // Dragon longsword
      11235, // Dark bow
      10887, // Barrelchest anchor
      28031, // Dragon scimitar (cr): cosmetisch, interne naam bh_dragon_scimitar_corrupted
      28067, // Fighter torso (or): cosmetisch, bh_barbassault_penance_fighter_torso_corrupted
      24338, // Bounty hunter hat (tier 1): bh_hat_tier1
      12855, // Hunter's honour
      830, // Rune javelin: dezelfde stats als de Silvthrill javelin
      33718, // Hallowed flail: een beloning van The Blood Moon Rises
    ]) {
      expect([id, file.restricted[String(id)]]).toEqual([id, undefined]);
    }
  });

  it('herkent ze aan de interne naam, de quest-items aan hun id', () => {
    expect(restrictedLabelOf(0, 'statius_warhammer_bh')).toBe('Bounty Hunter');
    expect(restrictedLabelOf(0, 'bh_abyssal_dagger_p+_imbue')).toBe('Bounty Hunter');
    expect(restrictedLabelOf(0, 'bh_morrigans_coif_corrupt')).toBe('Bounty Hunter');
    expect(restrictedLabelOf(0, 'bh_dragon_claws_corrupted')).toBeUndefined();
    expect(restrictedLabelOf(0, 'bh_hat_tier3')).toBeUndefined();
    expect(restrictedLabelOf(0, 'gauntlet_crystal_bow')).toBe('The Gauntlet');
    expect(restrictedLabelOf(33800, 'myq6_ballista')).toBe(RESTRICTED_ITEMS[33800]);
    expect(restrictedLabelOf(33715, 'myq6_xp_tome')).toBeUndefined(); // ander item van de quest
  });
});

describe('eisen die de cache mist, met de hand aangevuld (MANUAL_REQUIREMENTS)', () => {
  const battlestaff = [
    ['magic', 30],
    ['atk', 30],
  ];
  const mysticStaff = [
    ['magic', 40],
    ['atk', 40],
  ];

  it('battlestaves: 30 Attack en 30 Magic', () => {
    expect(of(1391)).toEqual(battlestaff); // Battlestaff
    expect(of(1393)).toEqual(battlestaff); // Fire battlestaff
    expect(of(1399)).toEqual(battlestaff); // Earth battlestaff
    expect(of(3053)).toEqual(battlestaff); // Lava battlestaff
    expect(of(11998)).toEqual(battlestaff); // Smoke battlestaff
    expect(of(20730)).toEqual(battlestaff); // Mist battlestaff
  });

  it('mystic staves: 40 Attack en 40 Magic, zoals de Mystic smoke staff in de cache', () => {
    expect(MANUAL_REQUIREMENTS[12000]).toBeUndefined(); // Mystic smoke staff: uit de cache
    expect(of(12000)).toEqual(mysticStaff);
    expect(of(1401)).toEqual(mysticStaff); // Mystic fire staff
    expect(of(11789)).toEqual(mysticStaff); // Mystic steam staff
    expect(of(20733)).toEqual(mysticStaff); // Mystic mist staff
  });

  it('ornamentvarianten krijgen de eis van het basisitem', () => {
    // Lava battlestaff (or): niet in de lijst, wel de eis van de Lava battlestaff (overerfd).
    expect(MANUAL_REQUIREMENTS[21198]).toBeUndefined();
    expect(of(21198)).toEqual(of(3053));
    expect(combinedRequirements([21198], file.items)).toEqual([
      { skill: 'magic', level: 30 },
      { skill: 'atk', level: 30 },
    ]);
    expect(combinedRequirements([12796], file.items)).toEqual([
      { skill: 'magic', level: 40 },
      { skill: 'atk', level: 40 },
    ]); // Mystic steam staff (or)
  });

  it('ongeladen, lege en inactieve versies: de eis van de geladen versie uit de cache', () => {
    const pairs: [uncharged: number, charged: number][] = [
      [22368, 22370], // Bryophyta's staff (uncharged)
      [22486, 22325], // Scythe of Vitur (uncharged)
      [22552, 22555], // Thammaron's sceptre (u)
      [27785, 27788], // Thammaron's sceptre (au)
      [27662, 27665], // Accursed sceptre (u)
      [27676, 27679], // Accursed sceptre (au)
      [22542, 22545], // Viggora's chainmace (u)
      [27657, 27660], // Ursine chainmace (u)
      [20716, 20714], // Tome of Fire (empty)
      [25576, 25574], // Tome of Water (empty)
      [30066, 30064], // Tome of Earth (empty)
      [23973, 23971], // Crystal helm (inactive)
      [23977, 23975], // Crystal body (inactive)
      [23981, 23979], // Crystal legs (inactive)
    ];
    for (const [uncharged, charged] of pairs) {
      expect(MANUAL_REQUIREMENTS[charged]).toBeUndefined();
      expect(of(charged)).toBeDefined();
      expect([uncharged, of(uncharged)]).toEqual([uncharged, of(charged)]);
    }
    expect(of(22368)).toEqual(battlestaff); // Bryophyta's staff (uncharged): 30 Attack en Magic
    expect(of(22486)).toEqual([
      ['atk', 80],
      ['str', 90],
    ]); // Scythe of Vitur (uncharged)
    expect(of(20716)).toEqual([['magic', 50]]); // Tome of Fire (empty)
    // Ornamentversies via het basisitem: Sanguine Scythe of Vitur (uncharged).
    expect(combinedRequirements([25741], file.items)).toEqual([
      { skill: 'atk', level: 80 },
      { skill: 'str', level: 90 },
    ]);
  });

  it('veelgebruikte items die de cache ook in de gewone versie zonder eis laat', () => {
    const req = (id: number) => combinedRequirements([id], file.items);
    expect(of(27624)).toEqual([
      ['magic', 70],
      ['str', 60],
      ['atk', 50],
    ]); // Ancient sceptre
    expect(of(28260)).toEqual([
      ['magic', 75],
      ['str', 60],
      ['atk', 50],
    ]); // Blood ancient sceptre
    expect(req(28473)).toEqual(req(28260)); // Blood ancient sceptre (l), via het basisitem
    expect(of(3204)).toEqual([
      ['atk', 60],
      ['str', 30],
    ]); // Dragon halberd
    expect(req(28049)).toEqual(req(3204)); // Dragon halberd (cr)
    expect(of(23987)).toEqual([
      ['atk', 70],
      ['str', 35],
      ['agility', 50],
    ]); // Crystal halberd
    expect(of(23528)).toEqual([['atk', 65]]); // Sarachnis cudgel
    expect(of(1347)).toEqual([['str', 40]]); // Rune warhammer: Strength, geen Attack
    expect(of(1303)).toEqual([['atk', 40]]); // Rune longsword
    expect(of(10148)).toEqual([
      ['atk', 70],
      ['ranged', 70],
      ['magic', 70],
    ]); // Black salamander
    expect(of(27920)).toEqual([
      ['magic', 75],
      ['atk', 30],
    ]); // Zuriel's staff (bh)
    expect(of(1409)).toEqual([
      ['magic', 50],
      ['atk', 50],
    ]); // Iban's staff
    expect(of(1161)).toEqual([['def', 30]]); // Adamant full helm
    expect(req(2613)).toEqual([{ skill: 'def', level: 30 }]); // Adamant full helm (g)
    expect(of(11864)).toEqual([['def', 10]]); // Slayer helmet
    expect(req(21264)).toEqual([{ skill: 'def', level: 10 }]); // Purple slayer helmet
    expect(of(4095)).toEqual([
      ['magic', 40],
      ['def', 20],
    ]); // Mystic gloves, net als de Mystic hat uit de cache
    expect(of(4089)).toEqual(of(4095)); // Mystic hat
    expect(req(4105)).toEqual(req(4095)); // Mystic gloves (dark)
  });

  it('vergiftigde en verwante versies: dezelfde eis als de versie uit de cache', () => {
    const pairs: [manual: number, fromCache: number][] = [
      [1231, 1215], // Dragon dagger (p)
      [5680, 1215], // Dragon dagger (p+)
      [1263, 1249], // Dragon spear (p)
      [3176, 1249], // Dragon spear (kp)
      [22743, 22731], // Dragon hasta (kp)
      [13267, 13265], // Abyssal dagger (p)
      [13271, 13265], // Abyssal dagger (p++)
      [27863, 27861], // Abyssal dagger (bh)(p)
      [23991, 24127], // Crystal shield (active) = Crystal shield (new)
      [23993, 24127], // Crystal shield (inactive)
      [12508, 12492], // Armadyl d'hide body = Ancient d'hide body
      [10370, 12492], // Zamorak d'hide body
    ];
    for (const [manual, fromCache] of pairs) {
      expect(MANUAL_REQUIREMENTS[fromCache]).toBeUndefined();
      expect(of(fromCache)).toBeDefined();
      expect([manual, of(manual)]).toEqual([manual, of(fromCache)]);
    }
  });

  it('items zonder draag-eis in de game blijven zonder eis', () => {
    for (const id of [
      6570, // Fire cape
      1712, // Amulet of glory(4)
      1725, // Amulet of strength
      6737, // Berserker ring
      2572, // Ring of wealth
      1155, // Bronze full helm
      1153, // Iron full helm
      1387, // Staff of fire
      3105, // Climbing boots
      1061, // Leather boots
    ]) {
      expect(MANUAL_REQUIREMENTS[id]).toBeUndefined();
      expect([id, combinedRequirements([id], file.items)]).toEqual([id, []]);
    }
  });

  it('de lege Camphor-, Ironwood- en Rosewood-blowpipe: de eis van de geladen versie', () => {
    // Niet te dragen en niet in de lijst; net als een kapotte versie krijgen ze de eis van de versie
    // met dezelfde naam (inheritRequirements), niet het Fletching-level uit de cache.
    for (const [empty, charged] of [
      [31577, 31575],
      [31581, 31579],
      [31585, 31583],
    ]) {
      expect(MANUAL_REQUIREMENTS[empty!]).toBeUndefined();
      expect([empty, of(empty!)]).toEqual([empty, of(charged!)]);
    }
    expect(of(31579)).toEqual([['ranged', 55]]); // Ironwood blowpipe (geladen), uit de cache
  });

  it('staat zo in requirements.json (anders: de lijst opnieuw toepassen)', () => {
    for (const [id, requirements] of Object.entries(MANUAL_REQUIREMENTS)) {
      expect([id, file.items[id]]).toEqual([id, requirements]);
    }
  });

  it('vult alleen aan als de cache geen eis geeft', () => {
    expect(withManualRequirements(1391, [])).toEqual(battlestaff);
    expect(withManualRequirements(1391, [['magic', 35]])).toEqual([['magic', 35]]);
    expect(withManualRequirements(4151, [])).toEqual([]); // Abyssal whip: niet in de lijst
  });
});

describe('volgorde van de bronnen voor een eis (deriveRequirements)', () => {
  type Items = Parameters<typeof deriveRequirements>[0];
  const all = JSON.parse(
    readFileSync(new URL('../../public/data/equipment.json', import.meta.url), 'utf8'),
  ) as Items;
  const pick = (...ids: number[]) => all.filter((item) => ids.includes(item.id));
  const noCache = new Map<number, { internalName: string; params: Map<number, string> }>();

  it('de nagekeken lijst gaat voor de Skill Guide, de gids voor WIKI_REQUIREMENTS', () => {
    const guide = new Map<string, [string, number][]>([
      ['Rune halberd', [['str', 20]]], // de gids noemt bij de halberds alleen Strength
      [
        'Hueycoatl hide coif',
        [
          ['ranged', 70],
          ['def', 40],
        ],
      ],
    ]);
    const { items, sources } = deriveRequirements(pick(3202, 30073, 4708), noCache, guide);
    expect(items['3202']).toEqual([
      ['atk', 40],
      ['str', 20],
    ]); // Rune halberd: 40 Attack en 20 Strength (OSRS Wiki)
    expect(sources.get(3202)).toBe('manual');
    expect(items['30073']).toEqual(guide.get('Hueycoatl hide coif'));
    expect(sources.get(30073)).toBe('guide');
    expect(items['4708']).toEqual(WIKI_REQUIREMENTS["Ahrim's hood"]);
    expect(sources.get(4708)).toBe('wiki');
  });

  it('een maak-level in de cache telt niet; dan de nagekeken lijst', () => {
    const cache = new Map([
      [
        1393,
        {
          internalName: 'fire_battlestaff',
          params: new Map([
            [434, 'crafting'],
            [436, '62'],
          ]),
        },
      ],
    ]);
    const { items, sources } = deriveRequirements(pick(1393), cache, new Map());
    expect(items['1393']).toEqual([
      ['magic', 30],
      ['atk', 30],
    ]); // Fire battlestaff
    expect(sources.get(1393)).toBe('manual');
  });

  it('versies en varianten krijgen de eis van dezelfde naam of het basisitem', () => {
    const guide = new Map<string, [string, number][]>([['Saradomin cloak', [['prayer', 40]]]]);
    const { items, sources } = deriveRequirements(pick(3053, 21198, 10446, 4041), noCache, guide);
    expect(items['21198']).toEqual(items['3053']); // Lava battlestaff (or)
    expect(sources.get(21198)).toBe('inherited');
    expect(items['10446']).toEqual([['prayer', 40]]); // Saradomin cloak
    expect(items['4041']).toBeUndefined(); // Saradomin cloak (Castle Wars): een gratis teamcape
  });
});
