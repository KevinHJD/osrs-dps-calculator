import { useMemo, useState } from 'react';
import {
  hasInfiniteHp,
  hasToaPathLevel,
  monsterPhases,
  raidOf,
  scaledStats,
  type Encounter,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { updateSetup, useSetup } from '../../state/setup';
import { WikiImage } from '../components/ItemIcon';
import { formatInteger } from '../format';
import { searchByName } from '../labels';

const clamp = (value: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, Math.trunc(value))) : min;

/** Monster kiezen met zoekfunctie, versie of fase, stats en de raid-instellingen. */
export function MonsterPanel({ encounter }: { encounter: Encounter }) {
  const data = useGameData();
  const setup = useSetup();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const names = useMemo(
    () => [...data.monstersByName.keys()].sort((a, b) => a.localeCompare(b, 'en')),
    [data],
  );
  const results = useMemo(() => searchByName(names, query, (n) => n).slice(0, 30), [names, query]);

  const monster = encounter.monster;
  const versions = data.monstersByName.get(monster.name) ?? [monster];
  const stats = scaledStats(encounter);
  const scaled = stats.skills.hp !== monster.skills.hp || stats.skills.def !== monster.skills.def;
  const phases = monsterPhases(monster);
  const raid = raidOf(monster);
  const infinite = hasInfiniteHp(monster);
  const d = stats.defensive;

  const choose = (name: string) => {
    const first = data.monstersByName.get(name)?.[0];
    updateSetup((s) => ({ ...s, monster: { name, version: first?.version ?? '' }, phase: null }));
    setQuery('');
    setOpen(false);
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
          aria-expanded={open && results.length > 0}
          aria-controls="monster-options"
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && results[0]) {
              e.preventDefault();
              choose(results[0]);
            }
          }}
        />
        {open && query && results.length > 0 && (
          <ul className="options" id="monster-options" role="listbox">
            {results.map((name) => (
              <li key={name} role="option" aria-selected={name === monster.name}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => choose(name)}
                >
                  {name}
                  {(data.monstersByName.get(name)?.length ?? 0) > 1 && (
                    <small> · {data.monstersByName.get(name)?.length} versies</small>
                  )}
                </button>
              </li>
            ))}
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
          <label>
            Versie
            <select
              value={monster.version}
              onChange={(e) =>
                updateSetup((s) => ({
                  ...s,
                  monster: { name: monster.name, version: e.target.value },
                }))
              }
            >
              {versions.map((v) => (
                <option key={`${v.id}-${v.version}`} value={v.version}>
                  {v.version || 'Standaard'}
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
              <input
                type="number"
                min={0}
                max={600}
                step={5}
                value={setup.toa.raidLevel}
                onChange={(e) =>
                  updateSetup((s) => ({
                    ...s,
                    toa: { ...s.toa, raidLevel: clamp(e.target.valueAsNumber, 0, 600) },
                  }))
                }
              />
            </label>
          )}
          <label>
            Spelers
            <input
              type="number"
              min={1}
              max={raid === 'tob' ? 5 : 8}
              value={setup.partySize}
              onChange={(e) =>
                updateSetup((s) => ({ ...s, partySize: clamp(e.target.valueAsNumber, 1, 100) }))
              }
            />
          </label>
          {raid === 'toa' && hasToaPathLevel(monster) && (
            <label>
              Path level
              <input
                type="number"
                min={0}
                max={6}
                value={setup.toa.pathLevel}
                onChange={(e) =>
                  updateSetup((s) => ({
                    ...s,
                    toa: { ...s.toa, pathLevel: clamp(e.target.valueAsNumber, 0, 6) },
                  }))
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
