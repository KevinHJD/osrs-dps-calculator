import { useEffect, useMemo, useState } from 'react';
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
import { useLayoutStore } from './state/layout';
import { DataFooter } from './ui/components/DataFooter';
import { LayoutSwitch } from './ui/components/LayoutSwitch';
import { Tabs } from './ui/components/Tabs';
import { BankCard } from './ui/features/BankCard';
import { LoadoutsCard } from './ui/features/LoadoutsCard';
import { GearPanel } from './ui/features/GearPanel';
import { InventoryPanel } from './ui/features/InventoryPanel';
import { KillTimeCard } from './ui/features/KillTimeCard';
import { MiniBar } from './ui/features/MiniBar';
import { MonsterPanel } from './ui/features/MonsterPanel';
import { PlayerPanel } from './ui/features/PlayerPanel';
import { RankingCard } from './ui/features/RankingCard';
import { ResultCard } from './ui/features/ResultCard';
import { StepsCard } from './ui/features/StepsCard';
import { UpgradeCard } from './ui/features/UpgradeCard';
import { setupTitle } from './ui/title';

type SideTab = 'inventaris' | 'gear' | 'speler' | 'monster';
type DockTab = 'ttk' | 'upg' | 'rank' | 'loadouts' | 'bank' | 'steps';

const SIDE_TABS: { id: SideTab; label: string }[] = [
  { id: 'inventaris', label: 'Inventaris' },
  { id: 'gear', label: 'Uitrusting' },
  { id: 'speler', label: 'Speler' },
  { id: 'monster', label: 'Monster' },
];

const DOCK_TABS: { id: DockTab; label: string }[] = [
  { id: 'rank', label: 'Ranglijst' },
  { id: 'upg', label: 'Upgrades' },
  { id: 'ttk', label: 'Kill-tijd' },
  { id: 'loadouts', label: 'Loadouts' },
  { id: 'bank', label: 'Mijn bank' },
  { id: 'steps', label: 'Berekening' },
];

function CalculatorView({ setup }: { setup: Setup }) {
  const data = useGameData();
  const layout = useLayoutStore((state) => state.layout);
  const [side, setSide] = useState<SideTab>('inventaris');
  const [dock, setDock] = useState<DockTab>('rank');
  const player = useMemo(() => resolvePlayer(setup, data), [setup, data]);
  const encounter = useMemo(() => resolveEncounter(setup, data), [setup, data]);
  const result = useMemo(() => calculate(player, encounter), [player, encounter]);
  // In de spelweergave staat steeds één onderdeel open (zijpaneel en onderste balk).
  const tabbed = layout === 'client';
  const show = (tab: DockTab) => !tabbed || dock === tab;

  const cards = (
    <>
      {show('ttk') && <KillTimeCard player={player} encounter={encounter} result={result} />}
      {show('upg') && <UpgradeCard player={player} encounter={encounter} />}
      {show('rank') && <RankingCard player={player} encounter={encounter} />}
      {show('loadouts') && <LoadoutsCard encounter={encounter} />}
      {show('bank') && <BankCard />}
      {show('steps') && <StepsCard steps={result.steps} />}
    </>
  );

  return (
    <>
      <MiniBar title={setupTitle(player, data)} result={result} encounter={encounter} />
      <main className="band">
        <div className="wrap grid">
          <form className="panel ctl" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
            {tabbed && <Tabs label="Bediening" items={SIDE_TABS} value={side} onChange={setSide} />}
            {(!tabbed || side === 'monster') && <MonsterPanel encounter={encounter} />}
            {(!tabbed || side === 'speler') && <PlayerPanel player={player} />}
            {tabbed && side === 'inventaris' && (
              <InventoryPanel player={player} encounter={encounter} />
            )}
            {(!tabbed || side === 'gear') && (
              <GearPanel player={player} encounter={encounter} game={tabbed} />
            )}
          </form>
          <ResultCard player={player} encounter={encounter} result={result} />
          {tabbed ? (
            <section className="dock" aria-label="Meer onderdelen">
              <Tabs label="Onderdelen" items={DOCK_TABS} value={dock} onChange={setDock} />
              {cards}
            </section>
          ) : (
            cards
          )}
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

export function App() {
  const layout = useLayoutStore((state) => state.layout);
  useEffect(() => {
    // Op het hele document, zodat kop, inhoud en voet dezelfde breedte krijgen.
    document.documentElement.dataset.layout = layout;
  }, [layout]);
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
          <LayoutSwitch />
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
