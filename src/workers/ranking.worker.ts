/// <reference lib="webworker" />
import { rankRangedCombos, type Encounter, type Player } from '../engine';
import { loadGameData, type GameData } from '../data/gameData';

/* Rekent de ranglijst buiten de hoofdthread, zodat de pagina vlot blijft. */

export interface RankingRequest {
  id: number;
  player: Player;
  encounter: Encounter;
  /** Ook items meenemen die alleen in een minigame werken (Gauntlet, LMS …). */
  includeRestricted: boolean;
}

export interface RankingRowData {
  weaponId: number;
  ammoId: number | null;
  dps: number;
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
  const { id, player, encounter, includeRestricted } = event.data;
  try {
    data ??= loadGameData();
    const { equipment, requirements, restricted } = await data;
    const excludeItemIds = includeRestricted
      ? undefined
      : new Set(Object.keys(restricted).map(Number));
    const rows = rankRangedCombos(player, encounter, equipment, {
      requirements,
      excludeItemIds,
    }).map((row): RankingRowData => ({
      weaponId: row.weapon.id,
      ammoId: row.ammo?.id ?? null,
      dps: row.result.dps,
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
