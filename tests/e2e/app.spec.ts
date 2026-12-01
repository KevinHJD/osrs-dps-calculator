import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/** "4,774" → 4.774 */
const number = (text: string | null): number =>
  Number((text ?? '').replace(/\./g, '').replace(',', '.'));

async function open(page: Page, path = '') {
  await page.goto(path);
  await expect(page.locator('.hero h2')).toBeVisible();
}

async function chooseMonster(page: Page, name: string) {
  const search = page.getByRole('combobox', { name: 'Zoek een monster' });
  await search.fill(name);
  await search.press('Enter');
  await expect(page.locator('.hero .vs b').first()).toHaveText(name);
}

const dps = async (page: Page) => number(await page.locator('.figs .primary dd').textContent());

test('toont max hit, accuracy en DPS van de startinstelling', async ({ page }) => {
  await open(page);
  await expect(page.getByRole('img', { name: /^max hit: \d+$/ })).toBeVisible();
  await expect(page.locator('.figs .primary dd')).toHaveText(/^\d+,\d{3}$/);
  await expect(page.locator('.figs dd').nth(1)).toHaveText(/^\d+,\d{2}%$/);
});

test('rekent opnieuw na een ander monster, met de kill-tijdgrafiek', async ({ page }) => {
  await open(page);
  await chooseMonster(page, 'Vorkath');
  const chart = page.getByRole('slider', { name: /Kans dat het monster dood is/ });
  await expect(chart).toBeVisible({ timeout: 15_000 });
  await chart.focus();
  const before = await chart.getAttribute('aria-valuetext');
  await chart.press('ArrowRight');
  await expect(chart).not.toHaveAttribute('aria-valuetext', before ?? '');
  await expect(page.locator('.ttk-sum')).toContainText('De helft van je kills');
});

test('de ranglijst zegt welk sterker wapen verborgen is en welk level je mist', async ({
  page,
}) => {
  // Startwaarde 66 Ranged: sterkere crossbows en de twisted bow vragen meer.
  await open(page);
  await chooseMonster(page, 'Vorkath');
  const first = page.locator('.hiddenbetter li').first();
  await expect(first).toContainText(/vereist \d+ Ranged/, { timeout: 20_000 });
  const name = ((await first.textContent()) ?? '').split(':')[0] ?? '';
  await page.getByRole('button', { name: 'Toon ook wat ik nog niet kan dragen' }).click();
  await expect(page.locator('.rank ol li .nm b', { hasText: name }).first()).toBeVisible();
});

test('de ranglijst zet een ander wapen in de setup', async ({ page }) => {
  await open(page);
  const rows = page.locator('.rank ol li button.row');
  await expect(rows.nth(5)).toBeVisible({ timeout: 20_000 });
  const name = await rows.nth(2).locator('.nm b').textContent();
  await rows.nth(2).click();
  await expect(page.locator('.hero h2')).toContainText(name ?? '');
});

test('het upgrade-advies trekt een beter item aan', async ({ page }) => {
  await open(page);
  const first = page.locator('.upg .upg-list li').first();
  await expect(first).toBeVisible({ timeout: 20_000 });
  const start = await dps(page);
  await first.getByRole('button', { name: 'Aantrekken' }).click();
  await expect.poll(() => dps(page)).toBeGreaterThan(start);
});

test('kopieert een tekst voor Discord met een werkende link', async ({
  page,
  context,
  browser,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await chooseMonster(page, 'Vorkath');
  const styles = (p: Page) => p.getByRole('group', { name: 'Aanvalsstijl' });
  await styles(page).getByRole('button', { name: 'Longrange' }).click();
  await page.getByRole('button', { name: 'Kopieer voor Discord' }).click();
  await expect(page.locator('.share [role=status]')).toContainText('Gekopieerd');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^\*\*.+\*\* tegen \*\*Vorkath\*\*\nDPS \*\*\d+,\d{3}\*\*/);
  const link = text.split('\n').at(-1) ?? '';
  expect(link).toContain('#s=');

  // Een nieuwe context heeft een lege opslag: Vorkath en Longrange (standaard is het de Gemstone
  // Crab met Rapid) kunnen daar alleen uit de link komen.
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  await expect(other.locator('.hero .vs b').first()).toHaveText('Vorkath');
  await expect(styles(other).getByRole('button', { name: 'Longrange' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await fresh.close();
});

test('geen horizontaal scrollen', async ({ page }) => {
  await open(page);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
  );
  expect(overflow).toBeLessThanOrEqual(0);
});

test('inventaris: met één klik wisselen tussen twee wapens; de ranglijst volgt', async ({
  page,
}) => {
  await open(page);
  const start = (await page.locator('.hero h2').textContent()) ?? '';
  await page.getByText('Inventaris (zoals in het spel)').click();
  await page.getByLabel('Item zoeken en in je inventaris zetten').fill('Abyssal whip');
  await page.locator('.invresults button', { hasText: /^Abyssal whip$/ }).click();
  await page.getByRole('button', { name: 'Abyssal whip aantrekken' }).click();
  await expect(page.locator('.hero h2')).toHaveText('Abyssal whip');
  // De ranglijst springt vanzelf naar melee.
  await expect(page.getByRole('button', { name: 'Melee', pressed: true })).toBeVisible();

  // Het oude wapen ligt nu in de inventaris: één klik en je hebt het weer.
  const old = page.getByRole('button', {
    name: new RegExp(`^${start.split(' + ')[0]}.* aantrekken$`),
  });
  await old.click();
  await expect(page.locator('.hero h2')).toHaveText(new RegExp(`^${start.split(' + ')[0]}`));
});

test('best in slot voor je levels: zoeken en overnemen', async ({ page }) => {
  await open(page);
  const start = await dps(page);
  await page.getByRole('button', { name: 'Voor mijn levels' }).click();
  await expect(page.locator('.optim .proposal')).toContainText('Best in slot voor je levels', {
    timeout: 45_000,
  });
  await page.getByRole('button', { name: 'Overnemen' }).click();
  await expect.poll(() => dps(page)).toBeGreaterThan(start);
});

test('hiscores: ook levels zonder rank (buiten de top 2 miljoen) worden ingevuld', async ({
  page,
}) => {
  // Nagebootste hiscores: Ranged, Prayer en Magic hebben rank -1, maar wel een level en XP.
  const rows: [string, number, number, number][] = [
    ['Overall', -1, 1149, 9_000_000],
    ['Attack', 1_500_000, 80, 2_000_000],
    ['Defence', 1_600_000, 75, 1_300_000],
    ['Strength', 1_200_000, 88, 4_500_000],
    ['Hitpoints', 1_700_000, 83, 2_700_000],
    ['Ranged', -1, 60, 273_742],
    ['Prayer', -1, 49, 86_000],
    ['Magic', -1, 66, 496_254],
  ];
  const skills = rows.map(([name, rank, level, xp], id) => ({ id, name, rank, level, xp }));
  await page.route(/\/cors\/m=hiscore_oldschool[a-z_]*\/index_lite\.json/, (route) =>
    route.request().url().includes('/m=hiscore_oldschool/')
      ? route.fulfill({ json: { name: 'Testspeler', skills, activities: [] } })
      : route.fulfill({ status: 404, body: '' }),
  );
  await open(page);
  await page.getByRole('button', { name: 'Uit de hiscores' }).click();
  await page.locator('.hiscores input').fill('Testspeler');
  await page.getByRole('button', { name: 'Levels ophalen' }).click();
  await expect(page.locator('.hiscores [role="status"]')).toHaveText(
    'Levels van Testspeler opgehaald.',
  );
  // Het veld heet bijv. "Ranged +10" als er een potion-boost bij staat.
  const level = (name: string) => page.getByRole('spinbutton', { name: new RegExp(`^${name}`) });
  await expect(level('Ranged')).toHaveValue('60');
  await expect(level('Prayer')).toHaveValue('49');
  await expect(level('Magic')).toHaveValue('66');
  await expect(level('Attack')).toHaveValue('80');
});

test('"Uit mijn bank" zonder bank opent Mijn bank om te importeren', async ({ page }) => {
  await open(page);
  const bank = page.locator('#mijn-bank');
  await expect(bank).not.toHaveAttribute('open', '');
  await page.getByRole('button', { name: 'Uit mijn bank' }).click();
  await expect(bank).toHaveAttribute('open', '');
  await expect(page.locator('.optim [role="status"]')).toContainText('Importeer eerst je bank');
  await expect(page.locator('#bank-text')).toBeFocused();
});

test('itemkiezer: met "Alleen uit mijn bank" één klik om ook items buiten je bank te tonen', async ({
  page,
}) => {
  // Een bank met alleen de Hueycoatl hide coif.
  await page.addInitScript(() => {
    localStorage.setItem(
      'osrsdps.bank.v1',
      JSON.stringify({
        state: { mode: 'runelite', itemIds: [30073], updatedAt: null },
        version: 1,
      }),
    );
  });
  await open(page);
  await page.locator('.slot-head').click();
  await page.getByRole('searchbox', { name: /Zoek een item voor/ }).fill('coif');
  await expect(page.locator('.plist button', { hasText: /^Coif/ })).toHaveCount(0);
  await page.getByRole('button', { name: /Toon ook \d+ items? buiten je bank/ }).click();
  await expect(page.locator('.plist button', { hasText: /^Coif/ }).first()).toBeVisible();
});

async function wearSet(page: Page, name: RegExp) {
  const picker = page.getByRole('combobox', { name: 'Standaard-set aantrekken' });
  const value = await picker.locator('option', { hasText: name }).getAttribute('value');
  await picker.selectOption(value!);
}

test('standaard-sets: kiezen uit een lijst, met de levels die je mist', async ({ page }) => {
  await open(page);
  const option = page
    .getByRole('combobox', { name: 'Standaard-set aantrekken' })
    .locator('option', { hasText: /^Masori — mist/ });
  await expect(option).toHaveCount(1);
  await wearSet(page, /^Black d'hide/);
  await expect(page.locator('.slot-body')).toHaveAttribute('aria-label', /Black d'hide body/);
  await expect(page.locator('.slot-legs')).toHaveAttribute('aria-label', /Black d'hide chaps/);
});

test('twee sets vergelijken: opzij zetten, andere set aan, verschil zien', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'Vergelijk met een andere set' }).click();
  await expect(page.locator('.sets [role="status"]')).toContainText('Set A');
  await expect(page.locator('#sets-vergelijken')).toHaveAttribute('open', '');
  await wearSet(page, /^Black d'hide/);
  const row = page.locator('#sets-vergelijken tbody tr', { hasText: 'Set A' });
  await expect(row.locator('small.diffs')).toContainText('Body:');
  await expect(row.locator('td').nth(3)).toHaveText(
    /^[+−]\d+,\d{3} \(([+−]\d+,\d|<0,1)%\)$|^gelijk$/,
  );
});

test('bank en loadouts staan dicht zolang je ze niet gebruikt', async ({ page }) => {
  await open(page);
  await expect(page.locator('details.bank')).not.toHaveAttribute('open', '');
  await expect(page.locator('#sets-vergelijken')).not.toHaveAttribute('open', '');
});

test('de uitkomstbalk loopt mee zodra de cijfers uit beeld zijn', async ({ page }) => {
  await open(page);
  await expect(page.locator('.mini.show')).toHaveCount(0);
  await page.locator('.steps').scrollIntoViewIfNeeded();
  await expect(page.locator('.mini.show')).toBeVisible();
  await expect(page.locator('.mini.show')).toContainText('DPS');
});

test('toegankelijkheid: geen ernstige problemen volgens axe', async ({ page }) => {
  await open(page);
  await expect(page.locator('.rank ol li').nth(5)).toBeVisible({ timeout: 20_000 });
  await expect(page.locator('.upg .upg-list li').first()).toBeVisible({ timeout: 20_000 });
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  const serious = results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(', ')}`,
    );
  expect(serious).toEqual([]);
});
