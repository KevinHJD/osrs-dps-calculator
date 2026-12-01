import { prepareEncounter, quickCalculate, weaponUsesAmmo } from './calculate';
import { candidates, rankPrepared, type RankingStyle } from './ranking';
import type {
  CombatStyle,
  CombatType,
  Encounter,
  EquipmentPiece,
  EquipmentSlot,
  Player,
} from './types';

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

export interface OptimizeResult {
  /** De speler met de beste gevonden uitrusting en aanvalsstijl. */
  player: Player;
  baseDps: number;
  dps: number;
  changes: { slot: EquipmentSlot; from: EquipmentPiece | null; to: EquipmentPiece | null }[];
  /** Andere aanvalsstijl dan nu; null als de stijl gelijk blijft. */
  styleChange: { from: CombatStyle; to: CombatStyle } | null;
  /** Andere dart in de blowpipe dan nu (item-id's); null als die gelijk blijft of niet meetelt. */
  dartChange: { from: number | null; to: number | null } | null;
  /** Er is in de opgegeven items (bijv. je bank) geen wapen voor de gevraagde vechtstijl. */
  noWeaponForStyle?: boolean;
}

/** Vechtstijl bij een aanvalstype: ranged, magic, en anders melee. */
const styleGroup = (type: CombatType | null): RankingStyle =>
  type === 'ranged' || type === 'magic' ? type : 'melee';

/**
 * Zoekt de uitrusting met de hoogste DPS uit de opgegeven items (bijv. je bank), voor één vechtstijl.
 * Eerst het beste wapen met ammo en stijl, daarna per slot het beste item, en dat herhaald tot er
 * niets meer verbetert. Alleen DPS telt; defence en prayer-bonus niet. Hoort het huidige wapen bij
 * een andere vechtstijl, dan komt er altijd het beste wapen van de gevraagde stijl in, ook als dat
 * (met de huidige prayers en potions) minder DPS geeft. Zit daar geen wapen voor in de items, dan
 * verandert er niets en is `noWeaponForStyle` waar.
 */
export function optimizeGear(
  base: Player,
  encounter: Encounter,
  items: readonly EquipmentPiece[],
  style: RankingStyle,
): OptimizeResult {
  const usable = candidates(items, {});
  // Alle berekeningen tegen hetzelfde gevecht: monster en bonussen per uitrusting één keer opbouwen.
  const prepared = prepareEncounter(encounter);
  const dpsOf = (player: Player): number => quickCalculate(player, prepared).dps;
  const bySlot = new Map<EquipmentSlot, EquipmentPiece[]>();
  for (const item of usable) bySlot.set(item.slot, [...(bySlot.get(item.slot) ?? []), item]);

  let player: Player = { ...base, equipment: { ...base.equipment } };
  let dps = dpsOf(player);
  const baseDps = dps;
  let otherStyle = styleGroup(base.style.type) !== style;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let improved = false;

    const [bestWeapon] = rankPrepared(player, prepared, usable, { style });
    if (!bestWeapon && otherStyle) {
      return {
        player,
        baseDps,
        dps,
        changes: [],
        styleChange: null,
        dartChange: null,
        noWeaponForStyle: true,
      };
    }
    if (bestWeapon && (otherStyle || bestWeapon.result.dps > dps + 1e-9)) {
      otherStyle = false;
      const blowpipe = /blowpipe/i.test(bestWeapon.weapon.name);
      player = {
        ...player,
        style: bestWeapon.style,
        blowpipeDartId: blowpipe ? (bestWeapon.ammo?.id ?? null) : player.blowpipeDartId,
        equipment: {
          ...player.equipment,
          weapon: bestWeapon.weapon,
          ...(bestWeapon.weapon.isTwoHanded ? { shield: null } : {}),
          ...(!blowpipe && bestWeapon.ammo ? { ammo: bestWeapon.ammo } : {}),
        },
      };
      dps = dpsOf(player);
      improved = true;
    }

    for (const slot of GEAR_SLOTS) {
      if (slot === 'shield' && player.equipment.weapon?.isTwoHanded) continue;
      if (slot === 'ammo' && weaponUsesAmmo(player.equipment.weapon)) continue;
      let bestItem = player.equipment[slot];
      for (const item of [null, ...(bySlot.get(slot) ?? [])]) {
        if (item?.id === player.equipment[slot]?.id) continue;
        const trial = { ...player, equipment: { ...player.equipment, [slot]: item } };
        const trialDps = dpsOf(trial);
        if (trialDps > dps + 1e-9) {
          dps = trialDps;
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
  // Ook een andere stijl of dart is een wijziging, ook als de uitrusting gelijk blijft.
  const sameStyle =
    player.style.name === base.style.name && player.style.stance === base.style.stance;
  const blowpipe = /blowpipe/i.test(player.equipment.weapon?.name ?? '');
  const dartChanged = blowpipe && player.blowpipeDartId !== base.blowpipeDartId;
  return {
    player,
    baseDps,
    dps,
    changes,
    styleChange: sameStyle ? null : { from: base.style, to: player.style },
    dartChange: dartChanged ? { from: base.blowpipeDartId, to: player.blowpipeDartId } : null,
  };
}
