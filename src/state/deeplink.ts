import { compressToEncodedURIComponent, decompressFromEncodedURIComponent } from 'lz-string';
import { migrateSetup, type Setup } from './setup';

/*
 * Deeplinks: de hele instelling, gecomprimeerd in het #-deel van de URL. Er gaat niets naar een
 * server; wie de link opent, krijgt dezelfde instelling (bank, loadouts en je RuneScape-naam gaan
 * niet mee).
 */

const PREFIX = '#s=';
const VERSION = 3;

export function encodeSetup(setup: Setup): string {
  return compressToEncodedURIComponent(JSON.stringify({ v: VERSION, setup }));
}

/**
 * Wat er in een gedeelde link gaat: alles behalve je RuneScape-naam. Levels uit de hiscores worden
 * gewone ingevulde levels, zodat wie de link opent dezelfde uitkomst ziet zonder je naam te zien.
 */
export const shareableSetup = (setup: Setup): Setup => ({
  ...setup,
  username: '',
  levelMode: setup.levelMode === 'hiscores' ? 'manual' : setup.levelMode,
});

export function setupLink(setup: Setup, location: Pick<Location, 'origin' | 'pathname'>): string {
  return `${location.origin}${location.pathname}${PREFIX}${encodeSetup(shareableSetup(setup))}`;
}

/** Leest een instelling uit het #-deel van de URL; null als er geen (geldige) instelling in staat. */
export function decodeSetup(hash: string): Setup | null {
  if (!hash.startsWith(PREFIX)) return null;
  try {
    const json = decompressFromEncodedURIComponent(hash.slice(PREFIX.length));
    const parsed = JSON.parse(json ?? '') as { v?: number; setup?: Partial<Setup> };
    const setup = parsed.setup;
    if (
      !setup ||
      typeof setup.monster?.name !== 'string' ||
      typeof setup.skills !== 'object' ||
      typeof setup.equipment !== 'object'
    ) {
      return null;
    }
    return migrateSetup({ setup }, parsed.v ?? 1).setup;
  } catch {
    return null;
  }
}
