/**
 * npm run sync-data [-- --ref <branch|commit>] [-- --out <map>] [-- --dry-run]
 *
 * Haalt de data van de OSRS Wiki DPS-calculator (weirdgloop/osrs-dps-calc) op, valideert die met
 * de zod-schema's uit src/data/schema.ts en schrijft het resultaat naar public/data/, samen met
 * meta.json (datum, bron-commit, aantallen en checksums).
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { execFile } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { parseArgs, promisify } from 'node:util';
import type { z } from 'zod';
import { diffDataset, isIdentified, type Identified } from '../src/data/diff';
import {
  findUnknownKeys,
  normalizeEquipment,
  normalizeMonsters,
  type FixCounts,
} from '../src/data/normalize';
import {
  aliasesFileSchema,
  equipmentFileSchema,
  equipmentPieceSchema,
  monsterSchema,
  monstersFileSchema,
  spellSchema,
  spellsFileSchema,
  type DataMeta,
} from '../src/data/schema';

const REPOSITORY = 'weirdgloop/osrs-dps-calc';
const USER_AGENT = 'osrs-dps-calculator-sync';
const SHA = /^[0-9a-f]{40}$/;
const nl = new Intl.NumberFormat('nl-NL');

class SyncError extends Error {}

const { values: args } = parseArgs({
  options: {
    ref: { type: 'string', default: 'main' },
    out: { type: 'string', default: 'public/data' },
    'dry-run': { type: 'boolean', default: false },
  },
});

async function fetchWithRetry(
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

/** Zet een branchnaam om naar een vaste commit, zodat meta.json precies vastlegt welke data het is. */
async function resolveCommit(ref: string): Promise<string | null> {
  if (SHA.test(ref)) return ref;
  try {
    const response = await fetchWithRetry(
      `https://api.github.com/repos/${REPOSITORY}/commits/${encodeURIComponent(ref)}`,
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
      `https://github.com/${REPOSITORY}.git`,
      ref,
    ]);
    const sha = stdout.split(/\s+/)[0] ?? '';
    if (SHA.test(sha)) return sha;
  } catch {
    // Geen git beschikbaar.
  }
  return null;
}

function describePath(issuePath: readonly PropertyKey[], data: unknown): string {
  const [first, ...rest] = issuePath;
  const tail = rest.map(String).join('.');
  if (typeof first === 'number' && Array.isArray(data)) {
    const record: unknown = data[first];
    const label = isIdentified(record)
      ? ` "${record.name}${record.version ? ` (${record.version})` : ''}"`
      : '';
    return `[${first}${label}]${tail ? `.${tail}` : ''}`;
  }
  return issuePath.length > 0 ? `.${issuePath.map(String).join('.')}` : '';
}

function validate<T>(label: string, schema: z.ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  const issues = result.error.issues;
  const lines = issues
    .slice(0, 25)
    .map((issue) => `  - ${label}${describePath(issue.path, data)}: ${issue.message}`);
  if (issues.length > 25) lines.push(`  … en nog ${issues.length - 25} fout(en)`);
  throw new SyncError(
    `Validatie van ${label} mislukt (${issues.length} fout(en)):\n${lines.join('\n')}`,
  );
}

function reportFixes(label: string, fixes: FixCounts): void {
  for (const [fix, count] of Object.entries(fixes)) {
    console.log(`  ↳ ${label}: ${fix} (${nl.format(count)}×)`);
  }
}

function warnUnknownKeys(label: string, data: unknown, knownKeys: readonly string[]): void {
  const unknown = findUnknownKeys(data, knownKeys);
  if (unknown.length > 0) {
    console.warn(`  ! ${label}: nieuwe velden in de bron worden genegeerd: ${unknown.join(', ')}`);
  }
}

/** Eén record per regel: compact en toch goed te vergelijken in git. */
const toJsonLines = (records: readonly unknown[]): string =>
  `[\n${records.map((record) => JSON.stringify(record)).join(',\n')}\n]\n`;

const aliasesToJson = (aliases: Record<string, number>): string => {
  const entries = Object.entries(aliases).sort(([a], [b]) => Number(a) - Number(b));
  return `{\n${entries.map(([key, value]) => `${JSON.stringify(key)}:${value}`).join(',\n')}\n}\n`;
};

async function readPrevious(file: string): Promise<Identified[] | null> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
    return Array.isArray(parsed) ? parsed.filter(isIdentified) : null;
  } catch {
    return null;
  }
}

function reportChanges(label: string, previous: Identified[] | null, next: Identified[]): void {
  if (previous === null) {
    console.log(`  ✔ ${label}: ${nl.format(next.length)} (eerste synchronisatie)`);
    return;
  }
  const { added, removed } = diffDataset(previous, next);
  console.log(
    `  ✔ ${label}: ${nl.format(next.length)} (+${nl.format(added.length)} nieuw, −${nl.format(removed.length)} verwijderd)`,
  );
  const show = (sign: string, names: string[]) => {
    for (const name of names.slice(0, 10)) console.log(`      ${sign} ${name}`);
    if (names.length > 10) console.log(`      … en nog ${nl.format(names.length - 10)}`);
  };
  show('+', added);
  show('−', removed);
}

async function main(): Promise<void> {
  const ref = args.ref;
  const outDir = path.resolve(args.out);

  console.log(`Bron: ${REPOSITORY} (${ref})`);
  const commit = await resolveCommit(ref);
  if (commit) console.log(`  commit ${commit}`);
  else console.warn(`  ! Commit kon niet worden bepaald; de data komt van '${ref}'.`);

  const base = `https://raw.githubusercontent.com/${REPOSITORY}/${commit ?? ref}/cdn/json`;
  const fetchJson = async (file: string): Promise<unknown> => {
    const response = await fetchWithRetry(`${base}/${file}`);
    return response.json() as Promise<unknown>;
  };
  const [rawEquipment, rawMonsters, rawSpells, rawAliases] = await Promise.all(
    ['equipment.json', 'monsters.json', 'spells.json', 'equipment_aliases.json'].map(fetchJson),
  );

  const normalizedEquipment = normalizeEquipment(rawEquipment);
  const normalizedMonsters = normalizeMonsters(rawMonsters);
  reportFixes('equipment', normalizedEquipment.fixes);
  reportFixes('monsters', normalizedMonsters.fixes);
  warnUnknownKeys('equipment', rawEquipment, Object.keys(equipmentPieceSchema.shape));
  warnUnknownKeys('monsters', rawMonsters, Object.keys(monsterSchema.shape));
  warnUnknownKeys('spells', rawSpells, Object.keys(spellSchema.shape));

  const equipment = validate('equipment', equipmentFileSchema, normalizedEquipment.data);
  const monsters = validate('monsters', monstersFileSchema, normalizedMonsters.data);
  const spells = validate('spells', spellsFileSchema, rawSpells);
  const aliases = validate('aliases', aliasesFileSchema, rawAliases);

  console.log('Validatie geslaagd:');
  reportChanges('items', await readPrevious(path.join(outDir, 'equipment.json')), equipment);
  reportChanges('monsters', await readPrevious(path.join(outDir, 'monsters.json')), monsters);
  console.log(`  ✔ spells: ${nl.format(spells.length)}`);
  console.log(`  ✔ aliassen: ${nl.format(Object.keys(aliases).length)}`);

  if (args['dry-run']) {
    console.log('Dry-run: er is niets geschreven.');
    return;
  }

  const outputs: Record<string, string> = {
    'equipment.json': toJsonLines(equipment),
    'monsters.json': toJsonLines(monsters),
    'spells.json': toJsonLines(spells),
    'equipment_aliases.json': aliasesToJson(aliases),
  };
  await mkdir(outDir, { recursive: true });
  const files: DataMeta['files'] = {};
  for (const [name, content] of Object.entries(outputs)) {
    await writeFile(path.join(outDir, name), content);
    files[name] = {
      bytes: Buffer.byteLength(content),
      sha256: createHash('sha256').update(content).digest('hex'),
    };
  }

  const meta: DataMeta = {
    syncedAt: new Date().toISOString(),
    upstream: { repository: REPOSITORY, ref, commit },
    counts: {
      equipment: equipment.length,
      monsters: monsters.length,
      spells: spells.length,
      aliases: Object.keys(aliases).length,
    },
    files,
  };
  await writeFile(path.join(outDir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`Klaar: data opgeslagen in ${path.relative(process.cwd(), outDir) || '.'}.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof SyncError ? `✖ ${error.message}` : error);
  process.exitCode = 1;
});
