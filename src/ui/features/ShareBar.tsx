import { useState } from 'react';
import type { CalcResult, Encounter } from '../../engine';
import { setupLink } from '../../state/deeplink';
import { useSetup } from '../../state/setup';
import { discordText } from '../share';

/** Knoppen om de uitkomst te delen: tekst voor Discord kopiëren, of het deelmenu van je telefoon. */
export function ShareBar({
  title,
  encounter,
  result,
}: {
  title: string;
  encounter: Encounter;
  result: CalcResult;
}) {
  const setup = useSetup();
  const [message, setMessage] = useState<string | null>(null);
  const [fallback, setFallback] = useState<string | null>(null);
  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';

  const text = () => discordText(title, encounter, result, setupLink(setup, window.location));

  const copy = async () => {
    const value = text();
    try {
      await navigator.clipboard.writeText(value);
      setFallback(null);
      setMessage('Gekopieerd. Plak het in Discord (Ctrl+V); de link opent precies deze setup.');
    } catch {
      setMessage('Kopiëren lukte niet automatisch. Selecteer de tekst hieronder en kopieer die.');
      setFallback(value);
    }
  };

  const share = async () => {
    try {
      await navigator.share({
        title: 'OSRS DPS-calculator',
        text: text().replace(/\*\*/g, ''),
      });
    } catch {
      // Delen geannuleerd: niets te doen.
    }
  };

  return (
    <div className="share">
      <button type="button" className="act" onClick={() => void copy()}>
        Kopieer voor Discord
      </button>
      {canShare && (
        <button type="button" className="act" onClick={() => void share()}>
          Delen…
        </button>
      )}
      {message && (
        <p className="info" role="status">
          {message}
        </p>
      )}
      {fallback && (
        <textarea
          className="sharetext"
          readOnly
          value={fallback}
          rows={3}
          onFocus={(e) => e.currentTarget.select()}
          aria-label="Tekst om te delen"
        />
      )}
    </div>
  );
}
