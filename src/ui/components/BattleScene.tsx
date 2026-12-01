import type { CalcResult, Encounter, Player } from '../../engine';
import { GearFigure, type FighterKind } from './GearFigure';
import { WikiImage } from './ItemIcon';

type Kind = FighterKind;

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
      <GearFigure player={player} kind={kind} />
      {kind !== 'melee' && <span className={`shot shot-${kind}`} />}
      <div className={`foe${hit ? ' struck' : ''}`}>
        <WikiImage file={monster.image} size={88} fallback={monster.name} />
        <span className={`tiny-splat${hit ? '' : ' miss'}`}>{hit ? result.maxHit : 0}</span>
      </div>
    </div>
  );
}
