import { weaponUsesAmmo, type Player } from '../engine';
import type { GameData } from '../data/gameData';
import { itemLabel } from './labels';

/** Korte naam van de setup: wapen plus spell, ammo of dart, bijv. "Rune crossbow + Ruby bolts (e)". */
export function setupTitle(player: Player, data: GameData): string {
  const { weapon, ammo } = player.equipment;
  const blowpipe = weapon !== null && /blowpipe/i.test(weapon.name);
  const second = blowpipe
    ? (data.itemsById.get(player.blowpipeDartId ?? -1) ?? null)
    : weaponUsesAmmo(weapon)
      ? ammo
      : null;
  const extra = player.spell ? ` + ${player.spell.name}` : second ? ` + ${second.name}` : '';
  return `${weapon ? itemLabel(weapon) : 'Zonder wapen'}${extra}`;
}
