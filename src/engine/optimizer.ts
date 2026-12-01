import { calculate, weaponUsesAmmo } from './calculate';
import { candidates, rankCombos, type RankingStyle } from './ranking';
import { bonusScore, statKeys, withoutDominated } from './upgrades';
import type { Encounter, EquipmentPiece, EquipmentSlot, Player } from './types';

/** Slots die de optimizer per stuk langsloopt (wapen en ammo komen uit de ranglijst). */
const GEAR_SLOTS: readonly EquipmentSlot[] = [
  'head',
  'cape',
  'neck',
  'body',
  'legs',
  'hands',
  'feet',
  'ring',
  'shield',
  'ammo',
];
const MAX_ROUNDS = 4;
/** Hoeveel wapens na de eerste ronde opnieuw worden doorgerekend. */
const TOP_WEAPONS = 30;

const isDart = (item: EquipmentPiece): boolean =>
  item.category === 'Thrown' && / dart$/i.test(item.name);

export interface OptimizeResult {
  /** De speler met de beste gevonden uitrusting en aanvalsstijl. */
  player: Player;
  baseDps: number;
  dps: number;
  changes: { slot: EquipmentSlot; from: EquipmentPiece | null; to: EquipmentPiece | null }[];
}

/**
 * DPS van een tussenstap. Een combinatie die niet kan (bijv. een ranged-stijl zonder wapen, als je
 * huidige wapen niet in je bank staat) telt als 0 in plaats van de zoektocht te laten vastlopen.
 */
function dpsOf(player: Player, encounter: Encounter): number {
  try {
    return calculate(player, encounter, { killTime: false, steps: false, special: false }).dps;
  } catch {
    return 0;
  }
}

/**
 * Zoekt de uitrusting met de hoogste DPS uit de opgegeven items (je bank, of alles wat je kunt
 * dragen voor "best in slot"), voor één vechtstijl.
 * Eerst het beste wapen met ammo en stijl, daarna per slot het beste item, en dat herhaald tot er
 * niets meer verbetert. Alleen DPS telt; defence en prayer-bonus niet.
 */
export function optimizeGear(
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  style: RankingStyle,
): OptimizeResult {
  const usable = candidates(items, {});
  const bySlot = new Map<EquipmentSlot, EquipmentPiece[]>();
  for (const item of usable) bySlot.set(item.slot, [...(bySlot.get(item.slot) ?? []), item]);

  // Het voorstel bestaat alleen uit toegestane items: wat je nu draagt maar niet in de lijst staat
  // (niet in je bank, of niet te dragen met je levels), gaat eerst uit.
  const allowed = new Set(items.map((item) => item.id));
  const baseDps = dpsOf(base, encounter);
  let player: Player = {
    ...base,
    equipment: Object.fromEntries(
      Object.entries(base.equipment).map(([slot, item]) => [
        slot,
        item && allowed.has(item.id) ? item : null,
      ]),
    ) as Player['equipment'],
  };
  let dps = dpsOf(player, encounter);

  // Na de eerste ronde verschuift de top van de wapens nauwelijks door andere gear: dan rekenen we
  // alleen de beste wapens uit die ronde opnieuw door (scheelt seconden bij "alle items").
  let weaponPool: readonly EquipmentPiece[] = usable;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let improved = false;

    const ranked = rankCombos(player, encounter, weaponPool, { style });
    if (round === 0) {
      const top = new Set(ranked.slice(0, TOP_WEAPONS).map((row) => row.weapon.id));
      weaponPool = usable.filter(
        (item) => item.slot !== 'weapon' || top.has(item.id) || isDart(item),
      );
    }
    const [bestWeapon] = ranked;
    if (bestWeapon && bestWeapon.result.dps > dps + 1e-9) {
      const blowpipe = /blowpipe/i.test(bestWeapon.weapon.name);
      player = {
        ...player,
        style: bestWeapon.style,
        // Bij autocast hoort de spell bij het wapen (gekozen of de sterkste standaard-spell).
        spell: bestWeapon.spell,
        blowpipeDartId: blowpipe ? (bestWeapon.ammo?.id ?? null) : player.blowpipeDartId,
        equipment: {
          ...player.equipment,
          weapon: bestWeapon.weapon,
          ...(bestWeapon.weapon.isTwoHanded ? { shield: null } : {}),
          // Munitie hoort bij het wapen; gebruikt het wapen geen munitie (darts, blowpipe, melee,
          // magic), dan gaat een restje van een eerder geprobeerd wapen eruit.
          ammo: weaponUsesAmmo(bestWeapon.weapon) ? bestWeapon.ammo : null,
        },
      };
      dps = dpsOf(player, encounter);
      improved = true;
    }

    for (const slot of GEAR_SLOTS) {
      if (slot === 'shield' && player.equipment.weapon?.isTwoHanded) continue;
      if (slot === 'ammo' && weaponUsesAmmo(player.equipment.weapon)) continue;
      let bestItem = player.equipment[slot];
      // Items die op aanval én strength niet beter zijn dan een ander gewoon item, kunnen nooit
      // het beste zijn (zie upgrades.ts); dat scheelt veel rekenwerk bij "alle items".
      const keys = statKeys(player.style.type);
      const inSlot = bySlot.get(slot) ?? [];
      const pool = keys ? withoutDominated(inSlot, keys) : inSlot;
      for (const item of [null, ...pool]) {
        if (item?.id === player.equipment[slot]?.id) continue;
        const trial = { ...player, equipment: { ...player.equipment, [slot]: item } };
        const trialDps = dpsOf(trial, encounter);
        // Bij gelijke DPS wint het item met de betere bonussen (zie bonusScore).
        // Alleen tussen twee items: een leeg slot vullen met iets wat niets doet, is ruis.
        const tie =
          keys !== null &&
          item !== null &&
          bestItem !== null &&
          Math.abs(trialDps - dps) <= 1e-9 &&
          bonusScore(item, keys) > bonusScore(bestItem, keys);
        if (trialDps > dps + 1e-9 || tie) {
          dps = Math.max(dps, trialDps);
          bestItem = item;
        }
      }
      if (bestItem !== player.equipment[slot]) {
        player = { ...player, equipment: { ...player.equipment, [slot]: bestItem } };
        improved = true;
      }
    }
    if (!improved) break;
  }

  const changes = (Object.keys(player.equipment) as EquipmentSlot[])
    .filter((slot) => player.equipment[slot]?.id !== base.equipment[slot]?.id)
    .map((slot) => ({ slot, from: base.equipment[slot], to: player.equipment[slot] }));
  return { player, baseDps, dps, changes };
}
