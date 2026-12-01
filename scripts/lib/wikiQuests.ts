import { diaryLamp, parseDiaryTitle } from '../../src/planner/rewards';
import type {
  GuideStep,
  GuideStepKind,
  Lamp,
  QuestSkillRequirement,
  XpReward,
} from '../../src/planner/schema';
import { skillFromName, type SkillId } from '../../src/planner/skills';

/*
 * Pure functies die wikitekst van de OSRS Wiki omzetten naar questdata voor de trainingsplanner.
 * Ze staan los van het ophalen, zodat de tests ze met vaste voorbeelden kunnen controleren.
 */

const LINK = /\[\[(?!File:|Image:|Category:)([^\]|]+)(?:\|([^\]]*))?\]\]/;

/** Eerste wiki-link in een stuk tekst: doelpagina (zonder #-deel) en de volledige link. */
export function firstLink(text: string): { page: string; target: string } | null {
  const match = LINK.exec(text);
  if (!match?.[1]) return null;
  const target = match[1].trim();
  return { page: target.split('#')[0]!.trim(), target };
}

/** Wikitekst naar platte tekst: links, eenvoudige templates en opmaak eruit. */
export function plainText(text: string): string {
  return text
    .replace(/\[\[(?:File|Image):[^\]]*\]\]/g, '')
    .replace(/\[\[([^\]|]+)\|([^\]]*)\]\]/g, '$2')
    .replace(/\[\[([^\]]+)\]\]/g, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/'''?/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const toNumber = (text: string): number => Number(text.replace(/,/g, ''));

/* ---------- Quest experience rewards ---------- */

export interface QuestXpEntry {
  members: boolean;
  xp: XpReward;
}

/**
 * Leest de pagina "Quest experience rewards": per skill een tabel met quests en hun vaste
 * XP-beloning. Sleutel is de data-rowid (bijv. "Recipe for Disaster/Freeing Evil Dave") of
 * anders de eerste link in de rij.
 */
export function parseQuestXpPage(wikitext: string): Map<string, QuestXpEntry> {
  const result = new Map<string, QuestXpEntry>();
  const heading = /^===\s*\{\{plink\|([A-Za-z]+)\|[^}]*\}\}\s*===\s*$/gm;
  const headings = [...wikitext.matchAll(heading)];
  headings.forEach((match, index) => {
    const skill = skillFromName(match[1] ?? '');
    if (!skill) return;
    const start = (match.index ?? 0) + match[0].length;
    const nextHeading = headings[index + 1]?.index ?? wikitext.length;
    const nextSection = wikitext.slice(start).search(/^==[^=]/m);
    const end = Math.min(nextHeading, nextSection === -1 ? Infinity : start + nextSection);
    for (const chunk of wikitext.slice(start, end).split(/\n\|-/)) {
      const rowId = /^\s*data-rowid="([^"]+)"/.exec(chunk)?.[1];
      const link = firstLink(chunk);
      const key = rowId ?? link?.page;
      if (!key) continue;
      const templated = /\{\{\+=\|[a-z]+\|([\d,.]+)/i.exec(chunk)?.[1];
      const plain = /\|\s*(?:Yes|No)\s*\|\|\s*([\d,.]+)/.exec(chunk)?.[1];
      const xp = toNumber(templated ?? plain ?? '');
      if (!Number.isFinite(xp) || xp <= 0) continue;
      const members = (/\|\s*(Yes|No)\s*\|\|/.exec(chunk)?.[1] ?? 'Yes') === 'Yes';
      const entry = result.get(key) ?? { members, xp: {} };
      entry.xp[skill] = (entry.xp[skill] ?? 0) + xp;
      result.set(key, entry);
    }
  });
  return result;
}

/* ---------- Module:SkillChoice (lampen en tomes van quests) ---------- */

/** Leest de Lua-tabel van Module:SkillChoice: per quest de keuzebeloningen. */
export function parseSkillChoiceModule(lua: string): Map<string, Lamp[]> {
  const result = new Map<string, Lamp[]>();
  const start = lua.indexOf('questList');
  const end = lua.indexOf('\nfunction', start);
  const block = lua.slice(start, end === -1 ? undefined : end);
  for (const entry of block.split(/\n\t\{/).slice(1)) {
    const name = /name\s*=\s*(['"])((?:\\.|(?!\1).)*)\1/.exec(entry)?.[2]?.replace(/\\(.)/g, '$1');
    const rewards = /rewards\s*=\s*\{\s*(\d+)\s*,\s*(\d+)/.exec(entry);
    if (!name || !rewards) continue;
    const xp = Number(rewards[1]);
    const count = Number(rewards[2]);
    let minLevel = 0;
    let skills: SkillId[] | null = null;
    const numeric = /restrictions\s*=\s*(\d+)/.exec(entry);
    const listed = /restrictions\s*=\s*'([^']*)'/.exec(entry);
    if (numeric?.[1]) minLevel = Number(numeric[1]);
    else if (listed?.[1] && listed[1].trim() !== 'None') {
      skills = listed[1]
        .split(/\s+|<br\s*\/?>/)
        .map((word) => skillFromName(word))
        .filter((skill): skill is SkillId => skill !== null);
    }
    const noteLevel = /at least level (\d+)/i.exec(entry)?.[1];
    if (noteLevel) minLevel = Math.max(minLevel, Number(noteLevel));
    const lamp: Lamp = { xp, count, minLevel, skills };
    result.set(name, [...(result.get(name) ?? []), lamp]);
    // "qualifier" wijst soms naar het deel van de quest dat de beloning geeft (RFD: het laatste
    // gevecht); de gids gebruikt die pagina als eigen stap.
    const qualifier = /qualifier\s*=\s*'([^']*)'/.exec(entry)?.[1] ?? '';
    const part = firstLink(qualifier)?.page;
    if (part && part !== 'Miniquests') result.set(part, [...(result.get(part) ?? []), lamp]);
  }
  return result;
}

/* ---------- Optimal quest guide ---------- */

export interface RawGuideStep {
  id: string;
  title: string;
  page: string | null;
  miniquestMarker: boolean;
  qp: number;
  xp: XpReward;
  train: { skill: SkillId; level: number }[];
}

function parseXpTemplate(args: string): XpReward {
  const xp: XpReward = {};
  for (const part of args.split('|')) {
    const [key, value] = part.split('=');
    const skill = key ? skillFromName(key) : null;
    const amount = value ? toNumber(value) : NaN;
    if (skill && Number.isFinite(amount) && amount > 0) xp[skill] = (xp[skill] ?? 0) + amount;
  }
  return xp;
}

/**
 * Leest een "Optimal quest guide"-pagina: elke rij is een stap (quest, miniquest, diary of iets
 * anders) met de XP zoals de gids die verdeelt. `{{Optimal quest/train|skill|level}}` tussen
 * twee rijen is een trainingsdoel vóór de volgende stap.
 */
export function parseOptimalGuide(wikitext: string): RawGuideStep[] {
  const chunks = wikitext.split(/\n\|-\s*data-rowid="/).slice(1);
  const steps: RawGuideStep[] = [];
  let pendingTrain: { skill: SkillId; level: number }[] = [];
  for (const chunk of chunks) {
    const id = chunk.split(/["\n]/)[0]!.trim();
    const lines = chunk.split('\n').slice(1);
    const titleLine = (lines.find((line) => line.startsWith('|')) ?? '')
      .replace(/^\|\s*data-sort-value="[^"]*"\s*\|/, '')
      .replace(/^\|/, '');
    const link = firstLink(titleLine);
    const xpArgs = /\{\{Optimal quest\|([^}]*)\}\}/.exec(chunk)?.[1];
    const qp = Number(/\{\{Optimal quest\/qp\|(\d+)\}\}/.exec(chunk)?.[1] ?? 0);
    steps.push({
      id,
      title: plainText(titleLine) || id,
      page: link?.page ?? null,
      miniquestMarker: /miniquest/i.test(titleLine),
      qp,
      xp: xpArgs ? parseXpTemplate(xpArgs) : {},
      train: pendingTrain,
    });
    pendingTrain = [];
    for (const match of chunk.matchAll(/\{\{Optimal quest\/train\|([a-z]+)\|(\d+)\}\}/gi)) {
      const skill = skillFromName(match[1] ?? '');
      if (skill) pendingTrain.push({ skill, level: Number(match[2]) });
    }
  }
  return steps;
}

/* ---------- Quest-eisen (bucket "quest") ---------- */

export interface ParsedRequirements {
  skills: QuestSkillRequirement[];
  quests: string[];
  qp: number;
}

/**
 * Leest het veld `requirements` uit de bucket "quest": skill-eisen (met boostbaar), quest points
 * en de quests die je eerst moet afronden (de directe opsomming onder "Completion of …").
 */
export function parseRequirements(text: string): ParsedRequirements {
  const skills = new Map<string, QuestSkillRequirement>();
  const quests: string[] = [];
  let qp = 0;
  let parentIsQuestList = false;
  for (const line of text.split('\n')) {
    const depth = /^(\*+)/.exec(line)?.[1]?.length ?? 0;
    if (depth === 1) {
      const questLine = /^\*\s*(completion|completed|started|partial)/i.test(line);
      const links = [...line.matchAll(new RegExp(LINK.source, 'g'))]
        .map((match) => match[1]!.split('#')[0]!.trim())
        .filter((page) => page !== 'Quest points' && page !== 'Quests');
      // "* Completion of the following quests:" met een lijst eronder, of één quest op de regel.
      parentIsQuestList = questLine && links.length === 0;
      if (questLine) quests.push(...links);
    } else if (depth === 2 && parentIsQuestList) {
      const link = firstLink(line);
      if (link) quests.push(link.page);
    }
    for (const match of line.matchAll(/data-skill="([^"]+)"(?:\s+data-level="(\d+)")?/g)) {
      const name = match[1] ?? '';
      const level = Number(match[2] ?? NaN);
      if (!Number.isFinite(level)) continue;
      if (name === 'Quest points') {
        qp = Math.max(qp, level);
        continue;
      }
      const skill = name === 'Combat' ? 'combat' : skillFromName(name);
      if (!skill) continue;
      const boostable = /This requirement is boostable/.test(line);
      const current = skills.get(skill);
      if (!current || level > current.level) skills.set(skill, { skill, level, boostable });
    }
  }
  return { skills: [...skills.values()], quests: [...new Set(quests)], qp };
}

/* ---------- Samenvoegen ---------- */

/** Lampen die niet in Module:SkillChoice staan (Varrock Museum, volgens de pagina "Antique lamp"). */
export const EXTRA_LAMPS: Readonly<Record<string, Lamp[]>> = {
  'Varrock Museum': [{ xp: 1000, count: 3, minLevel: 20, skills: null }],
  'Defender of Varrock': [{ xp: 5000, count: 1, minLevel: 30, skills: null }],
};

const sumXp = (xp: XpReward): number => Object.values(xp).reduce((a, b) => a + (b ?? 0), 0);

export interface MergeContext {
  questXp: ReadonlyMap<string, QuestXpEntry>;
  choices: ReadonlyMap<string, Lamp[]>;
  questPages: ReadonlySet<string>;
  miniquests: ReadonlySet<string>;
  warnings: string[];
}

/** Vult een stap uit de gids aan met het vaste deel van de XP en de keuzebeloningen. */
export function completeGuideStep(raw: RawGuideStep, context: MergeContext): GuideStep {
  const page = raw.page;
  const diary = parseDiaryTitle(raw.id) ?? parseDiaryTitle(raw.title);
  let kind: GuideStepKind = 'other';
  if (/^(partial|partially|start\b|started)/i.test(raw.id) || /^partial/i.test(raw.title))
    kind = 'partial';
  else if (diary) kind = 'diary';
  else if (raw.miniquestMarker || (page && context.miniquests.has(page))) kind = 'miniquest';
  else if (page && context.questPages.has(page)) kind = 'quest';

  const known = context.questXp.get(raw.id) ?? (page ? context.questXp.get(page) : undefined);
  let lamps: Lamp[] = [];
  if (kind === 'diary' && diary) {
    // Eén stap kan meerdere diaries tegelijk zijn ("All Easy Achievement Diaries"): tel de lampen.
    const lamp = diaryLamp(diary.region, diary.tier);
    const largest = Math.max(0, ...Object.values(raw.xp).map((v) => v ?? 0));
    const multiple = largest / lamp.xp;
    const count = Number.isInteger(multiple) && multiple >= 1 ? multiple : 1;
    lamps = [{ ...lamp, count }];
  } else if (kind !== 'partial') {
    lamps = (page ? context.choices.get(page) : undefined) ?? EXTRA_LAMPS[raw.id] ?? [];
  }

  const entries = Object.entries(raw.xp) as [SkillId, number][];
  const total = lamps.reduce((sum, lamp) => sum + lamp.xp * lamp.count, 0);
  let fixed: XpReward;
  if (kind === 'partial') {
    // Een quest half doen levert de questbeloning nog niet op.
    fixed = { ...raw.xp };
  } else if (known) {
    fixed = { ...known.xp };
  } else if (kind === 'quest' && lamps.length > 0) {
    // "Quest experience rewards" noemt alle vaste quest-XP; deze quest geeft alleen keuze-XP.
    fixed = {};
  } else if (lamps.length === 0 || entries.length === 0) {
    fixed = lamps.length === 0 ? { ...raw.xp } : {};
  } else {
    // Geen vaste XP bekend: haal het lampdeel weg bij de skill waar de gids de lampen op zet.
    const exact = entries.find(([, xp]) => xp === total)?.[0];
    const allowed = entries
      .filter(
        ([skill, xp]) => xp >= total && lamps.every((l) => !l.skills || l.skills.includes(skill)),
      )
      .sort(([, a], [, b]) => b - a)[0]?.[0];
    const reduced = { ...raw.xp };
    if (exact) reduced[exact] = 0;
    else if (sumXp(raw.xp) === total) for (const [skill] of entries) reduced[skill] = 0;
    else if (allowed) reduced[allowed] = (reduced[allowed] ?? 0) - total;
    else {
      context.warnings.push(`${raw.id}: lampen passen niet bij de XP in de gids; lampen genegeerd`);
      lamps = [];
    }
    fixed = Object.fromEntries(
      Object.entries(reduced).filter(([, xp]) => (xp ?? 0) > 0),
    ) as XpReward;
  }
  const expected = sumXp(fixed) + total;
  if (sumXp(raw.xp) > 0 && Math.abs(sumXp(raw.xp) - expected) > 1)
    context.warnings.push(
      `${raw.id}: de gids noemt ${sumXp(raw.xp)} XP, de beloningen zijn samen ${expected} XP`,
    );

  return {
    id: raw.id,
    title: raw.title,
    page,
    kind,
    qp: raw.qp,
    xp: raw.xp,
    fixed,
    lamps,
    train: raw.train,
  };
}
