import { isBlowpipe, isDart } from './blowpipe';
import { prepareEncounter, quickCalculate, weaponUsesAmmo } from './calculate';
import { CAST_STANCES, candidates, rankPrepared, type RankingStyle } from './ranking';
import { bonusScore, statKeys, withoutDominated } from './upgrades';
import type {
  CombatStyle,
  CombatType,
  Encounter,
  EquipmentPiece,
  EquipmentSlot,
  Player,
  Spell,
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
/** Hoeveel wapens na de eerste ronde opnieuw worden doorgerekend. */
const TOP_WEAPONS = 30;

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
  /** Een andere spell om mee te casten dan nu; null als die gelijk blijft of je niet cast. */
  spellChange: { from: Spell | null; to: Spell } | null;
  /** Er is in de opgegeven items (bijv. je bank) geen wapen voor de gevraagde vechtstijl. */
  noWeaponForStyle?: boolean;
}

/** Vechtstijl bij een aanvalstype: ranged, magic, en anders melee. */
const styleGroup = (type: CombatType | null): RankingStyle =>
  type === 'ranged' || type === 'magic' ? type : 'melee';

/** De spell waarmee de speler cast; null als de stijl niet cast (dan telt de spell niet mee). */
const castSpell = (player: Player): Spell | null =>
  CAST_STANCES.has(player.style.stance) ? player.spell : null;

/**
 * Zoekt de uitrusting met de hoogste DPS uit de opgegeven items (je bank, of alles wat je kunt
 * dragen voor "best in slot"), voor één vechtstijl. Eerst het beste wapen met ammo en stijl, daarna
 * per slot het beste item, en dat herhaald tot er niets meer verbetert. Alleen DPS telt; defence en
 * prayer-bonus niet.
 *
 * Het voorstel bestaat alleen uit de opgegeven items: wat je nu draagt maar er niet tussen staat,
 * gaat eerst uit. Hoort het huidige wapen bij een andere vechtstijl (of ging het er zo uit), dan komt
 * er altijd het beste wapen van de gevraagde stijl in, ook als dat (met de huidige prayers en
 * potions) minder DPS geeft. Zit daar geen wapen voor in de items, dan verandert er niets en is
 * `noWeaponForStyle` waar.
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
  // Een combinatie die niet kan (bijv. een ranged-stijl zonder wapen, als je huidige wapen niet in je
  // bank staat) telt als 0 in plaats van de zoektocht te laten vastlopen.
  const dpsOf = (player: Player): number => {
    try {
      return quickCalculate(player, prepared).dps;
    } catch {
      return 0;
    }
  };
  const bySlot = new Map<EquipmentSlot, EquipmentPiece[]>();
  for (const item of usable) bySlot.set(item.slot, [...(bySlot.get(item.slot) ?? []), item]);

  const baseDps = dpsOf(base);
  // Wat je nu draagt maar niet in de lijst staat (niet in je bank, of niet te dragen met je levels),
  // gaat eerst uit.
  const allowed = new Set(items.map((item) => item.id));
  let player: Player = {
    ...base,
    equipment: Object.fromEntries(
      Object.entries(base.equipment).map(([slot, item]) => [
        slot,
        item && allowed.has(item.id) ? item : null,
      ]),
    ) as Player['equipment'],
  };
  let dps = dpsOf(player);
  let needWeapon =
    styleGroup(base.style.type) !== style ||
    (base.equipment.weapon !== null && player.equipment.weapon === null);

  // Na de eerste ronde verschuift de top van de wapens nauwelijks door andere gear: dan rekenen we
  // alleen de beste wapens uit die ronde opnieuw door (scheelt seconden bij "alle items").
  let weaponPool: readonly EquipmentPiece[] = usable;

  for (let round = 0; round < MAX_ROUNDS; round++) {
    let improved = false;

    const ranked = rankPrepared(player, prepared, weaponPool, { style });
    if (round === 0) {
      const top = new Set(ranked.slice(0, TOP_WEAPONS).map((row) => row.weapon.id));
      weaponPool = usable.filter(
        (item) => item.slot !== 'weapon' || top.has(item.id) || isDart(item),
      );
    }
    const [bestWeapon] = ranked;
    if (!bestWeapon && needWeapon) {
      return {
        player: base,
        baseDps,
        dps: baseDps,
        changes: [],
        styleChange: null,
        dartChange: null,
        spellChange: null,
        noWeaponForStyle: true,
      };
    }
    if (bestWeapon && (needWeapon || bestWeapon.result.dps > dps + 1e-9)) {
      needWeapon = false;
      const blowpipe = isBlowpipe(bestWeapon.weapon);
      player = {
        ...player,
        style: bestWeapon.style,
        // Bij magic hoort de spell bij het wapen: bij autocast de gekozen of de sterkste
        // standaard-spell, bij een powered staff geen.
        spell: bestWeapon.style.type === 'magic' ? bestWeapon.spell : player.spell,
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
      dps = dpsOf(player);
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
        const trialDps = dpsOf(trial);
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
  // Ook een andere stijl, dart of spell is een wijziging, ook als de uitrusting gelijk blijft.
  const sameStyle =
    player.style.name === base.style.name && player.style.stance === base.style.stance;
  const blowpipe = isBlowpipe(player.equipment.weapon);
  const dartChanged = blowpipe && player.blowpipeDartId !== base.blowpipeDartId;
  const spell = castSpell(player);
  const spellChanged = spell !== null && spell.name !== castSpell(base)?.name;
  return {
    player,
    baseDps,
    dps,
    changes,
    styleChange: sameStyle ? null : { from: base.style, to: player.style },
    dartChange: dartChanged ? { from: base.blowpipeDartId, to: player.blowpipeDartId } : null,
    spellChange: spellChanged ? { from: castSpell(base), to: spell } : null,
  };
}
