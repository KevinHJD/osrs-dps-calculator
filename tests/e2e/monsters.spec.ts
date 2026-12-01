import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';

/*
 * Monsters die meer dan eens met dezelfde naam en versie in de data staan, maar met andere stats
 * (Metzli met magic of ranged, de Outlaw als ranger, mage of warrior): elk is apart te kiezen, ook
 * na herladen en via een gekopieerde link. Met precies dezelfde stats is er niets te kiezen.
 */

const SETUP_KEY = 'osrsdps.setup.v1';
const METZLI = 'Metzli, Teokan of Ranul';
const OUTLAW = "Outlaw (Mudfoot's Big Adventure)";

async function open(page: Page, path = '') {
  await page.goto(path);
  await expect(page.locator('.hero h2')).toBeVisible();
}

const search = (page: Page) => page.getByRole('combobox', { name: 'Zoek een monster' });
const version = (page: Page) => page.getByRole('combobox', { name: 'Versie' });
const chosenVersion = (page: Page) => version(page).locator('option:checked');
/** De regel met level, HP, Defence, Magic en aanvalsstijl van het monster. */
const stats = (page: Page) => page.locator('.mhead .info');
const monsterShown = (page: Page) => page.locator('.hero .vs b').first();
const dps = (page: Page) => page.locator('.figs .primary dd');

async function chooseMonster(page: Page, name: string, note: string) {
  await search(page).fill(name);
  // Het aantal versies telt wat je kunt kiezen, niet het aantal regels in de data.
  const found = page.getByRole('listbox', { name: 'Gevonden monsters' }).getByRole('option');
  await expect(found.first()).toHaveText(`${name}${note}`);
  await search(page).press('Enter');
  await expect(monsterShown(page)).toHaveText(name);
}

const storedMonster = (page: Page) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.state?.setup?.monster,
    SETUP_KEY,
  );

/** Kopieert de tekst voor Discord en opent de link daaruit in een browser zonder opslag. */
async function openCopiedLink(page: Page, browser: Browser) {
  await page.getByRole('button', { name: 'Kopieer voor Discord' }).click();
  await expect(page.locator('.share [role=status]')).toContainText('Gekopieerd');
  const text = await page.evaluate(() => navigator.clipboard.readText());
  const link = text.split('\n').at(-1) ?? '';
  expect(link).toContain('#s=');
  const fresh = await browser.newContext();
  const other = await fresh.newPage();
  await other.goto(link);
  return { other, close: () => fresh.close() };
}

test.beforeEach(async ({ context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
});

test('Metzli met ranged is apart te kiezen, ook na herladen en via een link', async ({
  page,
  browser,
}) => {
  await open(page);
  await chooseMonster(page, METZLI, ' · 2 versies');
  // Eerst de eerste uit de data: Metzli met magic.
  await expect(version(page).locator('option')).toHaveText([
    'Standaard (magic)',
    'Standaard (ranged)',
  ]);
  await expect(chosenVersion(page)).toHaveText('Standaard (magic)');
  await expect(stats(page)).toContainText('Aanvalsstijl: magic');
  expect(await storedMonster(page)).toEqual({ name: METZLI, version: '', id: 14318 });

  await version(page).selectOption({ label: 'Standaard (ranged)' });
  await expect(stats(page)).toContainText('Aanvalsstijl: ranged');
  // Ook de uitkomst noemt de gekozen versie.
  await expect(page.locator('.hero .vs')).toContainText(`Tegen ${METZLI} (Standaard (ranged))`);
  // De waarde van de optie bevat id en versie.
  await expect(version(page)).toHaveValue('14313|');
  expect(await storedMonster(page)).toEqual({ name: METZLI, version: '', id: 14313 });

  await page.reload();
  await expect(monsterShown(page)).toHaveText(METZLI);
  await expect(chosenVersion(page)).toHaveText('Standaard (ranged)');
  await expect(stats(page)).toContainText('Aanvalsstijl: ranged');

  const { other, close } = await openCopiedLink(page, browser);
  await expect(monsterShown(other)).toHaveText(METZLI);
  await expect(chosenVersion(other)).toHaveText('Standaard (ranged)');
  await expect(stats(other)).toContainText('Aanvalsstijl: ranged');
  await close();
});

test('de Outlaw van level 8 is apart te kiezen, ook na herladen en via een link', async ({
  page,
  browser,
}) => {
  await open(page);
  await chooseMonster(page, OUTLAW, ' · 6 versies');
  await expect(version(page).locator('option')).toHaveText([
    'Before confrontation (ranged)',
    'Before confrontation (magic)',
    'Before confrontation (slash)',
    'During confrontation (ranged)',
    'During confrontation (magic)',
    'During confrontation (slash)',
  ]);
  await expect(chosenVersion(page)).toHaveText('Before confrontation (ranged)');
  await expect(stats(page)).toContainText('Level 6 · HP 9 ·');
  await expect(stats(page)).toContainText('Aanvalsstijl: ranged');
  // Zonder keuze voor de fase is de keuzelijst even breed als het zoekveld, zodat het detail
  // achter de versie in beeld blijft.
  const width = async (locator: Locator) => (await locator.boundingBox())?.width ?? 0;
  expect(Math.abs((await width(version(page))) - (await width(search(page))))).toBeLessThan(1);
  const rangerDps = await dps(page).textContent();

  await version(page).selectOption({ label: 'Before confrontation (slash)' });
  await expect(stats(page)).toContainText('Level 8 · HP 15 ·');
  await expect(stats(page)).toContainText('Aanvalsstijl: slash');
  // De rekenkern rekent met de warrior: meer HP en een andere ranged defence.
  await expect(dps(page)).not.toHaveText(rangerDps ?? '');
  const warriorDps = await dps(page).textContent();

  // Een andere versie: weer de warrior, nu van "During confrontation".
  await version(page).selectOption({ label: 'During confrontation (slash)' });
  await expect(page.locator('.mhead small')).toHaveText(' (During confrontation)');
  await expect(stats(page)).toContainText('Level 8 · HP 15 ·');
  expect(await storedMonster(page)).toEqual({
    name: OUTLAW,
    version: 'During confrontation',
    id: 16843,
  });

  await page.reload();
  await expect(chosenVersion(page)).toHaveText('During confrontation (slash)');
  await expect(stats(page)).toContainText('Level 8 · HP 15 ·');
  await expect(dps(page)).toHaveText(warriorDps ?? '');

  const { other, close } = await openCopiedLink(page, browser);
  await expect(monsterShown(other)).toHaveText(OUTLAW);
  await expect(chosenVersion(other)).toHaveText('During confrontation (slash)');
  await expect(stats(other)).toContainText('Level 8 · HP 15 ·');
  await expect(dps(other)).toHaveText(warriorDps ?? '');
  await close();
});

test('monsters met precies dezelfde stats hebben geen versiekeuze', async ({ page }) => {
  await open(page);
  // Vijf keer in de data, alleen het id en het plaatje verschillen.
  await chooseMonster(page, 'Fortress Guard', '');
  await expect(version(page)).toHaveCount(0);
  // Twee keer met hetzelfde id (1500 en 1 HP): de app rekent met de eerste.
  await chooseMonster(page, 'Jhallan', '');
  await expect(version(page)).toHaveCount(0);
  await expect(stats(page)).toContainText('HP 1.500');
});
