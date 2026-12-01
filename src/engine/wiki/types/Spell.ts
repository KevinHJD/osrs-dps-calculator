// Overgenomen uit weirdgloop/osrs-dps-calc@69eb3b4 (GPL-3.0): src/types/Spell.ts
// Niet met de hand wijzigen: werk bij met `npm run vendor-engine`.
import { spellsData as spellsRaw } from '../shims/data';

export interface Spell {
  name: string;
  image: string;
  max_hit: number;
  spellbook: Spellbook;
  element: Spellement;
}

export type Spellement = 'air' | 'water' | 'earth' | 'fire';

export const spells = spellsRaw as Spell[];

export function spellByName(name: string): Spell | null {
  return spells.find((s) => s.name === name) || null;
}

export function isBindSpell(spell: Spell | null): boolean {
  return spell !== null
    && ['Bind', 'Snare', 'Entangle']
      .includes(spell.name);
}

export function isFreezeSpell(spell: Spell | null): boolean {
  return spell !== null
    && (isBindSpell(spell)
      || ['Ice Rush', 'Ice Burst', 'Ice Blitz', 'Ice Barrage', 'Ghostly Grasp', 'Skeletal Grasp', 'Undead Grasp']
        .includes(spell.name));
}

export function canUseSunfireRunes(spell: Spell | null): boolean {
  return spell?.element === 'fire';
}

// The available spellbooks
export type Spellbook = 'standard' | 'ancient' | 'lunar' | 'arceuus';
