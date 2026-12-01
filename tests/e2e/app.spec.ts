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

test('kopieert een tekst voor Discord met een werkende link', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await open(page);
  await chooseMonster(page, 'Vorkath');
  await page.getByRole('button', { name: 'Kopieer voor Discord' }).click();
  await expect(page.locator('.share [role=status]')).toContainText('Gekopieerd');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  expect(text).toMatch(/^\*\*.+\*\* tegen \*\*Vorkath\*\*\nDPS \*\*\d+,\d{3}\*\*/);
  const link = text.split('\n').at(-1) ?? '';
  expect(link).toContain('#s=');

  const other = await context.newPage();
  await other.goto(link);
  await expect(other.locator('.hero .vs b').first()).toHaveText('Vorkath');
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

test('bank en loadouts staan dicht zolang je ze niet gebruikt', async ({ page }) => {
  await open(page);
  await expect(page.locator('details.bank')).not.toHaveAttribute('open', '');
  await expect(page.locator('details.loadouts')).not.toHaveAttribute('open', '');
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
