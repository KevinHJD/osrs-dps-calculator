/**
 * npm run vendor-engine [-- --ref <commit>] [-- --from <map met een checkout>]
 *
 * Neemt de rekenkern van de OSRS Wiki DPS-calculator (weirdgloop/osrs-dps-calc, GPL-3.0)
 * letterlijk over in src/engine/wiki/. Alleen de imports worden aangepast:
 *  - `@/…`-paden worden relatieve paden;
 *  - afbeeldingen (`@/public/img/…`, `next/image`) worden tekst, de app heeft ze niet nodig;
 *  - JSON-data (`cdn/json/*.json`) komt uit shims/data.ts, zodat de app de data zelf laadt;
 *  - de paar hulpfuncties uit utils.ts en de stores komen in shims/ (zelfde code, zonder UI).
 * Daarnaast gaan de tests van de wiki-calculator mee naar src/engine/wiki/tests/.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const REPOSITORY = 'weirdgloop/osrs-dps-calc';
const DEFAULT_REF = '69eb3b45194c34c35a7f6aa976baea4f9b925ac4';
const OUT = path.resolve('src/engine/wiki');

const ENGINE_FILES = [
  'lib/BaseCalc.ts',
  'lib/CalcDetails.ts',
  'lib/Equipment.ts',
  'lib/EquipmentAliases.ts',
  'lib/HitDist.ts',
  'lib/Math.ts',
  'lib/MonsterScaling.ts',
  'lib/Monsters.ts',
  'lib/NPCVsPlayerCalc.ts',
  'lib/PlayerVsNPCCalc.ts',
  'lib/constants.ts',
  'lib/dists/bolts.ts',
  'lib/dists/claws.ts',
  'lib/scaling/ChambersOfXeric.ts',
  'lib/scaling/DefenceReduction.ts',
  'lib/scaling/Phases.ts',
  'lib/scaling/TheatreOfBlood.ts',
  'lib/scaling/TombsOfAmascut.ts',
  'lib/scaling/Vardorvis.ts',
  'types/Charts.ts',
  'types/Monster.ts',
  'types/Player.ts',
  'types/PlayerCombatStyle.ts',
  'types/Spell.ts',
  'types/SpellMax.ts',
  'enums/EquipmentCategory.ts',
  'enums/MonsterAttribute.ts',
  'enums/Potion.ts',
  'enums/Prayer.ts',
  'enums/UserIssueType.ts',
  'tests/utils/TestUtils.ts',
];

/** Tests van de wiki-calculator die niet meedraaien, met de reden. */
const SKIPPED_TESTS: Record<string, string> = {};

/** Kleine, gedocumenteerde aanpassingen aan overgenomen bestanden. */
const PATCHES: Record<string, { reason: string; search: string; replace: string }[]> = {
  'tests/calc/dists/claws.test.ts': [
    {
      reason: 'Lege describe-blokken mogen in Jest, maar niet in Vitest.',
      search: "describe('burning claws spec dist'",
      replace: "describe.skip('burning claws spec dist'",
    },
  ],
};

function applyPatches(file: string, source: string): string {
  let result = source;
  for (const patch of PATCHES[file] ?? []) {
    if (!result.includes(patch.search)) {
      throw new Error(`Patch voor ${file} past niet meer (${patch.reason})`);
    }
    result = result.replace(patch.search, `${patch.replace} /* aangepast: ${patch.reason} */`);
  }
  return result;
}

/** Modules die naar een shim gaan in plaats van naar een overgenomen bestand. */
const SHIMS: Record<string, string> = {
  '@/utils': 'shims/utils',
  '@/state/CalcStore': 'shims/CalcStore',
  '@/state/PlayerStore': 'shims/PlayerStore',
  '@jest/globals': 'vitest',
};

/** Declaraties uit upstream-bestanden die in een shim terechtkomen. */
const EXTRACTS = {
  utils: {
    file: 'utils.ts',
    names: [
      'FeatureStatus',
      'isDefined',
      'calculateCombatLevel',
      'keys',
      'typedMerge',
      'PotionMap',
      'getCombatStylesForCategory',
      'getDefaultCombatStyle',
    ],
  },
  CalcStore: { file: 'state/CalcStore.ts', names: ['UserIssue'] },
  PlayerStore: {
    file: 'state/PlayerStore.ts',
    names: ['createSkills', 'createEquipment', 'createBuffs'],
  },
} as const;

const { values: args } = parseArgs({
  options: {
    ref: { type: 'string', default: DEFAULT_REF },
    from: { type: 'string' },
  },
});

function checkout(ref: string): { dir: string; cleanup: () => void } {
  if (args.from) return { dir: path.resolve(args.from), cleanup: () => {} };
  const dir = mkdtempSync(path.join(tmpdir(), 'osrs-dps-calc-'));
  const git = (...gitArgs: string[]) =>
    execFileSync('git', ['-C', dir, ...gitArgs], { stdio: 'pipe' });
  git('init', '-q');
  git('remote', 'add', 'origin', `https://github.com/${REPOSITORY}.git`);
  git('fetch', '-q', '--depth', '1', 'origin', ref);
  git('checkout', '-q', 'FETCH_HEAD');
  return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

const toRelative = (fromFile: string, target: string): string => {
  const relative = path.posix.relative(path.posix.dirname(fromFile), target);
  return relative.startsWith('.') ? relative : `./${relative}`;
};

const missing = new Set<string>();

/** Past alleen de imports aan; de rest van de code blijft letterlijk gelijk. */
function rewriteImports(source: string, file: string, available: Set<string>): string {
  return source
    .replace(
      /^import (\w+) from '@\/public\/img\/[^']*\/([^'/]+)';$/gm,
      (_, name: string, image: string) => `const ${name} = '${image}';`,
    )
    .replace(
      /^import \{ StaticImageData \} from 'next\/image';$/m,
      'type StaticImageData = string;',
    )
    .replace(/^import \{ ([^}]+) \} from 'type-fest';$/gm, "import type { $1 } from 'type-fest';")
    .replace(
      /^import (\w+) from '(?:\.\.\/)+cdn\/json\/(\w+)\.json';$/gm,
      (_, name: string, dataset: string) =>
        `import { ${dataset}Data as ${name} } from '${toRelative(file, 'shims/data')}';`,
    )
    .replace(/from '(@\/[^']+|@jest\/globals)'/g, (_, specifier: string) => {
      const shim = SHIMS[specifier];
      if (shim) return `from '${shim === 'vitest' ? 'vitest' : toRelative(file, shim)}'`;
      const target = specifier.slice(2);
      if (!available.has(target)) missing.add(`${specifier} (in ${file})`);
      return `from '${toRelative(file, target)}'`;
    });
}

/** Haalt top-level declaraties op naam uit een bestand (tot en met de sluitende `}` op kolom 0). */
function extractDeclarations(source: string, names: readonly string[], file: string): string {
  const lines = source.split('\n');
  return names
    .map((name) => {
      const start = lines.findIndex((line) =>
        new RegExp(`^(export )?(const|function|enum|interface|type) ${name}\\b`).test(line),
      );
      if (start === -1) throw new Error(`Declaratie ${name} niet gevonden in ${file}`);
      let end = start;
      if (!lines[start]!.trimEnd().endsWith(';')) {
        end = lines.findIndex((line, index) => index > start && /^\}/.test(line));
      }
      const block = lines.slice(start, end + 1);
      if (!block[0]!.startsWith('export ')) block[0] = `export ${block[0]}`;
      return block.join('\n');
    })
    .join('\n\n');
}

/** Vervangt de JSON-imports van upstream: lege lijsten die de app vult met registerData(). */
const DATA_SHIM = `// Hoort bij de overgenomen rekenkern; gegenereerd door \`npm run vendor-engine\`.
import type { EquipmentPiece } from '../types/Player';
import type { Spell } from '../types/Spell';

/** Monster zoals in public/data/monsters.json. */
export interface RawMonster {
  id: number;
  name: string;
  version: string;
  image: string;
  level: number;
  size: number;
  speed: number;
  style: string[] | null;
  max_hit: string | number;
  skills: { atk: number; def: number; hp: number; magic: number; ranged: number; str: number };
  offensive: { atk: number; magic: number; magic_str: number; ranged: number; ranged_str: number; str: number };
  defensive: {
    stab: number; slash: number; crush: number; magic: number;
    light: number; standard: number; heavy: number; flat_armour: number;
  };
  attributes: string[];
  is_slayer_monster: boolean;
  weakness: { element: string; severity: number } | null;
  immunities: { burn: string | null };
}

/*
 * De wiki-calculator importeert zijn JSON-data rechtstreeks. Hier zijn het lijsten die de app (of de
 * testsetup) vult met registerData(), zodat de data niet in de JavaScript-bundel terechtkomt.
 */
export const equipmentData: EquipmentPiece[] = [];
export const monstersData: RawMonster[] = [];
export const spellsData: Spell[] = [];

export function registerData(data: {
  equipment: readonly EquipmentPiece[];
  monsters: readonly RawMonster[];
  spells: readonly Spell[];
}): void {
  equipmentData.splice(0, equipmentData.length, ...data.equipment);
  monstersData.splice(0, monstersData.length, ...data.monsters);
  spellsData.splice(0, spellsData.length, ...data.spells);
}
`;

const header = (source: string, commit: string) =>
  `// Overgenomen uit ${REPOSITORY}@${commit.slice(0, 7)} (GPL-3.0): ${source}\n` +
  `// Niet met de hand wijzigen: werk bij met \`npm run vendor-engine\`.\n`;

function write(file: string, content: string): void {
  const target = path.join(OUT, file);
  mkdirSync(path.dirname(target), { recursive: true });
  writeFileSync(target, content);
}

function main(): void {
  const { dir, cleanup } = checkout(args.ref);
  try {
    const commit = execFileSync('git', ['-C', dir, 'rev-parse', 'HEAD'], {
      encoding: 'utf8',
    }).trim();
    const read = (file: string) => readFileSync(path.join(dir, 'src', file), 'utf8');

    const testFiles = readdirSync(path.join(dir, 'src/tests/calc'), { recursive: true })
      .map(String)
      .filter((file) => file.endsWith('.test.ts'))
      .map((file) => `tests/calc/${file}`)
      .filter((file) => !(file in SKIPPED_TESTS))
      .sort();
    const files = [...ENGINE_FILES, ...testFiles];
    const available = new Set(files.map((file) => file.replace(/\.ts$/, '')));

    rmSync(OUT, { recursive: true, force: true });
    for (const file of files) {
      const source = applyPatches(file, rewriteImports(read(file), file, available));
      write(file, header(`src/${file}`, commit) + source);
    }

    // Shims: dezelfde code als upstream, zonder React, MobX, netwerk en afbeeldingen.
    const utilsSource = read(EXTRACTS.utils.file);
    const utilsImports = utilsSource
      .split('\n')
      .filter((line) => /^import /.test(line) && !/axios|RootStore/.test(line))
      .join('\n');
    write(
      'shims/utils.ts',
      header(`src/${EXTRACTS.utils.file} (selectie)`, commit) +
        rewriteImports(utilsImports, 'shims/utils.ts', available) +
        '\n\n' +
        extractDeclarations(utilsSource, EXTRACTS.utils.names, EXTRACTS.utils.file) +
        '\n',
    );
    write(
      'shims/CalcStore.ts',
      header(`src/${EXTRACTS.CalcStore.file} (selectie)`, commit) +
        `import UserIssueType from '../enums/UserIssueType';\n\n` +
        extractDeclarations(read(EXTRACTS.CalcStore.file), EXTRACTS.CalcStore.names, 'CalcStore') +
        '\n',
    );
    write(
      'shims/PlayerStore.ts',
      header(`src/${EXTRACTS.PlayerStore.file} (selectie)`, commit) +
        `import type { Player, PlayerEquipment, PlayerSkills } from '../types/Player';\n\ntype PlayerBuffs = Player['buffs'];\n` +
        `import { EquipmentCategory } from '../enums/EquipmentCategory';\n` +
        `import { getDefaultCombatStyle } from './utils';\n\n` +
        extractDeclarations(
          read(EXTRACTS.PlayerStore.file),
          EXTRACTS.PlayerStore.names,
          'PlayerStore',
        ) +
        `\n\n/** Lege speler met dezelfde standaardwaarden als PlayerStore (zonder MobX). */\n` +
        `export const createEmptyPlayer = (name = 'Loadout 1'): Player => ({\n` +
        `  uuid: name,\n  name,\n  style: getDefaultCombatStyle(EquipmentCategory.NONE),\n` +
        `  skills: createSkills(99),\n  boosts: createSkills(0),\n  equipment: createEquipment(),\n` +
        `  attackSpeed: 4,\n  prayers: [],\n  buffs: createBuffs(),\n  spell: null,\n` +
        `  bonuses: { str: 0, ranged_str: 0, magic_str: 0, prayer: 0 },\n` +
        `  offensive: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },\n` +
        `  defensive: { stab: 0, slash: 0, crush: 0, magic: 0, ranged: 0 },\n});\n`,
    );

    write('shims/data.ts', DATA_SHIM);

    if (missing.size > 0) {
      throw new Error(
        `Imports zonder overgenomen bestand of shim:\n  ${[...missing].join('\n  ')}`,
      );
    }

    write(
      'VERSION.json',
      `${JSON.stringify({ repository: REPOSITORY, commit, files: files.map((f) => `src/${f}`) }, null, 2)}\n`,
    );
    console.log(
      `Rekenkern overgenomen: ${REPOSITORY}@${commit.slice(0, 7)}, ${files.length} bestanden.`,
    );
  } finally {
    cleanup();
  }
}

main();
