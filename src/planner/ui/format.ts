import { formatInteger, formatNumber } from '../../ui/format';
import type { Strategy } from '../plan';
import type { MethodKind, TrainingMethod } from '../schema';
import { skillName } from '../skills';

/** Link naar een pagina (met #sectie) op de OSRS Wiki. */
export function wikiLink(page: string): string {
  const [title = '', section] = page.split('#');
  const path = encodeURIComponent(title.trim().replaceAll(' ', '_')).replaceAll('%2F', '/');
  return `https://oldschool.runescape.wiki/w/${path}${section ? `#${encodeURIComponent(section.trim().replaceAll(' ', '_'))}` : ''}`;
}

/** 0,4 → "24 min"; 3,25 → "3,3 uur"; 41,6 → "42 uur" */
export function formatHours(hours: number): string {
  if (!Number.isFinite(hours)) return '—';
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} min`;
  return `${formatNumber(hours, hours < 10 ? 1 : 0)} uur`;
}

/** XP met + ervoor: 11000 → "+11.000" */
export const formatGain = (xp: number): string => `+${formatInteger(Math.round(xp))}`;

export const KIND_LABELS: Record<MethodKind, string> = {
  skilling: 'Skilling',
  minigame: 'Minigame',
  passief: 'Passief (runs)',
  combat: 'Combat',
};

export const INTENSITY_LABELS: Record<TrainingMethod['intensity'], string> = {
  1: 'AFK',
  2: 'gemiddeld',
  3: 'intensief',
};

export const EFFORT_LABELS: Record<TrainingMethod['ironman']['supplyEffort'], string> = {
  0: 'geen supplies nodig',
  1: 'supplies makkelijk',
  2: 'supplies verzamelen',
  3: 'supplies lastig (grind)',
};

export const STRATEGIES: { id: Strategy; label: string; uitleg: string }[] = [
  {
    id: 'snelst',
    label: 'Snelst',
    uitleg: 'De meeste XP per uur, ongeacht kosten of supplies.',
  },
  {
    id: 'goedkoopst',
    label: 'Goedkoopst',
    uitleg:
      'Normaal account: de laagste GP per XP (winst eerst). Ironman: zo weinig mogelijk supplies verzamelen; dat weegt zwaarder dan XP per uur.',
  },
  {
    id: 'ironman',
    label: 'Slimst (ironman)',
    uitleg:
      'Weegt XP per uur af tegen de moeite om supplies te verzamelen, met voorrang voor wat de Ironman Guide van de wiki aanraadt en voor methodes die ook andere skills helpen.',
  },
  {
    id: 'afk',
    label: 'Meest AFK',
    uitleg: 'Zo weinig mogelijk klikken; bij gelijke inzet het snelst.',
  },
];

/** GP per XP: −2 → "2 gp winst per XP", 0 → "gratis", null → "onbekend" */
export function formatGpPerXp(gp: number | null): string {
  if (gp === null) return 'kosten onbekend';
  if (gp === 0) return 'gratis';
  const amount = formatNumber(Math.abs(gp), Math.abs(gp) < 10 ? 1 : 0);
  return gp < 0 ? `${amount} gp winst per XP` : `${amount} gp per XP`;
}

/** Eisen van een methode als losse stukjes tekst: "70 Magic", "Desert Treasure I", "combat 85" … */
export function requirementParts(method: TrainingMethod): string[] {
  const req = method.requirements;
  return [
    ...(req.skills ?? []).map((r) => `${r.level} ${skillName(r.skill)}`),
    ...(req.combat !== undefined ? [`combat level ${req.combat}`] : []),
    ...(req.quests ?? []),
    ...(req.other ? [req.other] : []),
  ];
}

/** GP-bedrag kort: 1.234.567 → "1,2 M gp", −350.000 → "350k gp winst", null → "onbekend" */
export function formatGp(gp: number | null): string {
  if (gp === null) return 'onbekend';
  const abs = Math.abs(gp);
  const amount =
    abs >= 1_000_000
      ? `${formatNumber(abs / 1_000_000, 1)} M`
      : abs >= 10_000
        ? `${formatNumber(abs / 1000, 0)}k`
        : formatInteger(abs);
  if (gp === 0) return 'gratis';
  return gp < 0 ? `${amount} gp winst` : `${amount} gp`;
}
