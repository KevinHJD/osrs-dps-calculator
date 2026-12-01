import { useMemo, useRef, useState } from 'react';
import type { EquipmentPiece } from '../../engine';
import { useGameData } from '../../data/gameData';
import { parseBank, type BankExport, type BankImportResult } from '../../data/bankImport';
import { useBankStore, useOwnedItemIds, type BankMode } from '../../state/bank';
import { WikiImage } from '../components/ItemIcon';
import { formatDate, formatInteger } from '../format';
import { itemLabel, searchByName } from '../labels';

const BANK_MODES: readonly (readonly [BankMode, string])[] = [
  ['runelite', 'Importeren uit RuneLite'],
  ['manual', 'Zelf afvinken'],
  ['off', 'Niet gebruiken'],
];

/** Eén item per naam (versies zoals geladen/leeg tellen als hetzelfde item). */
function uniqueByName(items: readonly EquipmentPiece[]): EquipmentPiece[] {
  const seen = new Map<string, EquipmentPiece>();
  for (const item of items) if (!seen.has(item.name)) seen.set(item.name, item);
  return [...seen.values()];
}

/** Waar de laatste import vandaan kwam: geplakte tekst of een bestand. */
type ImportSource = 'text' | 'file';

type ImportFeedback =
  { from: ImportSource; result: BankImportResult } | { from: ImportSource; error: string };

/** Uitkomst van een import: hoeveel items herkend zijn, of dat er niets is gewijzigd. */
function ImportMessage({ feedback }: { feedback: ImportFeedback }) {
  if ('error' in feedback) return <p className="info bad">{feedback.error}</p>;
  const { result } = feedback;
  const skipped = [
    result.notEquipment > 0 && `${formatInteger(result.notEquipment)} andere items overgeslagen`,
    result.unknown.length > 0 && `${formatInteger(result.unknown.length)} regels niet herkend`,
  ].filter((part): part is string => typeof part === 'string');
  return (
    <div className={result.itemIds.length === 0 ? 'info bad' : 'info'} role="status">
      {result.itemIds.length === 0 ? (
        <>
          Niets herkend; je bank is niet gewijzigd.
          {skipped.length > 0 && ` (${skipped.join(', ')}.)`}
        </>
      ) : (
        <>
          <b>{formatInteger(result.itemIds.length)}</b> uitrustingsitems herkend
          {skipped.map((part) => `, ${part}`).join('')}.
        </>
      )}
      {result.unknown.length > 0 && (
        <details className="unknown">
          <summary>Niet herkend</summary>
          {result.unknown.slice(0, 60).join(' · ')}
          {result.unknown.length > 60 && ' …'}
        </details>
      )}
    </div>
  );
}

/** "Mijn bank": importeren uit RuneLite of een lijst, afvinken, exporteren en weer inlezen. */
export function BankCard() {
  const data = useGameData();
  const {
    mode: bankMode,
    setMode: setBankMode,
    itemIds,
    updatedAt,
    replace,
    add,
    remove,
    clear,
  } = useBankStore();
  const owned = useOwnedItemIds(data);
  const [text, setText] = useState('');
  const [mode, setMode] = useState<'replace' | 'add'>('replace');
  const [feedback, setFeedback] = useState<ImportFeedback | null>(null);
  const [query, setQuery] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  // Alleen bij het openen van de pagina: open als je al een bank hebt. Daarna open of dicht je hem
  // zelf; leegmaken of een mislukte import klapt hem niet dicht.
  const [startOpen] = useState(() => itemIds.length > 0);

  const ownedItems = useMemo(
    () =>
      uniqueByName(
        itemIds
          .map((id) => data.itemsById.get(id))
          .filter((i): i is EquipmentPiece => i !== undefined),
      ).sort((a, b) => a.name.localeCompare(b.name, 'en')),
    [itemIds, data],
  );
  const allItems = useMemo(() => uniqueByName(data.equipment), [data]);
  const shown = query
    ? searchByName(allItems, query, (i) => i.name).slice(0, 40)
    : ownedItems.slice(0, 200);

  const runImport = (input: string, importMode: 'replace' | 'add', from: ImportSource) => {
    try {
      const parsed = parseBank(input, data);
      setFeedback({ from, result: parsed });
      // Niets herkend: dan blijft je bank zoals hij was, ook bij "Bank vervangen". De geplakte
      // tekst blijft staan, zodat je hem kunt verbeteren.
      if (parsed.itemIds.length === 0) return;
      if (importMode === 'replace') replace(parsed.itemIds);
      else add(parsed.itemIds);
      if (from === 'text') setText('');
    } catch (e) {
      setFeedback({ from, error: e instanceof Error ? e.message : String(e) });
    }
  };

  const toggle = (item: EquipmentPiece) => {
    if (owned?.has(item.id)) {
      remove(data.equipment.filter((i) => i.name === item.name).map((i) => i.id));
    } else {
      add([item.id]);
    }
  };

  const download = () => {
    const file: BankExport = { versie: 1, datum: new Date().toISOString(), itemIds };
    const url = URL.createObjectURL(
      new Blob([JSON.stringify(file, null, 2)], { type: 'application/json' }),
    );
    const link = Object.assign(document.createElement('a'), {
      href: url,
      download: 'mijn-bank.json',
    });
    document.body.append(link);
    link.click();
    link.remove();
    // Niet meteen vrijgeven: sommige browsers halen het bestand pas na de klik op.
    setTimeout(() => URL.revokeObjectURL(url), 40_000);
  };

  return (
    <details id="mijn-bank" className="card bank" open={startOpen}>
      <summary>
        Mijn bank <small>({formatInteger(ownedItems.length)} uitrustingsitems)</small>
      </summary>
      <div className="seg" role="group" aria-label="Hoe gebruik je je bank?">
        {BANK_MODES.map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={bankMode === value}
            onClick={() => setBankMode(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {bankMode === 'off' ? (
        <p className="info">
          Je bank wordt niet gebruikt; de filters op "wat ik heb" staan uit.
          {itemIds.length > 0 && ' Je opgeslagen bank blijft bewaard.'}
        </p>
      ) : (
        <>
          {bankMode === 'runelite' && (
            <>
              <ol className="info banksteps">
                <li>
                  Installeer in RuneLite de plugin <b>Bank Memory</b> (moersleutel →{' '}
                  <i>Plugin Hub</i>).
                </li>
                <li>Open in het spel één keer je bank; de plugin onthoudt wat erin zit.</li>
                <li>
                  Klik in de zijbalk van RuneLite op Bank Memory, klik met de rechtermuisknop in de
                  lijst en kies <i>Copy item data to clipboard</i>.
                </li>
                <li>
                  Plak het hieronder (Ctrl+V) en klik op <b>Importeren</b>.
                </li>
              </ol>
              <p className="info">
                Een lijst met itemnamen (één per regel) werkt ook. Alleen uitrusting telt; de rest
                wordt overgeslagen. De bank blijft in deze browser bewaard.
              </p>
              <label className="sr" htmlFor="bank-text">
                Bank plakken
              </label>
              <textarea
                id="bank-text"
                rows={5}
                value={text}
                placeholder={
                  'Bijvoorbeeld:\n9185\tRune crossbow\t1\n9242\tRuby bolts (e)\t1500\nof gewoon: Toxic blowpipe (empty)'
                }
                onChange={(e) => setText(e.target.value)}
              />
              <div className="bankbar">
                <label className="chk">
                  <input
                    type="radio"
                    name="bank-mode"
                    checked={mode === 'replace'}
                    onChange={() => setMode('replace')}
                  />
                  Bank vervangen
                </label>
                <label className="chk">
                  <input
                    type="radio"
                    name="bank-mode"
                    checked={mode === 'add'}
                    onChange={() => setMode('add')}
                  />
                  Toevoegen
                </label>
                <button
                  type="button"
                  className="act"
                  disabled={!text.trim()}
                  onClick={() => runImport(text, mode, 'text')}
                >
                  Importeren
                </button>
              </div>
              {feedback?.from === 'text' && <ImportMessage feedback={feedback} />}
            </>
          )}
          <input
            type="search"
            value={query}
            placeholder="Zoek een item om af te vinken…"
            aria-label="Zoek een item om af te vinken"
            onChange={(e) => setQuery(e.target.value)}
          />
          <ul className="banklist">
            {shown.map((item) => (
              <li key={item.id}>
                <label className="chk">
                  <input
                    type="checkbox"
                    checked={owned?.has(item.id) ?? false}
                    onChange={() => toggle(item)}
                  />
                  <WikiImage file={item.image} size={24} />
                  {query ? itemLabel(item) : item.name}
                </label>
              </li>
            ))}
            {!query && ownedItems.length === 0 && <li className="info">Je bank is nog leeg.</li>}
          </ul>

          <div className="bankbar">
            <button
              type="button"
              className="act"
              disabled={itemIds.length === 0}
              onClick={download}
            >
              Exporteren (JSON)
            </button>
            <button type="button" className="act" onClick={() => fileInput.current?.click()}>
              Inlezen uit bestand
            </button>
            <input
              ref={fileInput}
              type="file"
              accept="application/json,.json"
              hidden
              onChange={async (e) => {
                const file = e.target.files?.[0];
                if (file) runImport(await file.text(), 'replace', 'file');
                e.target.value = '';
              }}
            />
            <button
              type="button"
              className="act"
              disabled={itemIds.length === 0}
              onClick={() => {
                if (window.confirm('Weet je zeker dat je je bank wilt leegmaken?')) clear();
              }}
            >
              Bank leegmaken
            </button>
          </div>
          {/* Ook bij "Zelf afvinken": de uitkomst staat bij de knop waarmee je het bestand inlas. */}
          {feedback?.from === 'file' && <ImportMessage feedback={feedback} />}
          {updatedAt && <p className="info">Laatst bijgewerkt op {formatDate(updatedAt)}.</p>}
        </>
      )}
    </details>
  );
}
