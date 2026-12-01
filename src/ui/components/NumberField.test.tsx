import { renderToString } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { NumberField } from './NumberField';
import {
  finalValue,
  finishText,
  isCurrent,
  parseNumber,
  typeText,
  typedValue,
  type NumberDraft,
  type NumberLimits,
} from './numberInput';

const LEVEL: NumberLimits = { min: 1, max: 99 };
const LEAVE = Symbol('veld verlaten');

/**
 * Speelt na wat NumberField doet: elke tekst is wat er na een toetsaanslag in het veld staat, LEAVE
 * is het veld verlaten. Geeft de opgeslagen waarde en wat het veld toont.
 */
function session(start: number, steps: (string | typeof LEAVE)[], limits = LEVEL) {
  let value = start;
  let draft: NumberDraft | null = null;
  for (const step of steps) {
    if (step === LEAVE) {
      value = finishText(draft, value, limits) ?? value;
      draft = null;
    } else {
      const typed = typeText(draft, value, step, limits);
      value = typed.commit ?? value;
      draft = typed.draft;
    }
  }
  return { value, shown: isCurrent(draft, value) ? draft.text : String(value) };
}

describe('NumberField', () => {
  it('leest alleen echte getallen; een leeg veld is geen 0', () => {
    expect(parseNumber('')).toBeNull();
    expect(parseNumber('  ')).toBeNull();
    expect(parseNumber('75')).toBe(75);
    expect(parseNumber('1e2')).toBe(100);
    expect(parseNumber('abc')).toBeNull();
  });

  it('laat je een level wissen en opnieuw typen', () => {
    // Ranged 66, twee keer Backspace en dan 7, 5: dat is 75 (voorheen werd het "1" + "75" = 99).
    expect(session(66, ['6', '', '7', '75'])).toEqual({ value: 75, shown: '75' });
    expect(session(66, ['6', '', '7', '75', LEAVE])).toEqual({ value: 75, shown: '75' });
    // Het lege veld blijft leeg zolang je typt.
    expect(session(66, ['6', '']).shown).toBe('');
  });

  it('zet een leeg veld bij het verlaten terug op de waarde van voor je begon', () => {
    // "6" telt tijdens het wissen even mee, maar wie alles wist en weggaat, houdt 66.
    expect(session(66, ['6', '', LEAVE])).toEqual({ value: 66, shown: '66' });
    expect(session(66, ['6', LEAVE])).toEqual({ value: 6, shown: '6' });
    // Na het verlaten begint het opnieuw: de waarde van daarna geldt.
    expect(session(66, ['6', '', '76', LEAVE, '7', '', LEAVE])).toEqual({ value: 76, shown: '76' });
  });

  it('kapt een getal buiten de grenzen pas bij het verlaten af', () => {
    expect(session(66, ['150'])).toEqual({ value: 66, shown: '150' });
    expect(session(66, ['150', LEAVE])).toEqual({ value: 99, shown: '99' });
    expect(session(66, ['0', LEAVE])).toEqual({ value: 1, shown: '1' });
    expect(session(66, ['7.9', LEAVE])).toEqual({ value: 7, shown: '7' });
    // Party size bij ToB: leeg en dan 4 is 4 (voorheen 14); 12 wordt 5.
    const tob = { min: 1, max: 5 };
    expect(session(1, ['', '4'], tob).value).toBe(4);
    expect(session(1, ['12', LEAVE], tob).value).toBe(5);
  });

  it('volgt een wijziging van buitenaf, ook midden in het typen', () => {
    const typed = typeText(null, 66, '7', LEVEL);
    expect(typed.commit).toBe(7);
    // De hiscores zetten het level daarna op 80: het veld toont 80 en verlaten verandert niets.
    expect(isCurrent(typed.draft, 80)).toBe(false);
    expect(finishText(typed.draft, 80, LEVEL)).toBeNull();
  });

  it('neemt tijdens het typen alleen hele getallen binnen de grenzen over', () => {
    expect(typedValue('7', LEVEL)).toBe(7);
    expect(typedValue('99', LEVEL)).toBe(99);
    expect(typedValue('150', LEVEL)).toBeNull();
    expect(typedValue('0', LEVEL)).toBeNull();
    expect(typedValue('0', { min: 0, max: 6 })).toBe(0);
    expect(typedValue('7.5', LEVEL)).toBeNull();
    expect(finalValue('-5', { min: 0, max: 600 })).toBe(0);
    expect(finalValue('', LEVEL)).toBeNull();
  });

  it('is een gewoon getalveld met grenzen en een cijfertoetsenbord', () => {
    const html = renderToString(
      <NumberField
        value={150}
        min={0}
        max={600}
        step={5}
        aria-label="Raid level"
        onValueChange={() => {}}
      />,
    );
    expect(html).toMatch(/^<input /);
    for (const attribute of [
      'type="number"',
      'min="0"',
      'max="600"',
      'step="5"',
      'value="150"',
      'inputMode="numeric"',
      'aria-label="Raid level"',
    ]) {
      expect(html).toContain(attribute);
    }
  });
});
