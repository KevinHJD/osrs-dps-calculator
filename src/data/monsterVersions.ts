import type { Monster } from '../engine';
import { formatInteger } from '../ui/format';

/*
 * De versies van een monster in de keuzelijst. Sommige monsters staan meer dan eens met dezelfde
 * naam en versie in monsters.json, elk met een eigen id: Metzli valt aan met magic of met ranged,
 * de Outlaw uit Mudfoot's Big Adventure is er als ranger, mage en warrior, en de Totems van de
 * Nightmare met en zonder zwakte voor fire. Dat zijn aparte keuzes; de instelling bewaart het id
 * (zie resolveMonster). Zijn de stats precies gelijk (Fortress Guard vijf keer, Xamphur, Assassin),
 * dan is er één keuze: een tweede zou niets veranderen. Jhallan staat twee keer met hetzelfde id
 * in de data (1500 en 1 HP); de app en de rekenkern zoeken een monster op id, naam en versie en
 * nemen dan de eerste, dus de tweede is niet te kiezen.
 */

export interface MonsterVersion {
  /** Het monster waarmee de app rekent als je deze versie kiest. */
  monster: Monster;
  /** Id's van alle monsters met deze naam en versie en dezelfde stats, ook dat van `monster`. */
  ids: number[];
  /** Waarde in de keuzelijst: id en versie. */
  value: string;
  /** Tekst in de keuzelijst: de versie, met zo nodig een detail, bijv. "Standaard (ranged)". */
  label: string;
}

/** Wat de wiki als aanvalsstijl noemt, maar geen aanval is. */
const NO_ATTACK = new Set(['', 'none', 'n/a']);

/**
 * De aanvalsstijl van een monster in kleine letters, zonder opmaak uit de wiki: "ranged",
 * "crush/magic". null als het monster niet aanvalt (None, N/A) of de wiki niets noemt.
 */
export function attackStyleText(monster: Pick<Monster, 'style'>): string | null {
  const styles = (monster.style ?? [])
    .flatMap((style) => style.split(/\||<br\s*\/?>/i))
    .map((style) =>
      style
        .replace(/\p{Cc}/gu, '')
        .replace(/\s+/g, ' ')
        .trim()
        .toLowerCase(),
    )
    .filter((style) => !NO_ATTACK.has(style));
  return styles.length > 0 ? [...new Set(styles)].join('/') : null;
}

/** Sorteert de velden van elk object, zodat hun volgorde niet uitmaakt. */
const sortedFields = (_key: string, value: unknown): unknown =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
    ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => (a < b ? -1 : 1)))
    : value;

/**
 * Alles waarmee de rekenkern rekent (level, skills, bonussen, stijl, max hit, eigenschappen,
 * zwakte, immuniteiten …): elk veld behalve het id en het plaatje.
 */
const statsKey = ({ id, image, ...stats }: Monster): string => JSON.stringify(stats, sortedFields);

/**
 * Details om versies met hetzelfde label uit elkaar te houden, in deze volgorde. Het id is het
 * laatste redmiddel, als ze alleen verschillen in iets dat hier niet staat.
 */
const DETAILS: readonly ((monster: Monster) => string)[] = [
  (m) => attackStyleText(m) ?? 'geen aanval',
  (m) => `level ${m.level}`,
  (m) => `HP ${formatInteger(m.skills.hp)}`,
  (m) => `Defence ${m.skills.def}`,
  (m) => (m.weakness ? `zwakte ${m.weakness.element} ${m.weakness.severity}%` : 'geen zwakte'),
  (m) => `id ${m.id}`,
];

interface Draft {
  monster: Monster;
  ids: number[];
  details: string[];
}

const labelOf = ({ monster, details }: Draft): string => {
  const base = monster.version || 'Standaard';
  return details.length > 0 ? `${base} (${details.join(', ')})` : base;
};

/**
 * Geeft versies met hetzelfde label een detail: het eerste veld uit DETAILS dat binnen die groep
 * verschilt. Zijn er daarna nog gelijke labels, dan komt voor die versies het volgende veld erbij.
 */
function addDetails(drafts: readonly Draft[]): void {
  for (const detail of DETAILS) {
    const byLabel = new Map<string, Draft[]>();
    for (const draft of drafts) {
      const label = labelOf(draft);
      byLabel.set(label, [...(byLabel.get(label) ?? []), draft]);
    }
    for (const group of byLabel.values()) {
      if (new Set(group.map((draft) => detail(draft.monster))).size < 2) continue;
      for (const draft of group) draft.details.push(detail(draft.monster));
    }
  }
}

const cache = new WeakMap<readonly Monster[], MonsterVersion[]>();

/**
 * De versies om uit te kiezen, uit alle monsters met één naam (in de volgorde van de data): één per
 * id en versie, behalve als een eerdere met dezelfde versie precies dezelfde stats heeft.
 */
export function monsterVersions(monsters: readonly Monster[]): MonsterVersion[] {
  const cached = cache.get(monsters);
  if (cached) return cached;
  const drafts: Draft[] = [];
  const values = new Set<string>();
  const byStats = new Map<string, Draft>();
  for (const monster of monsters) {
    const value = `${monster.id}|${monster.version}`;
    if (values.has(value)) continue;
    values.add(value);
    const key = statsKey(monster);
    const same = byStats.get(key);
    if (same) {
      same.ids.push(monster.id);
      continue;
    }
    const draft: Draft = { monster, ids: [monster.id], details: [] };
    byStats.set(key, draft);
    drafts.push(draft);
  }
  addDetails(drafts);
  const versions = drafts.map((draft) => ({
    monster: draft.monster,
    ids: draft.ids,
    value: `${draft.monster.id}|${draft.monster.version}`,
    label: labelOf(draft),
  }));
  cache.set(monsters, versions);
  return versions;
}

/** De versie in de keuzelijst waar dit monster onder valt. */
export const versionOf = (
  versions: readonly MonsterVersion[],
  monster: Monster,
): MonsterVersion | undefined =>
  versions.find((v) => v.monster.version === monster.version && v.ids.includes(monster.id));
