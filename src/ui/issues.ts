import type { CalcIssue } from '../engine';

/** Een regel onder de uitkomst; 'bad' (rood) als je daardoor geen of te weinig schade doet. */
export interface Note {
  text: string;
  tone?: 'bad';
}

/*
 * Meldingen van de rekenkern (UserIssueType in src/engine/wiki/enums) in het Nederlands. De eerste
 * groep verklaart waarom je geen schade doet; de tweede zegt wat de rekenkern (nog) niet meetelt.
 */
const BLOCKING: Readonly<Record<string, string>> = {
  equipment_slot_ammo_missing: 'Je wapen heeft ammo nodig: kies ammo in het ammo-slot.',
  equipment_slot_ammo_wrong: 'Deze ammo past niet bij je wapen: kies ammo die erbij hoort.',
  spell_wrong_weapon: 'Deze spell kun je alleen met een bepaald wapen casten.',
  spell_wrong_monster: 'Deze spell kun je niet op dit monster casten.',
  equipment_slot_weapon_wrong_monster: 'Dit wapen werkt niet tegen dit monster.',
};

const NOT_COUNTED: Readonly<Record<string, string>> = {
  equipment_slot_body_unsupported_set_effect:
    'Het set-effect van je uitrusting telt de rekenkern (nog) niet mee.',
  equipment_slot_shield_unsupported_effect:
    'Het effect van je schild telt de rekenkern (nog) niet mee.',
  equipment_slot_weapon_unsupported_effect:
    'Een deel van het effect van je wapen telt de rekenkern (nog) niet mee.',
  monster_overall_unique_effects:
    'Dit monster heeft eigen effecten die de rekenkern (nog) niet meetelt.',
  equipment_slot_ring_recoil: 'Schade door recoil telt de rekenkern niet mee.',
  equipment_slot_feet_recoil: 'Schade door recoil telt de rekenkern niet mee.',
  equipment_slot_hands_effect: 'Het effect van je handschoenen telt de rekenkern (nog) niet mee.',
};

/** Over een special attack die de wiki niet uitrekent, meldt de special attack-kaart al iets. */
const SKIPPED = new Set(['pvm_results_weapon_unsupported_spec']);

export const SPELL_MISSING = 'Kies eerst een spell: met deze aanvalsstijl cast je een spell.';
export const IMMUNE = 'Dit monster is immuun voor deze aanval: je doet geen schade.';

/** Nederlandse tekst bij een melding van de rekenkern; null als we die niet tonen. */
export function issueNote(issue: CalcIssue): Note | null {
  if (SKIPPED.has(issue.type)) return null;
  const blocking = BLOCKING[issue.type];
  if (blocking) return { tone: 'bad', text: blocking };
  // Een onbekende melding (nieuwere rekenkern) tonen we in de tekst van de wiki.
  return { text: NOT_COUNTED[issue.type] ?? `De rekenkern meldt: ${issue.message}` };
}

/**
 * Meldingen over de schade, voor onder de uitkomst: eerst wat verklaart dat je geen schade doet
 * (een cast-stijl zonder spell, verkeerde ammo …), daarna wat de rekenkern niet meetelt. "Immuun"
 * alleen bij 0 DPS zonder andere verklaring.
 */
export function damageNotes({
  dps,
  issues,
  spellMissing,
}: {
  dps: number;
  issues: readonly CalcIssue[];
  /** Een aanvalsstijl die een spell cast (autocast of handmatig), maar er is geen spell gekozen. */
  spellMissing: boolean;
}): Note[] {
  const notes: Note[] = spellMissing ? [{ tone: 'bad', text: SPELL_MISSING }] : [];
  for (const note of issues.map(issueNote)) {
    if (note && !notes.some((n) => n.text === note.text)) notes.push(note);
  }
  const bad = notes.filter((note) => note.tone === 'bad');
  const other = notes.filter((note) => note.tone !== 'bad');
  if (dps === 0 && bad.length === 0) bad.push({ tone: 'bad', text: IMMUNE });
  return [...bad, ...other];
}
