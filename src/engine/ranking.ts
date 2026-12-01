import { calculate, combatStylesFor } from './calculate';
import { combinedRequirements, type RequirementsTable } from './requirements';
import type { Encounter, EquipmentPiece, Player, RankingRow, WeaponCategory } from './types';
import { AmmoApplicability, ammoApplicability, getCanonicalItemId } from './wiki/lib/Equipment';

const RANGED_CATEGORIES: readonly WeaponCategory[] = ['Bow', 'Crossbow', 'Thrown', 'Chinchompas'];
const UNUSABLE_VERSION = /empty|uncharged|inactive|broken|locked/i;

export interface RankOptions {
  /** Alleen items met deze id's meenemen, bijvoorbeeld de items uit "Mijn bank". */
  ownedItemIds?: ReadonlySet<number>;
  /** Level-eisen per item, om bij elke regel de eisen te tonen. */
  requirements?: RequirementsTable;
  /** Items die niet mee mogen doen, bijvoorbeeld items die alleen in een minigame werken. */
  excludeItemIds?: ReadonlySet<number>;
}

/** Eén item per naam, zonder cosmetische varianten of onbruikbare versies (leeg, kapot …). */
function candidates(items: readonly EquipmentPiece[], options: RankOptions): EquipmentPiece[] {
  const byName = new Map<string, EquipmentPiece>();
  for (const item of items) {
    if (UNUSABLE_VERSION.test(item.version) || getCanonicalItemId(item.id) !== item.id) continue;
    if (options.ownedItemIds && !options.ownedItemIds.has(item.id)) continue;
    if (options.excludeItemIds?.has(item.id)) continue;
    const existing = byName.get(item.name);
    if (!existing || (existing.version !== '' && item.version === '')) byName.set(item.name, item);
  }
  return [...byName.values()];
}

const isBlowpipe = (weapon: EquipmentPiece): boolean => /blowpipe/i.test(weapon.name);

/**
 * Alle ranged wapen- en ammo-combinaties tegen het monster, van hoog naar laag op DPS.
 * De rest van de uitrusting, de levels, prayers en potions blijven zoals in `base`.
 */
export function rankRangedCombos(
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  options: RankOptions = {},
): RankingRow[] {
  const usable = candidates(items, options);
  const weapons = usable.filter(
    (item) => item.slot === 'weapon' && RANGED_CATEGORIES.includes(item.category as WeaponCategory),
  );
  const ammo = usable.filter((item) => item.slot === 'ammo');
  const darts = usable.filter(
    (item) => item.slot === 'weapon' && item.category === 'Thrown' && / dart$/i.test(item.name),
  );

  const rows: RankingRow[] = [];
  for (const weapon of weapons) {
    const styles = combatStylesFor(weapon).filter((style) => style.type === 'ranged');
    const style = styles.find((s) => s.stance === base.style.stance) ?? styles[0];
    if (!style) continue;

    const blowpipe = isBlowpipe(weapon);
    const validAmmo = ammo.filter(
      (item) => ammoApplicability(weapon.id, item.id) === AmmoApplicability.INCLUDED,
    );
    const choices: (EquipmentPiece | null)[] = blowpipe
      ? darts
      : validAmmo.length > 0
        ? validAmmo
        : [null];

    for (const option of choices) {
      const player: Player = {
        ...base,
        style,
        equipment: {
          ...base.equipment,
          weapon,
          ...(weapon.isTwoHanded ? { shield: null } : {}),
          ...(!blowpipe && option ? { ammo: option } : {}),
        },
        blowpipeDartId: blowpipe ? (option?.id ?? null) : base.blowpipeDartId,
      };
      const result = calculate(player, encounter, { killTime: false, steps: false });
      const requirements = options.requirements
        ? combinedRequirements([weapon.id, option?.id], options.requirements)
        : [];
      rows.push({ weapon, ammo: option, result, requirements });
    }
  }
  return rows.sort((a, b) => b.result.dps - a.result.dps);
}
