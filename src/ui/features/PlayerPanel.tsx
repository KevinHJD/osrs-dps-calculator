import {
  combatStylesFor,
  playerBoosts,
  type Player,
  type PotionId,
  type PrayerId,
} from '../../engine';
import { updateSetup, useSetup } from '../../state/setup';
import { COMBAT_SKILLS, POTION_OPTIONS, PRAYER_GROUPS, skillLabel } from '../labels';

/** Levels, potion, prayer, aanvalsstijl en overige instellingen van de speler. */
export function PlayerPanel({ player }: { player: Player }) {
  const setup = useSetup();
  const boosts = playerBoosts(player);
  const styles = combatStylesFor(player.equipment.weapon);

  return (
    <fieldset>
      <legend>Speler</legend>
      <div className="levels">
        {COMBAT_SKILLS.map((skill) => (
          <label key={skill}>
            {skillLabel(skill)}
            <span className="lvl">
              <input
                type="number"
                min={1}
                max={99}
                inputMode="numeric"
                value={setup.skills[skill]}
                onChange={(e) => {
                  const level = Math.min(99, Math.max(1, Math.trunc(e.target.valueAsNumber || 1)));
                  updateSetup((s) => ({ ...s, skills: { ...s.skills, [skill]: level } }));
                }}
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
            key={style.name}
            type="button"
            aria-pressed={style.name === player.style.name}
            title={`${style.stance}${style.type ? ` · ${style.type}` : ''}`}
            onClick={() =>
              updateSetup((s) => ({ ...s, styleName: style.name, stance: style.stance }))
            }
          >
            {style.name}
          </button>
        ))}
      </div>

      <div className="checks">
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.onSlayerTask}
            onChange={(e) =>
              updateSetup((s) => ({ ...s, buffs: { ...s.buffs, onSlayerTask: e.target.checked } }))
            }
          />
          Op slayer task
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.kandarinDiary}
            onChange={(e) =>
              updateSetup((s) => ({ ...s, buffs: { ...s.buffs, kandarinDiary: e.target.checked } }))
            }
          />
          Kandarin hard diary (+10% kans op bolt-effect)
        </label>
        <label className="chk">
          <input
            type="checkbox"
            checked={setup.buffs.inWilderness}
            onChange={(e) =>
              updateSetup((s) => ({ ...s, buffs: { ...s.buffs, inWilderness: e.target.checked } }))
            }
          />
          In de Wilderness
        </label>
      </div>
    </fieldset>
  );
}
