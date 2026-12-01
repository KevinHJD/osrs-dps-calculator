import {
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
import { knownOtherLevels, useSetup } from '../../state/setup';
import { BattleScene } from '../components/BattleScene';
import { Hitsplat } from '../components/Hitsplat';
import { setupTitle } from '../title';
import { ShareBar } from './ShareBar';
import { SpecialAttackBox } from './SpecialAttackBox';
import { formatClock, formatDps, formatInteger, formatNumber, formatPercent } from '../format';
import { skillLabel } from '../labels';

const XP_LABELS: Record<string, string> = {
  ranged: 'Ranged',
  magic: 'Magic',
  atk: 'Attack',
  str: 'Strength',
  def: 'Defence',
  hp: 'Hitpoints',
};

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
  const [xpSkill, xpValue] = Object.entries(result.xpPerHour).find(([skill]) => skill !== 'hp') ?? [
    '',
    0,
  ];
  const hpXp = result.xpPerHour.hp ?? 0;
  const xpModifier = monsterXpModifier(encounter.monster);
  const missing = missingRequirements(
    combinedRequirements([weapon?.id, second?.id], data.requirements),
    player.skills,
    knownOtherLevels(setup),
  );
  const levelText = attackLevelText(player);
  const title = setupTitle(player, data);

  const notes: { text: string; tone?: 'bad' }[] = [];
  if (missing.length > 0) {
    notes.push({
      tone: 'bad',
      text: `Hiervoor heb je nodig: ${missing.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ')}.`,
    });
  }
  if (result.dps === 0) {
    notes.push({
      tone: 'bad',
      text: 'Dit monster is immuun voor deze aanval: je doet geen schade.',
    });
  }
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
          {encounter.monster.version && ` (${encounter.monster.version})`} · stijl{' '}
          {player.style.name}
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
              <dt>{XP_LABELS[xpSkill] ?? ''}-XP per uur</dt>
              <dd>{formatInteger(Math.round(xpValue))}</dd>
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
              <dd>{formatInteger(Math.round(hpXp))}</dd>
            </div>
          ) : (
            <div>
              <dt>{XP_LABELS[xpSkill] ?? ''}-XP per uur</dt>
              <dd>{formatInteger(Math.round(xpValue))}</dd>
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
