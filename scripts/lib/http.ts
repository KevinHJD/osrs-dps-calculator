import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

/* Gedeelde hulpfuncties voor de sync-scripts. */

export class SyncError extends Error {}

const USER_AGENT = 'osrs-dps-calculator-sync';
const SHA = /^[0-9a-f]{40}$/;

export async function fetchWithRetry(
  url: string,
  init: RequestInit = {},
  attempts = 3,
): Promise<Response> {
  let lastError = 'onbekende fout';
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      const response = await fetch(url, {
        ...init,
        headers: { 'User-Agent': USER_AGENT, ...init.headers },
      });
      if (response.ok) return response;
      lastError = `HTTP ${response.status} ${response.statusText}`;
      if (response.status < 500 && response.status !== 429) break;
    } catch (error) {
      lastError = error instanceof Error ? error.message : String(error);
    }
    if (attempt < attempts)
      await new Promise((resolve) => setTimeout(resolve, 1000 * 2 ** attempt));
  }
  throw new SyncError(`Ophalen mislukt: ${url} (${lastError})`);
}

/** Zet een branchnaam om naar een vaste commit (via de GitHub API of anders via git). */
export async function resolveCommit(repository: string, ref: string): Promise<string | null> {
  if (SHA.test(ref)) return ref;
  try {
    const response = await fetchWithRetry(
      `https://api.github.com/repos/${repository}/commits/${encodeURIComponent(ref)}`,
      { headers: { Accept: 'application/vnd.github.sha' } },
      1,
    );
    const sha = (await response.text()).trim();
    if (SHA.test(sha)) return sha;
  } catch {
    // Geen toegang tot de GitHub API: probeer het via git.
  }
  try {
    const { stdout } = await promisify(execFile)('git', [
      'ls-remote',
      `https://github.com/${repository}.git`,
      ref,
    ]);
    const sha = stdout.split(/\s+/)[0] ?? '';
    if (SHA.test(sha)) return sha;
  } catch {
    // Geen git beschikbaar.
  }
  return null;
}
