import type { Element } from './monster';

export const SPELLBOOKS = ['standard', 'ancient', 'arceuus', 'lunar'] as const;
export type Spellbook = (typeof SPELLBOOKS)[number];

/** Eén spell uit spells.json (gebruikt vanaf fase 4). */
export interface Spell {
  name: string;
  image: string;
  max_hit: number;
  spellbook: Spellbook;
  element: Element | null;
}
