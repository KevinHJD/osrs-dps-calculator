/// <reference lib="webworker" />
import {
  combinedRequirements,
  missingRequirements,
  optimizeGear,
  rankCombos,
  type Encounter,
  type OptimizeResult,
  type Player,
  type RankingStyle,
} from '../engine';
import { loadGameData, type GameData } from '../data/gameData';

/* Rekent de ranglijst en de beste setup buiten de hoofdthread, zodat de pagina vlot blijft. */

interface BaseRequest {
  id: number;
  player: Player;
  encounter: Encounter;
  style: RankingStyle;
  /** Ook items meenemen die alleen in een minigame werken (Gauntlet, LMS …). */
  includeRestricted: boolean;
  /** Alleen deze items meenemen ("Mijn bank"); null = alle items. */
  ownedItemIds: readonly number[] | null;
}

export interface RankingRequest extends BaseRequest {
  kind: 'rank';
}

export interface OptimizeRequest extends BaseRequest {
  kind: 'optimize';
  /** Levels buiten combat voor de level-eisen; null = eisen niet controleren. */
  otherLevels: Readonly<Record<string, number>> | null;
}

export type WorkerRequest = RankingRequest | OptimizeRequest;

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

export interface WorkerResponse {
  id: number;
  rows?: RankingRowData[];
  optimized?: OptimizeResult;
  error?: string;
}

let data: Promise<GameData> | null = null;

function rank(request: RankingRequest, game: GameData): RankingRowData[] {
  const { player, encounter, style, includeRestricted, ownedItemIds } = request;
  const excludeItemIds = includeRestricted
    ? undefined
    : new Set(Object.keys(game.restricted).map(Number));
  return rankCombos(player, encounter, game.equipment, {
    requirements: game.requirements,
    excludeItemIds,
    style,
    ownedItemIds: ownedItemIds ? new Set(ownedItemIds) : undefined,
  }).map((row) => ({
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
}

function optimize(request: OptimizeRequest, game: GameData): OptimizeResult {
  const { player, encounter, style, includeRestricted, ownedItemIds, otherLevels } = request;
  const owned = ownedItemIds ? new Set(ownedItemIds) : null;
  const items = game.equipment.filter((item) => {
    if (owned && !owned.has(item.id)) return false;
    if (!includeRestricted && game.restricted[String(item.id)]) return false;
    if (otherLevels === null) return true;
    const requirements = combinedRequirements([item.id], game.requirements);
    return missingRequirements(requirements, player.skills, otherLevels).length === 0;
  });
  return optimizeGear(player, encounter, items, style);
}

self.onmessage = async (event: MessageEvent<WorkerRequest>) => {
  const request = event.data;
  try {
    data ??= loadGameData();
    const game = await data;
    const response: WorkerResponse =
      request.kind === 'rank'
        ? { id: request.id, rows: rank(request, game) }
        : { id: request.id, optimized: optimize(request, game) };
    self.postMessage(response);
  } catch (error) {
    self.postMessage({
      id: request.id,
      error: error instanceof Error ? error.message : String(error),
    } satisfies WorkerResponse);
  }
};
