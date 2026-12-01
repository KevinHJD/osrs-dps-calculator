import {
  combatStylesFor,
  combinedRequirements,
  hasInfiniteHp,
  hasWardenDamageCap,
  missingRequirements,
  monsterXpModifier,
  playerBoosts,
  weaponUsesAmmo,
  type CalcResult,
  type Encounter,
  type Player,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { monsterVersions, versionOf } from '../../data/monsterVersions';
import { CAST_STANCES, knownOtherLevels, useSetup } from '../../state/setup';
import { BattleScene } from '../components/BattleScene';
import { Hitsplat } from '../components/Hitsplat';
import { setupTitle } from '../title';
import { ShareBar } from './ShareBar';
import { SpecialAttackBox } from './SpecialAttackBox';
import { formatClock, formatDps, formatInteger, formatNumber, formatPercent } from '../format';
import { damageNotes, type Note } from '../issues';
import { skillLabel, styleLabel } from '../labels';
import { xpLabel, xpSummary } from '../xp';

/** Het level waarmee wordt aangevallen, bijv. "Ranged 66 + 10 = 76". */
function attackLevelText(player: Player): string | null {
  const skill =
    player.style.type === 'ranged'
      ? 'ranged'
      : player.style.type === 'magic'
        ? 'magic'
        : player.style.type
          ? 'str'
          : null;
  if (!skill) return null;
  const level = player.skills[skill];
  const boost = playerBoosts(player)[skill];
  return boost
    ? `${skillLabel(skill)} ${level} + ${boost} = ${level + boost}`
    : `${skillLabel(skill)} ${level}`;
}

/** De uitkomst: hitsplat met de max hit, DPS, accuracy, kill-tijd en XP per uur. */
export function ResultCard({
  player,
  encounter,
  result,
}: {
  player: Player;
  encounter: Encounter;
  result: CalcResult;
}) {
  const data = useGameData();
  const setup = useSetup();
  const { weapon, ammo } = player.equipment;
  const blowpipe = weapon !== null && /blowpipe/i.test(weapon.name);
  const second = blowpipe
    ? (data.itemsById.get(player.blowpipeDartId ?? -1) ?? null)
    : weaponUsesAmmo(weapon)
      ? ammo
      : null;
  const infinite = hasInfiniteHp(encounter.monster);
  // Alle skills die XP krijgen samen (bij longrange Ranged én Defence), net als elders in de app.
  const xp = xpSummary(result.xpPerHour);
  const xpText = xpLabel(xp.skills);
  const xpModifier = monsterXpModifier(encounter.monster);
  const missing = missingRequirements(
    combinedRequirements([weapon?.id, second?.id], data.requirements),
    player.skills,
    knownOtherLevels(setup),
  );
  const levelText = attackLevelText(player);
  const title = setupTitle(player, data);
  // De gekozen versie zoals in de keuzelijst, met het detail bij dubbele versies, bijv.
  // "Standaard (ranged)" bij Metzli. Een gewone standaardversie noemen we niet.
  const versionLabel =
    versionOf(
      monsterVersions(data.monstersByName.get(encounter.monster.name) ?? []),
      encounter.monster,
    )?.label ?? encounter.monster.version;
  const versionText = versionLabel === 'Standaard' ? '' : versionLabel;

  const notes: Note[] = [];
  if (missing.length > 0) {
    notes.push({
      tone: 'bad',
      text: `Hiervoor heb je nodig: ${missing.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ')}.`,
    });
  }
  // Waarom je geen schade doet (verkeerde ammo, geen spell …); "immuun" alleen als niets anders.
  notes.push(
    ...damageNotes({
      dps: result.dps,
      issues: result.issues,
      spellMissing: CAST_STANCES.includes(player.style.stance) && !player.spell,
    }),
  );
  if (result.maxHitWithEffects > result.maxHit) {
    notes.push({
      text: `${second ? `Het effect van ${second.name}` : 'Een speciaal effect'} kan één aanval tot ${result.maxHitWithEffects} schade laten doen. Dat zit al in de DPS.`,
    });
  }
  if (hasWardenDamageCap(encounter.monster)) {
    notes.push({
      text: 'Bij deze fase van de Wardens raak je altijd, en boven een bepaalde accuracy telt extra aanvalsbonus niet meer mee; alleen strength telt nog, in kleine stapjes. Gear-advies is hier dus anders dan bij gewone monsters.',
    });
  }
  if (infinite) {
    notes.push({
      text: `${encounter.monster.name} heeft oneindig HP, dus er is geen kill-tijd.${xpModifier !== 1 ? ` Je krijgt hier ${formatNumber((1 - xpModifier) * 100, 1)}% minder XP; dat zit al in de XP per uur.` : ''}`,
    });
  }

  return (
    <section className="card hero" aria-label="Uitkomst">
      <BattleScene player={player} encounter={encounter} result={result} />
      <Hitsplat value={result.maxHit} />
      <div>
        <h2>{title}</h2>
        <p className="vs">
          Tegen <b>{encounter.monster.name}</b>
          {versionText && ` (${versionText})`} · stijl{' '}
          {styleLabel(player.style, combatStylesFor(weapon))}
          {levelText && ` · ${levelText}`}
        </p>
        <dl className="figs">
          <div className="primary">
            <dt>DPS (schade per seconde)</dt>
            <dd>{formatDps(result.dps)}</dd>
          </div>
          <div>
            <dt>Accuracy (kans om te raken)</dt>
            <dd>{formatPercent(result.accuracy)}</dd>
          </div>
          {infinite ? (
            <div>
              <dt>{xpText}</dt>
              <dd>{formatInteger(Math.round(xp.total))}</dd>
            </div>
          ) : (
            <div>
              <dt>Gemiddelde kill-tijd (m:ss)</dt>
              <dd>{formatClock(result.killTime)}</dd>
            </div>
          )}
          <div>
            <dt>Gemiddelde schade per aanval</dt>
            <dd>{formatNumber(result.expectedHit, 2)}</dd>
          </div>
          <div>
            <dt>Aanvalssnelheid</dt>
            <dd>
              {result.attackSpeed} ticks ({formatNumber(result.attackSpeed * 0.6, 1)} s)
            </dd>
          </div>
          {infinite ? (
            <div>
              <dt>Hitpoints-XP per uur</dt>
              <dd>{formatInteger(Math.round(xp.hp))}</dd>
            </div>
          ) : (
            <div>
              <dt>{xpText}</dt>
              <dd>{formatInteger(Math.round(xp.total))}</dd>
            </div>
          )}
        </dl>
        <SpecialAttackBox result={result} />
        {notes.length > 0 && (
          <ul className="notes">
            {notes.map((note) => (
              <li key={note.text} className={note.tone}>
                {note.text}
              </li>
            ))}
          </ul>
        )}
        <ShareBar title={title} encounter={encounter} result={result} />
      </div>
    </section>
  );
}
