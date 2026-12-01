import type { EquipmentPiece } from './types/equipment';

/*
 * Welke darts passen in welke blowpipe (OSRS Wiki, "Blowpipe"). De houten blowpipes uit Sailing
 * kunnen niet alle darts aan; de toxic blowpipe (en de blazing-variant) wel.
 */

/** Darts van zwak naar sterk. */
const DART_TIERS = [
  'Bronze',
  'Iron',
  'Steel',
  'Black',
  'Mithril',
  'Adamant',
  'Rune',
  'Amethyst',
  'Dragon',
] as const;

/** De sterkste dart per blowpipe. Een blowpipe die hier niet staat, kan alle darts aan. */
const MAX_DART: Readonly<Record<string, (typeof DART_TIERS)[number]>> = {
  'Camphor blowpipe': 'Mithril',
  'Ironwood blowpipe': 'Adamant',
  'Rosewood blowpipe': 'Rune',
};

export const isBlowpipe = (weapon: EquipmentPiece | null | undefined): weapon is EquipmentPiece =>
  weapon != null && /blowpipe/i.test(weapon.name);

export const isDart = (item: EquipmentPiece): boolean =>
  item.slot === 'weapon' && item.category === 'Thrown' && / dart$/i.test(item.name);

const tierOf = (dart: EquipmentPiece): number =>
  DART_TIERS.indexOf(dart.name.replace(/ dart$/i, '') as (typeof DART_TIERS)[number]);

/** Past deze dart in deze blowpipe? (Bijv. geen dragon of amethyst darts in een rosewood blowpipe.) */
export function dartFitsBlowpipe(blowpipe: EquipmentPiece, dart: EquipmentPiece): boolean {
  const max = MAX_DART[blowpipe.name];
  if (max === undefined) return true;
  const tier = tierOf(dart);
  return tier >= 0 && tier <= DART_TIERS.indexOf(max);
}

/**
 * De dart waarmee gerekend wordt. Past de gekozen dart niet in de blowpipe (bijv. dragon darts in
 * een rosewood blowpipe), dan de sterkste die wel past (rune darts).
 */
export function fittingDartId(
  weapon: EquipmentPiece | null,
  dartId: number | null,
  items: readonly EquipmentPiece[],
): number | null {
  if (!isBlowpipe(weapon) || dartId === null) return dartId;
  const dart = items.find((item) => item.id === dartId);
  if (!dart || dartFitsBlowpipe(weapon, dart)) return dartId;
  const max = MAX_DART[weapon.name];
  return (
    items.find((item) => item.name === `${max} dart` && item.version === 'Unpoisoned')?.id ?? null
  );
}
