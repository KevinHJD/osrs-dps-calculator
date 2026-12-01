import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  completeGuideStep,
  parseOptimalGuide,
  parseQuestXpPage,
  parseRequirements,
  parseSkillChoiceModule,
  type MergeContext,
} from '../../scripts/lib/wikiQuests';
import { questsFileSchema } from '../../src/planner/schema';

/* Bewaakt public/data/quests.json (npm run sync-quests) en de wiki-parsers erachter. */

const file = questsFileSchema.parse(
  JSON.parse(readFileSync(new URL('../../public/data/quests.json', import.meta.url), 'utf8')),
);

describe('parsers voor de questpagina’s van de wiki', () => {
  it('leest vaste XP per quest uit "Quest experience rewards"', () => {
    const page = [
      '==Set experience==',
      '==={{plink|Herblore|pic=Herblore icon}}===',
      '{| class="wikitable"',
      '|-',
      '|- data-rowid="Druidic Ritual"',
      '|[[Druidic Ritual]]',
      '|Yes||{{+=|herblore|250|echo=2}}|| -',
      '|None',
      '|-',
      '|- data-rowid="Recipe for Disaster/Freeing Evil Dave"',
      '|[[Recipe for Disaster]]<br/>([[Recipe for Disaster/Freeing Evil Dave|Evil Dave]])',
      '|Yes||1,000.5|| -',
      '|None',
      '|}',
      '==={{plink|Hitpoints|pic=Hitpoints icon}}===',
      '|-',
      '|[[Knight Waves]]<br/>([[Miniquests|miniquest]])',
      '|Yes||{{+=|hitpoints|20,000|echo=2}}|| -',
      '==Skill choice==',
      '|- data-rowid="Niet meetellen"',
      '|Yes||{{+=|herblore|99|echo=2}}',
    ].join('\n');
    const result = parseQuestXpPage(page);
    expect(result.get('Druidic Ritual')).toEqual({ members: true, xp: { herblore: 250 } });
    expect(result.get('Recipe for Disaster/Freeing Evil Dave')?.xp).toEqual({ herblore: 1000.5 });
    expect(result.get('Knight Waves')?.xp).toEqual({ hitpoints: 20000 });
    expect(result.has('Niet meetellen')).toBe(false);
  });

  it('leest lampen en tomes uit Module:SkillChoice', () => {
    const lua = [
      'local questList = {',
      '\t{',
      "\t\tname = 'Legends\\' Quest',",
      '\t\trewards = { 30000, 4 },',
      "\t\trestrictions = 'Attack Strength <br/> Herblore Agility'",
      '\t},',
      '\t{',
      "\t\tname = 'One Small Favour',",
      '\t\trewards = { 10000, 2 },',
      '\t\trestrictions = 30',
      '\t},',
      '\t{',
      "\t\tname = 'A Night at the Theatre',",
      '\t\trewards = { 20000, 4 },',
      "\t\trestrictions = 'Attack Strength',",
      "\t\tnotes = 'The chosen skill must be at least level 50'",
      '\t}',
      '}',
      'function p.main(frame) end',
    ].join('\n');
    const result = parseSkillChoiceModule(lua);
    expect(result.get("Legends' Quest")).toEqual([
      { xp: 30000, count: 4, minLevel: 0, skills: ['attack', 'strength', 'herblore', 'agility'] },
    ]);
    expect(result.get('One Small Favour')).toEqual([
      { xp: 10000, count: 2, minLevel: 30, skills: null },
    ]);
    expect(result.get('A Night at the Theatre')?.[0]?.minLevel).toBe(50);
  });

  it('leest stappen en trainingsdoelen uit de optimale questgids', () => {
    const page = [
      '|- data-rowid="Druidic Ritual"',
      '|[[Druidic Ritual]]',
      '|[[Druidic Ritual/Quick guide|QG]]',
      '|{{Optimal quest|herblore=250}}',
      '|{{Optimal quest/qp|4}}',
      '|Notes',
      '|[[Taverley]]',
      '{{Optimal quest/train|firemaking|40}}',
      '|- data-rowid="Medium Karamja Diary"',
      '|Medium [[Karamja Diary]]',
      '|',
      '|{{Optimal quest|herblore=5000}}',
      '|{{Optimal quest/qp|0}}',
    ].join('\n');
    const steps = parseOptimalGuide(`intro\n${page}`);
    expect(steps.map((s) => [s.id, s.title, s.page, s.qp])).toEqual([
      ['Druidic Ritual', 'Druidic Ritual', 'Druidic Ritual', 4],
      ['Medium Karamja Diary', 'Medium Karamja Diary', 'Karamja Diary', 0],
    ]);
    expect(steps[0]?.xp).toEqual({ herblore: 250 });
    expect(steps[1]?.train).toEqual([{ skill: 'firemaking', level: 40 }]);

    const context: MergeContext = {
      questXp: new Map([['Druidic Ritual', { members: true, xp: { herblore: 250 } }]]),
      choices: new Map(),
      questPages: new Set(['Druidic Ritual']),
      miniquests: new Set(),
      warnings: [],
    };
    const diary = completeGuideStep(steps[1]!, context);
    expect(diary.kind).toBe('diary');
    expect(diary.fixed).toEqual({});
    expect(diary.lamps).toEqual([{ xp: 5000, count: 1, minLevel: 30, skills: null }]);
    expect(completeGuideStep(steps[0]!, context).kind).toBe('quest');
    expect(context.warnings).toEqual([]);
  });

  it('leest skill-eisen, quest points en eerdere quests', () => {
    const text = [
      '* Completion of the following quests:',
      '** [[Druidic Ritual]]',
      '** [[Troll Stronghold]]',
      '*** [[Death Plateau]]',
      '* <span class="scp" data-skill="Herblore" data-level="31">31 Herblore</span> <span title="This requirement is boostable">boostable</span>',
      '* <span class="scp" data-skill="Quest points" data-level="43">43</span>',
      '* <span class="scp" data-skill="Agility" data-level="48">48</span> <span title="This requirement is not boostable">not boostable</span>',
    ].join('\n');
    expect(parseRequirements(text)).toEqual({
      skills: [
        { skill: 'herblore', level: 31, boostable: true },
        { skill: 'agility', level: 48, boostable: false },
      ],
      quests: ['Druidic Ritual', 'Troll Stronghold'],
      qp: 43,
    });
  });
});

describe('public/data/quests.json', () => {
  it('kent de Herblore-quests met hun XP en eisen', () => {
    expect(file.quests['Druidic Ritual']?.xp).toEqual({ herblore: 250 });
    const eadgar = file.quests["Eadgar's Ruse"]!;
    expect(eadgar.xp.herblore).toBe(11000);
    expect(eadgar.skills).toContainEqual({ skill: 'herblore', level: 31, boostable: true });
    expect(eadgar.quests).toEqual(expect.arrayContaining(['Druidic Ritual', 'Troll Stronghold']));
    expect(file.quests["Legends' Quest"]?.lamps[0]).toMatchObject({ xp: 30000, count: 4 });
    expect(file.quests['Song of the Elves']?.skills).toContainEqual({
      skill: 'herblore',
      level: 70,
      boostable: false,
    });
  });

  it('heeft beide optimale questgidsen, met diaries als lampen', () => {
    const iron = file.guides.ironman;
    expect(iron.length).toBeGreaterThan(200);
    expect(file.guides.main.length).toBeGreaterThan(200);
    const druidic = iron.find((step) => step.id === 'Druidic Ritual');
    expect(druidic).toMatchObject({ kind: 'quest', fixed: { herblore: 250 } });
    const diaries = iron.filter((step) => step.kind === 'diary');
    expect(diaries.length).toBeGreaterThan(10);
    for (const step of diaries) expect(step.lamps.length, step.id).toBe(1);
    // De gids zet lampen op Herblore; de Legends' Quest-lampen tellen daar mee.
    expect(iron.find((step) => step.id === "Legends' Quest")?.xp.herblore).toBe(120000);
  });
});
