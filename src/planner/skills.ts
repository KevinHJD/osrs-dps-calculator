/*
 * De 24 skills van Old School RuneScape, met de sleutels die de trainingsplanner gebruikt. De
 * namen blijven Engels, zoals in de game. Sailing is de nieuwste skill (november 2025).
 */

/** Volgorde van het skills-tabblad in de game (drie kolommen, rij voor rij). */
export const SKILL_IDS = [
  'attack',
  'hitpoints',
  'mining',
  'strength',
  'agility',
  'smithing',
  'defence',
  'herblore',
  'fishing',
  'ranged',
  'thieving',
  'cooking',
  'prayer',
  'crafting',
  'firemaking',
  'magic',
  'fletching',
  'woodcutting',
  'runecraft',
  'slayer',
  'farming',
  'construction',
  'hunter',
  'sailing',
] as const;

export type SkillId = (typeof SKILL_IDS)[number];

const SKILL_SET: ReadonlySet<string> = new Set(SKILL_IDS);

export const isSkillId = (value: string): value is SkillId => SKILL_SET.has(value);

/** 'herblore' → 'Herblore' */
export const skillName = (skill: SkillId): string => skill.charAt(0).toUpperCase() + skill.slice(1);

/** Bestandsnaam van het skill-icoon op de wiki. */
export const skillIcon = (skill: SkillId): string => `${skillName(skill)} icon.png`;

/** Zet een naam uit de wiki of de hiscores ('Herblore', 'Runecrafting') om naar een sleutel. */
export function skillFromName(name: string): SkillId | null {
  const key = name.trim().toLowerCase();
  if (key === 'runecrafting') return 'runecraft';
  return isSkillId(key) ? key : null;
}

export const COMBAT_SKILL_IDS: readonly SkillId[] = [
  'attack',
  'strength',
  'defence',
  'ranged',
  'magic',
  'hitpoints',
];

/**
 * Bij gelijke XP krijgt Tears of Guthix de eerste skill uit deze lijst (volgorde van de game
 * sinds november 2025, volgens de wiki).
 */
export const TEARS_ORDER: readonly SkillId[] = [
  'attack',
  'strength',
  'ranged',
  'magic',
  'defence',
  'hitpoints',
  'prayer',
  'agility',
  'herblore',
  'thieving',
  'crafting',
  'runecraft',
  'mining',
  'smithing',
  'fishing',
  'cooking',
  'firemaking',
  'woodcutting',
  'fletching',
  'slayer',
  'farming',
  'construction',
  'hunter',
  'sailing',
];

/** Skills die je pas na een quest kunt trainen (Construction vraagt alleen een huis). */
export const SKILL_UNLOCK_QUEST: Partial<Record<SkillId, string>> = {
  herblore: 'Druidic Ritual',
  runecraft: 'Rune Mysteries',
  sailing: 'Pandemonium',
};
