import { useMemo, useRef, useState } from 'react';
import {
  combatStylesFor,
  playerBoosts,
  type Player,
  type PotionId,
  type PrayerId,
  type Spell,
} from '../../engine';
import { useGameData } from '../../data/gameData';
import { fetchHiscores, hiscoreSkillKey } from '../../data/hiscores';
import { CAST_STANCES, updateSetup, useSetup, type LevelMode } from '../../state/setup';
import { NumberField } from '../components/NumberField';
import { COMBAT_SKILLS, POTION_OPTIONS, PRAYER_GROUPS, skillLabel, styleLabel } from '../labels';

const SPELLBOOKS = [
  ['standard', 'Standard'],
  ['ancient', 'Ancient'],
  ['arceuus', 'Arceuus'],
] as const;

/**
 * Spells zonder vaste max hit in de data die toch schade doen: de rekenkern rekent hun max hit uit je
 * Magic-level. De andere spells met max hit 0 (Bind, Confuse, Tele Block …) doen geen schade.
 */
const LEVEL_BASED_SPELLS: ReadonlySet<string> = new Set(['Magic Dart']);

const spellOption = (spell: Spell): string =>
  `${spell.name} (${spell.max_hit > 0 ? `max ${spell.max_hit}` : 'max volgens je Magic-level'})`;

const LEVEL_MODES: readonly (readonly [LevelMode, string])[] = [
  ['manual', 'Zelf invullen'],
  ['hiscores', 'Uit de hiscores'],
  ['none', 'Niet opgeven'],
];

type LookupStatus = { kind: 'idle' | 'busy' } | { kind: 'ok' | 'error'; text: string };

function HiscoresLookup() {
  const setup = useSetup();
  const [status, setStatus] = useState<LookupStatus>({ kind: 'idle' });
  // Loopt er al een opvraging, dan doet Enter niets (anders wint het antwoord dat het laatst komt).
  const busy = useRef(false);

  const lookup = async () => {
    if (busy.current) return;
    busy.current = true;
    setStatus({ kind: 'busy' });
    try {
      const { levels, unranked } = await fetchHiscores(setup.username);
      updateSetup((s) => {
        const skills = { ...s.skills };
        // Alleen de overige levels van deze speler; die van een eerder opgezochte naam vervallen.
        const otherLevels: Record<string, number> = {};
        for (const [skill, level] of Object.entries(levels)) {
          if (skill in skills) skills[skill as keyof typeof skills] = level;
          else otherLevels[skill] = level;
        }
        return { ...s, skills, otherLevels };
      });
      // Zonder level in de hiscores blijft een level dat je bij Speler invult (combat, Mining …)
      // staan; een overig level (Hunter …) is dan onbekend.
      const kept = unranked.filter((name) => hiscoreSkillKey(name) in setup.skills);
      const unknown = unranked.filter((name) => !kept.includes(name));
      setStatus({
        kind: 'ok',
        text:
          `Levels van ${setup.username.trim()} opgehaald.` +
          (kept.length > 0 ? ` Niet in de hiscores, dus ongewijzigd: ${kept.join(', ')}.` : '') +
          (unknown.length > 0 ? ` Niet in de hiscores, dus onbekend: ${unknown.join(', ')}.` : ''),
      });
    } catch (error) {
      setStatus({ kind: 'error', text: error instanceof Error ? error.message : String(error) });
    } finally {
      busy.current = false;
    }
  };

  return (
    <div className="hiscores">
      <label>
        RuneScape-naam
        <span className="inline">
          <input
            type="search"
            value={setup.username}
            placeholder="Bijv. je eigen naam"
            autoComplete="off"
            onChange={(e) => updateSetup((s) => ({ ...s, username: e.target.value }))}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                void lookup();
              }
            }}
          />
          <button
            type="button"
            disabled={status.kind === 'busy' || !setup.username.trim()}
            onClick={() => void lookup()}
          >
            {status.kind === 'busy' ? 'Bezig…' : 'Levels ophalen'}
          </button>
        </span>
      </label>
      {(status.kind === 'ok' || status.kind === 'error') && (
        <p className={`info ${status.kind === 'error' ? 'err' : ''}`} role="status">
          {status.text}
        </p>
      )}
    </div>
  );
}

/** Levels, potion, prayer, aanvalsstijl, spell en overige instellingen van de speler. */
export function PlayerPanel({ player }: { player: Player }) {
  const data = useGameData();
  const setup = useSetup();
  const boosts = playerBoosts(player);
  const styles = combatStylesFor(player.equipment.weapon);
  const casting = player.style.type === 'magic' && CAST_STANCES.includes(player.style.stance);
  const spellsByBook = useMemo(
    () =>
      SPELLBOOKS.map(([book, label]) => ({
        label,
        spells: data.spells
          .filter(
            (spell) =>
              spell.spellbook === book && (spell.max_hit > 0 || LEVEL_BASED_SPELLS.has(spell.name)),
          )
          .sort((a, b) => a.max_hit - b.max_hit || a.name.localeCompare(b.name)),
      })),
    [data],
  );
  const otherLevels = Object.entries(setup.otherLevels).sort(([a], [b]) => a.localeCompare(b));
  const toggle = (key: keyof typeof setup.buffs) => (checked: boolean) =>
    updateSetup((s) => ({ ...s, buffs: { ...s.buffs, [key]: checked } }));

  return (
    <fieldset>
      <legend>Speler</legend>
      <span className="sl">Levels</span>
      <div className="seg" role="group" aria-label="Waar komen je levels vandaan?">
        {LEVEL_MODES.map(([mode, label]) => (
          <button
            key={mode}
            type="button"
            aria-pressed={setup.levelMode === mode}
            onClick={() => updateSetup((s) => ({ ...s, levelMode: mode }))}
          >
            {label}
          </button>
        ))}
      </div>
      {setup.levelMode === 'hiscores' && <HiscoresLookup />}
      {setup.levelMode === 'none' ? (
        <p className="info">
          De app rekent met level 99 in alle skills, en level-eisen tellen niet mee. Je ingevulde
          levels blijven bewaard.
        </p>
      ) : (
        <>
          <div className="levels">
            {COMBAT_SKILLS.map((skill) => (
              <label key={skill}>
                {skillLabel(skill)}
                <span className="lvl">
                  <NumberField
                    min={1}
                    max={99}
                    value={setup.skills[skill]}
                    onValueChange={(level) =>
                      updateSetup((s) => ({ ...s, skills: { ...s.skills, [skill]: level } }))
                    }
                  />
                  {boosts[skill] !== 0 && (
                    <small title="Boost van de potion">
                      {boosts[skill] > 0 ? '+' : '−'}
                      {Math.abs(boosts[skill])}
                    </small>
                  )}
                </span>
              </label>
            ))}
          </div>
          {otherLevels.length > 0 && (
            <p className="info">
              Uit de hiscores, voor de level-eisen:{' '}
              {otherLevels.map(([skill, level]) => `${skillLabel(skill)} ${level}`).join(' · ')}
            </p>
          )}
        </>
      )}

      <div className="two">
        <label>
          Potion
          <select
            value={setup.potion ?? ''}
            onChange={(e) =>
              updateSetup((s) => ({ ...s, potion: (e.target.value || null) as PotionId | null }))
            }
          >
            <option value="">Geen</option>
            {POTION_OPTIONS.map((potion) => (
              <option key={potion.id} value={potion.id}>
                {potion.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Prayer
          <select
            value={setup.prayer ?? ''}
            onChange={(e) =>
              updateSetup((s) => ({ ...s, prayer: (e.target.value || null) as PrayerId | null }))
            }
          >
            <option value="">Geen</option>
            {PRAYER_GROUPS.map((group) => (
              <optgroup key={group.label} label={group.label}>
                {group.prayers.map((prayer) => (
                  <option key={prayer.id} value={prayer.id}>
                    {prayer.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>

      <span className="sl">Aanvalsstijl</span>
      <div className="seg" role="group" aria-label="Aanvalsstijl">
        {styles.map((style) => (
          <button
            key={`${style.name}|${style.stance}`}
            type="button"
            aria-pressed={style.name === player.style.name && style.stance === player.style.stance}
            title={`${style.stance}${style.type ? ` · ${style.type}` : ''}`}
            onClick={() =>
              updateSetup((s) => ({ ...s, styleName: style.name, stance: style.stance }))
            }
          >
            {styleLabel(style, styles)}
          </button>
        ))}
      </div>

      {casting && (
        <label>
          Spell
          <select
            value={setup.spellName ?? ''}
            onChange={(e) => updateSetup((s) => ({ ...s, spellName: e.target.value || null }))}
          >
            <option value="">Kies een spell</option>
            {spellsByBook.map((book) => (
              <optgroup key={book.label} label={book.label}>
                {book.spells.map((spell) => (
                  <option key={spell.name} value={spell.name}>
                    {spellOption(spell)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      )}

      <div className="checks">
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.onSlayerTask}
            onChange={(e) => toggle('onSlayerTask')(e.target.checked)}
          />
          Op slayer task
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.kandarinDiary}
            onChange={(e) => toggle('kandarinDiary')(e.target.checked)}
          />
          Kandarin hard diary (+10% kans op bolt-effect)
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.inWilderness}
            onChange={(e) => toggle('inWilderness')(e.target.checked)}
          />
          In de Wilderness
        </label>
        {player.style.type === 'magic' && (
          <>
            <label className="chk">
              <input
                type="checkbox"
                checked={setup.buffs.chargeSpell}
                onChange={(e) => toggle('chargeSpell')(e.target.checked)}
              />
              Charge actief (god spells)
            </label>
            <label className="chk">
              <input
                type="checkbox"
                checked={setup.buffs.markOfDarknessSpell}
                onChange={(e) => toggle('markOfDarknessSpell')(e.target.checked)}
              />
              Mark of Darkness actief (demonbane spells)
            </label>
            <label className="chk">
              <input
                type="checkbox"
                checked={setup.buffs.usingSunfireRunes}
                onChange={(e) => toggle('usingSunfireRunes')(e.target.checked)}
              />
              Sunfire runes (fire spells)
            </label>
          </>
        )}
      </div>

      {player.equipment.weapon?.name.startsWith('Soulreaper axe') && (
        <label>
          Soulreaper-stacks
          <NumberField
            min={0}
            max={5}
            value={setup.buffs.soulreaperStacks}
            onValueChange={(stacks) =>
              updateSetup((s) => ({ ...s, buffs: { ...s.buffs, soulreaperStacks: stacks } }))
            }
          />
        </label>
      )}
    </fieldset>
  );
}
