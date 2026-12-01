import { useState } from 'react';
import { wikiImage } from '../labels';

/**
 * Plaatje van de OSRS Wiki, pas geladen als het in beeld komt. Lukt laden niet, dan verschijnt
 * de `fallback`-tekst (bijvoorbeeld de itemnaam).
 */
export function WikiImage({
  file,
  size = 32,
  alt = '',
  fallback,
}: {
  file: string;
  size?: number;
  alt?: string;
  fallback?: string;
}) {
  const [failed, setFailed] = useState(false);
  if (!file || failed) {
    return fallback ? (
      <span className="imgfallback" style={{ width: size, minHeight: size }}>
        {fallback}
      </span>
    ) : null;
  }
  return (
    <img
      className="wikiimg"
      src={wikiImage(file)}
      alt={alt}
      width={size}
      height={size}
      loading="lazy"
      decoding="async"
      onError={() => setFailed(true)}
    />
  );
}
