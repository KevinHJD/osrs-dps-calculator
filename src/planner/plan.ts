import { diaryLamp, lampAllowsSkill, TEARS_MIN_QP, tearsXp } from './rewards';
import type {
  GuideStep,
  Lamp,
  MethodKind,
  QuestSkillRequirement,
  QuestsFile,
  TrainingMethod,
} from './schema';
import { SKILL_UNLOCK_QUEST, skillName, TEARS_ORDER, type SkillId } from './skills';
import { levelForXp, MAX_XP, xpForLevel } from './xp';

/*
 * De rekenkern van de trainingsplanner. Een route van je huidige XP naar je doel bestaat uit:
 * 1. gratis XP: quests (in de volgorde van de optimale questgids), lampen, achievement diaries en
 *    Tears of Guthix, telkens zodra je level hoog genoeg is;
 * 2. trainen: per level de beste methode volgens de gekozen strategie, tot het volgende level
 *    waarop een quest of lamp vrijkomt, of tot je doel.
 * Alles is puur en deterministisch, zodat het in tests en in de browser hetzelfde uitkomt.
 */

export type AccountType = 'main' | 'ironman';
export type Strategy = 'snelst' | 'goedkoopst' | 'ironman' | 'afk';
/** Waar lampen heen gaan: zoals de optimale gids ze verdeelt, allemaal naar deze skill, of niet. */
export type LampMode = 'gids' | 'doel' | 'geen';
export type GuideId = keyof QuestsFile['guides'];

export interface PlanInput {
  skill: SkillId;
  startXp: number;
  targetLevel: number;
  account: AccountType;
  /** Alleen free-to-play-methodes. */
  f2p: boolean;
  strategy: Strategy;
  sources: { quests: boolean; diaries: boolean; tears: boolean; training: boolean };
  lampMode: LampMode;
  guide: GuideId;
  /** Aantal stappen van de gids dat al klaar is (de volgende stap heeft deze index). */
  guideDone: number;
  /** Hard en elite diaries buiten de gids die je nog gaat halen (alleen bij lampen op deze skill). */
  extraDiaries: { hard: number; elite: number };
  tears: { weeks: number; questPoints: number; lumbridgeHard: boolean };
  kinds: Record<MethodKind, boolean>;
  /** Methodes die je niet wilt gebruiken. */
  excluded: readonly string[];
  /** Bekende levels van andere skills, voor de eisen van methodes en quests (leeg = onbekend). */
  levels: Partial<Record<SkillId, number>>;
}

export interface PlanData {
  quests: QuestsFile;
  methods: readonly TrainingMethod[];
}

export type RewardSource = 'quest' | 'lamp' | 'diary' | 'tears';

interface StepBase {
  fromXp: number;
  toXp: number;
  fromLevel: number;
  toLevel: number;
  /** XP in deze skill. */
  xp: number;
}

export interface RewardStep extends StepBase {
  type: 'reward';
  source: RewardSource;
  title: string;
  page: string | null;
  /** Uitleg, bijv. "2 × 10.000 XP (lamp, vanaf level 30)". */
  note: string | null;
  /** Skill-eisen van de quest die je (volgens de bekende levels) nog niet haalt. */
  missing: QuestSkillRequirement[];
}

export interface TrainStep extends StepBase {
  type: 'train';
  method: TrainingMethod;
  hours: number;
  /** Aantal acties (potions, logs, rondes …) als de methode een vaste XP per actie heeft. */
  actions: number | null;
  /** Andere methodes die op dit punt ook kunnen, beste eerst. */
  alternatives: TrainingMethod[];
  warnings: string[];
}

export interface BlockedStep extends StepBase {
  type: 'blocked';
  reason: string;
}

export type PlanStep = RewardStep | TrainStep | BlockedStep;

export interface RemainingReward {
  title: string;
  page: string | null;
  xp: number;
  /** Level in deze skill dat nodig is voor de quest of de lamp. */
  needLevel: number;
  /** Kan pas op een hoger level dan je aan het eind van de route hebt. */
  blocked: boolean;
}

export interface Plan {
  skill: SkillId;
  startXp: number;
  endXp: number;
  targetXp: number;
  reached: boolean;
  steps: PlanStep[];
  totals: Record<RewardSource | 'train', number>;
  hours: number;
  /** Gratis XP die niet in de route zit: niet meer nodig voor je doel, of (nog) niet haalbaar. */
  remaining: RemainingReward[];
  /** Trainingsdoelen voor deze skill die de gids noemt in de stappen die nog komen. */
  checkpoints: GuideCheckpoint[];
}

export interface GuideCheckpoint {
  level: number;
  /** De stap waarvoor je dat level nodig hebt. */
  before: string;
  /** Nummer van die stap in de gids (vanaf 1). */
  step: number;
}

/* ---------- Trainingsmethodes ---------- */

/** XP per uur van een methode op een level (lineair tussen de opgegeven punten). */
export function rateAt(method: TrainingMethod, level: number): number {
  let previous: TrainingMethod['rates'][number] | undefined;
  for (const point of method.rates) {
    if (level <= point.level) {
      if (!previous) return point.xpPerHour;
      const t = (level - previous.level) / (point.level - previous.level || 1);
      return previous.xpPerHour + t * (point.xpPerHour - previous.xpPerHour);
    }
    previous = point;
  }
  return previous?.xpPerHour ?? 0;
}

/** GP per XP als de methode geen bedrag heeft: achteraan bij "goedkoopst". */
const UNKNOWN_COST = 1e6;

/** Weging van de moeite voor supplies bij "slimst (ironman)": 0 = geen supplies, 3 = lastig. */
export const SUPPLY_EFFORT_FACTOR = [1, 0.9, 0.75, 0.55] as const;
/**
 * "Goedkoopst" voor een ironman: weinig supplies telt veel zwaarder dan bij "slimst", maar een
 * methode zonder supplies met heel weinig XP per uur wint niet automatisch.
 */
export const CHEAP_EFFORT_FACTOR = [1, 0.6, 0.3, 0.12] as const;
/** Extra gewicht voor wat de Ironman Guide aanraadt, en per skill die ook profiteert. */
export const RECOMMENDED_FACTOR = 1.3;
export const SYNERGY_FACTOR = 0.08;

/**
 * "Slimst (ironman)": XP per uur, gewogen naar de moeite voor supplies, met voorrang voor wat de
 * Ironman Guide aanraadt en voor methodes die ook andere skills helpen.
 */
export const ironmanValue = (method: TrainingMethod, rate: number): number =>
  rate *
  SUPPLY_EFFORT_FACTOR[method.ironman.supplyEffort] *
  (method.ironman.recommended ? RECOMMENDED_FACTOR : 1) *
  (1 + SYNERGY_FACTOR * (method.feeds?.length ?? 0));

/** Rangorde van een methode bij een strategie: hoger is beter, van links naar rechts. */
export function methodScore(
  method: TrainingMethod,
  level: number,
  strategy: Strategy,
  account: AccountType,
): number[] {
  const rate = rateAt(method, level);
  switch (strategy) {
    case 'snelst':
      return [rate];
    case 'goedkoopst':
      return account === 'ironman'
        ? [rate * CHEAP_EFFORT_FACTOR[method.ironman.supplyEffort]]
        : [-(method.main.gpPerXp ?? UNKNOWN_COST), rate];
    case 'ironman':
      return [ironmanValue(method, rate)];
    case 'afk':
      return [-method.intensity, rate];
  }
}

const compareScores = (a: number[], b: number[]): number => {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const diff = (b[i] ?? 0) - (a[i] ?? 0);
    if (Math.abs(diff) > 1e-9) return diff;
  }
  return 0;
};

/** Combat level uit de levels, of null als niet alle zeven combat skills bekend zijn. */
export function combatLevel(levels: Partial<Record<SkillId, number>>): number | null {
  const { attack, strength, defence, hitpoints, prayer, ranged, magic } = levels;
  if (
    attack === undefined ||
    strength === undefined ||
    defence === undefined ||
    hitpoints === undefined ||
    prayer === undefined ||
    ranged === undefined ||
    magic === undefined
  )
    return null;
  const base = 0.25 * (defence + hitpoints + Math.floor(prayer / 2));
  const melee = 0.325 * (attack + strength);
  const range = 0.325 * Math.floor((3 * ranged) / 2);
  const mage = 0.325 * Math.floor((3 * magic) / 2);
  return Math.floor(base + Math.max(melee, range, mage));
}

/** Waarom een methode op dit level niet mee mag doen, of null als hij mag. */
export function methodBlocker(
  method: TrainingMethod,
  level: number,
  input: Pick<PlanInput, 'account' | 'f2p' | 'kinds' | 'excluded' | 'levels'>,
): string | null {
  if (input.excluded.includes(method.id)) return 'uitgezet';
  if (!input.kinds[method.kind]) return 'soort uitgezet';
  if (input.f2p && method.members) return 'members';
  if (input.account === 'ironman' && !method.ironman.viable) return 'niet voor ironmen';
  if (level < method.minLevel) return `vanaf level ${method.minLevel}`;
  if (method.maxLevel !== undefined && level >= method.maxLevel)
    return `tot level ${method.maxLevel}`;
  for (const req of method.requirements.skills ?? []) {
    const known = input.levels[req.skill];
    if (known !== undefined && known < req.level) return `${req.level} ${req.skill} nodig`;
  }
  const combat = method.requirements.combat;
  if (combat !== undefined) {
    const known = combatLevel(input.levels);
    if (known !== null && known < combat) return `combat ${combat} nodig`;
  }
  return null;
}

/** Alle methodes die op dit level mogen, beste eerst volgens de strategie. */
export function rankMethods(
  methods: readonly TrainingMethod[],
  skill: SkillId,
  level: number,
  input: Pick<PlanInput, 'account' | 'f2p' | 'kinds' | 'excluded' | 'levels' | 'strategy'>,
): TrainingMethod[] {
  return methods
    .filter((m) => m.skill === skill && methodBlocker(m, level, input) === null)
    .map((m) => ({ m, score: methodScore(m, level, input.strategy, input.account) }))
    .sort((a, b) => compareScores(a.score, b.score) || a.m.minLevel - b.m.minLevel)
    .map(({ m }) => m);
}

/* ---------- Gratis XP ---------- */

interface RewardEvent {
  title: string;
  page: string | null;
  source: RewardSource;
  /** Vaste XP in deze skill. */
  fixed: number;
  /** Level in deze skill om de quest te kunnen doen. */
  needLevel: number;
  lamp: number;
  lampMinLevel: number;
  lampNote: string | null;
  requirements: QuestSkillRequirement[];
}

const fmt = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 1 });

/** "Lamp: 4 × 30.000 XP" of "Diary-lamp: 7.500 XP, vanaf level 40". */
function lampNote(lamps: readonly Lamp[], kind: 'diary' | 'quest'): string {
  const parts = lamps.map((lamp) => {
    const amount = `${lamp.count > 1 ? `${lamp.count} × ` : ''}${fmt.format(lamp.xp)} XP`;
    return `${amount}${lamp.minLevel > 0 ? `, vanaf level ${lamp.minLevel}` : ''}`;
  });
  return `${kind === 'diary' ? 'Diary-lamp' : 'Lamp'}: ${parts.join(' + ')}`;
}

function guideEvents(input: PlanInput, data: QuestsFile): RewardEvent[] {
  const events: RewardEvent[] = [];
  const guide: readonly GuideStep[] = data.guides[input.guide];
  guide.forEach((step, index) => {
    if (index < input.guideDone) return;
    const isDiary = step.kind === 'diary';
    if (isDiary ? !input.sources.diaries : !input.sources.quests) return;
    const quest = step.page ? data.quests[step.page] : undefined;
    const requirement = quest?.skills.find((r) => r.skill === input.skill);
    let fixed = step.fixed[input.skill] ?? 0;
    let lamp = 0;
    let lampMinLevel = 0;
    let note: string | null = null;
    const allowing = step.lamps.filter((l) => lampAllowsSkill(l, input.skill));
    // XP in de gids boven de vaste beloning: lamp-XP als er een lamp voor deze skill is, anders
    // XP die de wiki niet als vaste beloning noemt (bijv. XP tijdens de quest) en die telt altijd.
    const extra = Math.max(0, (step.xp[input.skill] ?? 0) - fixed);
    if (allowing.length === 0) fixed += extra;
    else if (input.lampMode === 'gids' && extra > 0) {
      lamp = extra;
      lampMinLevel = Math.min(...allowing.map((l) => l.minLevel));
      const all = allowing.reduce((sum, l) => sum + l.xp * l.count, 0);
      note = lampNote(allowing, isDiary ? 'diary' : 'quest');
      if (extra < all) note += ` (de gids zet hier ${fmt.format(extra)} XP op)`;
    } else if (input.lampMode === 'doel') {
      lamp = allowing.reduce((sum, l) => sum + l.xp * l.count, 0);
      lampMinLevel = Math.min(...allowing.map((l) => l.minLevel));
      note = lampNote(allowing, isDiary ? 'diary' : 'quest');
    }
    if (fixed + lamp <= 0) return;
    events.push({
      title: step.title,
      page: step.page,
      source: isDiary ? 'diary' : 'quest',
      fixed,
      needLevel: requirement?.level ?? 0,
      lamp,
      lampMinLevel,
      lampNote: note,
      requirements: quest?.skills ?? [],
    });
  });
  return events;
}

function extraDiaryEvents(input: PlanInput): RewardEvent[] {
  if (!input.sources.diaries || input.lampMode !== 'doel') return [];
  const events: RewardEvent[] = [];
  const add = (tier: 'hard' | 'elite', count: number) => {
    if (count <= 0) return;
    // Karamja geeft bij hard een kleinere lamp; tel die als laatste van de twaalf.
    const regular = diaryLamp(null, tier);
    const karamja = diaryLamp('Karamja', tier);
    const lamps: Lamp[] = [{ ...regular, count: Math.min(count, 11) }];
    if (count >= 12) lamps.push(karamja);
    for (const lamp of lamps)
      events.push({
        title: `${tier === 'hard' ? 'Hard' : 'Elite'} achievement diaries`,
        page: 'Achievement Diary',
        source: 'diary',
        fixed: 0,
        needLevel: 0,
        lamp: lamp.xp * lamp.count,
        lampMinLevel: lamp.minLevel,
        lampNote: lampNote([lamp], 'diary'),
        requirements: [],
      });
  };
  add('hard', Math.min(12, input.extraDiaries.hard));
  add('elite', Math.min(12, input.extraDiaries.elite));
  return events;
}

/** Quest points na een aantal stappen van de gids (voor Tears of Guthix). */
export const guideQuestPoints = (guide: readonly GuideStep[], done: number): number =>
  guide.slice(0, done).reduce((sum, step) => sum + step.qp, 0);

/**
 * Naar welke skill Tears of Guthix nu gaat: de skill met de minste XP (bij gelijke XP de eerste
 * in de volgorde van de game). Null als niet alle skills bekend zijn.
 */
export function tearsSkill(xp: Partial<Record<SkillId, number>>): SkillId | null {
  let best: SkillId | null = null;
  for (const skill of TEARS_ORDER) {
    const value = xp[skill];
    if (value === undefined) return null;
    if (best === null || value < (xp[best] ?? Infinity)) best = skill;
  }
  return best;
}

/* ---------- De route ---------- */

export function buildPlan(input: PlanInput, data: PlanData): Plan {
  const skill = input.skill;
  const targetLevel = Math.min(99, Math.max(2, Math.trunc(input.targetLevel)));
  const targetXp = xpForLevel(targetLevel);
  const startXp = Math.min(MAX_XP, Math.max(0, input.startXp));
  let xp = startXp;
  const steps: PlanStep[] = [];
  const totals: Plan['totals'] = { quest: 0, lamp: 0, diary: 0, tears: 0, train: 0 };
  let hours = 0;
  const events = [...guideEvents(input, data.quests), ...extraDiaryEvents(input)];

  const gain = (amount: number) => {
    const from = xp;
    xp = Math.min(MAX_XP, xp + amount);
    return {
      fromXp: from,
      toXp: xp,
      fromLevel: levelForXp(from),
      toLevel: levelForXp(xp),
      xp: xp - from,
    };
  };

  const missingFor = (event: RewardEvent) =>
    event.requirements.filter((r) => {
      if (r.skill === 'combat' || r.skill === skill) return false;
      const known = input.levels[r.skill];
      return known !== undefined && known < r.level;
    });

  const applyRewards = () => {
    let changed = true;
    while (changed && xp < targetXp) {
      changed = false;
      for (const event of events) {
        if (xp >= targetXp) break;
        const level = levelForXp(xp);
        const fixedNow = event.fixed > 0 && level >= event.needLevel;
        const lampNow = event.lamp > 0 && level >= Math.max(event.needLevel, event.lampMinLevel);
        if (!fixedNow && !lampNow) continue;
        const fixed = fixedNow ? event.fixed : 0;
        const lamp = lampNow ? event.lamp : 0;
        const laterLamp = fixedNow && !lampNow && event.lamp > 0;
        const notes = [
          lamp > 0 ? event.lampNote : null,
          laterLamp ? `lamp later, vanaf level ${event.lampMinLevel}` : null,
        ].filter((n): n is string => n !== null);
        const source: RewardSource =
          event.source === 'diary' ? 'diary' : fixed > 0 ? 'quest' : 'lamp';
        steps.push({
          type: 'reward',
          source,
          title: event.title,
          page: event.page,
          note: notes.length > 0 ? notes.join(' · ') : null,
          missing: fixed > 0 ? missingFor(event) : [],
          ...gain(fixed + lamp),
        });
        if (event.source === 'diary') totals.diary += fixed + lamp;
        else {
          totals.quest += fixed;
          totals.lamp += lamp;
        }
        if (fixedNow) event.fixed = 0;
        if (lampNow) event.lamp = 0;
        changed = true;
      }
    }
  };

  const applyTears = () => {
    if (!input.sources.tears || input.tears.weeks <= 0 || xp >= targetXp) return;
    if (input.tears.questPoints < TEARS_MIN_QP) return;
    const from = xp;
    let weeks = 0;
    while (weeks < input.tears.weeks && xp < targetXp) {
      const amount = tearsXp(xp, input.tears.questPoints, input.tears.lumbridgeHard);
      if (amount <= 0) break;
      xp = Math.min(MAX_XP, xp + amount);
      weeks++;
    }
    if (weeks === 0) return;
    totals.tears += xp - from;
    steps.push({
      type: 'reward',
      source: 'tears',
      title: `Tears of Guthix, ${weeks} ${weeks === 1 ? 'week' : 'weken'}`,
      page: 'Tears of Guthix (minigame)',
      note: `±${fmt.format(Math.round((xp - from) / weeks))} XP per week bij ${input.tears.questPoints} quest points`,
      missing: [],
      fromXp: from,
      toXp: xp,
      fromLevel: levelForXp(from),
      toLevel: levelForXp(xp),
      xp: xp - from,
    });
  };

  const completedQuests = new Set(
    data.quests.guides[input.guide]
      .slice(0, input.guideDone)
      .map((step) => step.page)
      .filter((page): page is string => page !== null),
  );

  const train = (goalXp: number): boolean => {
    while (xp < goalXp) {
      const level = levelForXp(xp);
      const ranked = rankMethods(data.methods, skill, level, input);
      const method = ranked[0];
      const levelEnd = Math.min(goalXp, xpForLevel(level + 1));
      if (!method) {
        const first = Math.min(
          ...data.methods.filter((m) => m.skill === skill).map((m) => m.minLevel),
        );
        const unlock = SKILL_UNLOCK_QUEST[skill];
        steps.push({
          type: 'blocked',
          reason:
            unlock && level < first
              ? `${skillName(skill)} kun je pas trainen na de quest ${unlock}. Zet de bron "Quests" aan, of vul je huidige level in als je de quest al hebt gedaan.`
              : 'Geen trainingsmethode die past bij je filters. Zet meer soorten methodes aan of haal een uitsluiting weg.',
          fromXp: xp,
          toXp: xp,
          fromLevel: level,
          toLevel: level,
          xp: 0,
        });
        return false;
      }
      const amount = levelEnd - xp;
      const stepHours = amount / rateAt(method, level);
      const previous = steps[steps.length - 1];
      if (previous?.type === 'train' && previous.method.id === method.id) {
        previous.toXp = levelEnd;
        previous.toLevel = levelForXp(levelEnd);
        previous.xp += amount;
        previous.hours += stepHours;
        previous.actions = method.xpPerAction ? Math.ceil(previous.xp / method.xpPerAction) : null;
        // Alternatieven van het laatste level: daar kunnen nieuwe methodes bij zijn gekomen.
        previous.alternatives = ranked.slice(1, 4);
      } else {
        const warnings: string[] = [];
        if (input.guideDone > 0)
          for (const quest of method.requirements.quests ?? [])
            if (!completedQuests.has(quest)) warnings.push(`Vereist de quest ${quest}`);
        steps.push({
          type: 'train',
          method,
          alternatives: ranked.slice(1, 4),
          warnings,
          hours: stepHours,
          actions: method.xpPerAction ? Math.ceil(amount / method.xpPerAction) : null,
          fromXp: xp,
          toXp: levelEnd,
          fromLevel: level,
          toLevel: levelForXp(levelEnd),
          xp: amount,
        });
      }
      totals.train += amount;
      hours += stepHours;
      xp = levelEnd;
    }
    return true;
  };

  applyRewards();
  applyTears();
  applyRewards();
  while (xp < targetXp && input.sources.training) {
    const level = levelForXp(xp);
    const unlocks = events
      .flatMap((e) => [
        e.fixed > 0 ? e.needLevel : 0,
        e.lamp > 0 ? Math.max(e.needLevel, e.lampMinLevel) : 0,
      ])
      .filter((l) => l > level && l < targetLevel);
    const stop = unlocks.length > 0 ? Math.min(...unlocks) : targetLevel;
    if (!train(xpForLevel(stop))) break;
    applyRewards();
  }

  const endLevel = levelForXp(xp);
  const remaining: RemainingReward[] = events
    .filter((e) => e.fixed > 0 || e.lamp > 0)
    .map((e) => {
      const needLevel = Math.max(e.needLevel, e.fixed > 0 ? 0 : e.lampMinLevel);
      return {
        title: e.title,
        page: e.page,
        xp: e.fixed + e.lamp,
        needLevel,
        blocked: needLevel > endLevel,
      };
    });

  const checkpoints: GuideCheckpoint[] = data.quests.guides[input.guide].flatMap((step, index) =>
    index < input.guideDone
      ? []
      : step.train
          .filter((t) => t.skill === skill && xpForLevel(t.level) > startXp)
          .map((t) => ({ level: t.level, before: step.title, step: index + 1 })),
  );

  return {
    skill,
    startXp,
    endXp: xp,
    targetXp,
    reached: xp >= targetXp,
    steps,
    totals,
    hours,
    remaining,
    checkpoints,
  };
}
