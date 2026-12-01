import type { Monster } from './monster';

/** Defence-verlagingen door special attacks en spells vóór het gevecht. */
export interface DefenceReductions {
  /** Aantal geraakte Dragon warhammer-specials. */
  dwh: number;
  /** Aantal geraakte Elder maul-specials. */
  elderMaul: number;
  /** Totale schade van Bandos godsword-specials. */
  bgs: number;
  /** Aantal geraakte Arclight/Emberlight-specials. */
  arclight: number;
  accursed: boolean;
  vulnerability: boolean;
}

/** Alles wat bij het gevecht hoort naast de speler: het monster en de raid-instellingen. */
export interface Encounter {
  monster: Monster;
  toa: { raidLevel: number; partySize: number; pathLevel: number };
  cox: { partySize: number; challengeMode: boolean };
  tob: { partySize: number; hardMode: boolean };
  defenceReductions: DefenceReductions;
  /** Huidige HP als die afwijkt van het maximum; null = vol. */
  currentHp: number | null;
  /** Speler staat binnen melee-afstand (o.a. Royal Titans). */
  inMeleeRange: boolean;
}
