import type {
  EquipmentSlot,
  PlayerBuffs,
  PotionId,
  PrayerId,
  Skills,
  Stance,
} from '../../src/engine/types';

/** Item of monster als naam, of als [naam, versie] als er meerdere versies zijn. */
export type Ref = string | readonly [name: string, version: string];

export interface GoldenScenario {
  name: string;
  monster: Ref;
  stance: Stance;
  /** Naam van de aanvalsstijl, als de stance alleen niet genoeg is (bijv. melee of "Spell"). */
  styleName?: string;
  /** Spell bij autocast of handmatig casten. */
  spell?: string;
  equipment: Partial<Record<EquipmentSlot, Ref>>;
  /** Dart in de blowpipe. */
  dart?: Ref;
  skills?: Partial<Skills>;
  prayers?: PrayerId[];
  potions?: PotionId[];
  buffs?: Partial<PlayerBuffs>;
  partySize?: number;
  toa?: { raidLevel: number; pathLevel: number };
  phase?: string;
}

const MAX_RANGED_GEAR = {
  head: 'Masori mask (f)',
  cape: ["Ava's assembler", 'Normal'],
  neck: 'Necklace of anguish',
  body: 'Masori body (f)',
  legs: 'Masori chaps (f)',
  hands: 'Zaryte vambraces',
  feet: 'Pegasian boots',
} as const satisfies GoldenScenario['equipment'];

const ELITE_VOID = {
  head: ['Void ranger helm', 'Normal'],
  body: ['Elite void top', 'Normal'],
  legs: ['Elite void robe', 'Normal'],
  hands: ['Void knight gloves', 'Normal'],
} as const satisfies GoldenScenario['equipment'];

const CRYSTAL_ARMOUR = {
  head: ['Crystal helm', 'Active'],
  body: ['Crystal body', 'Active'],
  legs: ['Crystal legs', 'Active'],
} as const satisfies GoldenScenario['equipment'];

const MAX_MELEE_GEAR = {
  head: ['Torva full helm', 'Restored'],
  cape: ['Infernal cape', 'Normal'],
  neck: 'Amulet of torture',
  body: ['Torva platebody', 'Restored'],
  legs: ['Torva platelegs', 'Restored'],
  hands: 'Ferocious gloves',
  feet: 'Primordial boots',
  ring: 'Ultor ring',
} as const satisfies GoldenScenario['equipment'];

const MAGIC_GEAR = {
  head: 'Ancestral hat',
  neck: 'Occult necklace',
} as const satisfies GoldenScenario['equipment'];

const ARROWS = ['Dragon arrow', 'Unpoisoned'] as const;
const DEMON = ['Abyssal demon', 'Standard'] as const;

/** Startwaarden van de website (tools.runescape.wiki/osrs-dps), nagelopen door Kevin. */
export const WEBSITE_ANCHORS: readonly (GoldenScenario & {
  expected: { maxHit: number; accuracyPercent: number; dps: number };
})[] = [
  {
    name: 'Rune crossbow + Ruby bolts (e), 66 Ranged, Gemstone Crab',
    monster: 'Gemstone Crab',
    stance: 'Rapid',
    skills: { ranged: 66 },
    equipment: { weapon: 'Rune crossbow', ammo: 'Ruby bolts (e)' },
    expected: { maxHit: 19, accuracyPercent: 97.18, dps: 4.093 },
  },
  {
    name: "Hunters' sunlight crossbow + Sunlight antler bolts, 66 Ranged, Gemstone Crab",
    monster: 'Gemstone Crab',
    stance: 'Rapid',
    skills: { ranged: 66 },
    equipment: { weapon: "Hunters' sunlight crossbow", ammo: 'Sunlight antler bolts' },
    expected: { maxHit: 14, accuracyPercent: 96.97, dps: 3.771 },
  },
  {
    name: 'Rosewood blowpipe + Adamant dart, 66 Ranged, Gemstone Crab',
    monster: 'Gemstone Crab',
    stance: 'Rapid',
    skills: { ranged: 66 },
    equipment: { weapon: ['Rosewood blowpipe', 'Charged'] },
    dart: ['Adamant dart', 'Unpoisoned'],
    expected: { maxHit: 10, accuracyPercent: 94.96, dps: 3.957 },
  },
];

/** Verwachte HP na ToA-schaling (website): raid level 150, solo, path level 0. */
export const TOA_HP_ANCHORS: readonly { monster: Ref; hp: number }[] = [
  { monster: ['Zebak', 'Normal'], hp: 930 },
  { monster: 'Akkha', hp: 640 },
];

/** Scenario's waarvan de verwachte waarden in expected.json staan (npm run golden:generate). */
export const SCENARIOS: readonly GoldenScenario[] = [
  ...WEBSITE_ANCHORS,
  {
    name: 'Twisted bow, max ranged, Rigour + ranging, Abyssal demon',
    monster: DEMON,
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Twisted bow, max ranged, Vorkath',
    monster: ['Vorkath', 'Post-quest'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Dragon hunter crossbow + Ruby dragon bolts (e), Vorkath',
    monster: ['Vorkath', 'Post-quest'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: {
      ...MAX_RANGED_GEAR,
      weapon: 'Dragon hunter crossbow',
      ammo: 'Ruby dragon bolts (e)',
    },
  },
  {
    name: 'Armadyl crossbow + Diamond dragon bolts (e), Corporeal Beast',
    monster: 'Corporeal Beast',
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Armadyl crossbow', ammo: 'Diamond dragon bolts (e)' },
  },
  {
    name: 'Toxic blowpipe + Dragon dart, Zulrah (Serpentine)',
    monster: ['Zulrah', 'Serpentine'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: ['Toxic blowpipe', 'Charged'] },
    dart: ['Dragon dart', 'Unpoisoned'],
  },
  {
    name: 'Twisted bow, Zulrah (Serpentine): hits boven 50 opnieuw gerold',
    monster: ['Zulrah', 'Serpentine'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Bow of Faerdhinen (c) + crystal armour, Corrupted Hunllef',
    monster: 'Corrupted Hunllef',
    stance: 'Rapid',
    prayers: ['rigour'],
    equipment: { ...MAX_RANGED_GEAR, ...CRYSTAL_ARMOUR, weapon: 'Bow of Faerdhinen (c)' },
  },
  {
    name: 'Zaryte crossbow + Ruby dragon bolts (e), Vardorvis',
    monster: ['Vardorvis', 'Post-quest'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['ranging'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Zaryte crossbow', ammo: 'Ruby dragon bolts (e)' },
  },
  {
    name: 'Armadyl crossbow + Onyx dragon bolts (e), Vorkath (immuun: undead)',
    monster: ['Vorkath', 'Post-quest'],
    stance: 'Rapid',
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Armadyl crossbow', ammo: 'Onyx dragon bolts (e)' },
  },
  {
    name: 'Armadyl crossbow + Onyx dragon bolts (e), Abyssal demon',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Armadyl crossbow', ammo: 'Onyx dragon bolts (e)' },
  },
  {
    name: 'Rune crossbow + Pearl bolts (e), Fire giant (fiery)',
    monster: ['Fire giant', 'Level 86'],
    stance: 'Rapid',
    skills: { ranged: 70 },
    equipment: { weapon: 'Rune crossbow', ammo: 'Pearl bolts (e)' },
  },
  {
    name: 'Rune crossbow + Dragonstone bolts (e), Fire giant (immuun: fiery)',
    monster: ['Fire giant', 'Level 86'],
    stance: 'Rapid',
    skills: { ranged: 70 },
    equipment: { weapon: 'Rune crossbow', ammo: 'Dragonstone bolts (e)' },
  },
  {
    name: 'Rune crossbow + Opal bolts (e), zonder Kandarin diary',
    monster: DEMON,
    stance: 'Rapid',
    skills: { ranged: 70 },
    buffs: { kandarinDiary: false },
    equipment: { weapon: 'Rune crossbow', ammo: 'Opal bolts (e)' },
  },
  {
    name: 'Rune crossbow + Diamond bolts (e), met Kandarin diary, accurate',
    monster: DEMON,
    stance: 'Accurate',
    skills: { ranged: 70 },
    equipment: { weapon: 'Rune crossbow', ammo: 'Diamond bolts (e)' },
  },
  {
    name: 'Magic shortbow (i) + Amethyst arrow, Eagle Eye + super ranging, longrange',
    monster: DEMON,
    stance: 'Longrange',
    skills: { ranged: 80 },
    prayers: ['eagle_eye'],
    potions: ['super_ranging'],
    equipment: { weapon: 'Magic shortbow (i)', ammo: ['Amethyst arrow', 'Unpoisoned'] },
  },
  {
    name: 'Elite void + Toxic blowpipe + Amethyst dart',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { ...ELITE_VOID, weapon: ['Toxic blowpipe', 'Charged'] },
    dart: ['Amethyst dart', 'Unpoisoned'],
  },
  {
    name: 'Slayer helmet (i) op taak + Rune crossbow + Diamond bolts (e)',
    monster: DEMON,
    stance: 'Rapid',
    skills: { ranged: 75 },
    buffs: { onSlayerTask: true },
    equipment: { head: 'Slayer helmet (i)', weapon: 'Rune crossbow', ammo: 'Diamond bolts (e)' },
  },
  {
    name: 'Salve amulet(ei) + Rune crossbow, Ankou (undead)',
    monster: ['Ankou', 'Level 75'],
    stance: 'Rapid',
    skills: { ranged: 75 },
    equipment: { neck: 'Salve amulet(ei)', weapon: 'Rune crossbow', ammo: 'Diamond bolts (e)' },
  },
  {
    name: 'Black chinchompa, medium fuse',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { weapon: 'Black chinchompa' },
  },
  {
    name: 'Dark bow + Dragon arrow',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { ...MAX_RANGED_GEAR, weapon: ['Dark bow', 'Regular'], ammo: ARROWS },
  },
  {
    name: 'Twisted bow, Zebak, ToA raid level 300, path level 2, smelling salts',
    monster: ['Zebak', 'Normal'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['smelling_salts'],
    toa: { raidLevel: 300, pathLevel: 2 },
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Rune crossbow + Ruby bolts (e), Akkha, ToA raid level 150',
    monster: 'Akkha',
    stance: 'Rapid',
    skills: { ranged: 80 },
    toa: { raidLevel: 150, pathLevel: 0 },
    equipment: { weapon: 'Rune crossbow', ammo: 'Ruby bolts (e)' },
  },
  {
    name: 'Twisted bow, Branda the Fire Queen, buiten melee range (×6 accuracy)',
    monster: 'Branda the Fire Queen',
    stance: 'Rapid',
    phase: 'Out of Melee Range',
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Twisted bow, Branda the Fire Queen, binnen melee range',
    monster: 'Branda the Fire Queen',
    stance: 'Rapid',
    phase: 'In Melee Range',
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Bow of Faerdhinen (c) + Deadeye',
    monster: DEMON,
    stance: 'Rapid',
    prayers: ['deadeye'],
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Bow of Faerdhinen (c)' },
  },
  {
    name: 'Scorching bow + Dragon arrow, Abyssal demon (demon)',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Scorching bow', ammo: ARROWS },
  },
  {
    name: 'Eclipse atlatl + Atlatl dart',
    monster: DEMON,
    stance: 'Rapid',
    equipment: { weapon: 'Eclipse atlatl', ammo: 'Atlatl dart' },
  },
  {
    name: 'Abyssal whip (Lash), Piety + super combat, Abyssal demon',
    monster: DEMON,
    stance: 'Controlled',
    styleName: 'Lash',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: 'Abyssal whip',
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: "Osmumten's fang (Lunge), Piety + super combat, Abyssal demon",
    monster: DEMON,
    stance: 'Aggressive',
    styleName: 'Lunge',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: "Osmumten's fang",
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: "Osmumten's fang (Lunge), Zebak, ToA raid level 300",
    monster: ['Zebak', 'Normal'],
    stance: 'Aggressive',
    styleName: 'Lunge',
    prayers: ['piety'],
    potions: ['smelling_salts'],
    toa: { raidLevel: 300, pathLevel: 0 },
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: "Osmumten's fang",
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: 'Sanguinesti staff, Augury, Abyssal demon',
    monster: DEMON,
    stance: 'Accurate',
    styleName: 'Accurate',
    prayers: ['augury'],
    potions: ['super_magic'],
    equipment: { ...MAGIC_GEAR, weapon: ['Sanguinesti staff', 'Charged'] },
  },
  {
    name: "Tumeken's shadow, Akkha, ToA raid level 300",
    monster: 'Akkha',
    stance: 'Accurate',
    styleName: 'Accurate',
    prayers: ['augury'],
    potions: ['smelling_salts'],
    toa: { raidLevel: 300, pathLevel: 0 },
    equipment: { ...MAGIC_GEAR, weapon: ["Tumeken's shadow", 'Charged'] },
  },
  {
    name: 'Kodai wand + Ice Barrage (autocast), Abyssal demon',
    monster: DEMON,
    stance: 'Autocast',
    styleName: 'Spell',
    spell: 'Ice Barrage',
    prayers: ['augury'],
    equipment: { ...MAGIC_GEAR, weapon: 'Kodai wand' },
  },
  {
    name: "Slayer's staff + Magic Dart (autocast), op slayer task",
    monster: DEMON,
    stance: 'Autocast',
    styleName: 'Spell',
    spell: 'Magic Dart',
    skills: { magic: 75 },
    buffs: { onSlayerTask: true },
    equipment: { head: 'Slayer helmet (i)', weapon: "Slayer's staff" },
  },
  {
    name: 'Twisted bow, Great Olm linkerklauw, CoX party van 3',
    monster: ['Great Olm', 'Left claw (Normal)'],
    stance: 'Rapid',
    prayers: ['rigour'],
    potions: ['overload_plus'],
    partySize: 3,
    equipment: { ...MAX_RANGED_GEAR, weapon: 'Twisted bow', ammo: ARROWS },
  },
  {
    name: 'Dragon claws (Slash), Piety + super combat, Abyssal demon',
    monster: DEMON,
    stance: 'Aggressive',
    styleName: 'Slash',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: { ...MAX_MELEE_GEAR, weapon: 'Dragon claws' },
  },
  {
    name: 'Dragon warhammer (Pound), General Graardor',
    monster: 'General Graardor',
    stance: 'Accurate',
    styleName: 'Pound',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: 'Dragon warhammer',
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: 'Scythe of Vitur (Chop), Vorkath: drie hits tegen een groot monster',
    monster: ['Vorkath', 'Post-quest'],
    stance: 'Aggressive',
    styleName: 'Chop',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: { ...MAX_MELEE_GEAR, weapon: ['Scythe of Vitur', 'Charged'] },
  },
  {
    name: 'Soulreaper axe (Hack) met 5 stacks, Abyssal demon',
    monster: DEMON,
    stance: 'Aggressive',
    styleName: 'Hack',
    prayers: ['piety'],
    potions: ['super_combat'],
    buffs: { soulreaperStacks: 5 },
    equipment: { ...MAX_MELEE_GEAR, weapon: 'Soulreaper axe' },
  },
  {
    name: 'Keris partisan of breaching (Lunge), Kalphite Queen',
    monster: ['Kalphite Queen', 'Crawling'],
    stance: 'Aggressive',
    styleName: 'Lunge',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: 'Keris partisan of breaching',
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: 'Voidwaker (Slash), special attack doet magic-schade',
    monster: DEMON,
    stance: 'Aggressive',
    styleName: 'Slash',
    prayers: ['piety'],
    potions: ['super_combat'],
    equipment: {
      ...MAX_MELEE_GEAR,
      weapon: 'Voidwaker',
      shield: ['Avernic defender', 'Normal'],
    },
  },
  {
    name: 'Kodai wand + Ice Barrage + Brimstone ring (accuracy zoals de wiki toont)',
    monster: DEMON,
    stance: 'Autocast',
    styleName: 'Spell',
    spell: 'Ice Barrage',
    prayers: ['augury'],
    equipment: { ...MAGIC_GEAR, weapon: 'Kodai wand', ring: 'Brimstone ring' },
  },
];
