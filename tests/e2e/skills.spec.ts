import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

/* Browsertests van de tabbladen Skill calculator en Trainingsplanner. */

async function seriousAxeViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();
  return results.violations
    .filter((v) => v.impact === 'serious' || v.impact === 'critical')
    .map(
      (v) =>
        `${v.id}: ${v.nodes
          .map((n) => n.target.join(' '))
          .slice(0, 3)
          .join(', ')}`,
    );
}

const horizontalOverflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test('de tabbladen wisselen tussen calculator, skill calculator en trainingsplanner', async ({
  page,
}) => {
  await page.goto('');
  await expect(page.locator('.hero h2')).toBeVisible();
  const tabs = page.getByRole('navigation', { name: 'Onderdelen' });
  await tabs.getByRole('link', { name: 'Skill calculator' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OSRS skill calculator');
  await expect(page.locator('.pcalc h2')).toHaveText(/^Herblore \d+ → \d+$/);
  await tabs.getByRole('link', { name: 'Trainingsplanner' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('OSRS trainingsplanner');
  await tabs.getByRole('link', { name: 'DPS-calculator' }).click();
  await expect(page.locator('.hero h2')).toBeVisible();
});

test('skill calculator: acties per methode en een skill guide per level', async ({ page }) => {
  await page.goto('#skill-calculator');
  await expect(page.locator('.clist > li').nth(10)).toBeVisible();
  await expect(page.locator('.clist')).toContainText('Prayer potions maken');
  await expect(page.locator('.ulist')).toContainText("Eadgar's Ruse");
  await expect(page.locator('.ulist')).toContainText('Train tot 70 vóór Song of the Elves');

  await page.getByRole('button', { name: /^Agility, level / }).click();
  await expect(page.locator('.pcalc h2')).toHaveText(/^Agility \d+ → \d+$/);
  await expect(page.locator('.clist')).toContainText('Rooftop Agility Courses');

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await seriousAxeViolations(page)).toEqual([]);
});

test('trainingsplanner: gratis XP uit quests, daarna trainen met een alternatief', async ({
  page,
}) => {
  await page.goto('#planner');
  await expect(page.locator('.phero h2')).toHaveText('Herblore 1 → 70');
  await expect(page.locator('.psteps')).toContainText('Druidic Ritual');
  await expect(page.locator('.phero')).toContainText('De gids zegt: train Herblore tot 70');

  const first = page.locator('.pstep.train').first();
  const method = (await first.locator('.pbody > b').textContent()) ?? '';
  await first.locator('button.chip').first().click();
  await expect(page.locator('.proute .rhead')).toContainText('1 methode uitgezet');
  await expect(page.locator('.pstep.train').first().locator('.pbody > b')).not.toHaveText(method);

  expect(await horizontalOverflow(page)).toBeLessThanOrEqual(0);
  expect(await seriousAxeViolations(page)).toEqual([]);
});

test('hiscores: een ironman krijgt ontbrekende skills uit de ironman-hiscores', async ({
  page,
}) => {
  // Nagebootste hiscores: op de gewone tabel valt Herblore buiten de top 2 miljoen.
  const table = (herblore: { rank: number; level: number; xp: number }) => ({
    skills: [
      { id: 0, name: 'Overall', rank: 1_500_000, level: 1150, xp: 4_000_000 },
      { id: 1, name: 'Attack', rank: 900_000, level: 80, xp: 2_000_000 },
      { id: 16, name: 'Herblore', ...herblore },
    ],
    activities: [],
  });
  await page.route('**/m=hiscore_oldschool/index_lite.json*', (route) =>
    route.fulfill({ json: table({ rank: -1, level: 1, xp: -1 }) }),
  );
  await page.route('**/m=hiscore_oldschool_ironman/index_lite.json*', (route) =>
    route.fulfill({ json: table({ rank: 250_000, level: 28, xp: 11_243 }) }),
  );

  await page.goto('#skill-calculator');
  await expect(page.locator('.pcalc')).toContainText('Herblore-level is onbekend');
  await page.getByLabel('RuneScape-naam (optioneel)').fill('Testironman');
  await page.getByRole('button', { name: 'Ophalen' }).click();
  await expect(page.locator('.hiscores [role=status]')).toContainText(
    'XP van Testironman opgehaald',
  );
  await expect(page.getByRole('button', { name: 'Herblore, level 28' })).toBeVisible();
  await expect(page.locator('.pcalc h2')).toHaveText('Herblore 28 → 70');
  await expect(page.locator('.pcalc')).not.toContainText('Herblore-level is onbekend');
});

test('alle levels zelf invullen', async ({ page }) => {
  await page.goto('#skill-calculator');
  await page.getByText('Alle levels zelf invullen').click();
  await page.locator('.plevels').getByLabel('Herblore').fill('45');
  await expect(page.locator('.pcalc h2')).toHaveText('Herblore 45 → 70');
  await expect(page.getByRole('button', { name: 'Herblore, level 45' })).toBeVisible();
  await page.locator('.plevels').getByLabel('Herblore').fill('');
  await expect(page.getByRole('button', { name: 'Herblore, level onbekend' })).toBeVisible();
});

test('een levelveld kun je leegmaken en opnieuw invullen', async ({ page }) => {
  await page.goto('#skill-calculator');
  const level = page.getByLabel('Level nu');
  await level.fill('');
  await expect(level).toHaveValue('');
  await level.pressSequentially('28');
  await expect(page.locator('.pcalc h2')).toHaveText('Herblore 28 → 70');
  await level.blur();
  await expect(level).toHaveValue('28');
});

test('banked XP: bank inlezen, potions uit je herbs en secondaries uit de shop', async ({
  page,
}) => {
  await page.goto('#skill-calculator');
  await page.getByLabel('Level nu').fill('40');
  await expect(page.locator('.pcalc h2')).toHaveText('Herblore 40 → 70');
  await page
    .getByLabel('Bankinhoud')
    .fill(
      [
        'Item id\tItem name\tItem quantity',
        '207\tGrimy ranarr weed\t100',
        '231\tSnape grass\t60',
        '201\tGrimy marrentill\t10',
      ].join('\n'),
    );
  await page.getByRole('button', { name: 'Bank inlezen' }).click();
  const card = page.locator('.pbank');
  await expect(card).toContainText('60× Prayer potion(3)');
  await expect(card).toContainText('Boodschappenlijst');
  await expect(card).toContainText('Vial of water');
  await expect(page.locator('.pcalc')).toContainText('uit je bank');
  expect(await seriousAxeViolations(page)).toEqual([]);

  await page.getByLabel(/Secondaries meetellen/).uncheck();
  await expect(card).not.toContainText('Prayer potion(3)');
  await expect(card).toContainText('Ranarr weed');
});
