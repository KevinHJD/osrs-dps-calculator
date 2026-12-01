import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import type { Setup } from '../../src/state/setup';

/*
 * Invoer in het zijpaneel: getalvelden, zoeken en kiezen, zoals iemand dat met toetsenbord en muis
 * doet.
 */

async function open(page: Page) {
  await page.goto('');
  await expect(page.locator('.hero h2')).toBeVisible();
}

/** De opgeslagen instelling (localStorage), zoals de app die bij elke wijziging bewaart. */
const stored = (page: Page): Promise<Setup> =>
  page.evaluate(
    () =>
      (JSON.parse(localStorage.getItem('osrsdps.setup.v1') ?? '{}') as { state: { setup: Setup } })
        .state.setup,
  );

async function chooseMonster(page: Page, name: string) {
  const search = page.getByRole('combobox', { name: 'Zoek een monster' });
  await search.fill(name);
  await search.press('Enter');
  await expect(page.locator('.hero .vs b').first()).toHaveText(name);
}

/** Trekt een item aan via het slot in Uitrusting. */
async function wear(page: Page, slot: string, name: string) {
  await page.getByRole('button', { name: new RegExp(`^${slot}: `) }).click();
  await page.getByRole('searchbox', { name: `Zoek een item voor ${slot}` }).fill(name);
  await page.locator('.picker .plist li button', { hasText: name }).first().click();
}

/** Zet de cursor achteraan in het veld en drukt de toetsen één voor één in. */
async function typeKeys(page: Page, field: ReturnType<Page['getByRole']>, keys: string[]) {
  await field.click();
  await page.keyboard.press('End');
  for (const key of keys) await page.keyboard.press(key);
}

test.describe('getalvelden', () => {
  test('een level wissen en opnieuw typen', async ({ page }) => {
    await open(page);
    const ranged = page.getByRole('spinbutton', { name: /^Ranged/ });
    await expect(ranged).toHaveValue('66');

    // Twee keer Backspace: het veld mag even leeg zijn, zonder dat er "1" in springt.
    await typeKeys(page, ranged, ['Backspace', 'Backspace']);
    await expect(ranged).toHaveValue('');
    await page.keyboard.type('75');
    await expect(ranged).toHaveValue('75');
    await expect.poll(async () => (await stored(page)).skills.ranged).toBe(75);

    // Pijltjes werken zoals altijd.
    await page.keyboard.press('ArrowUp');
    await expect(ranged).toHaveValue('76');
    await expect.poll(async () => (await stored(page)).skills.ranged).toBe(76);
    await ranged.blur();

    // Alles wissen en het veld verlaten: de waarde van ervoor komt terug (niet 1, en niet de 7
    // die je tijdens het wissen even zag).
    await typeKeys(page, ranged, ['Backspace', 'Backspace']);
    await expect(ranged).toHaveValue('');
    await ranged.blur();
    await expect(ranged).toHaveValue('76');
    await expect.poll(async () => (await stored(page)).skills.ranged).toBe(76);

    // Te hoog: bij het verlaten wordt het 99.
    await ranged.fill('150');
    await ranged.blur();
    await expect(ranged).toHaveValue('99');
    await expect.poll(async () => (await stored(page)).skills.ranged).toBe(99);

    // Enter rondt ook af.
    await ranged.fill('0');
    await ranged.press('Enter');
    await expect(ranged).toHaveValue('1');
    await expect.poll(async () => (await stored(page)).skills.ranged).toBe(1);
  });

  test('raid-instellingen: spelers, raid level en path level', async ({ page }) => {
    await open(page);
    const party = page.getByRole('spinbutton', { name: 'Spelers' });

    await chooseMonster(page, 'Verzik Vitur');
    await expect(party).toHaveAttribute('max', '5');
    await typeKeys(page, party, ['Backspace', '4']);
    await expect(party).toHaveValue('4');
    await expect.poll(async () => (await stored(page)).partySize).toBe(4);
    await party.fill('12');
    await party.blur();
    await expect(party).toHaveValue('5');
    await expect.poll(async () => (await stored(page)).partySize).toBe(5);

    await chooseMonster(page, 'Tekton');
    await expect(party).toHaveAttribute('max', '100');
    await party.fill('12');
    await party.blur();
    await expect.poll(async () => (await stored(page)).partySize).toBe(12);

    await chooseMonster(page, 'Akkha');
    await expect(party).toHaveAttribute('max', '8');
    // 12 spelers van de CoX telt hier als 8, het grootste team in ToA.
    await expect(party).toHaveValue('8');
    await typeKeys(page, party, ['Backspace', '3']);
    await expect.poll(async () => (await stored(page)).partySize).toBe(3);

    const raidLevel = page.getByRole('spinbutton', { name: 'Raid level' });
    await typeKeys(page, raidLevel, ['Backspace', 'Backspace', 'Backspace', '3', '0', '0']);
    await expect(raidLevel).toHaveValue('300');
    await expect.poll(async () => (await stored(page)).toa.raidLevel).toBe(300);
    await page.keyboard.press('ArrowUp');
    await expect.poll(async () => (await stored(page)).toa.raidLevel).toBe(305);

    const pathLevel = page.getByRole('spinbutton', { name: 'Path level' });
    await typeKeys(page, pathLevel, ['Backspace', '3']);
    await expect(pathLevel).toHaveValue('3');
    await expect.poll(async () => (await stored(page)).toa.pathLevel).toBe(3);
  });

  test('soulreaper-stacks wissen en opnieuw typen', async ({ page }) => {
    await open(page);
    await wear(page, 'Wapen', 'Soulreaper axe');
    const stacks = page.getByRole('spinbutton', { name: 'Soulreaper-stacks' });
    await expect(stacks).toHaveValue('5');
    await typeKeys(page, stacks, ['Backspace', '3']);
    await expect(stacks).toHaveValue('3');
    await expect.poll(async () => (await stored(page)).buffs.soulreaperStacks).toBe(3);
  });
});

test('Magic Dart kun je kiezen; de max hit volgt uit je Magic-level', async ({ page }) => {
  await open(page);
  await wear(page, 'Wapen', "Slayer's staff");
  await page
    .getByRole('button', { name: /^Spell/ })
    .first()
    .click();
  const spell = page.getByRole('combobox', { name: 'Spell' });
  const dart = spell.locator('option', { hasText: 'Magic Dart' });
  await expect(dart).toHaveText('Magic Dart (max volgens je Magic-level)');
  await spell.selectOption({ label: 'Magic Dart (max volgens je Magic-level)' });
  // 10 + Magic 99 / 10, naar beneden afgerond.
  await expect(page.getByRole('img', { name: 'max hit: 19' }).first()).toBeVisible();
  // Spells zonder schade blijven weg.
  await expect(spell.locator('option', { hasText: /^(Bind|Confuse|Tele Block) / })).toHaveCount(0);
  await expect(spell.locator('option', { hasText: '(max 0)' })).toHaveCount(0);
});

test.describe('hiscores', () => {
  // Nep-hiscores (naam, rank, level, XP): Twee heeft geen level in Hunter (geen XP). Elk antwoord
  // duurt een halve seconde.
  const players: Record<string, [string, number, number, number][]> = {
    Een: [
      ['Attack', 10, 90, 5_346_332],
      ['Slayer', 10, 80, 1_986_068],
      ['Hunter', 10, 70, 737_627],
    ],
    Twee: [
      ['Attack', 10, 60, 273_742],
      ['Slayer', 10, 50, 101_333],
      ['Hunter', -1, 1, -1],
    ],
  };
  let requested: string[] = [];

  test.beforeEach(async ({ page }) => {
    requested = [];
    await page.route(/index_lite\.json\?player=/, async (route) => {
      const player = new URL(route.request().url()).searchParams.get('player') ?? '';
      requested.push(player);
      await new Promise((resolve) => setTimeout(resolve, 500));
      const skills = (players[player] ?? []).map(([name, rank, level, xp]) => ({
        name,
        rank,
        level,
        xp,
      }));
      await route.fulfill({
        json: { skills: [{ name: 'Overall', rank: 10, level: 100, xp: 8_000_000 }, ...skills] },
      });
    });
    await open(page);
    await page.getByRole('button', { name: 'Uit de hiscores' }).click();
  });

  test('Enter tijdens het ophalen start geen tweede opvraging', async ({ page }) => {
    const name = page.getByRole('searchbox', { name: /^RuneScape-naam/ });
    await name.fill('Een');
    await name.press('Enter');
    await expect(page.getByRole('button', { name: 'Bezig…' })).toBeDisabled();
    await name.press('Enter');
    await expect(page.getByText('Levels van Een opgehaald.')).toBeVisible();
    expect(requested).toEqual(['Een']);
  });

  test('de levels van een eerder opgezochte naam vervallen', async ({ page }) => {
    const name = page.getByRole('searchbox', { name: /^RuneScape-naam/ });
    const others = page.getByText(/^Uit de hiscores, voor de level-eisen:/);
    await name.fill('Een');
    await page.getByRole('button', { name: 'Levels ophalen' }).click();
    await expect(page.getByText('Levels van Een opgehaald.')).toBeVisible();
    await expect(others).toHaveText('Uit de hiscores, voor de level-eisen: Hunter 70 · Slayer 80');

    await name.fill('Twee');
    await page.getByRole('button', { name: 'Levels ophalen' }).click();
    await expect(page.getByText(/^Levels van Twee opgehaald\./)).toHaveText(
      'Levels van Twee opgehaald. Niet in de hiscores, dus onbekend: Hunter.',
    );
    await expect(others).toHaveText('Uit de hiscores, voor de level-eisen: Slayer 50');
    expect((await stored(page)).otherLevels).toEqual({ slayer: 50 });
    expect((await stored(page)).skills.atk).toBe(60);
  });
});

test.describe('monster zoeken', () => {
  const chosen = (page: Page) => page.locator('.hero .vs b').first();

  test('met de pijltjestoetsen een monster kiezen', async ({ page }) => {
    await open(page);
    const search = page.getByRole('combobox', { name: 'Zoek een monster' });
    const list = page.getByRole('listbox');
    const options = list.getByRole('option');
    await search.focus();
    await page.keyboard.type('Skeleton');
    await expect(list).toBeVisible();
    await expect(search).toHaveAttribute('aria-expanded', 'true');
    await expect(search).not.toHaveAttribute('aria-activedescendant');

    await page.keyboard.press('ArrowDown');
    await expect(search).toHaveAttribute('aria-activedescendant', 'monster-option-0');
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowUp');
    await expect(search).toHaveAttribute('aria-activedescendant', 'monster-option-1');
    await expect(options.nth(1)).toHaveAttribute('aria-selected', 'true');
    await expect(options.nth(0)).toHaveAttribute('aria-selected', 'false');
    // Omhoog vanaf de eerste optie gaat naar de laatste.
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('ArrowUp');
    await expect(options.last()).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');

    const name = (await options.nth(1).textContent())?.replace(/ · \d+ versies$/, '') ?? '';
    await page.keyboard.press('Enter');
    await expect(chosen(page)).toHaveText(name);
    await expect(list).toBeHidden();
    await expect(search).toHaveValue('');
    await expect(search).toBeFocused();
  });

  test('Enter kiest de naam die je precies typt', async ({ page }) => {
    await open(page);
    // Zonder leestekens zijn deze namen gelijk aan een andere naam die eerder in het alfabet staat.
    await chooseMonster(page, 'Skeleton Mage');
    await chooseMonster(page, 'Mummy (Ancient Pyramid)');
    await chooseMonster(page, 'Skeleton (mage)');
  });

  test('Escape sluit de lijst, Tab ook; klikken werkt nog', async ({ page }) => {
    await open(page);
    const search = page.getByRole('combobox', { name: 'Zoek een monster' });
    const list = page.getByRole('listbox');
    await search.fill('Vork');
    await expect(list).toBeVisible();
    await search.press('Escape');
    await expect(list).toBeHidden();
    await expect(search).toHaveAttribute('aria-expanded', 'false');
    await expect(search).toHaveValue('Vork');
    await expect(search).toBeFocused();
    // Pijltje omlaag opent de lijst weer; nog een Escape sluit hem, de tweede maakt het veld leeg.
    await search.press('ArrowDown');
    await expect(list).toBeVisible();
    await search.press('Escape');
    await search.press('Escape');
    await expect(search).toHaveValue('');

    // Tab gaat naar het volgende veld en sluit de lijst meteen (de focus gaat niet de lijst in).
    await search.fill('Vork');
    await expect(list).toBeVisible();
    await search.press('Tab');
    await expect(list).toBeHidden();
    await expect(search).not.toBeFocused();

    await search.fill('Zulr');
    await list.getByRole('option', { name: /^Zulrah/ }).click();
    await expect(chosen(page)).toHaveText('Zulrah');
  });

  test('de open lijst is toegankelijk volgens axe', async ({ page }) => {
    await open(page);
    const search = page.getByRole('combobox', { name: 'Zoek een monster' });
    await search.fill('Skeleton');
    await search.press('ArrowDown');
    const list = page.getByRole('listbox');
    await expect(list).toBeVisible();
    const results = await new AxeBuilder({ page })
      .include('.combo')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(results.violations.map((v) => `${v.id} (${v.impact})`)).toEqual([]);
    await expect(list).toHaveAccessibleName('Gevonden monsters');
  });
});

test('de versiekeuze toont elke versie die verschilt één keer', async ({ page }) => {
  await open(page);
  const version = page.getByRole('combobox', { name: 'Versie' });
  const labels = () => version.locator('option').allTextContents();

  await chooseMonster(page, 'Zulrah');
  expect(await labels()).toEqual(['Magma', 'Serpentine', 'Tanzanite']);
  await version.selectOption('Tanzanite');
  await expect(page.locator('.mhead small')).toHaveText(' (Tanzanite)');

  // Zes regels in de data: per versie een ranger, mage en warrior, elk met eigen stats.
  await chooseMonster(page, "Outlaw (Mudfoot's Big Adventure)");
  expect(await labels()).toEqual([
    'Before confrontation (ranged)',
    'Before confrontation (magic)',
    'Before confrontation (slash)',
    'During confrontation (ranged)',
    'During confrontation (magic)',
    'During confrontation (slash)',
  ]);

  // Twee keer met hetzelfde id (Jhallan) of vijf keer met dezelfde stats (Fortress Guard): dan
  // valt er niets te kiezen.
  for (const name of ['Jhallan', 'Fortress Guard']) {
    await chooseMonster(page, name);
    await expect(version).toHaveCount(0);
  }
  const search = page.getByRole('combobox', { name: 'Zoek een monster' });
  await search.fill('Fortress Guard');
  await expect(page.getByRole('option', { name: 'Fortress Guard' })).toHaveText('Fortress Guard');
});

test.describe('na een plaatje dat niet laadt, toont dezelfde plek het volgende plaatje weer', () => {
  test.beforeEach(async ({ page }) => {
    // Plaatjes van de wiki komen uit de test: deze drie geven een 404, de rest een leeg plaatje.
    const failing = ['Gemstone_Crab.png', 'Rune_crossbow.png', 'Wooden_shield.png'];
    const png = Buffer.from(
      'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
      'base64',
    );
    await page.route(/oldschool\.runescape\.wiki\/images\//, async (route) => {
      const url = new URL(route.request().url());
      const file = decodeURIComponent(url.pathname.split('/').pop() ?? '');
      if (failing.includes(file)) await route.fulfill({ status: 404, body: 'Not Found' });
      else await route.fulfill({ contentType: 'image/png', body: png });
    });
    await open(page);
  });

  test('de kop van het monster', async ({ page }) => {
    // Gemstone Crab laadt niet, Vorkath daarna wel.
    const header = page.locator('.mhead');
    await expect(header.locator('img')).toHaveCount(0);
    await chooseMonster(page, 'Vorkath');
    await expect(header.locator('img')).toHaveAttribute('src', /Vorkath\.png$/);
  });

  test('een slot in Uitrusting', async ({ page }) => {
    // De naam van de Rune crossbow, daarna het plaatje van de whip.
    const weapon = page.locator('.worn .slot-weapon');
    await weapon.scrollIntoViewIfNeeded();
    await expect(weapon.locator('.imgfallback')).toHaveText('Rune crossbow');
    await wear(page, 'Wapen', 'Abyssal whip');
    await expect(weapon.locator('img')).toHaveAttribute('src', /Abyssal_whip\.png$/);
  });

  test('het schild in de tekening bij de uitkomst', async ({ page }) => {
    // Een ander schild verandert de uitkomst niet, dus de tekening wordt niet opnieuw opgebouwd.
    const fighter = page.locator('.battle .fighter');
    await wear(page, 'Schild', 'Wooden shield');
    await expect(fighter.locator('image[href*="Rune_crossbow"]')).toHaveCount(0);
    await expect(fighter.locator('image[href*="Wooden_shield"]')).toHaveCount(0);
    await wear(page, 'Schild', 'Bronze sq shield');
    await expect(fighter.locator('image[href*="Bronze_sq_shield"]')).toHaveCount(1);
  });
});

test('op een telefoon van 320 px breed schuift de pagina niet opzij', async ({ page }) => {
  // 360 px test het project "smalle telefoon" (app.spec.ts); dit is het smalste gangbare scherm.
  await page.setViewportSize({ width: 320, height: 640 });
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
  // Wat van de tabel Equipment Stats niet past, schuift binnen de tabel opzij, ook met het
  // toetsenbord.
  const stats = page.getByRole('region', { name: 'Equipment Stats' });
  await expect(stats).toHaveAttribute('tabindex', '0');
  await expect(stats.locator('table.stats')).toBeVisible();
});
