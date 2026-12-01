import type { Monster } from './monster';

/** Defence-verlagingen door special attacks en spells vóór het gevecht. */
export interface DefenceReductions {
  /** Aantal geraakte Dragon warhammer-specials. */
  dwh: number;
  /** Aantal geraakte Elder maul-specials. */
  elderMaul: number;
  /** Totale schade van Bandos godsword-specials. */
  bgs: number;
  /** Aantal geraakte Arclight-specials. */
  arclight: number;
  /** Aantal geraakte Emberlight-specials. */
  emberlight: number;
  /** Aantal geraakte Tonalztics of glory-specials. */
  tonalztic: number;
  /** Totale schade van Seercull-specials. */
  seercull: number;
  /** Aantal geraakte Eye of ayak-specials. */
  ayak: number;
  accursed: boolean;
  vulnerability: boolean;
}

/** Alles wat bij het gevecht hoort naast de speler: het monster en de raid-instellingen. */
export interface Encounter {
  monster: Monster;
  /** Aantal spelers in de raid (CoX, ToB, ToA). */
  partySize: number;
  toa: { raidLevel: number; pathLevel: number };
  cox: {
    challengeMode: boolean;
    partyMaxCombatLevel: number;
    partySumMiningLevel: number;
    partyMaxHpLevel: number;
  };
  /** Huidige HP; null = volle HP (na schaling). */
  currentHp: number | null;
  /** Fase of situatie, bijv. 'Out of Melee Range' bij de Royal Titans; zie monsterPhases(). */
  phase: string | null;
  defenceReductions: DefenceReductions;
}
