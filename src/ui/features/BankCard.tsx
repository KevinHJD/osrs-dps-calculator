import { useMemo, useRef, useState } from 'react';
import type { EquipmentPiece } from '../../engine';
import { useGameData } from '../../data/gameData';
import { parseBank, type BankExport, type BankImportResult } from '../../data/bankImport';
import { parseBankItems } from '../../data/bankItems';
import { useBankItemsStore } from '../../state/bankItems';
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
  const [result, setResult] = useState<BankImportResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);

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

  const runImport = (input: string, importMode: 'replace' | 'add') => {
    try {
      const parsed = parseBank(input, data);
      if (importMode === 'replace') replace(parsed.itemIds);
      else add(parsed.itemIds);
      // Alle items met aantallen bewaren voor banked XP in de skill calculator.
      if (!input.trim().startsWith('{')) {
        const { items } = parseBankItems(input);
        if (Object.keys(items).length > 0) {
          const store = useBankItemsStore.getState();
          store.replace(importMode === 'replace' ? items : { ...store.items, ...items });
        }
      }
      setResult(parsed);
      setError(null);
      setText('');
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e));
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
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <details className="card bank" open={itemIds.length > 0}>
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
                  onClick={() => runImport(text, mode)}
                >
                  Importeren
                </button>
              </div>
              {error && <p className="info bad">{error}</p>}
              {result && (
                <p className="info" role="status">
                  <b>{formatInteger(result.itemIds.length)}</b> uitrustingsitems herkend
                  {result.notEquipment > 0 &&
                    `, ${formatInteger(result.notEquipment)} andere items overgeslagen`}
                  {result.unknown.length > 0 &&
                    `, ${formatInteger(result.unknown.length)} regels niet herkend`}
                  .
                  {result.unknown.length > 0 && (
                    <details className="unknown">
                      <summary>Niet herkend</summary>
                      {result.unknown.slice(0, 60).join(' · ')}
                      {result.unknown.length > 60 && ' …'}
                    </details>
                  )}
                </p>
              )}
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
                if (file) runImport(await file.text(), 'replace');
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
          {updatedAt && <p className="info">Laatst bijgewerkt op {formatDate(updatedAt)}.</p>}
        </>
      )}
    </details>
  );
}
