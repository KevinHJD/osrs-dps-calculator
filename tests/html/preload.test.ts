import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer } from 'vite';
import { describe, expect, it } from 'vitest';

/*
 * index.html haalt equipment.json en monsters.json alvast op met <link rel="preload">. De app
 * fetcht ze op <base>data/<bestand> (dataUrl in src/data/meta.ts); wijst een preload ergens anders
 * heen, dan is die download voor niets. De dev-server zet de base zelf voor elk pad dat met /
 * begint, dus met %BASE_URL% erbij stond die er twee keer. Voor de build zit de controle in
 * tests/e2e/app.spec.ts.
 */

const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');

async function preloadsInDev(base: string): Promise<string[]> {
  // Eigen cachemap: de React-plugin laat de optimizer altijd draaien, en die mag de cache van
  // een draaiende `npm run dev` (node_modules/.vite) niet overschrijven.
  const cacheDir = mkdtempSync(join(tmpdir(), 'preload-test-'));
  const server = await createServer({
    base,
    cacheDir,
    logLevel: 'silent',
    server: { middlewareMode: true, ws: false, watch: null },
    optimizeDeps: { noDiscovery: true },
  });
  try {
    const page = await server.transformIndexHtml('/index.html', html);
    return [...page.matchAll(/<link rel="preload" href="([^"]*)"/g)].map((match) => match[1]!);
  } finally {
    await server.close();
    rmSync(cacheDir, { recursive: true, force: true });
  }
}

describe('preloads in index.html', () => {
  it.each(['/osrs-dps-calculator/', '/iets-anders/', '/'])(
    'wijzen in de dev-server met base %s naar dezelfde URL als de app',
    async (base) => {
      expect(await preloadsInDev(base)).toEqual([
        `${base}data/equipment.json`,
        `${base}data/monsters.json`,
      ]);
    },
  );
});
