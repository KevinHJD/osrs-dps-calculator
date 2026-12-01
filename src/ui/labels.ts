import {
  potionInfo,
  POTIONS,
  prayerInfo,
  PRAYERS,
  type CombatStyle,
  type EquipmentPiece,
  type EquipmentSlot,
  type PotionId,
  type PrayerId,
} from '../engine';

const shownStyleName = (style: CombatStyle): string => style.displayNameOverride ?? style.name;

/**
 * Naam van een aanvalsstijl zoals in de game ("Accurate", niet de interne naam "Accurate2"). Hebben
 * meer stijlen van het wapen dezelfde naam, dan komt de stance erbij ("Spell (Autocast)", "Thrust
 * (Aggressive)"); is ook die gelijk (de twee Accurate-stijlen van powered staves), dan een nummer.
 */
export function styleLabel(style: CombatStyle, styles: readonly CombatStyle[] = []): string {
  const name = shownStyleName(style);
  const sameName = styles.filter((s) => shownStyleName(s) === name);
  if (sameName.length <= 1) return name;
  const sameStance = sameName.filter((s) => s.stance === style.stance);
  if (sameStance.length <= 1) return `${name} (${style.stance})`;
  const index = sameStance.findIndex((s) => s.name === style.name);
  return index <= 0 ? name : `${name} (${index + 1})`;
}

export const SLOT_LABELS: Record<EquipmentSlot, string> = {
  head: 'Hoofd',
  cape: 'Cape',
  neck: 'Ketting',
  ammo: 'Ammo',
  weapon: 'Wapen',
  body: 'Body',
  shield: 'Schild',
  legs: 'Benen',
  hands: 'Handen',
  feet: 'Voeten',
  ring: 'Ring',
};

const SKILL_LABELS: Record<string, string> = {
  atk: 'Attack',
  str: 'Strength',
  def: 'Defence',
  ranged: 'Ranged',
  magic: 'Magic',
  hp: 'Hitpoints',
  prayer: 'Prayer',
};

/** Naam van een skill zoals in de game (bijv. 'ranged' → 'Ranged'). */
export const skillLabel = (skill: string): string =>
  SKILL_LABELS[skill] ?? skill.charAt(0).toUpperCase() + skill.slice(1);

export const COMBAT_SKILLS = ['atk', 'str', 'def', 'ranged', 'magic', 'hp', 'prayer'] as const;

export const POTION_OPTIONS: { id: PotionId; name: string }[] = POTIONS.map((id) => ({
  id,
  ...potionInfo(id),
}))
  .sort((a, b) => a.order - b.order)
  .map(({ id, name }) => ({ id, name }));

const PRAYER_GROUP_LABELS = { ranged: 'Ranged', melee: 'Melee', magic: 'Magic' } as const;

/** Offensieve prayers, gegroepeerd per vechtstijl. */
export const PRAYER_GROUPS: { label: string; prayers: { id: PrayerId; name: string }[] }[] = (
  ['ranged', 'melee', 'magic'] as const
).map((style) => ({
  label: PRAYER_GROUP_LABELS[style],
  prayers: PRAYERS.map((id) => ({ id, ...prayerInfo(id) }))
    .filter((p) => p.offensive && p.combatStyle === style)
    .sort((a, b) => a.order - b.order)
    .map(({ id, name }) => ({ id, name })),
}));

/** Afbeelding van de OSRS Wiki. */
export const wikiImage = (file: string): string =>
  `https://oldschool.runescape.wiki/images/${encodeURIComponent(file.replaceAll(' ', '_'))}`;

export const itemLabel = (item: EquipmentPiece): string =>
  item.version ? `${item.name} (${item.version})` : item.name;

/**
 * Vergelijkt tekst zonder hoofdletters, accenten en leestekens. Een apostrof valt helemaal weg, zodat
 * "karils" ook Karil's vindt, "dhide" d'hide en "vetion" Vet'ion; andere leestekens worden een spatie.
 */
export const normalize = (text: string): string =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/['\u2018\u2019\u02bc\u00b4`]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

/** Kleine letters en enkele spaties, om een naam precies te vergelijken. */
const exactKey = (text: string): string => text.trim().replace(/\s+/g, ' ').toLowerCase();

/**
 * Zoekt op naam: eerst de naam die precies overeenkomt (op hoofdletters na), dan wat met de zoekterm
 * begint, dan woorden die ermee beginnen, dan de rest. Zo staat "Skeleton Mage" boven
 * "Skeleton (mage)", al zijn ze zonder leestekens gelijk.
 */
export function searchByName<T>(
  items: readonly T[],
  query: string,
  name: (item: T) => string,
): T[] {
  const q = normalize(query);
  if (!q) return [...items];
  const exact = exactKey(query);
  const rank = (raw: string): number => {
    const n = normalize(raw);
    if (n === q && exactKey(raw) === exact) return 0;
    if (n.startsWith(q)) return 1;
    if (n.includes(` ${q}`)) return 2;
    return n.includes(q) ? 3 : -1;
  };
  const scored: [T, number][] = [];
  for (const item of items) {
    const score = rank(name(item));
    if (score >= 0) scored.push([item, score]);
  }
  return scored.sort((a, b) => a[1] - b[1]).map(([item]) => item);
}

/** Waarom een item in de gewone game niet bruikbaar is: "alleen in Leagues", "niet meer te krijgen". */
export const restrictedLabel = (label: string): string =>
  label === 'Niet meer verkrijgbaar' ? 'niet meer te krijgen' : `alleen in ${label}`;
