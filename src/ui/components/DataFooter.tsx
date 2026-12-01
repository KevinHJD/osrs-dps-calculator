import { useDataMeta } from '../../data/useDataMeta';
import { formatDate, formatInteger } from '../format';
import styles from './DataFooter.module.css';

/**
 * Herkomst en datum van de data, plus de verplichte bronvermeldingen. Staat in de `<footer>` van
 * App, dus zelf een `<div>`: een tweede footer erin is geen geldige landmark.
 */
export function DataFooter() {
  const state = useDataMeta();

  return (
    <div className={styles.footer}>
      <p className={styles.data}>
        {state.status === 'loading' && 'Gegevens laden…'}
        {state.status === 'error' && `De gegevens konden niet worden geladen: ${state.message}`}
        {state.status === 'ready' && (
          <>
            Data: OSRS Wiki, bijgewerkt op <strong>{formatDate(state.meta.syncedAt)}</strong> ·{' '}
            {formatInteger(state.meta.counts.equipment)} items ·{' '}
            {formatInteger(state.meta.counts.monsters)} monsters
            {state.meta.upstream.commit && (
              <>
                {' '}
                · bron{' '}
                <a
                  href={`https://github.com/${state.meta.upstream.repository}/commit/${state.meta.upstream.commit}`}
                >
                  {state.meta.upstream.commit.slice(0, 7)}
                </a>
              </>
            )}
          </>
        )}
      </p>
      <p className={styles.credits}>
        Gegevens en afbeeldingen:{' '}
        <a href="https://oldschool.runescape.wiki/">Old School RuneScape Wiki</a> (
        <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/">CC BY-NC-SA 3.0</a>).
        Rekenlogica gebaseerd op de{' '}
        <a href="https://github.com/weirdgloop/osrs-dps-calc">wiki-DPS-calculator</a> (GPL-3.0). Old
        School RuneScape is een handelsmerk van Jagex Ltd.; deze site is daar niet aan verbonden.
      </p>
    </div>
  );
}
