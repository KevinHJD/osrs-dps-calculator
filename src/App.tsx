import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { calculate } from './engine';
import { useGameData } from './data/gameData';
import { GameDataProvider } from './data/GameDataProvider';
import { decodeSetup } from './state/deeplink';
import {
  createDefaultSetup,
  resolveEncounter,
  resolvePlayer,
  useSetupStore,
  type Setup,
} from './state/setup';
import { DataFooter } from './ui/components/DataFooter';
import { BankCard } from './ui/features/BankCard';
import { LoadoutsCard } from './ui/features/LoadoutsCard';
import { GearPanel } from './ui/features/GearPanel';
import { KillTimeCard } from './ui/features/KillTimeCard';
import { MiniBar } from './ui/features/MiniBar';
import { MonsterPanel } from './ui/features/MonsterPanel';
import { PlayerPanel } from './ui/features/PlayerPanel';
import { RankingCard } from './ui/features/RankingCard';
import { ResultCard } from './ui/features/ResultCard';
import { StepsCard } from './ui/features/StepsCard';
import { UpgradeCard } from './ui/features/UpgradeCard';
import { setupTitle } from './ui/title';

function CalculatorView({ setup }: { setup: Setup }) {
  const data = useGameData();
  const player = useMemo(() => resolvePlayer(setup, data), [setup, data]);
  const encounter = useMemo(() => resolveEncounter(setup, data), [setup, data]);
  const result = useMemo(() => calculate(player, encounter), [player, encounter]);

  return (
    <>
      <MiniBar title={setupTitle(player, data)} result={result} encounter={encounter} />
      <main className="band">
        <div className="wrap grid">
          <form className="panel ctl" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
            <MonsterPanel encounter={encounter} />
            <PlayerPanel player={player} />
            <GearPanel player={player} encounter={encounter} />
          </form>
          <ResultCard player={player} encounter={encounter} result={result} />
          <KillTimeCard player={player} encounter={encounter} result={result} />
          <UpgradeCard player={player} encounter={encounter} />
          <RankingCard player={player} encounter={encounter} />
          <LoadoutsCard encounter={encounter} />
          <BankCard />
          <StepsCard steps={result.steps} />
        </div>
      </main>
    </>
  );
}

function Calculator() {
  const data = useGameData();
  const setup = useSetupStore((state) => state.setup);
  const init = useSetupStore((state) => state.init);
  useEffect(() => {
    // Een deeplink (#s=…) gaat voor; daarna de opgeslagen instelling; anders de standaard.
    const fromLink = decodeSetup(window.location.hash);
    if (fromLink) {
      init(fromLink);
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } else if (!useSetupStore.getState().setup) {
      init(createDefaultSetup(data));
    }
  }, [init, data]);
  return setup ? <CalculatorView setup={setup} /> : null;
}

/*
 * De skill calculator en de trainingsplanner staan los van de DPS-calculator en worden pas geladen
 * als je hun tabblad opent.
 */
const SkillCalculatorPage = lazy(() => import('./planner/ui/SkillCalculatorPage'));
const PlannerPage = lazy(() => import('./planner/ui/PlannerPage'));

type View = 'calculator' | 'skills' | 'planner';
const VIEW_HASHES: Record<Exclude<View, 'calculator'>, string> = {
  skills: '#skill-calculator',
  planner: '#planner',
};
const viewFromHash = (hash: string): View =>
  hash === VIEW_HASHES.skills ? 'skills' : hash === VIEW_HASHES.planner ? 'planner' : 'calculator';

function useView(): View {
  const [view, setView] = useState<View>(() =>
    typeof window === 'undefined' ? 'calculator' : viewFromHash(window.location.hash),
  );
  useEffect(() => {
    const onChange = () => setView(viewFromHash(window.location.hash));
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return view;
}

const HEADINGS: Record<View, { title: string; intro: string }> = {
  calculator: {
    title: 'OSRS DPS-calculator',
    intro:
      'Kies een monster, je levels en je gear. Max hit, accuracy, DPS en kill-tijd rekenen live mee, met dezelfde rekenkern als de OSRS Wiki. De ranglijst laat zien welk wapen het snelst is.',
  },
  skills: {
    title: 'OSRS skill calculator',
    intro:
      'Kies een skill en je doel. Per trainingsmethode zie je hoeveel acties, speeltijd en GP het kost, en de skill guide laat per level zien welke methodes en quests vrijkomen. Ook voor ironmen: waar haal je de supplies vandaan.',
  },
  planner: {
    title: 'OSRS trainingsplanner',
    intro:
      'Kies een skill en je doel. De planner zet quests, lampen, achievement diaries en Tears of Guthix op een rij en vult de rest aan met de trainingsmethode die past bij jouw keuze: snelst, goedkoopst, slimst voor een ironman of het meest AFK.',
  },
};

const loadingBand = (text: string) => (
  <main className="band">
    <div className="wrap">
      <p className="loading">{text}</p>
    </div>
  </main>
);

export function App() {
  const view = useView();
  const heading = HEADINGS[view];
  return (
    <>
      <header className="band top">
        <div className="wrap">
          <nav className="views" aria-label="Onderdelen">
            <a href="#" aria-current={view === 'calculator' ? 'page' : undefined}>
              DPS-calculator
            </a>
            <a href={VIEW_HASHES.skills} aria-current={view === 'skills' ? 'page' : undefined}>
              Skill calculator
            </a>
            <a href={VIEW_HASHES.planner} aria-current={view === 'planner' ? 'page' : undefined}>
              Trainingsplanner
            </a>
          </nav>
          <h1>{heading.title}</h1>
          <p>{heading.intro}</p>
        </div>
      </header>
      {view === 'calculator' ? (
        <GameDataProvider
          fallback={(state) =>
            loadingBand(
              state === 'loading'
                ? 'Gegevens laden…'
                : `De gegevens konden niet worden geladen: ${state}`,
            )
          }
        >
          <Calculator />
        </GameDataProvider>
      ) : (
        <Suspense fallback={loadingBand('Laden…')}>
          {view === 'skills' ? <SkillCalculatorPage /> : <PlannerPage />}
        </Suspense>
      )}
      <footer className="band foot">
        <div className="wrap">
          <DataFooter showData={view === 'calculator'} />
        </div>
      </footer>
    </>
  );
}
