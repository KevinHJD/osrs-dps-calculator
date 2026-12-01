import { useMemo, useState } from 'react';
import {
  combinedRequirements,
  dartFitsBlowpipe,
  EQUIPMENT_SLOTS,
  equipmentTotals,
  isBlowpipe,
  missingRequirements,
  type Encounter,
  type EquipmentPiece,
  type EquipmentSlot,
  type Player,
  type Requirement,
} from '../../engine';
import { useGameData, type GameData } from '../../data/gameData';
import { useOwnedItemIds } from '../../state/bank';
import { useLoadoutStore } from '../../state/loadouts';
import {
  findItemByName,
  knownOtherLevels,
  updateSetup,
  useSetup,
  type Setup,
} from '../../state/setup';
import { WikiImage } from '../components/ItemIcon';
import { InventoryPanel } from './InventoryPanel';
import { OptimizerBox } from './OptimizerBox';
import { formatBonus, formatNumber } from '../format';
import { SLOT_LABELS, itemLabel, restrictedLabel, searchByName, skillLabel } from '../labels';
import { PRESET_GROUPS, type GearPreset } from '../presets';

/** Zet een item in een slot, met de regels van de game (tweehandig wapen = geen schild). */
function equip(
  setup: Setup,
  slot: EquipmentSlot,
  item: EquipmentPiece | null,
  data: GameData,
): Setup {
  let equipment: Setup['equipment'] = { ...setup.equipment, [slot]: item?.id };
  if (slot === 'weapon' && item?.isTwoHanded) equipment = { ...equipment, shield: undefined };
  if (slot === 'shield' && item) {
    const weapon =
      equipment.weapon === undefined ? undefined : data.itemsById.get(equipment.weapon);
    if (weapon?.isTwoHanded) equipment = { ...equipment, weapon: undefined };
  }
  return { ...setup, equipment: withoutEmpty(equipment) };
}

/** Laat lege slots weg, zodat de opgeslagen instelling klein blijft. */
const withoutEmpty = (equipment: Setup['equipment']): Setup['equipment'] =>
  Object.fromEntries(Object.entries(equipment).filter(([, id]) => id !== undefined));

function bonusSummary(item: EquipmentPiece): string {
  const parts: string[] = [];
  const { offensive: o, bonuses: b } = item;
  const best = Math.max(o.stab, o.slash, o.crush);
  if (o.ranged || b.ranged_str)
    parts.push(`rng ${formatBonus(o.ranged)} / str ${formatBonus(b.ranged_str)}`);
  if (best || b.str) parts.push(`melee ${formatBonus(best)} / str ${formatBonus(b.str)}`);
  if (o.magic || b.magic_str) parts.push(`magic ${formatBonus(o.magic)}`);
  if (item.slot === 'weapon' && item.speed > 0) parts.push(`${item.speed} ticks`);
  return parts.join(' · ');
}

function ItemPicker({
  slot,
  current,
  onClose,
}: {
  slot: EquipmentSlot;
  current: EquipmentPiece | null;
  onClose: () => void;
}) {
  const data = useGameData();
  const [query, setQuery] = useState('');
  const owned = useOwnedItemIds(data);
  const [onlyOwned, setOnlyOwned] = useState(owned !== null);
  const items = useMemo(
    () =>
      data.equipment.filter(
        (item) => item.slot === slot && (!onlyOwned || !owned || owned.has(item.id)),
      ),
    [data, slot, onlyOwned, owned],
  );
  const results = useMemo(() => searchByName(items, query, itemLabel).slice(0, 60), [items, query]);
  // Hoeveel treffers buiten je bank vallen (bijv. een gewone Coif die je niet hebt).
  const hidden = useMemo(() => {
    if (!onlyOwned || !owned || !query) return 0;
    const all = data.equipment.filter((item) => item.slot === slot);
    return (
      searchByName(all, query, itemLabel).length - searchByName(items, query, itemLabel).length
    );
  }, [data, slot, onlyOwned, owned, query, items]);
  const pick = (item: EquipmentPiece | null) => {
    updateSetup((s) => equip(s, slot, item, data));
    onClose();
  };
  return (
    <div className="picker">
      <div className="phead">
        <span>
          <b>{SLOT_LABELS[slot]}</b>: {current ? itemLabel(current) : 'leeg'}
        </span>
        <span>
          {current && (
            <button type="button" className="link" onClick={() => pick(null)}>
              Leegmaken
            </button>
          )}
          <button type="button" className="link" onClick={onClose}>
            Sluiten
          </button>
        </span>
      </div>
      {owned && (
        <label className="chk">
          <input
            type="checkbox"
            checked={onlyOwned}
            onChange={(e) => setOnlyOwned(e.target.checked)}
          />
          Alleen uit mijn bank
        </label>
      )}
      <input
        type="search"
        autoFocus
        value={query}
        placeholder={`Zoek in ${items.length} items…`}
        aria-label={`Zoek een item voor ${SLOT_LABELS[slot]}`}
        onChange={(e) => setQuery(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && results[0]) {
            e.preventDefault();
            pick(results[0]);
          }
          if (e.key === 'Escape') onClose();
        }}
      />
      {hidden > 0 && (
        <p className="info">
          {results.length === 0 ? 'Niets gevonden in je bank. ' : ''}
          <button type="button" className="link" onClick={() => setOnlyOwned(false)}>
            Toon ook {hidden} {hidden === 1 ? 'item' : 'items'} buiten je bank
          </button>
        </p>
      )}
      <ul className="plist">
        {results.map((item) => (
          <li key={item.id}>
            <button type="button" aria-pressed={item.id === current?.id} onClick={() => pick(item)}>
              <WikiImage file={item.image} />
              <span>
                {item.name}
                {item.version && <small> ({item.version})</small>}
                <small className="bon">
                  {bonusSummary(item)}
                  {(data.recipes[String(item.id)] ?? []).length > 0 &&
                    ` · maken: ${(data.recipes[String(item.id)] ?? []).map(([skill, level]) => `${level} ${skillLabel(skill)}`).join(', ')}`}
                  {data.restricted[String(item.id)] &&
                    ` · ${restrictedLabel(data.restricted[String(item.id)] ?? '')}`}
                </small>
              </span>
            </button>
          </li>
        ))}
        {results.length === 0 && <li className="info">Geen items gevonden.</li>}
      </ul>
    </div>
  );
}

function EquipmentStats({ player, encounter }: { player: Player; encounter: Encounter }) {
  const totals = equipmentTotals(player, encounter);
  const styles = ['stab', 'slash', 'crush', 'magic', 'ranged'] as const;
  return (
    // Op een smalle telefoon is de tabel breder dan het paneel: dan schuift alleen de tabel opzij,
    // niet de hele pagina. Met tabIndex kun je hem ook met de pijltjestoetsen opzij schuiven.
    <div className="tablewrap" role="region" aria-labelledby="equipment-stats" tabIndex={0}>
      <table className="stats">
        <caption id="equipment-stats">Equipment Stats</caption>
        <thead>
          <tr>
            <th />
            {styles.map((s) => (
              <th key={s} scope="col">
                {s.charAt(0).toUpperCase() + s.slice(1)}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          <tr>
            <th scope="row">Aanval</th>
            {styles.map((s) => (
              <td key={s}>{formatBonus(totals.offensive[s])}</td>
            ))}
          </tr>
          <tr>
            <th scope="row">Verdediging</th>
            {styles.map((s) => (
              <td key={s}>{formatBonus(totals.defensive[s])}</td>
            ))}
          </tr>
        </tbody>
        <tfoot>
          <tr>
            <td colSpan={6}>
              Melee strength <b>{formatBonus(totals.bonuses.str)}</b> · Ranged strength{' '}
              <b>{formatBonus(totals.bonuses.ranged_str)}</b> · Magic damage{' '}
              <b>{formatNumber(totals.bonuses.magic_str / 10, 1)}%</b> · Prayer{' '}
              <b>{formatBonus(totals.bonuses.prayer)}</b>
              <br />
              Aanvalssnelheid <b>{totals.attackSpeed} ticks</b> (
              {formatNumber(totals.attackSpeed * 0.6, 1)} s) · Gewicht{' '}
              <b>{formatNumber(totals.weight, 1)} kg</b>
            </td>
          </tr>
        </tfoot>
      </table>
    </div>
  );
}

const requirementText = (requirements: readonly Requirement[]): string =>
  requirements.map((r) => `${r.level} ${skillLabel(r.skill)}`).join(', ');

/** Trekt de stukken van een standaard-set aan; andere slots blijven zoals ze zijn. */
function wearPreset(setup: Setup, preset: GearPreset, data: GameData): Setup {
  let next = setup;
  for (const [slot, name] of Object.entries(preset.items)) {
    next = equip(
      next,
      slot as EquipmentSlot,
      findItemByName(data, name, slot as EquipmentSlot),
      data,
    );
  }
  return next;
}

/** Eerste vrije naam: Set A, Set B … */
function nextSetName(taken: readonly string[]): string {
  for (const letter of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ') {
    if (!taken.includes(`Set ${letter}`)) return `Set ${letter}`;
  }
  return `Set ${taken.length + 1}`;
}

/** Opent "Sets vergelijken" en springt ernaartoe. */
function showComparison() {
  const card = document.getElementById('sets-vergelijken');
  if (!(card instanceof HTMLDetailsElement)) return;
  card.open = true;
  const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  card.scrollIntoView({ behavior: still ? 'auto' : 'smooth', block: 'start' });
}

/** Keuzelijst met standaard-sets per vechtstijl, met de levels die je nog mist. */
function PresetPicker({ player }: { player: Player }) {
  const data = useGameData();
  const setup = useSetup();
  const { loadouts, save } = useLoadoutStore();
  const [savedAs, setSavedAs] = useState<string | null>(null);
  const groups = useMemo(
    () =>
      PRESET_GROUPS.map((group) => ({
        label: group.label,
        presets: group.presets.map((preset) => {
          const ids = Object.entries(preset.items).map(
            ([slot, name]) => findItemByName(data, name, slot as EquipmentSlot)?.id,
          );
          return { preset, requirements: combinedRequirements(ids, data.requirements) };
        }),
      })),
    [data],
  );
  const otherLevels = knownOtherLevels(setup);
  return (
    <div className="pre sets">
      <label>
        Standaard-set aantrekken
        <select
          value=""
          onChange={(e) => {
            const [group = -1, index = -1] = e.target.value.split(':').map(Number);
            const preset = PRESET_GROUPS[group]?.presets[index];
            if (preset) updateSetup((s) => wearPreset(s, preset, data));
          }}
        >
          <option value="">Kies een set…</option>
          {groups.map((group, g) => (
            <optgroup key={group.label} label={group.label}>
              {group.presets.map(({ preset, requirements }, i) => {
                const missing = missingRequirements(requirements, player.skills, otherLevels);
                return (
                  <option key={preset.label} value={`${g}:${i}`}>
                    {preset.label}
                    {missing.length > 0 ? ` — mist ${requirementText(missing)}` : ''}
                  </option>
                );
              })}
            </optgroup>
          ))}
        </select>
      </label>
      <button
        type="button"
        onClick={() =>
          updateSetup((s) => ({
            ...s,
            equipment: Object.fromEntries(
              Object.entries(s.equipment).filter(([slot]) => slot === 'weapon' || slot === 'ammo'),
            ),
          }))
        }
      >
        Alles leeg
      </button>
      <button
        type="button"
        onClick={() => {
          const name = nextSetName(loadouts.map((l) => l.name));
          save(name, setup);
          setSavedAs(name);
          showComparison();
        }}
      >
        Vergelijk met een andere set
      </button>
      {savedAs && (
        <p className="info" role="status">
          Deze set staat opzij als <b>{savedAs}</b>. Trek nu een andere set aan; bij "Sets
          vergelijken" zie je het verschil.
        </p>
      )}
    </div>
  );
}

/** Uitrusting per slot, zoals het Worn Equipment-scherm, met zoeken en de totale bonussen. */
export function GearPanel({ player, encounter }: { player: Player; encounter: Encounter }) {
  const data = useGameData();
  const [active, setActive] = useState<EquipmentSlot | null>(null);
  const darts = useMemo(
    () =>
      data.equipment.filter(
        (i) => i.category === 'Thrown' && / dart$/i.test(i.name) && i.version === 'Unpoisoned',
      ),
    [data],
  );
  const weapon = player.equipment.weapon;

  return (
    <fieldset>
      <legend>Uitrusting</legend>
      <div className="worn">
        {EQUIPMENT_SLOTS.map((slot) => {
          const item = player.equipment[slot];
          const blocked = slot === 'shield' && weapon?.isTwoHanded;
          return (
            <button
              key={slot}
              type="button"
              className={`slot slot-${slot}`}
              aria-pressed={active === slot}
              aria-label={`${SLOT_LABELS[slot]}: ${item ? itemLabel(item) : blocked ? 'niet beschikbaar (tweehandig wapen)' : 'leeg'}`}
              title={item ? itemLabel(item) : SLOT_LABELS[slot]}
              disabled={blocked}
              onClick={() => setActive(active === slot ? null : slot)}
            >
              {item ? (
                <WikiImage file={item.image} size={36} fallback={item.name} />
              ) : (
                <span className="empty">{SLOT_LABELS[slot]}</span>
              )}
            </button>
          );
        })}
      </div>

      {active && (
        <ItemPicker
          key={active}
          slot={active}
          current={player.equipment[active]}
          onClose={() => setActive(null)}
        />
      )}

      {isBlowpipe(weapon) && (
        <label>
          Dart in de blowpipe
          <select
            value={player.blowpipeDartId ?? ''}
            onChange={(e) => updateSetup((s) => ({ ...s, dartId: Number(e.target.value) }))}
          >
            {darts
              .filter((dart) => dartFitsBlowpipe(weapon, dart))
              .map((dart) => (
                <option key={dart.id} value={dart.id}>
                  {dart.name} (+{dart.bonuses.ranged_str})
                </option>
              ))}
          </select>
        </label>
      )}

      <PresetPicker player={player} />

      <OptimizerBox player={player} encounter={encounter} />

      <details className="invbox">
        <summary>Inventaris (zoals in het spel)</summary>
        <InventoryPanel player={player} encounter={encounter} />
      </details>

      <EquipmentStats player={player} encounter={encounter} />
    </fieldset>
  );
}
