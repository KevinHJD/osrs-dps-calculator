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

for (const layout of ['Standaard', 'Horizontaal', 'Verticaal', 'In het spel']) {
  test(`opmaak ${layout}: geen horizontaal scrollen`, async ({ page }) => {
    await open(page);
    await page
      .getByRole('group', { name: 'Opmaak van de pagina' })
      .getByRole('button', { name: layout })
      .click();
    await expect(page.locator('.hero')).toBeVisible();
    const overflow = await page.evaluate(
      () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
    );
    expect(overflow).toBeLessThanOrEqual(0);
  });
}

test('in het spel: tabbladen tonen één onderdeel tegelijk', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'In het spel' }).click();
  await page
    .getByRole('group', { name: 'Onderdelen' })
    .getByRole('button', { name: 'Upgrades' })
    .click();
  await expect(page.locator('.upg')).toBeVisible();
  await expect(page.locator('.rank')).toHaveCount(0);
  await page
    .getByRole('group', { name: 'Bediening' })
    .getByRole('button', { name: 'Monster' })
    .click();
  await expect(page.getByRole('combobox', { name: 'Zoek een monster' })).toBeVisible();
});

test('in het spel: gear uit de inventaris aantrekken en weer uitdoen', async ({ page }) => {
  await open(page);
  await page.getByRole('button', { name: 'In het spel' }).click();
  const start = await page.locator('.hero h2').textContent();
  await page.getByLabel('Item zoeken en in je inventaris zetten').fill('Abyssal whip');
  await page.locator('.invresults button', { hasText: /^Abyssal whip$/ }).click();
  await page.getByRole('button', { name: 'Abyssal whip aantrekken' }).click();
  await expect(page.locator('.hero h2')).toHaveText('Abyssal whip');
  // Het oude wapen ligt nu in de inventaris.
  await expect(page.locator('.invslot').first()).toHaveAttribute(
    'aria-label',
    new RegExp(`^${(start ?? '').split(' + ')[0]}`),
  );

  await page
    .getByRole('group', { name: 'Bediening' })
    .getByRole('button', { name: 'Uitrusting' })
    .click();
  await page.getByRole('button', { name: /^Wapen: Abyssal whip/ }).click();
  await expect(page.locator('.hero h2')).toHaveText('Zonder wapen');
});

test('weergaves verschillen ook in een smal venster', async ({ page }) => {
  await page.setViewportSize({ width: 700, height: 900 });
  await open(page);
  const areas = async (name: string) => {
    await page.getByRole('button', { name, exact: true }).click();
    return page.evaluate(() => {
      const grid = document.querySelector('.grid');
      return grid ? getComputedStyle(grid).gridTemplateAreas : '';
    });
  };
  expect(await areas('Horizontaal')).not.toEqual(await areas('Standaard'));
  await expect(page.locator('.layouttip')).toBeVisible();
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
