import { rateAt } from './plan';
import type { QuestsFile, TrainingMethod } from './schema';
import type { SkillId } from './skills';
import { levelForXp, xpForLevel } from './xp';

/*
 * Skill calculator en skill guide: per methode hoeveel acties, tijd en kosten het kost om van je
 * huidige XP naar je doel te komen, en wat er per level vrijkomt.
 */

export interface MethodEstimate {
  method: TrainingMethod;
  /** Level waarop je met deze methode begint (je huidige level, of later als de methode dat vraagt). */
  fromLevel: number;
  /** Level waarop je stopt: je doel, of eerder als de methode daarna niet meer loont. */
  toLevel: number;
  /** XP die je met deze methode traint. */
  xp: number;
  /** True als deze methode alleen al je hele traject dekt. */
  covers: boolean;
  /** Aantal acties (potions, logs …) als de methode een vaste XP per actie heeft. */
  actions: number | null;
  hours: number;
  /** Kosten voor een normaal account in GP (negatief = winst), of null als onbekend. */
  gp: number | null;
}

/**
 * Wat een methode kost voor het stuk van je traject waarin hij bruikbaar is. Null als de methode
 * pas op of na je doel begint, of al voorbij zijn bruikbare levels is.
 */
export function estimateMethod(
  method: TrainingMethod,
  startXp: number,
  targetXp: number,
): MethodEstimate | null {
  const fromXp = Math.max(startXp, xpForLevel(method.minLevel));
  const endXp =
    method.maxLevel === undefined ? targetXp : Math.min(targetXp, xpForLevel(method.maxLevel));
  if (endXp <= fromXp) return null;
  let hours = 0;
  for (let xp = fromXp; xp < endXp;) {
    const level = levelForXp(xp);
    const next = Math.min(endXp, xpForLevel(level + 1));
    hours += (next - xp) / rateAt(method, level);
    xp = next;
  }
  const amount = endXp - fromXp;
  return {
    method,
    fromLevel: levelForXp(fromXp),
    toLevel: levelForXp(endXp),
    xp: amount,
    covers: fromXp <= startXp && endXp >= targetXp,
    actions: method.xpPerAction ? Math.ceil(amount / method.xpPerAction) : null,
    hours,
    gp: method.main.gpPerXp === null ? null : Math.round(method.main.gpPerXp * amount),
  };
}

export type UnlockKind = 'methode' | 'quest' | 'gids';

export interface Unlock {
  level: number;
  kind: UnlockKind;
  title: string;
  /** Wiki-pagina (bij een methode: de bron, met sectie). */
  page: string | null;
  note: string | null;
}

/**
 * Skill guide: per level wat er vrijkomt. Trainingsmethodes (vanaf hun minimumlevel), quests met
 * een eis in deze skill, en de trainingsdoelen die de optimale questgids noemt.
 */
export function skillUnlocks(
  skill: SkillId,
  methods: readonly TrainingMethod[],
  quests: QuestsFile,
  guide: keyof QuestsFile['guides'],
): Unlock[] {
  const unlocks: Unlock[] = [];
  for (const method of methods) {
    if (method.skill !== skill) continue;
    unlocks.push({
      level: method.minLevel,
      kind: 'methode',
      title: method.name,
      page: method.source,
      note: null,
    });
  }
  for (const quest of Object.values(quests.quests)) {
    const req = quest.skills.find((r) => r.skill === skill);
    if (!req) continue;
    unlocks.push({
      level: req.level,
      kind: 'quest',
      title: quest.name,
      page: quest.name,
      note: req.boostable ? 'boostbaar' : null,
    });
  }
  quests.guides[guide].forEach((step, index) => {
    for (const train of step.train) {
      if (train.skill !== skill) continue;
      unlocks.push({
        level: train.level,
        kind: 'gids',
        title: `Train tot ${train.level} vóór ${step.title}`,
        page: null,
        note: `stap ${index + 1} in de gids`,
      });
    }
  });
  const order: Record<UnlockKind, number> = { gids: 0, quest: 1, methode: 2 };
  return unlocks.sort(
    (a, b) => a.level - b.level || order[a.kind] - order[b.kind] || a.title.localeCompare(b.title),
  );
}
