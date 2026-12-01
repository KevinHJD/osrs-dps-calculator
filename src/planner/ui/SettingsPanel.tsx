import { useState } from 'react';
import { fetchHiscoreStats } from '../../data/hiscores';
import { WikiImage } from '../../ui/components/ItemIcon';
import { formatInteger } from '../../ui/format';
import { guideQuestPoints, tearsSkill, type LampMode } from '../plan';
import { TEARS_MIN_QP, tearsXp } from '../rewards';
import { METHOD_KINDS, type QuestsFile } from '../schema';
import { SKILL_IDS, skillFromName, skillIcon, skillName, type SkillId } from '../skills';
import {
  currentXp,
  targetLevel,
  updatePlanner,
  usePlannerStore,
  type PlannerSettings,
} from '../store';
import { levelForXp, MAX_XP, xpForLevel } from '../xp';
import { KIND_LABELS, STRATEGIES } from './format';

const clampLevel = (value: number, min = 1) =>
  Math.min(99, Math.max(min, Math.trunc(value || min)));

/**
 * Getalveld dat je leeg kunt maken om een nieuw getal te typen: alleen geldige getallen worden
 * opgeslagen (binnen min en max); bij verlaten toont het weer de opgeslagen waarde.
 */
function NumberField({
  value,
  min,
  max,
  onCommit,
  disabled,
}: {
  value: number;
  min: number;
  max: number;
  onCommit: (value: number) => void;
  disabled?: boolean;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      type="number"
      min={min}
      max={max}
      inputMode="numeric"
      disabled={disabled}
      value={draft ?? String(value)}
      onChange={(e) => {
        setDraft(e.target.value);
        const parsed = Number.parseInt(e.target.value, 10);
        if (Number.isFinite(parsed)) onCommit(Math.min(max, Math.max(min, parsed)));
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

type Status = { kind: 'idle' | 'busy' } | { kind: 'ok' | 'error'; text: string };

function Hiscores() {
  const username = usePlannerStore((s) => s.username);
  const xp = usePlannerStore((s) => s.xp);
  const [status, setStatus] = useState<Status>({ kind: 'idle' });

  const lookup = async () => {
    setStatus({ kind: 'busy' });
    try {
      const stats = await fetchHiscoreStats(username);
      const next = { ...xp };
      const missing: string[] = [];
      for (const [name, stat] of Object.entries(stats)) {
        const skill = skillFromName(name);
        if (!skill) continue;
        if (stat.ranked) next[skill] = stat.xp;
        else missing.push(skillName(skill));
      }
      updatePlanner({ xp: next, hiscoresAt: new Date().toISOString() });
      setStatus({
        kind: 'ok',
        text: `XP van ${username.trim()} opgehaald.${missing.length > 0 ? ` Niet in de hiscores (te laag): ${missing.join(', ')}. Vul die zelf in bij "Alle levels zelf invullen".` : ''}`,
      });
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
    }
  };

  return (
    <div className="hiscores">
      <label>
        RuneScape-naam (optioneel)
        <span className="inline">
          <input
            type="search"
            value={username}
            placeholder="Haalt de XP van al je skills op"
            autoComplete="off"
            onChange={(e) => updatePlanner({ username: e.target.value })}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void lookup();
              }
            }}
          />
          <button
            type="button"
            disabled={status.kind === 'busy' || !username.trim()}
            onClick={() => void lookup()}
          >
            {status.kind === 'busy' ? 'Bezig…' : 'Ophalen'}
          </button>
        </span>
      </label>
      {(status.kind === 'ok' || status.kind === 'error') && (
        <p className={`info ${status.kind === 'error' ? 'err' : ''}`} role="status">
          {status.text}
        </p>
      )}
    </div>
  );
}

export function SkillFieldset() {
  const settings = usePlannerStore();
  const skill = settings.skill;
  const xp = currentXp(settings, skill);
  const level = levelForXp(xp);
  const target = targetLevel(settings, skill);
  const setXp = (value: number) =>
    updatePlanner({ xp: { ...settings.xp, [skill]: Math.min(MAX_XP, Math.max(0, value)) } });

  return (
    <fieldset>
      <legend>Skill en doel</legend>
      <div className="pskills" role="group" aria-label="Kies een skill">
        {SKILL_IDS.map((id) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === skill}
            aria-label={`${skillName(id)}, level ${settings.xp[id] === undefined ? 'onbekend' : levelForXp(currentXp(settings, id))}`}
            title={skillName(id)}
            onClick={() => updatePlanner({ skill: id })}
          >
            <WikiImage file={skillIcon(id)} size={22} alt="" />
            <b aria-hidden="true">
              {settings.xp[id] === undefined ? '–' : levelForXp(currentXp(settings, id))}
            </b>
          </button>
        ))}
      </div>
      <div className="three">
        <label>
          Level nu
          <NumberField
            value={level}
            min={1}
            max={99}
            onCommit={(next) => {
              if (next !== level || settings.xp[skill] === undefined) setXp(xpForLevel(next));
            }}
          />
        </label>
        <label>
          XP nu
          <NumberField value={Math.round(xp)} min={0} max={MAX_XP} onCommit={setXp} />
        </label>
        <label>
          Doel-level
          <NumberField
            value={target}
            min={2}
            max={99}
            onCommit={(next) => updatePlanner({ targets: { ...settings.targets, [skill]: next } })}
          />
        </label>
      </div>
      <p className="info">
        {skillName(skill)} {level} → {target}:{' '}
        <b>{formatInteger(Math.max(0, xpForLevel(target) - xp))} XP</b> te gaan.
        {settings.xp[skill] === undefined &&
          ` Je ${skillName(skill)}-level is nog onbekend; vul het in of haal je XP op.`}
      </p>
      <Hiscores />
      <AllLevels />
    </fieldset>
  );
}

/** Alle levels in één keer zelf invullen; leeg is onbekend. */
function AllLevels() {
  const xp = usePlannerStore((s) => s.xp);
  const setLevel = (skill: SkillId, raw: string) => {
    const others = Object.fromEntries(Object.entries(xp).filter(([id]) => id !== skill)) as Partial<
      Record<SkillId, number>
    >;
    const value = Number.parseInt(raw, 10);
    if (!Number.isFinite(value)) {
      updatePlanner({ xp: others });
      return;
    }
    const level = clampLevel(value);
    const known = xp[skill];
    // Een exacte XP uit de hiscores blijft staan zolang die bij het ingevulde level past.
    const keep = known !== undefined && levelForXp(known) === level;
    updatePlanner({ xp: { ...others, [skill]: keep ? known : xpForLevel(level) } });
  };

  return (
    <details className="alllevels">
      <summary>Alle levels zelf invullen</summary>
      <div className="plevels">
        {SKILL_IDS.map((id) => (
          <label key={id} title={skillName(id)}>
            <WikiImage file={skillIcon(id)} size={20} alt="" />
            <span className="sr">{skillName(id)}</span>
            <input
              type="number"
              min={1}
              max={99}
              inputMode="numeric"
              placeholder="?"
              value={xp[id] === undefined ? '' : levelForXp(xp[id])}
              onChange={(e) => setLevel(id, e.target.value)}
            />
          </label>
        ))}
      </div>
      <p className="info">
        Leeg betekent onbekend. Onbekende levels tellen bij de eisen van methodes als gehaald.
      </p>
    </details>
  );
}

export function AccountFieldset() {
  const account = usePlannerStore((s) => s.account);
  const f2p = usePlannerStore((s) => s.f2p);
  return (
    <fieldset>
      <legend>Account</legend>
      <div className="seg" role="group" aria-label="Soort account">
        {(
          [
            ['ironman', 'Ironman'],
            ['main', 'Normaal account'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={account === id}
            onClick={() => updatePlanner({ account: id })}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="info">
        {account === 'ironman'
          ? 'Alleen methodes die een ironman zelf kan doen, met uitleg waar je de supplies vandaan haalt. Geldt ook voor hardcore en group ironmen.'
          : 'Je kunt supplies kopen op de Grand Exchange; "goedkoopst" kijkt naar GP per XP.'}
      </p>
      <label className="chk">
        <input
          type="checkbox"
          checked={f2p}
          onChange={(e) => updatePlanner({ f2p: e.target.checked })}
        />
        Alleen free-to-play-methodes
      </label>
    </fieldset>
  );
}

const LAMP_MODES: { id: LampMode; label: string }[] = [
  { id: 'gids', label: 'Zoals de gids' },
  { id: 'doel', label: 'Op deze skill' },
  { id: 'geen', label: 'Niet meetellen' },
];

function SourcesFieldset({ quests }: { quests: QuestsFile }) {
  const settings = usePlannerStore();
  const guide = quests.guides[settings.guide];
  const autoQp = guideQuestPoints(guide, settings.guideDone);
  const questPoints = settings.tears.questPoints ?? autoQp;
  const xp = currentXp(settings, settings.skill);
  const lowest = tearsSkill(settings.xp);
  const toggleSource = (key: keyof PlannerSettings['sources']) => (checked: boolean) =>
    updatePlanner({ sources: { ...settings.sources, [key]: checked } });
  const tears = settings.tears;
  const done = guide[settings.guideDone - 1];
  const tearsStep = guide.findIndex((step) => step.page === 'Tears of Guthix') + 1;

  return (
    <fieldset>
      <legend>Waar komt je XP vandaan?</legend>
      <div className="checks">
        <label className="chk">
          <input
            type="checkbox"
            checked={settings.sources.quests}
            onChange={(e) => toggleSource('quests')(e.target.checked)}
          />
          Quests (en hun lampen)
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={settings.sources.diaries}
            onChange={(e) => toggleSource('diaries')(e.target.checked)}
          />
          Achievement diaries (lampen)
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={settings.sources.tears}
            onChange={(e) => toggleSource('tears')(e.target.checked)}
          />
          Tears of Guthix (wekelijks)
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={settings.sources.training}
            onChange={(e) => toggleSource('training')(e.target.checked)}
          />
          Trainen met methodes
        </label>
      </div>

      <span className="sl">Lampen, tomes en diary-lampen</span>
      <div className="seg" role="group" aria-label="Waar gaan de lampen heen?">
        {LAMP_MODES.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            aria-pressed={settings.lampMode === id}
            onClick={() => updatePlanner({ lampMode: id })}
          >
            {label}
          </button>
        ))}
      </div>
      <p className="info">
        {settings.lampMode === 'gids' &&
          'Zoals de optimale questgids ze verdeelt. De ironman-gids zet bijna alle lampen op Herblore, omdat die skill voor een ironman het traagst gaat.'}
        {settings.lampMode === 'doel' &&
          'Alle lampen die op deze skill mogen, gaan naar deze skill (met het minimumlevel van de lamp).'}
        {settings.lampMode === 'geen' && 'Alleen de vaste XP van quests telt mee.'}
      </p>

      <span className="sl">Questvoortgang</span>
      <div className="seg" role="group" aria-label="Welke optimale questgids volg je?">
        {(
          [
            ['ironman', 'Gids voor ironmen'],
            ['main', 'Gids voor normale accounts'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={settings.guide === id}
            onClick={() => updatePlanner({ guide: id, guideDone: 0 })}
          >
            {label}
          </button>
        ))}
      </div>
      <label>
        Laatst afgeronde stap in de gids
        <select
          value={settings.guideDone}
          onChange={(e) => updatePlanner({ guideDone: Number(e.target.value) })}
        >
          <option value={0}>Nog niets gedaan</option>
          {guide.map((step, index) => (
            <option key={`${step.id}-${index}`} value={index + 1}>
              {index + 1}. {step.title}
            </option>
          ))}
        </select>
      </label>
      <p className="info">
        Dezelfde volgorde als de Quest Helper-plugin in RuneLite (optimale questgids van de wiki).
        {done ? (
          <>
            {' '}
            Klaar tot en met <b>{done.title}</b>: {autoQp} quest points.
          </>
        ) : null}{' '}
        De route rekent alleen met de stappen daarna.
      </p>

      {settings.sources.tears && (
        <>
          <span className="sl">Tears of Guthix</span>
          <div className="three">
            <label>
              Weken
              <NumberField
                value={tears.weeks}
                min={0}
                max={104}
                onCommit={(weeks) => updatePlanner({ tears: { ...tears, weeks } })}
              />
            </label>
            <label>
              Quest points
              <NumberField
                value={questPoints}
                min={0}
                max={500}
                onCommit={(qp) => updatePlanner({ tears: { ...tears, questPoints: qp } })}
              />
            </label>
            <label className="chk tight">
              <input
                type="checkbox"
                checked={tears.lumbridgeHard}
                onChange={(e) =>
                  updatePlanner({ tears: { ...tears, lumbridgeHard: e.target.checked } })
                }
              />
              Hard Lumbridge (+10%)
            </label>
          </div>
          <p className="info">
            {questPoints < TEARS_MIN_QP ? (
              <>
                Met {questPoints} quest points kun je Tears of Guthix nog niet spelen; de route telt
                het pas mee vanaf {TEARS_MIN_QP}.
                {tearsStep > 0 && ` In de gids is het stap ${tearsStep}.`}
              </>
            ) : (
              <>
                Nu ±<b>{formatInteger(tearsXp(xp, questPoints, tears.lumbridgeHard))} XP</b> per
                week.
              </>
            )}{' '}
            Tears of Guthix geeft XP in je <b>laagste</b> skill en vraagt de quest Tears of Guthix
            (43 quest points, 49 Firemaking, 20 Crafting en 20 Mining).
            {settings.tears.questPoints !== null && (
              <button
                type="button"
                className="link"
                onClick={() => updatePlanner({ tears: { ...tears, questPoints: null } })}
              >
                quest points uit de gids
              </button>
            )}
          </p>
          {lowest && lowest !== settings.skill && (
            <p className="info err">
              Let op: volgens je XP gaat Tears of Guthix nu naar {skillName(lowest)}, je laagste
              skill.
            </p>
          )}
        </>
      )}

      {settings.sources.diaries && (
        <>
          <span className="sl">Hard en elite diaries (buiten de gids)</span>
          <div className="two">
            {(['hard', 'elite'] as const).map((tier) => (
              <label key={tier}>
                {tier === 'hard' ? 'Hard (15.000 XP, vanaf 50)' : 'Elite (50.000 XP, vanaf 70)'}
                <NumberField
                  value={settings.extraDiaries[tier]}
                  min={0}
                  max={12}
                  disabled={settings.lampMode !== 'doel'}
                  onCommit={(count) =>
                    updatePlanner({ extraDiaries: { ...settings.extraDiaries, [tier]: count } })
                  }
                />
              </label>
            ))}
          </div>
          <p className="info">
            {settings.lampMode === 'doel'
              ? 'Aantal diaries dat je nog gaat halen; de lampen gaan naar deze skill.'
              : 'Telt alleen mee als de lampen "op deze skill" gaan. Easy en medium diaries staan al in de gids.'}
          </p>
        </>
      )}
    </fieldset>
  );
}

function StrategyFieldset() {
  const strategy = usePlannerStore((s) => s.strategy);
  const kinds = usePlannerStore((s) => s.kinds);
  const current = STRATEGIES.find((s) => s.id === strategy);
  return (
    <fieldset>
      <legend>Hoe wil je trainen?</legend>
      <div className="seg" role="group" aria-label="Strategie">
        {STRATEGIES.map((s) => (
          <button
            key={s.id}
            type="button"
            aria-pressed={strategy === s.id}
            onClick={() => updatePlanner({ strategy: s.id })}
          >
            {s.label}
          </button>
        ))}
      </div>
      {current && <p className="info">{current.uitleg}</p>}
      <span className="sl">Soorten methodes</span>
      <div className="checks two">
        {METHOD_KINDS.map((kind) => (
          <label key={kind} className="chk">
            <input
              type="checkbox"
              checked={kinds[kind]}
              onChange={(e) => updatePlanner({ kinds: { ...kinds, [kind]: e.target.checked } })}
            />
            {KIND_LABELS[kind]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

/** De bediening links: account, skill en doel, bronnen van XP en de strategie. */
export function SettingsPanel({ quests }: { quests: QuestsFile }) {
  const reset = usePlannerStore((s) => s.reset);
  return (
    <form className="panel pctl" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
      <AccountFieldset />
      <SkillFieldset />
      <SourcesFieldset quests={quests} />
      <StrategyFieldset />
      <button type="button" className="link" onClick={reset}>
        Alle instellingen van de planner wissen
      </button>
    </form>
  );
}
