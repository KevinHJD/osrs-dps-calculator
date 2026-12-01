import { hasInfiniteHp, type CalcResult, type Encounter } from '../engine';
import { formatClock, formatDps, formatInteger, formatPercent } from './format';

/** Tekst voor Discord (met **vet**): de setup, de uitkomst en de link naar precies deze instelling. */
export function discordText(
  title: string,
  encounter: Encounter,
  result: CalcResult,
  link: string,
): string {
  const xp = Object.entries(result.xpPerHour)
    .filter(([skill]) => skill !== 'hp')
    .reduce((sum, [, value]) => sum + (value ?? 0), 0);
  const last = hasInfiniteHp(encounter.monster)
    ? `${formatInteger(Math.round(xp))} XP/uur`
    : `kill ≈ ${formatClock(result.killTime)}`;
  return [
    `**${title}** tegen **${encounter.monster.name}**`,
    `DPS **${formatDps(result.dps)}** · max hit **${result.maxHit}** · accuracy ${formatPercent(result.accuracy)} · ${last}`,
    link,
  ].join('\n');
}
