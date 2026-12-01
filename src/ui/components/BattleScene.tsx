import type { CalcResult, Encounter, Player } from '../../engine';
import { WikiImage } from './ItemIcon';

type Kind = 'ranged' | 'magic' | 'melee';

const TUNIC: Record<Kind, string> = { ranged: '#3f7a2f', magic: '#2f4f9a', melee: '#8f2a1c' };

/** Eenvoudig, zelf getekend poppetje met een wapen dat bij de vechtstijl past. */
function Adventurer({ kind }: { kind: Kind }) {
  return (
    <svg className="fighter" viewBox="0 0 64 96" aria-hidden="true">
      <ellipse cx="30" cy="92" rx="18" ry="3" fill="rgb(0 0 0 / 25%)" />
      <rect x="22" y="58" width="7" height="30" rx="2" fill="#4a3826" />
      <rect x="31" y="58" width="7" height="30" rx="2" fill="#4a3826" />
      <rect
        x="19"
        y="30"
        width="22"
        height="31"
        rx="5"
        fill={TUNIC[kind]}
        stroke="#1a120a"
        strokeWidth="1.5"
      />
      <rect x="19" y="54" width="22" height="4" fill="#5a3d1e" />
      <circle cx="30" cy="20" r="10" fill="#e0ac7e" stroke="#1a120a" strokeWidth="1.5" />
      <path d="M20 17 Q30 5 40 17 L40 13 Q30 2 20 13 Z" fill="#6b4a24" />
      <g className="arm">
        <rect
          x="38"
          y="33"
          width="16"
          height="6"
          rx="3"
          fill={TUNIC[kind]}
          stroke="#1a120a"
          strokeWidth="1.5"
        />
        {kind === 'ranged' && (
          <path d="M55 18 Q66 36 55 54" fill="none" stroke="#7a5528" strokeWidth="3" />
        )}
        {kind === 'ranged' && (
          <line x1="55" y1="18" x2="55" y2="54" stroke="#e8e0c8" strokeWidth="1" />
        )}
        {kind === 'magic' && (
          <>
            <line x1="56" y1="12" x2="52" y2="62" stroke="#6b4a24" strokeWidth="3" />
            <circle cx="56" cy="11" r="4" fill="#7fd0ff" />
          </>
        )}
        {kind === 'melee' && (
          <>
            <line
              x1="52"
              y1="36"
              x2="62"
              y2="8"
              stroke="#c9d1d9"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <line x1="47" y1="34" x2="57" y2="40" stroke="#5a3d1e" strokeWidth="3" />
          </>
        )}
      </g>
    </svg>
  );
}

/**
 * Klein gevecht bovenaan de uitkomst: het poppetje valt het monster aan. De animatie speelt
 * opnieuw bij elke wijziging; met "minder beweging" in het systeem staat alles stil.
 */
export function BattleScene({
  player,
  encounter,
  result,
}: {
  player: Player;
  encounter: Encounter;
  result: CalcResult;
}) {
  const kind: Kind =
    player.style.type === 'magic' ? 'magic' : player.style.type === 'ranged' ? 'ranged' : 'melee';
  const monster = encounter.monster;
  const replay = [
    result.maxHit,
    result.dps.toFixed(4),
    player.equipment.weapon?.id,
    player.style.name,
    monster.id,
    monster.version,
  ].join('|');
  const hit = result.dps > 0;

  return (
    <div key={replay} className={`battle battle-${kind}`} aria-hidden="true">
      <Adventurer kind={kind} />
      {kind !== 'melee' && <span className={`shot shot-${kind}`} />}
      <div className={`foe${hit ? ' struck' : ''}`}>
        <WikiImage file={monster.image} size={88} fallback={monster.name} />
        <span className={`tiny-splat${hit ? '' : ' miss'}`}>{hit ? result.maxHit : 0}</span>
      </div>
    </div>
  );
}
