/*
 * De basisformules van de wiki-calculator als losse, pure functies. De rekenkern zelf
 * (src/engine/wiki) gebruikt zijn eigen implementatie; deze functies dienen voor de toelichting
 * in de app en om in de tests de uitkomsten van de rekenkern na te rekenen (aansluiting).
 * Na elke stap wordt naar beneden afgerond, net als in het spel.
 */

/** Seconden per game tick. */
export const SECONDS_PER_TICK = 0.6;

/**
 * Effectief level: floor((level + boost) × prayer-factor) + stijlbonus + 8, daarna × void-factor
 * (weer naar beneden afgerond).
 */
export function effectiveLevel(
  level: number,
  boost: number,
  prayerFactor: number,
  stanceBonus: number,
  voidFactor = 1,
): number {
  const base = Math.floor((level + boost) * prayerFactor) + stanceBonus + 8;
  return Math.floor(base * voidFactor);
}

/** Attack roll van de speler: effectief level × (aanvalsbonus + 64), vóór multipliers. */
export const attackRoll = (effective: number, attackBonus: number): number =>
  effective * (attackBonus + 64);

/** Defence roll van het monster: (defence level + 9) × (defensieve bonus + 64). */
export const npcDefenceRoll = (defenceLevel: number, defenceBonus: number): number =>
  (defenceLevel + 9) * (defenceBonus + 64);

/** Kans om te raken bij een gegeven attack roll en defence roll. */
export const hitChance = (attack: number, defence: number): number =>
  attack > defence ? 1 - (defence + 2) / (2 * (attack + 1)) : attack / (2 * (defence + 1));

/** Max hit: floor((effectief strength-level × (strength-bonus + 64) + 320) / 640), vóór multipliers. */
export const maxHitFromStrength = (effectiveStrength: number, strengthBonus: number): number =>
  Math.floor((effectiveStrength * (strengthBonus + 64) + 320) / 640);

/**
 * Gemiddelde schade van één aanval bij een gelijkverdeelde hit van 0 t/m max.
 * Met `accurateZeroIsOne` telt een geslaagde hit van 0 als 1 (zo rekent de wiki sinds april 2026).
 */
export function averageHit(accuracy: number, maxHit: number, accurateZeroIsOne: boolean): number {
  const sum = (maxHit * (maxHit + 1)) / 2 + (accurateZeroIsOne ? 1 : 0);
  return (accuracy * sum) / (maxHit + 1);
}

/** DPS: gemiddelde schade per aanval gedeeld door de aanvalstijd in seconden. */
export const damagePerSecond = (expectedDamage: number, attackSpeedTicks: number): number =>
  expectedDamage / (attackSpeedTicks * SECONDS_PER_TICK);
