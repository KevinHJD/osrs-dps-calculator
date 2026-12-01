import { useMemo, useState } from 'react';
import { WikiImage } from '../../ui/components/ItemIcon';
import { formatDate, formatInteger } from '../../ui/format';
import { useBankItemsStore } from '../../state/bankItems';
import { bankedXp } from '../banked';
import { estimateMethod, skillUnlocks, type MethodEstimate, type Unlock } from '../calculator';
import { useBankedData, useQuests } from '../data';
import { ALL_METHODS, SKILL_METHODS } from '../methods';
import { rateAt, type AccountType } from '../plan';
import { BANKED_SKILLS, type BankedSkill, type QuestsFile, type TrainingMethod } from '../schema';
import { skillIcon, skillName, type SkillId } from '../skills';
import { currentXp, targetLevel, usePlannerStore } from '../store';
import { levelForXp, xpForLevel } from '../xp';
import {
  EFFORT_LABELS,
  formatGp,
  formatHours,
  INTENSITY_LABELS,
  KIND_LABELS,
  requirementParts,
  wikiLink,
} from './format';
import { BankedCard } from './BankedCard';
import { AccountFieldset, SkillFieldset } from './SettingsPanel';
import './planner.css';

type SortKey = 'tijd' | 'acties' | 'kosten' | 'level';

const SORTS: { id: SortKey; label: string }[] = [
  { id: 'tijd', label: 'Minste tijd' },
  { id: 'acties', label: 'Minste acties' },
  { id: 'kosten', label: 'Goedkoopst' },
  { id: 'level', label: 'Op level' },
];

/** Past de methode bij je account (ironman, alleen free-to-play)? */
const fitsAccount = (method: TrainingMethod, account: AccountType, f2p: boolean) =>
  (account === 'main' || method.ironman.viable) && (!f2p || !method.members);

function sortEstimates(rows: MethodEstimate[], key: SortKey, account: AccountType) {
  // Alles per XP, zodat een methode die maar een deel van je traject dekt eerlijk meetelt.
  const cost = (row: MethodEstimate) =>
    account === 'ironman'
      ? row.method.ironman.supplyEffort * 1e9 + row.hours / Math.max(1, row.xp)
      : (row.method.main.gpPerXp ?? Number.MAX_SAFE_INTEGER);
  const value: Record<SortKey, (row: MethodEstimate) => number> = {
    tijd: (row) => row.hours / Math.max(1, row.xp),
    acties: (row) => (row.actions ?? Number.MAX_SAFE_INTEGER) / Math.max(1, row.xp),
    kosten: cost,
    level: (row) => row.method.minLevel,
  };
  return [...rows].sort(
    (a, b) => value[key](a) - value[key](b) || a.method.minLevel - b.method.minLevel,
  );
}

function CalculatorCard({ skill, bankXp }: { skill: SkillId; bankXp: number }) {
  const settings = usePlannerStore();
  const [sort, setSort] = useState<SortKey>('tijd');
  const [all, setAll] = useState(false);
  // Met "rekent vanaf je bank" begint de calculator na wat je bank nu meteen oplevert.
  const startXp = currentXp(settings, skill) + bankXp;
  const target = targetLevel(settings, skill);
  const targetXp = xpForLevel(target);
  const methods = ALL_METHODS.filter((m) => m.skill === skill);
  const rows = sortEstimates(
    methods
      .filter((m) => all || fitsAccount(m, settings.account, settings.f2p))
      .map((m) => estimateMethod(m, startXp, targetXp))
      .filter((row): row is MethodEstimate => row !== null),
    sort,
    settings.account,
  );
  const hidden = methods.filter((m) => !fitsAccount(m, settings.account, settings.f2p)).length;

  return (
    <section className="card pcalc" aria-labelledby="calc-title">
      <div className="ptitle">
        <WikiImage file={skillIcon(skill)} size={36} alt="" />
        <h2 id="calc-title">
          {skillName(skill)} {levelForXp(startXp)} → {target}
        </h2>
      </div>
      {startXp >= targetXp ? (
        <p className="vs">Je hebt dit level al. Kies een hoger doel-level.</p>
      ) : (
        <>
          <p className="vs">
            Nog <b>{formatInteger(targetXp - startXp)} XP</b>
            {bankXp > 0 && ` (na ${formatInteger(Math.round(bankXp))} XP uit je bank)`}. Per
            methode: hoeveel acties, hoeveel speeltijd en wat het kost, van je huidige XP tot je
            doel.
          </p>
          {settings.xp[skill] === undefined && (
            <p className="info err">
              Je huidige {skillName(skill)}-level is onbekend, dus de berekening begint bij level{' '}
              {levelForXp(startXp)}. Vul je level links in of haal je XP op met je RuneScape-naam.
            </p>
          )}
          <div className="seg" role="group" aria-label="Sorteren">
            {SORTS.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={sort === s.id}
                onClick={() => setSort(s.id)}
              >
                {s.label}
              </button>
            ))}
          </div>
          {hidden > 0 && (
            <label className="chk">
              <input type="checkbox" checked={all} onChange={(e) => setAll(e.target.checked)} />
              Ook methodes die niet bij je account passen ({hidden})
            </label>
          )}
          {rows.length === 0 ? (
            <p className="info">Geen methodes voor dit traject.</p>
          ) : (
            <ul className="clist">
              {rows.map((row) => (
                <CalculatorRow
                  key={row.method.id}
                  row={row}
                  fits={fitsAccount(row.method, settings.account, settings.f2p)}
                  account={settings.account}
                  startLevel={levelForXp(startXp)}
                  target={target}
                />
              ))}
            </ul>
          )}
          <p className="info">
            Tijd en acties gelden voor het stuk van je traject waarin de methode bruikbaar is. XP
            per uur zijn richtwaarden van de wiki; bij supplies-gebonden skills is het de tijd om te
            maken, zonder verzamelen.
          </p>
        </>
      )}
    </section>
  );
}

function CalculatorRow({
  row,
  fits,
  account,
  startLevel,
  target,
}: {
  row: MethodEstimate;
  fits: boolean;
  account: AccountType;
  startLevel: number;
  target: number;
}) {
  const method = row.method;
  const partial = row.fromLevel > startLevel || row.toLevel < target;
  return (
    <li className={fits ? '' : 'off'}>
      <div className="cname">
        <b>{method.name}</b>
        <small>
          {partial ? `level ${row.fromLevel} → ${row.toLevel}` : 'je hele traject'} · ±
          {formatInteger(rateAt(method, row.fromLevel))} XP/u · {KIND_LABELS[method.kind]} ·{' '}
          {INTENSITY_LABELS[method.intensity]}
          {method.ironman.recommended && ' · aanbevolen voor ironmen'}
          {!fits && ' · past niet bij je account'}
        </small>
      </div>
      <dl className="cvals">
        <div>
          <dt>Acties</dt>
          <dd>
            {row.actions === null ? '—' : `${formatInteger(row.actions)}×`}
            {row.actions !== null && method.actionLabel && <small>{method.actionLabel}</small>}
          </dd>
        </div>
        <div>
          <dt>Tijd</dt>
          <dd>{formatHours(row.hours)}</dd>
        </div>
        <div>
          <dt>{account === 'ironman' ? 'Supplies' : 'Kosten'}</dt>
          <dd>
            {account === 'ironman'
              ? ['geen', 'makkelijk', 'verzamelen', 'lastig'][method.ironman.supplyEffort]
              : formatGp(row.gp)}
          </dd>
        </div>
      </dl>
      <details className="more-info">
        <summary>Uitleg, eisen en supplies</summary>
        {method.notes && <p>{method.notes}</p>}
        {requirementParts(method).length > 0 && (
          <p>
            <span className="lbl">Eisen</span> {requirementParts(method).join(' · ')}
          </p>
        )}
        {method.consumes && (
          <p>
            <span className="lbl">Verbruikt</span> {method.consumes}
          </p>
        )}
        <p>
          <span className="lbl">Ironman</span>
          {method.ironman.viable ? EFFORT_LABELS[method.ironman.supplyEffort] : 'niet geschikt'}
          {method.ironman.supplies ? `: ${method.ironman.supplies}` : ''}
        </p>
        {method.yields && (
          <p>
            <span className="lbl">Levert op</span> {method.yields}
          </p>
        )}
        <p>
          <a href={wikiLink(method.source)} target="_blank" rel="noreferrer">
            Bron: {method.source}
          </a>
        </p>
      </details>
    </li>
  );
}

const UNLOCK_LABELS: Record<Unlock['kind'], string> = {
  methode: 'Methode',
  quest: 'Quest',
  gids: 'Gids',
};

function GuideCard({ skill, quests }: { skill: SkillId; quests: QuestsFile }) {
  const settings = usePlannerStore();
  const level = levelForXp(currentXp(settings, skill));
  const file = SKILL_METHODS.get(skill);
  const unlocks = useMemo(
    () => skillUnlocks(skill, ALL_METHODS, quests, settings.guide),
    [skill, quests, settings.guide],
  );
  const byLevel = new Map<number, Unlock[]>();
  for (const unlock of unlocks)
    byLevel.set(unlock.level, [...(byLevel.get(unlock.level) ?? []), unlock]);
  const next = unlocks.find((u) => u.level > level)?.level;

  return (
    <section className="card pguide" aria-labelledby="guide-title">
      <h2 id="guide-title">Skill guide: {skillName(skill)}</h2>
      {file && (
        <div className="advice">
          <p>
            <span className="lbl">
              {settings.account === 'ironman' ? 'Ironman' : 'Normaal account'}
            </span>
            {settings.account === 'ironman' ? file.summaryIronman : file.summaryMain}
          </p>
        </div>
      )}
      <p className="info">
        Wat er per level vrijkomt: trainingsmethodes, quests die dit level vragen en de
        trainingsdoelen uit de optimale questgids (
        {settings.guide === 'ironman' ? 'ironman' : 'normaal'}
        ). Je bent level <b>{level}</b>
        {next !== undefined && (
          <>
            ; het volgende komt vrij op <b>{next}</b>
          </>
        )}
        .
      </p>
      <ol className="ulist">
        {[...byLevel].map(([lvl, items]) => (
          <li key={lvl} className={lvl <= level ? 'done' : lvl === next ? 'next' : ''}>
            <span className="ulevel">
              {lvl <= level && <span aria-hidden="true">✓</span>}
              <span className="sr">{lvl <= level ? `Level ${lvl}, gehaald` : `Level ${lvl}`}</span>
              <span aria-hidden="true">{lvl}</span>
            </span>
            <ul>
              {items.map((item) => (
                <li key={`${item.kind}-${item.title}`}>
                  <span className={`ukind ${item.kind}`}>{UNLOCK_LABELS[item.kind]}</span>
                  {item.page ? (
                    <a href={wikiLink(item.page)} target="_blank" rel="noreferrer">
                      {item.title}
                    </a>
                  ) : (
                    item.title
                  )}
                  {item.note && <small> ({item.note})</small>}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}

const isBankedSkill = (skill: SkillId): skill is BankedSkill =>
  (BANKED_SKILLS as readonly string[]).includes(skill);

function SkillCalculator({ quests }: { quests: QuestsFile }) {
  const settings = usePlannerStore();
  const skill = settings.skill;
  const bank = useBankItemsStore((s) => s.items);
  const banked = useBankedData();
  const startXp = currentXp(settings, skill);
  const target = targetLevel(settings, skill);
  const levelCap = levelForXp(startXp) >= target ? 99 : target;
  const result = useMemo(
    () =>
      banked.status === 'ready' && isBankedSkill(skill) && Object.keys(bank).length > 0
        ? bankedXp(bank, banked.data, {
            skill,
            startXp,
            levelCap,
            buyShopItems: settings.buyShopItems,
          })
        : null,
    [banked, skill, bank, startXp, levelCap, settings.buyShopItems],
  );
  const bankXp = settings.useBanked && result ? result.usableXp : 0;
  return (
    <main className="band">
      <div className="wrap pgrid pskillgrid">
        <form className="panel pctl" autoComplete="off" onSubmit={(e) => e.preventDefault()}>
          <AccountFieldset />
          <SkillFieldset />
          <p className="info">
            Skill, XP en doel zijn dezelfde als in de <a href="#planner">trainingsplanner</a>; daar
            zie je je route met quests, lampen, diaries en Tears of Guthix.
          </p>
        </form>
        <BankedCard
          skill={skill}
          startXp={startXp}
          target={target}
          result={result}
          loading={banked.status === 'loading'}
        />
        <CalculatorCard skill={skill} bankXp={bankXp} />
        <GuideCard skill={skill} quests={quests} />
        <p className="pdata">
          Questdata: OSRS Wiki, bijgewerkt op <strong>{formatDate(quests.bron.syncedAt)}</strong>.
          Trainingsmethodes: samengesteld uit de trainingsgidsen en de Ironman Guide van de wiki.
        </p>
      </div>
    </main>
  );
}

/** Skill calculator en skill guide: een eigen tabblad naast de calculator en de planner. */
export default function SkillCalculatorPage() {
  const state = useQuests();
  if (state.status !== 'ready')
    return (
      <main className="band">
        <div className="wrap">
          <p className="loading">
            {state.status === 'loading'
              ? 'Gegevens laden…'
              : `De gegevens konden niet worden geladen: ${state.message}`}
          </p>
        </div>
      </main>
    );
  return <SkillCalculator quests={state.data} />;
}
