import { useState } from 'react';
import { parseBankItems } from '../../data/bankItems';
import { useBankItemsStore } from '../../state/bankItems';
import { formatDate, formatInteger } from '../../ui/format';
import type { BankedResult } from '../banked';
import { BANKED_SKILLS } from '../schema';
import { skillName, type SkillId } from '../skills';
import { updatePlanner, usePlannerStore } from '../store';
import { levelForXp, xpForLevel } from '../xp';
import { formatGp } from './format';

const isBankedSkill = (skill: SkillId) => (BANKED_SKILLS as readonly string[]).includes(skill);

const list = (record: Readonly<Record<string, number>>) =>
  Object.entries(record)
    .map(([name, qty]) => `${formatInteger(qty)}× ${name}`)
    .join(', ');

/** Bank inlezen: plakken uit RuneLite (Bank Memory) of een lijst met aantallen. */
function BankImport({ open }: { open: boolean }) {
  const replace = useBankItemsStore((s) => s.replace);
  const clear = useBankItemsStore((s) => s.clear);
  const count = useBankItemsStore((s) => Object.keys(s.items).length);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<string | null>(null);

  const run = () => {
    const parsed = parseBankItems(text);
    const items = Object.keys(parsed.items).length;
    if (items === 0) {
      setStatus('Geen items met een aantal gevonden. Plak de export van Bank Memory.');
      return;
    }
    replace(parsed.items);
    setText('');
    setStatus(
      `${formatInteger(items)} items ingelezen.${parsed.skipped.length > 0 ? ` ${parsed.skipped.length} regels overgeslagen.` : ''}`,
    );
  };

  return (
    <details className="bimport" open={open}>
      <summary>{count > 0 ? 'Bank opnieuw inlezen' : 'Bank inlezen'}</summary>
      <p className="info">
        In RuneLite: zet de plugin <b>Bank Memory</b> aan, open je bank, en kies in het Bank
        Memory-paneel <b>Copy item data to clipboard</b>. Plak dat hieronder. Een lijst als
        &quot;250 x Grimy ranarr weed&quot; kan ook. Je bank uit &quot;Mijn bank&quot; in de
        DPS-calculator telt ook mee.
      </p>
      <label>
        Bankinhoud
        <textarea
          rows={5}
          value={text}
          placeholder={'Item id\tItem name\tItem quantity\n199\tGrimy guam leaf\t250'}
          onChange={(e) => setText(e.target.value)}
        />
      </label>
      <div className="bankbar">
        <button type="button" className="act" disabled={!text.trim()} onClick={run}>
          Bank inlezen
        </button>
        {count > 0 && (
          <button
            type="button"
            className="link"
            onClick={() => {
              clear();
              setStatus('Bank gewist.');
            }}
          >
            Bank wissen
          </button>
        )}
      </div>
      {status && (
        <p className="info" role="status">
          {status}
        </p>
      )}
    </details>
  );
}

/** Banked XP: wat je bank oplevert voor deze skill, tot je doel. */
export function BankedCard({
  skill,
  startXp,
  target,
  result,
  loading,
}: {
  skill: SkillId;
  startXp: number;
  target: number;
  result: BankedResult | null;
  loading: boolean;
}) {
  const settings = usePlannerStore();
  const bankCount = useBankItemsStore((s) => Object.keys(s.items).length);
  const updatedAt = useBankItemsStore((s) => s.updatedAt);

  if (!isBankedSkill(skill)) {
    return (
      <section className="card pbank" aria-labelledby="bank-title">
        <h2 id="bank-title">Banked XP</h2>
        <p className="info">
          Banked XP kan voor Herblore, Cooking, Crafting, Fletching, Smithing en Construction: daar
          heeft de wiki recepten met ingrediënten en XP.
        </p>
      </section>
    );
  }

  const usableEnd = startXp + (result?.usableXp ?? 0);
  const shoppingCost = (result?.shopping ?? []).reduce((sum, s) => sum + s.qty * s.price, 0);

  return (
    <section className="card pbank" aria-labelledby="bank-title">
      <h2 id="bank-title">Banked XP: {skillName(skill)}</h2>
      {bankCount === 0 ? (
        <p className="vs">
          Lees je bank in om te zien hoeveel {skillName(skill)}-XP erin zit, bijvoorbeeld hoeveel
          potions je kunt maken van je herbs en secondaries.
        </p>
      ) : loading || !result ? (
        <p className="info">Recepten laden…</p>
      ) : (
        <>
          <p className="vs">
            Je bank is <b>{formatInteger(Math.round(result.totalXp))} XP</b> waard (recepten tot
            level {target}).
          </p>
          <ul className="notes">
            {result.totalXp === 0 ? (
              <li>Er staat niets in je bank waar je {skillName(skill)}-XP mee kunt maken.</li>
            ) : (
              <li className="good">
                Nu meteen te maken: {formatInteger(Math.round(result.usableXp))} XP, tot level{' '}
                {levelForXp(usableEnd)}.
              </li>
            )}
            {result.blockedAt !== null && (
              <li>
                Voor de rest heb je eerst level {result.blockedAt} nodig: nog{' '}
                {formatInteger(Math.max(0, xpForLevel(result.blockedAt) - usableEnd))} XP trainen.
                Daarna levert je bank nog{' '}
                {formatInteger(Math.round(result.totalXp - result.usableXp))} XP op.
              </li>
            )}
            {usableEnd >= xpForLevel(target) && (
              <li className="good">Met je bank haal je je doel (level {target}).</li>
            )}
          </ul>
          <div className="checks">
            <label className="chk">
              <input
                type="checkbox"
                checked={settings.buyShopItems}
                onChange={(e) => updatePlanner({ buyShopItems: e.target.checked })}
              />
              Secondaries meetellen die in een shop te koop zijn (bijv. eye of newt, vial of water)
            </label>
            <label className="chk">
              <input
                type="checkbox"
                checked={settings.useBanked}
                onChange={(e) => updatePlanner({ useBanked: e.target.checked })}
              />
              De calculator hieronder rekent vanaf je bank
            </label>
          </div>
          {result.lines.length > 0 && (
            <ul className="blist">
              {result.lines.map((line, index) => (
                <li
                  key={`${line.recipe.output ?? ''}-${index}`}
                  className={levelForXp(startXp) >= line.level ? '' : 'later'}
                >
                  <span className="blevel">{line.level}</span>
                  <div>
                    <b>
                      {formatInteger(line.count)}× {line.recipe.output}
                    </b>
                    <small>
                      Uit je bank: {list(line.used) || '—'}
                      {Object.keys(line.bought).length > 0 && ` · kopen: ${list(line.bought)}`}
                    </small>
                  </div>
                  <span className="bxp">+{formatInteger(Math.round(line.xp))}</span>
                </li>
              ))}
            </ul>
          )}
          {result.shopping.length > 0 && (
            <div className="shopping">
              <span className="lbl">Boodschappenlijst</span>
              <ul>
                {result.shopping.map((item) => (
                  <li key={item.name}>
                    {formatInteger(item.qty)}× {item.name} ({formatInteger(item.price)} gp per stuk,
                    bijv. {item.shops.slice(0, 2).join(' of ')})
                  </li>
                ))}
              </ul>
              <small>Totaal ±{formatGp(shoppingCost)}.</small>
            </div>
          )}
          {result.leftovers.length > 0 && (
            <p className="info">
              Blijft over:{' '}
              {result.leftovers
                .slice(0, 10)
                .map((item) => `${formatInteger(item.qty)}× ${item.name}`)
                .join(', ')}
              {result.leftovers.length > 10 && ' …'}
            </p>
          )}
        </>
      )}
      <BankImport open={bankCount === 0} />
      {updatedAt && (
        <p className="info">
          Bank ingelezen op {formatDate(updatedAt)}: {formatInteger(bankCount)} verschillende items.
        </p>
      )}
    </section>
  );
}
