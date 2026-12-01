import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  hasInfiniteHp,
  hasToaPathLevel,
  monsterPhases,
  raidOf,
  scaledStats,
  type Encounter,
  type Raid,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { attackStyleText, monsterVersions, versionOf } from '../../data/monsterVersions';
import { monsterChoice, updateSetup, useSetup } from '../../state/setup';
import { WikiImage } from '../components/ItemIcon';
import { NumberField } from '../components/NumberField';
import { formatInteger } from '../format';
import { searchByName } from '../labels';

/**
 * Grootste team per raid. Een groter team (bijv. nog van een CoX-monster) rekent de rekenkern als dit
 * maximum, en zo toont het veld het ook.
 */
const PARTY_MAX: Record<Raid, number> = { tob: 5, toa: 8, cox: 100 };

const LISTBOX_ID = 'monster-options';
const optionId = (index: number) => `monster-option-${index}`;

/** Monster kiezen met zoekfunctie, versie of fase, stats en de raid-instellingen. */
export function MonsterPanel({ encounter }: { encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  // De optie die je met de pijltjestoetsen hebt gekozen; -1 als er geen is.
  const [active, setActive] = useState(-1);
  const listRef = useRef<HTMLUListElement>(null);
  const names = useMemo(
    () => [...data.monstersByName.keys()].sort((a, b) => a.localeCompare(b, 'en')),
    [data],
  );
  const results = useMemo(() => searchByName(names, query, (n) => n).slice(0, 30), [names, query]);
  // De versies om uit te kiezen: ook monsters met dezelfde naam en versie maar andere stats
  // (Metzli met magic of ranged), en monsters met precies dezelfde stats maar één keer.
  const versionsOf = (name: string) => monsterVersions(data.monstersByName.get(name) ?? []);
  const shown = open && query !== '' && results.length > 0;
  const activeName = shown ? results[active] : undefined;

  // Houd de actieve optie in beeld als de lijst moet scrollen.
  useEffect(() => {
    if (!shown || active < 0) return;
    listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [shown, active]);

  const monster = encounter.monster;
  const versions = monsterVersions(data.monstersByName.get(monster.name) ?? [monster]);
  const version = versionOf(versions, monster);
  const attackStyle = attackStyleText(monster);
  const stats = scaledStats(encounter);
  const scaled = stats.skills.hp !== monster.skills.hp || stats.skills.def !== monster.skills.def;
  const phases = monsterPhases(monster);
  const raid = raidOf(monster);
  const infinite = hasInfiniteHp(monster);
  const d = stats.defensive;

  const close = () => {
    setOpen(false);
    setActive(-1);
  };

  const choose = (name: string) => {
    const first = data.monstersByName.get(name)?.[0];
    updateSetup((s) => ({
      ...s,
      monster: first ? monsterChoice(first) : { name, version: '' },
      phase: null,
    }));
    setQuery('');
    close();
  };

  /** Toetsen in het zoekveld, zoals bij een keuzelijst: pijltjes, Enter en Escape. */
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (query === '' || results.length === 0) return;
      e.preventDefault();
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const first = step > 0 ? 0 : results.length - 1;
      setOpen(true);
      setActive(shown && active >= 0 ? (active + step + results.length) % results.length : first);
    } else if (e.key === 'Enter') {
      // De gekozen optie, anders de beste treffer (een naam die precies overeenkomt staat bovenaan).
      const name = activeName ?? (query.trim() ? results[0] : undefined);
      if (name) {
        e.preventDefault();
        choose(name);
      }
    } else if (e.key === 'Escape' && (shown || query)) {
      // Eerst de lijst dicht, daarna het zoekveld leeg.
      e.preventDefault();
      if (shown) close();
      else setQuery('');
    }
  };

  return (
    <fieldset>
      <legend>Monster</legend>
      <div className="combo">
        <label htmlFor="monster-search" className="sr">
          Zoek een monster
        </label>
        <input
          id="monster-search"
          type="search"
          value={query}
          placeholder={`${monster.name} — zoek een ander monster`}
          autoComplete="off"
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={shown}
          aria-controls={LISTBOX_ID}
          aria-activedescendant={activeName === undefined ? undefined : optionId(active)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
            setActive(-1);
          }}
          onFocus={() => setOpen(true)}
          onBlur={close}
          onKeyDown={onKeyDown}
        />
        {shown && (
          // De opties zelf krijgen geen focus: je kiest met de pijltjes in het zoekveld, of klikt.
          // Een klik in de lijst houdt de focus in het zoekveld, zodat de lijst tot de klik open blijft.
          <ul
            ref={listRef}
            className="options"
            id={LISTBOX_ID}
            role="listbox"
            aria-label="Gevonden monsters"
            tabIndex={-1}
            onMouseDown={(e) => e.preventDefault()}
          >
            {results.map((name, index) => {
              const count = versionsOf(name).length;
              return (
                <li
                  key={name}
                  id={optionId(index)}
                  role="option"
                  aria-selected={index === active}
                  onClick={() => choose(name)}
                >
                  {name}
                  {count > 1 && <small> · {count} versies</small>}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mhead">
        <WikiImage file={monster.image} size={48} alt="" />
        <div>
          <b>{monster.name}</b>
          {monster.version && <small> ({monster.version})</small>}
          <p className="info">
            Level {monster.level} ·{' '}
            {infinite ? (
              'oneindig HP'
            ) : (
              <>
                HP <b>{formatInteger(stats.skills.hp)}</b>
                {scaled && ' (geschaald)'}
              </>
            )}{' '}
            · Defence <b>{stats.skills.def}</b> · Magic <b>{stats.skills.magic}</b>
            {attackStyle && ` · Aanvalsstijl:\u00a0${attackStyle}`}
          </p>
        </div>
      </div>
      <p className="info">
        Def-bonus: stab {d.stab} · slash {d.slash} · crush {d.crush} · magic {d.magic} · light{' '}
        {d.light} · standard {d.standard} · heavy {d.heavy}
        {d.flat_armour > 0 && ` · flat armour ${d.flat_armour}`}
        {monster.attributes.length > 0 && <> · {monster.attributes.join(', ')}</>}
      </p>

      <div className="two">
        {versions.length > 1 && (
          // Zonder keuze voor de fase krijgt de versie de hele breedte: een label met een detail
          // ("Before confrontation (slash)") past anders niet.
          <label style={phases.length > 0 ? undefined : { gridColumn: '1 / -1' }}>
            Versie
            <select
              value={version?.value ?? ''}
              onChange={(e) => {
                const chosen = versions.find((v) => v.value === e.target.value);
                if (chosen) updateSetup((s) => ({ ...s, monster: monsterChoice(chosen.monster) }));
              }}
            >
              {versions.map((v) => (
                <option key={v.value} value={v.value}>
                  {v.label}
                </option>
              ))}
            </select>
          </label>
        )}
        {phases.length > 0 && (
          <label>
            Fase of situatie
            <select
              value={encounter.phase ?? ''}
              onChange={(e) => updateSetup((s) => ({ ...s, phase: e.target.value }))}
            >
              {phases.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {raid && (
        <div className="three raid">
          {raid === 'toa' && (
            <label>
              Raid level
              <NumberField
                min={0}
                max={600}
                step={5}
                value={setup.toa.raidLevel}
                onValueChange={(raidLevel) =>
                  updateSetup((s) => ({ ...s, toa: { ...s.toa, raidLevel } }))
                }
              />
            </label>
          )}
          <label>
            Spelers
            <NumberField
              min={1}
              max={PARTY_MAX[raid]}
              value={Math.min(setup.partySize, PARTY_MAX[raid])}
              onValueChange={(partySize) => updateSetup((s) => ({ ...s, partySize }))}
            />
          </label>
          {raid === 'toa' && hasToaPathLevel(monster) && (
            <label>
              Path level
              <NumberField
                min={0}
                max={6}
                value={setup.toa.pathLevel}
                onValueChange={(pathLevel) =>
                  updateSetup((s) => ({ ...s, toa: { ...s.toa, pathLevel } }))
                }
              />
            </label>
          )}
          {raid === 'cox' && (
            <label className="chk">
              <input
                type="checkbox"
                checked={setup.coxChallengeMode}
                onChange={(e) => updateSetup((s) => ({ ...s, coxChallengeMode: e.target.checked }))}
              />
              Challenge Mode
            </label>
          )}
        </div>
      )}
    </fieldset>
  );
}
