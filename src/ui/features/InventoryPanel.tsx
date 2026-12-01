import { useMemo, useState } from 'react';
import type { Encounter, Player } from '../../engine';
import { useGameData } from '../../data/gameData';
import { useOwnedItemIds } from '../../state/bank';
import {
  addToInventory,
  emptyInventory,
  useInventoryStore,
  wearFromInventory,
} from '../../state/inventory';
import { knownOtherLevels, updateSetup, useSetup, useSetupStore } from '../../state/setup';
import { askWorker } from '../../state/worker';
import { WikiImage } from '../components/ItemIcon';
import { itemLabel, searchByName } from '../labels';

/** Inventaris zoals in de game: klik op een item om het aan te trekken. */
export function InventoryPanel({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const owned = useOwnedItemIds(data);
  const slots = useInventoryStore((state) => state.slots);
  const setSlots = useInventoryStore((state) => state.setSlots);
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState<string | null>(null);
  const [dropping, setDropping] = useState(false);
  const [busy, setBusy] = useState(false);

  const results = useMemo(() => {
    if (query.trim().length < 2) return [];
    const usable = data.equipment.filter((item) => !data.restricted[String(item.id)]);
    return searchByName(usable, query, (item) => item.name).slice(0, 8);
  }, [query, data]);

  const wear = (index: number) => {
    const result = wearFromInventory(setup, slots, index, data.itemsById);
    if (result.message) {
      setMessage(result.message);
      return;
    }
    setMessage(null);
    setSlots(result.slots);
    updateSetup(() => result.setup);
  };

  const drop = (index: number) => {
    const next = [...slots];
    next[index] = null;
    setSlots(next);
  };

  const add = (ids: number[], done: (added: number) => string) => {
    // De inventaris van nu, niet van het moment van tekenen: tijdens "Beste items erin" kun je
    // intussen iets aantrekken of weggooien, en dat mag niet verloren gaan of dubbel komen.
    const current = useInventoryStore.getState().slots;
    const fresh = ids.filter((id) => !current.includes(id));
    const result = addToInventory(current, fresh);
    setSlots(result.slots);
    setMessage(done(result.added));
  };

  const fillWithBest = async () => {
    setBusy(true);
    const response = await askWorker(
      {
        kind: 'upgrades',
        player,
        encounter,
        ownedItemIds: owned ? [...owned] : null,
        otherLevels: knownOtherLevels(setup),
      },
      'extra',
    );
    setBusy(false);
    if (response.error !== undefined) {
      setMessage(`De beste items konden niet worden gezocht: ${response.error}`);
      return;
    }
    // Darts horen in de blowpipe, niet in een slot: die laten we hier weg. Wat je intussen hebt
    // aangetrokken, hoeft niet nog eens in je inventaris.
    const worn = new Set(Object.values(useSetupStore.getState().setup?.equipment ?? {}));
    const ids = (response.upgrades?.slots ?? [])
      .map((entry) => entry.options[0]?.item)
      .filter((item) => item !== undefined && item.slot !== 'weapon')
      .map((item) => item?.id ?? 0)
      .filter((id) => !worn.has(id));
    add(ids, (added) =>
      added > 0
        ? `${added} betere items in je inventaris gezet${owned ? ' (uit je bank)' : ''}. Klik erop om ze aan te trekken.`
        : 'Geen betere items gevonden, of je inventaris is vol.',
    );
  };

  return (
    <div className="invpanel">
      <div className="invsearch">
        <label htmlFor="inv-search">Item zoeken en in je inventaris zetten</label>
        <input
          id="inv-search"
          type="search"
          value={query}
          placeholder="Bijv. Abyssal whip"
          autoComplete="off"
          onChange={(e) => setQuery(e.target.value)}
        />
        {results.length > 0 && (
          <ul className="invresults">
            {results.map((item) => (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => {
                    add([item.id], (added) =>
                      added > 0
                        ? `${itemLabel(item)} staat in je inventaris.`
                        : 'Je inventaris is vol.',
                    );
                    setQuery('');
                  }}
                >
                  <WikiImage file={item.image} size={24} />
                  {itemLabel(item)}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div
        className={`inv${dropping ? ' dropping' : ''}`}
        role="group"
        aria-label={`Inventaris, ${slots.filter((id) => id !== null).length} van de 28 vakjes gevuld`}
      >
        {slots.map((id, index) => {
          const item = id === null ? undefined : data.itemsById.get(id);
          return (
            <button
              // De vakjes staan vast; de plek is hun sleutel.
              key={index}
              type="button"
              className="invslot"
              disabled={!item}
              title={item ? itemLabel(item) : undefined}
              aria-label={
                item
                  ? `${itemLabel(item)} ${dropping ? 'weggooien' : 'aantrekken'}`
                  : `Leeg vakje ${index + 1}`
              }
              onClick={() => (dropping ? drop(index) : wear(index))}
              onContextMenu={(e) => {
                e.preventDefault();
                if (item) drop(index);
              }}
            >
              {item && <WikiImage file={item.image} size={32} fallback={item.name} />}
            </button>
          );
        })}
      </div>

      <div className="pre">
        <button type="button" disabled={busy} onClick={() => void fillWithBest()}>
          {busy ? 'Bezig…' : 'Beste items erin'}
        </button>
        <button type="button" aria-pressed={dropping} onClick={() => setDropping(!dropping)}>
          Weggooien
        </button>
        <button type="button" onClick={() => setSlots(emptyInventory())}>
          Leegmaken
        </button>
      </div>
      {message && (
        <p className="info" role="status">
          {message}
        </p>
      )}
      <p className="info">
        Klik op een item om het aan te trekken; wat je droeg, komt in dat vakje terug. Zo wissel je
        met één klik tussen twee items. Rechtsklik of "Weggooien" haalt een item weg.
      </p>
    </div>
  );
}
