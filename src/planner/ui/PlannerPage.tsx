import { useMemo } from 'react';
import { formatDate } from '../../ui/format';
import { useQuests } from '../data';
import { ALL_METHODS } from '../methods';
import { buildPlan, guideQuestPoints, type PlanInput } from '../plan';
import type { QuestsFile } from '../schema';
import { SKILL_IDS, type SkillId } from '../skills';
import { currentXp, targetLevel, usePlannerStore } from '../store';
import { levelForXp } from '../xp';
import { MethodsCard } from './MethodsCard';
import { QuestGoalCard } from './QuestGoalCard';
import { RouteCard } from './RouteCard';
import { SettingsPanel } from './SettingsPanel';
import './planner.css';

function Planner({ quests }: { quests: QuestsFile }) {
  const settings = usePlannerStore();
  const skill = settings.skill;
  const startXp = currentXp(settings, skill);

  const input: PlanInput = useMemo(() => {
    const levels: Partial<Record<SkillId, number>> = {};
    for (const id of SKILL_IDS) {
      const xp = settings.xp[id];
      if (xp !== undefined) levels[id] = levelForXp(xp);
    }
    return {
      skill,
      startXp,
      targetLevel: targetLevel(settings, skill),
      account: settings.account,
      f2p: settings.f2p,
      strategy: settings.strategy,
      sources: settings.sources,
      lampMode: settings.lampMode,
      guide: settings.guide,
      guideDone: settings.guideDone,
      extraDiaries: settings.extraDiaries,
      tears: {
        weeks: settings.tears.weeks,
        lumbridgeHard: settings.tears.lumbridgeHard,
        questPoints:
          settings.tears.questPoints ??
          guideQuestPoints(quests.guides[settings.guide], settings.guideDone),
      },
      kinds: settings.kinds,
      excluded: settings.excluded,
      levels,
    };
  }, [settings, skill, startXp, quests]);

  const plan = useMemo(() => buildPlan(input, { quests, methods: ALL_METHODS }), [input, quests]);

  return (
    <main className="band">
      <div className="wrap pgrid">
        <SettingsPanel quests={quests} />
        <RouteCard
          plan={plan}
          account={settings.account}
          levelsKnown={Object.keys(settings.xp).length >= SKILL_IDS.length - 4}
          startKnown={settings.xp[skill] !== undefined}
        />
        <MethodsCard skill={skill} level={levelForXp(startXp)} input={input} />
        <QuestGoalCard quests={quests} />
        <p className="pdata">
          Questdata: OSRS Wiki, bijgewerkt op <strong>{formatDate(quests.bron.syncedAt)}</strong>{' '}
          (quest-XP, lampen, eisen en de optimale questgidsen). Trainingsmethodes: samengesteld uit
          de trainingsgidsen en de Ironman Guide van de wiki.
        </p>
      </div>
    </main>
  );
}

/** De trainingsplanner: een aparte pagina naast de DPS-calculator. */
export default function PlannerPage() {
  const state = useQuests();
  if (state.status !== 'ready')
    return (
      <main className="band">
        <div className="wrap">
          <p className="loading">
            {state.status === 'loading'
              ? 'Questdata laden…'
              : `De questdata kon niet worden geladen: ${state.message}`}
          </p>
        </div>
      </main>
    );
  return <Planner quests={state.data} />;
}
