import {
  combinedRequirements,
  hasInfiniteHp,
  missingRequirements,
  type CalcResult,
  type Encounter,
  type Player,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { Hitsplat } from '../components/Hitsplat';
import { formatClock, formatDps, formatInteger, formatNumber, formatPercent } from '../format';
import { itemLabel, skillLabel } from '../labels';

const XP_LABELS: Record<string, string> = {
  ranged: 'Ranged',
  magic: 'Magic',
  atk: 'Attack',
  str: 'Strength',
  def: 'Defence',
  hp: 'Hitpoints',
};

/** De uitkomst: hitsplat met de max hit, kill-tijd, DPS, accuracy en XP per uur. */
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
  const { weapon, ammo } = player.equipment;
  const blowpipe = weapon !== null && /blowpipe/i.test(weapon.name);
  const second = blowpipe ? (data.itemsById.get(player.blowpipeDartId ?? -1) ?? null) : ammo;
  const infinite = hasInfiniteHp(encounter.monster);
  const xp = Object.entries(result.xpPerHour).filter(([skill]) => skill !== 'hp');
  const missing = missingRequirements(
    combinedRequirements([weapon?.id, second?.id], data.requirements),
    player.skills,
  );

  const notes: { text: string; tone?: 'bad' | 'good' }[] = [];
  if (missing.length > 0) {
    notes.push({
      tone: 'bad',
      text: `Hiervoor heb je nodig: ${missing.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ')}.`,
    });
  }
  if (result.dps === 0)
    notes.push({ tone: 'bad', text: 'Dit monster is immuun voor deze aanval.' });
  if (result.maxHitWithEffects > result.maxHit) {
    notes.push({
      text: `Met een speciaal effect (bijv. een bolt-effect) kan één aanval tot ${result.maxHitWithEffects} schade doen.`,
    });
  }
  if (result.xpPerHour.hp) {
    notes.push({
      text: `Daarnaast ${formatInteger(Math.round(result.xpPerHour.hp))} Hitpoints-XP per uur.`,
    });
  }

  return (
    <section className="card hero" aria-label="Uitkomst">
      <Hitsplat value={result.maxHit} />
      <div>
        <h2>
          {weapon ? itemLabel(weapon) : 'Zonder wapen'}
          {second && ` + ${second.name}`}
        </h2>
        <p className="vs">
          tegen {encounter.monster.name}
          {encounter.monster.version && ` (${encounter.monster.version})`} · {player.style.name}
        </p>
        <dl className="figs">
          <div className="main">
            <dt>
              {infinite
                ? `XP per uur (${XP_LABELS[xp[0]?.[0] ?? ''] ?? ''})`
                : 'Gemiddelde kill-tijd (m:ss)'}
            </dt>
            <dd>
              {infinite ? formatInteger(Math.round(xp[0]?.[1] ?? 0)) : formatClock(result.killTime)}
            </dd>
          </div>
          <div>
            <dt>DPS</dt>
            <dd>{formatDps(result.dps)}</dd>
          </div>
          <div>
            <dt>Accuracy</dt>
            <dd>{formatPercent(result.accuracy)}</dd>
          </div>
          <div>
            <dt>Gem. schade per aanval</dt>
            <dd>{formatNumber(result.expectedHit, 2)}</dd>
          </div>
          <div>
            <dt>Aanvalssnelheid</dt>
            <dd>
              {result.attackSpeed} ticks · {formatNumber(result.attackSpeed * 0.6, 1)} s
            </dd>
          </div>
          {!infinite &&
            xp.map(([skill, value]) => (
              <div key={skill}>
                <dt>XP per uur ({XP_LABELS[skill]})</dt>
                <dd>{formatInteger(Math.round(value))}</dd>
              </div>
            ))}
        </dl>
        <ul className="notes">
          {notes.map((note) => (
            <li key={note.text} className={note.tone}>
              {note.text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
