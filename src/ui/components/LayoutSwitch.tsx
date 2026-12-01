import { LAYOUTS, useLayoutStore } from '../../state/layout';

/** Keuze voor de opmaak van de pagina; wordt in je browser onthouden. */
export function LayoutSwitch() {
  const layout = useLayoutStore((state) => state.layout);
  const setLayout = useLayoutStore((state) => state.setLayout);
  return (
    <div className="layoutswitch" role="group" aria-label="Opmaak van de pagina">
      <span>Weergave:</span>
      {LAYOUTS.map((option) => (
        <button
          key={option.id}
          type="button"
          title={option.hint}
          aria-pressed={layout === option.id}
          onClick={() => setLayout(option.id)}
        >
          {option.label}
        </button>
      ))}
      <small className="layouttip">
        Op een smal scherm lijken Standaard en Verticaal op elkaar; maak het venster breder om alle
        verschillen te zien.
      </small>
    </div>
  );
}
