import { useState } from 'react';
import { wikiImage } from '../labels';

/**
 * Plaatje van de OSRS Wiki, pas geladen als het in beeld komt. Lukt laden niet, dan verschijnt
 * de `fallback`-tekst (bijvoorbeeld de itemnaam). Krijgt dezelfde plek daarna een ander plaatje
 * (ander monster of item), dan wordt dat gewoon weer geladen.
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
  const [failedFile, setFailedFile] = useState<string | null>(null);
  if (!file || failedFile === file) {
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
      onError={() => setFailedFile(file)}
    />
  );
}
