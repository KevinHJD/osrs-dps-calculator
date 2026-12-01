import type { EquipmentSlot } from '../engine';

/** Een standaard-set: de stukken die je ermee aantrekt; andere slots blijven zoals ze zijn. */
export interface GearPreset {
  label: string;
  items: Partial<Record<EquipmentSlot, string>>;
}

const VOID = {
  body: 'Void knight top',
  legs: 'Void knight robe',
  hands: 'Void knight gloves',
} as const;
const ELITE_VOID = {
  body: 'Elite void top',
  legs: 'Elite void robe',
  hands: 'Void knight gloves',
} as const;

/** Bekende sets per vechtstijl, van laag naar hoog level. Namen zoals in de data van de wiki. */
export const PRESET_GROUPS: readonly { label: string; presets: readonly GearPreset[] }[] = [
  {
    label: 'Melee',
    presets: [
      {
        label: 'Rune',
        items: {
          head: 'Rune full helm',
          body: 'Rune platebody',
          legs: 'Rune platelegs',
          shield: 'Rune kiteshield',
        },
      },
      {
        label: 'Granite',
        items: { head: 'Granite helm', body: 'Granite body', legs: 'Granite legs' },
      },
      {
        label: 'Dragon',
        items: {
          head: 'Dragon full helm',
          body: 'Dragon platebody',
          legs: 'Dragon platelegs',
          shield: 'Dragon kiteshield',
        },
      },
      {
        label: 'Obsidian',
        items: { head: 'Obsidian helmet', body: 'Obsidian platebody', legs: 'Obsidian platelegs' },
      },
      {
        label: 'Neitiznot en fighter torso',
        items: { head: 'Helm of Neitiznot', body: 'Fighter torso', legs: 'Dragon platelegs' },
      },
      {
        label: "Dharok's",
        items: { head: "Dharok's helm", body: "Dharok's platebody", legs: "Dharok's platelegs" },
      },
      {
        label: "Guthan's",
        items: { head: "Guthan's helm", body: "Guthan's platebody", legs: "Guthan's chainskirt" },
      },
      {
        label: "Torag's",
        items: { head: "Torag's helm", body: "Torag's platebody", legs: "Torag's platelegs" },
      },
      {
        label: "Verac's",
        items: { head: "Verac's helm", body: "Verac's brassard", legs: "Verac's plateskirt" },
      },
      { label: 'Void (melee)', items: { head: 'Void melee helm', ...VOID } },
      { label: 'Elite void (melee)', items: { head: 'Void melee helm', ...ELITE_VOID } },
      {
        label: 'Bandos',
        items: { body: 'Bandos chestplate', legs: 'Bandos tassets', feet: 'Bandos boots' },
      },
      {
        label: 'Blood Moon',
        items: {
          head: 'Blood Moon helm',
          body: 'Blood Moon chestplate',
          legs: 'Blood Moon tassets',
        },
      },
      {
        label: "Inquisitor's",
        items: {
          head: "Inquisitor's great helm",
          body: "Inquisitor's hauberk",
          legs: "Inquisitor's plateskirt",
        },
      },
      {
        label: 'Oathplate',
        items: { head: 'Oathplate helm', body: 'Oathplate chest', legs: 'Oathplate legs' },
      },
      {
        label: 'Torva',
        items: { head: 'Torva full helm', body: 'Torva platebody', legs: 'Torva platelegs' },
      },
    ],
  },
  {
    label: 'Ranged',
    presets: [
      {
        label: 'Leather',
        items: {
          head: 'Leather cowl',
          body: 'Leather body',
          legs: 'Leather chaps',
          hands: 'Leather vambraces',
        },
      },
      {
        label: 'Studded',
        items: { head: 'Coif', body: 'Studded body', legs: 'Studded chaps' },
      },
      {
        label: 'Snakeskin',
        items: {
          head: 'Snakeskin bandana',
          body: 'Snakeskin body',
          legs: 'Snakeskin chaps',
          hands: 'Snakeskin vambraces',
          feet: 'Snakeskin boots',
        },
      },
      {
        label: "Green d'hide",
        items: {
          body: "Green d'hide body",
          legs: "Green d'hide chaps",
          hands: "Green d'hide vambraces",
        },
      },
      {
        label: "Blue d'hide",
        items: {
          body: "Blue d'hide body",
          legs: "Blue d'hide chaps",
          hands: "Blue d'hide vambraces",
        },
      },
      {
        label: "Red d'hide",
        items: {
          body: "Red d'hide body",
          legs: "Red d'hide chaps",
          hands: "Red d'hide vambraces",
        },
      },
      {
        label: 'Mixed hide',
        items: {
          cape: 'Mixed hide cape',
          body: 'Mixed hide top',
          legs: 'Mixed hide legs',
          feet: 'Mixed hide boots',
        },
      },
      {
        label: "Black d'hide",
        items: {
          body: "Black d'hide body",
          legs: "Black d'hide chaps",
          hands: "Black d'hide vambraces",
        },
      },
      {
        label: 'Hueycoatl hide',
        items: {
          head: 'Hueycoatl hide coif',
          body: 'Hueycoatl hide body',
          legs: 'Hueycoatl hide chaps',
          hands: 'Hueycoatl hide vambraces',
        },
      },
      {
        label: "Karil's",
        items: { head: "Karil's coif", body: "Karil's leathertop", legs: "Karil's leatherskirt" },
      },
      { label: 'Void (ranged)', items: { head: 'Void ranger helm', ...VOID } },
      { label: 'Elite void (ranged)', items: { head: 'Void ranger helm', ...ELITE_VOID } },
      {
        label: 'Armadyl',
        items: {
          head: 'Armadyl helmet',
          body: 'Armadyl chestplate',
          legs: 'Armadyl chainskirt',
        },
      },
      {
        label: 'Crystal',
        items: { head: 'Crystal helm', body: 'Crystal body', legs: 'Crystal legs' },
      },
      {
        label: 'Eclipse Moon',
        items: {
          head: 'Eclipse Moon helm',
          body: 'Eclipse Moon chestplate',
          legs: 'Eclipse Moon tassets',
        },
      },
      {
        label: 'Masori',
        items: { head: 'Masori mask', body: 'Masori body', legs: 'Masori chaps' },
      },
      {
        label: 'Masori (f)',
        items: { head: 'Masori mask (f)', body: 'Masori body (f)', legs: 'Masori chaps (f)' },
      },
    ],
  },
  {
    label: 'Magic',
    presets: [
      {
        label: 'Mystic',
        items: {
          head: 'Mystic hat',
          body: 'Mystic robe top',
          legs: 'Mystic robe bottom',
          hands: 'Mystic gloves',
          feet: 'Mystic boots',
        },
      },
      {
        label: 'Splitbark',
        items: { head: 'Splitbark helm', body: 'Splitbark body', legs: 'Splitbark legs' },
      },
      {
        label: 'Infinity',
        items: {
          head: 'Infinity hat',
          body: 'Infinity top',
          legs: 'Infinity bottoms',
          hands: 'Infinity gloves',
          feet: 'Infinity boots',
        },
      },
      {
        label: 'Lunar',
        items: { head: 'Lunar helm', body: 'Lunar torso', legs: 'Lunar legs' },
      },
      {
        label: 'Bloodbark',
        items: { head: 'Bloodbark helm', body: 'Bloodbark body', legs: 'Bloodbark legs' },
      },
      {
        label: "Ahrim's",
        items: { head: "Ahrim's hood", body: "Ahrim's robetop", legs: "Ahrim's robeskirt" },
      },
      {
        label: "Dagon'hai",
        items: {
          head: "Dagon'hai hat",
          body: "Dagon'hai robe top",
          legs: "Dagon'hai robe bottom",
        },
      },
      { label: 'Void (magic)', items: { head: 'Void mage helm', ...VOID } },
      { label: 'Elite void (magic)', items: { head: 'Void mage helm', ...ELITE_VOID } },
      {
        label: 'Blue Moon',
        items: { head: 'Blue Moon helm', body: 'Blue Moon chestplate', legs: 'Blue Moon tassets' },
      },
      {
        label: 'Ancestral',
        items: {
          head: 'Ancestral hat',
          body: 'Ancestral robe top',
          legs: 'Ancestral robe bottom',
        },
      },
      {
        label: 'Virtus',
        items: { head: 'Virtus mask', body: 'Virtus robe top', legs: 'Virtus robe bottom' },
      },
    ],
  },
];
