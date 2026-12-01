import { useState, type InputHTMLAttributes } from 'react';
import { finishText, isCurrent, typeText, type NumberDraft } from './numberInput';

type NumberFieldProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'defaultValue' | 'min' | 'max' | 'onChange'
> & {
  value: number;
  min: number;
  max: number;
  /** Nieuwe waarde: tijdens het typen elk heel getal binnen de grenzen, bij verlaten afgekapt. */
  onValueChange: (value: number) => void;
};

/**
 * Getalveld dat je kunt leegmaken en overtypen: 66 wissen en 75 typen geeft 75. Het veld onthoudt
 * zelf wat je typt (zie numberInput.ts). Een heel getal binnen min en max telt meteen mee; bij het
 * verlaten van het veld of Enter wordt een getal daarbuiten de grens, en gaat een leeg veld terug
 * naar de waarde van voor je begon. De pijltjestoetsen werken zoals bij elk getalveld.
 */
export function NumberField({
  value,
  min,
  max,
  onValueChange,
  onBlur,
  onKeyDown,
  ...rest
}: NumberFieldProps) {
  const [draft, setDraft] = useState<NumberDraft | null>(null);
  const limits = { min, max };

  const finish = () => {
    const next = finishText(draft, value, limits);
    if (next !== null) onValueChange(next);
    if (draft !== null) setDraft(null);
  };

  return (
    <input
      inputMode="numeric"
      {...rest}
      type="number"
      min={min}
      max={max}
      value={isCurrent(draft, value) ? draft.text : String(value)}
      onChange={(e) => {
        const typed = typeText(draft, value, e.target.value, limits);
        if (typed.commit !== null) onValueChange(typed.commit);
        setDraft(typed.draft);
      }}
      onBlur={(e) => {
        finish();
        onBlur?.(e);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Enter') finish();
        onKeyDown?.(e);
      }}
    />
  );
}
