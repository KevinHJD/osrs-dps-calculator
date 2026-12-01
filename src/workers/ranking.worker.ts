/// <reference lib="webworker" />
import { rankCombos, type Encounter, type Player, type RankingStyle } from '../engine';
import { loadGameData, type GameData } from '../data/gameData';

/* Rekent de ranglijst buiten de hoofdthread, zodat de pagina vlot blijft. */

export interface RankingRequest {
  id: number;
  player: Player;
  encounter: Encounter;
  /** Ook items meenemen die alleen in een minigame werken (Gauntlet, LMS …). */
  includeRestricted: boolean;
  /** Alleen deze items meenemen ("Mijn bank"); null = alle items. */
  ownedItemIds: readonly number[] | null;
  style: RankingStyle;
}

export interface RankingRowData {
  weaponId: number;
  ammoId: number | null;
  styleName: string;
  stance: string;
  dps: number;
  /** XP per uur in de aanvalsskill(s), zonder Hitpoints. */
  xp: number;
  maxHit: number;
  accuracy: number;
  requirements: { skill: string; level: number }[];
}

export interface RankingResponse {
  id: number;
  rows?: RankingRowData[];
  error?: string;
}

let data: Promise<GameData> | null = null;

self.onmessage = async (event: MessageEvent<RankingRequest>) => {
  const { id, player, encounter, includeRestricted, style, ownedItemIds } = event.data;
  try {
    data ??= loadGameData();
    const { equipment, requirements, restricted } = await data;
    const excludeItemIds = includeRestricted
      ? undefined
      : new Set(Object.keys(restricted).map(Number));
    const rows = rankCombos(player, encounter, equipment, {
      requirements,
      excludeItemIds,
      style,
      ownedItemIds: ownedItemIds ? new Set(ownedItemIds) : undefined,
    }).map((row): RankingRowData => ({
      weaponId: row.weapon.id,
      ammoId: row.ammo?.id ?? null,
      styleName: row.style.name,
      stance: row.style.stance,
      dps: row.result.dps,
      xp: Object.entries(row.result.xpPerHour)
        .filter(([skill]) => skill !== 'hp')
        .reduce((sum, [, value]) => sum + (value ?? 0), 0),
      maxHit: row.result.maxHit,
      accuracy: row.result.accuracy,
      requirements: row.requirements,
    }));
    self.postMessage({ id, rows } satisfies RankingResponse);
  } catch (error) {
    self.postMessage({
      id,
      error: error instanceof Error ? error.message : String(error),
    } satisfies RankingResponse);
  }
};
