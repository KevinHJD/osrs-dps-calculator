/**
 * npm run sync-quests
 *
 * Haalt de questdata voor de trainingsplanner van de OSRS Wiki en schrijft die naar
 * public/data/quests.json:
 * - vaste XP-beloningen per quest ("Quest experience rewards");
 * - lampen, tomes en boeken met keuze-XP (Module:SkillChoice, aangevuld met de diaries en het
 *   Varrock Museum volgens "Antique lamp");
 * - de volgorde van de optimale questgids, voor ironmen en voor normale accounts, met de
 *   trainingsdoelen die de gids onderweg noemt ("Optimal quest guide" en ".../Ironman");
 * - de eisen van elke quest: skills (boostbaar of niet), quest points en eerdere quests
 *   (bucket "quest").
 *
 * Achter een HTTP-proxy: start met NODE_USE_ENV_PROXY=1.
 */
import { writeFile } from 'node:fs/promises';
import { questsFileSchema, type Quest, type QuestsFile } from '../src/planner/schema';
import { fetchWithRetry, SyncError } from './lib/http';
import {
  completeGuideStep,
  EXTRA_LAMPS,
  parseOptimalGuide,
  parseQuestXpPage,
  parseRequirements,
  parseSkillChoiceModule,
  type MergeContext,
} from './lib/wikiQuests';

const WIKI = 'https://oldschool.runescape.wiki';
const API = `${WIKI}/api.php`;
const OUT = 'public/data/quests.json';
const PAGE = 500;

const pages: Record<string, number> = {};

async function api<T>(params: Record<string, string>): Promise<T> {
  const query = new URLSearchParams({ ...params, format: 'json', formatversion: '2' });
  return (await (await fetchWithRetry(`${API}?${query}`)).json()) as T;
}

async function wikitext(page: string): Promise<string> {
  const json = await api<{
    parse?: { title: string; revid: number; wikitext: string };
    error?: { info: string };
  }>({ action: 'parse', page, prop: 'wikitext|revid', redirects: '1' });
  if (!json.parse)
    throw new SyncError(`Pagina "${page}" niet gevonden: ${json.error?.info ?? '?'}`);
  pages[json.parse.title] = json.parse.revid;
  return json.parse.wikitext;
}

async function categoryMembers(category: string): Promise<Set<string>> {
  const names = new Set<string>();
  let cont: string | undefined;
  do {
    const json = await api<{
      query?: { categorymembers: { title: string; ns: number }[] };
      continue?: { cmcontinue: string };
    }>({
      action: 'query',
      list: 'categorymembers',
      cmtitle: `Category:${category}`,
      cmlimit: '500',
      ...(cont ? { cmcontinue: cont } : {}),
    });
    for (const member of json.query?.categorymembers ?? [])
      if (member.ns === 0) names.add(member.title);
    cont = json.continue?.cmcontinue;
  } while (cont);
  return names;
}

async function questRequirements(): Promise<Map<string, string>> {
  const result = new Map<string, string>();
  for (let offset = 0; ; offset += PAGE) {
    const query = `bucket('quest').select('page_name','requirements').limit(${PAGE}).offset(${offset}).run()`;
    const json = await api<{
      bucket?: { page_name: string; requirements?: string }[];
      error?: string;
    }>({ action: 'bucket', query });
    if (!json.bucket) throw new SyncError(`De wiki gaf geen quests terug: ${json.error ?? '?'}`);
    for (const row of json.bucket) {
      if (row.page_name.endsWith('/Full guide') || result.has(row.page_name)) continue;
      result.set(row.page_name, row.requirements ?? '');
    }
    if (json.bucket.length < PAGE) return result;
  }
}

async function main(): Promise<void> {
  const [xpPage, choiceModule, ironGuide, mainGuide, requirements, f2p, miniquests] =
    await Promise.all([
      wikitext('Quest experience rewards'),
      wikitext('Module:SkillChoice'),
      wikitext('Optimal quest guide/Ironman'),
      wikitext('Optimal quest guide'),
      questRequirements(),
      categoryMembers('Free-to-play quests'),
      categoryMembers('Miniquests'),
    ]);

  const questXp = parseQuestXpPage(xpPage);
  const choices = parseSkillChoiceModule(choiceModule);
  console.log(
    `Quest-XP: ${questXp.size} quests · keuzebeloningen: ${choices.size} · quests in de bucket: ${requirements.size}`,
  );
  if (questXp.size < 150 || choices.size < 20 || requirements.size < 200)
    throw new SyncError('Te weinig gegevens van de wiki; is de opmaak van de pagina’s veranderd?');

  const quests: Record<string, Quest> = {};
  for (const [name, text] of [...requirements].sort(([a], [b]) => a.localeCompare(b))) {
    const parsed = parseRequirements(text);
    const xpEntry = questXp.get(name);
    quests[name] = {
      name,
      members: !f2p.has(name),
      miniquest: miniquests.has(name),
      xp: xpEntry?.xp ?? {},
      lamps: choices.get(name) ?? EXTRA_LAMPS[name] ?? [],
      skills: parsed.skills,
      quests: parsed.quests.filter((quest) => quest !== name),
      qp: parsed.qp,
    };
  }

  const warnings: string[] = [];
  const context: MergeContext = {
    questXp,
    choices,
    questPages: new Set(Object.keys(quests)),
    miniquests,
    warnings,
  };
  const guides: QuestsFile['guides'] = {
    ironman: parseOptimalGuide(ironGuide).map((step) => completeGuideStep(step, context)),
    main: parseOptimalGuide(mainGuide).map((step) => completeGuideStep(step, context)),
  };
  for (const [guide, steps] of Object.entries(guides))
    console.log(`Optimale questgids (${guide}): ${steps.length} stappen`);
  for (const warning of warnings) console.warn(`Let op: ${warning}`);

  const file = questsFileSchema.parse({
    bron: { wiki: WIKI, syncedAt: new Date().toISOString(), pages },
    quests,
    guides,
  } satisfies QuestsFile);
  await writeFile(OUT, `${JSON.stringify(file)}\n`);
  console.log(`Geschreven: ${OUT}`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
