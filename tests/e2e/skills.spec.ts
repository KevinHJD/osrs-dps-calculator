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

  await page.getByRole('button', { name: /^Agility, level \d+$/ }).click();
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
