import { useEffect, useMemo } from 'react';
import { calculate } from './engine';
import { useGameData } from './data/gameData';
import { GameDataProvider } from './data/GameDataProvider';
import { clearSetupHash, decodeSetup } from './state/deeplink';
import {
  createDefaultSetup,
  resolveEncounter,
  resolvePlayer,
  useSetupStore,
  type Setup,
} from './state/setup';
import { DataFooter } from './ui/components/DataFooter';
import { ErrorBoundary } from './ui/components/ErrorBoundary';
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

/** Melding als de calculator een instelling niet kan tonen, met een knop om opnieuw te beginnen. */
function CalculatorError({ error, onReset }: { error: unknown; onReset: () => void }) {
  return (
    <main className="band">
      <div className="wrap">
        <p className="loading" role="alert">
          De calculator kan deze instelling niet tonen. Dat kan komen door een kapotte link of door
          opgeslagen gegevens van een oudere versie.
        </p>
        <p className="info">
          Begin opnieuw met de standaardinstelling; je bank en je loadouts blijven bewaard.
          (Foutmelding: {error instanceof Error ? error.message : String(error)})
        </p>
        <p>
          <button type="button" className="act" onClick={onReset}>
            Opnieuw beginnen met de standaardinstelling
          </button>
        </p>
      </div>
    </main>
  );
}

function Calculator() {
  const data = useGameData();
  const setup = useSetupStore((state) => state.setup);
  const init = useSetupStore((state) => state.init);
  useEffect(() => {
    const openLink = () => {
      const fromLink = decodeSetup(window.location.hash);
      if (fromLink) {
        init(fromLink);
        clearSetupHash();
      }
      return fromLink !== null;
    };
    // Een deeplink (#s=…) gaat voor; daarna de opgeslagen instelling; anders de standaard.
    if (!openLink() && !useSetupStore.getState().setup) init(createDefaultSetup(data));
    // Ook een link die je opent in een tabblad waar de app al openstaat: dan verandert alleen het
    // #-deel en laadt de pagina niet opnieuw.
    window.addEventListener('hashchange', openLink);
    return () => window.removeEventListener('hashchange', openLink);
  }, [init, data]);
  if (!setup) return null;
  // Gaat er bij het tekenen toch iets mis, dan blijft de pagina niet leeg (en daarna bij elk
  // herladen ook niet, want de instelling is bewaard): je kunt altijd opnieuw beginnen. Een andere
  // instelling (bijv. een link) probeert het vanzelf opnieuw.
  const restart = () => {
    init(createDefaultSetup(data));
    clearSetupHash();
  };
  return (
    <ErrorBoundary
      resetKey={setup}
      fallback={(error) => <CalculatorError error={error} onReset={restart} />}
    >
      <CalculatorView setup={setup} />
    </ErrorBoundary>
  );
}

export function App() {
  return (
    <>
      <header className="band top">
        <div className="wrap">
          <h1>OSRS DPS-calculator</h1>
          <p>
            Kies een monster, je levels en je gear. Max hit, accuracy, DPS en kill-tijd rekenen live
            mee, met dezelfde rekenkern als de OSRS Wiki. De ranglijst laat zien welk wapen het
            snelst is.
          </p>
        </div>
      </header>
      <GameDataProvider
        fallback={(state) => (
          <main className="band">
            <div className="wrap">
              <p className="loading">
                {state === 'loading'
                  ? 'Gegevens laden…'
                  : `De gegevens konden niet worden geladen: ${state}`}
              </p>
            </div>
          </main>
        )}
      >
        <Calculator />
      </GameDataProvider>
      <footer className="band foot">
        <div className="wrap">
          <DataFooter />
        </div>
      </footer>
    </>
  );
}
