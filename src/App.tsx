import styles from './App.module.css';
import { DataFooter } from './ui/components/DataFooter';
import { Panel } from './ui/components/Panel';

export function App() {
  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.title}>OSRS DPS-calculator</h1>
        <p className={styles.subtitle}>
          Bereken je schade per seconde tegen elke boss of elk monster.
        </p>
      </header>

      <main className={styles.grid}>
        <Panel title="Monster">Hier kies je straks het monster, met versie of fase en stats.</Panel>
        <Panel title="Speler">Combat levels, potion, prayer en aanvalsstijl.</Panel>
        <Panel title="Uitrusting">Gear per slot, met de totale bonussen.</Panel>
        <Panel title="Uitkomst">Max hit, accuracy, DPS, kill-tijd en XP per uur.</Panel>
      </main>

      <DataFooter />
    </div>
  );
}
