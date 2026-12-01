import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';
import type { AccountType, GuideId, LampMode, PlanInput, Strategy } from './plan';
import type { MethodKind } from './schema';
import type { SkillId } from './skills';
import { levelForXp } from './xp';

/*
 * Instellingen van de trainingsplanner, bewaard in de browser (localStorage). Staat helemaal los
 * van de instelling van de DPS-calculator.
 */

export interface PlannerSettings {
  account: AccountType;
  f2p: boolean;
  skill: SkillId;
  /** Huidige XP per skill (zelf ingevuld of uit de hiscores). */
  xp: Partial<Record<SkillId, number>>;
  /** Doel-level per skill. */
  targets: Partial<Record<SkillId, number>>;
  username: string;
  hiscoresAt: string | null;
  strategy: Strategy;
  sources: PlanInput['sources'];
  lampMode: LampMode;
  guide: GuideId;
  guideDone: number;
  extraDiaries: PlanInput['extraDiaries'];
  tears: { weeks: number; questPoints: number | null; lumbridgeHard: boolean };
  kinds: Record<MethodKind, boolean>;
  excluded: string[];
  goalQuest: string | null;
  /** Banked XP: secondaries die in een shop te koop zijn, tellen als beschikbaar. */
  buyShopItems: boolean;
  /** De skill calculator rekent vanaf je huidige XP plus wat je bank nu meteen oplevert. */
  useBanked: boolean;
}

export const DEFAULT_SETTINGS: PlannerSettings = {
  account: 'ironman',
  f2p: false,
  skill: 'herblore',
  xp: {},
  targets: {},
  username: '',
  hiscoresAt: null,
  strategy: 'ironman',
  sources: { quests: true, diaries: true, tears: true, training: true },
  lampMode: 'gids',
  guide: 'ironman',
  guideDone: 0,
  extraDiaries: { hard: 0, elite: 0 },
  tears: { weeks: 4, questPoints: null, lumbridgeHard: false },
  kinds: { skilling: true, minigame: true, passief: true, combat: true },
  excluded: [],
  goalQuest: null,
  buyShopItems: true,
  useBanked: true,
};

interface PlannerStore extends PlannerSettings {
  update: (patch: Partial<PlannerSettings>) => void;
  reset: () => void;
}

export const usePlannerStore = create<PlannerStore>()(
  persist(
    (set) => ({
      ...DEFAULT_SETTINGS,
      update: (patch) => set(patch),
      reset: () => set(DEFAULT_SETTINGS),
    }),
    {
      name: 'osrsdps.planner.v1',
      version: 1,
      storage: createJSONStorage(() => localStorage),
      partialize: ({ update: _update, reset: _reset, ...settings }) => settings,
      merge: (persisted, current) => ({
        ...current,
        ...(persisted as Partial<PlannerSettings>),
        sources: { ...current.sources, ...(persisted as Partial<PlannerSettings>)?.sources },
        kinds: { ...current.kinds, ...(persisted as Partial<PlannerSettings>)?.kinds },
        tears: { ...current.tears, ...(persisted as Partial<PlannerSettings>)?.tears },
      }),
    },
  ),
);

export const updatePlanner = (patch: Partial<PlannerSettings>) =>
  usePlannerStore.getState().update(patch);

/** Huidige XP van een skill (Hitpoints begint op level 10). */
export const currentXp = (settings: Pick<PlannerSettings, 'xp'>, skill: SkillId): number =>
  settings.xp[skill] ?? (skill === 'hitpoints' ? 1154 : 0);

/** Doel-level: wat je hebt ingevuld, anders 70 (of 99 als je daar al voorbij bent). */
export function targetLevel(settings: Pick<PlannerSettings, 'xp' | 'targets'>, skill: SkillId) {
  const current = levelForXp(currentXp(settings, skill));
  const chosen = settings.targets[skill];
  if (chosen !== undefined) return chosen;
  return current < 70 ? 70 : 99;
}
