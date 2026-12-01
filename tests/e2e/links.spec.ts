import { expect, test, type Page } from '@playwright/test';
// lz-string is CommonJS: in Node alleen als default-import bruikbaar.
import LZString from 'lz-string';

/*
 * Links (#s=…), opgeslagen gegevens en wat er gebeurt als er iets misgaat: de pagina mag nooit
 * leeg blijven, en je moet altijd verder kunnen.
 */

const SETUP_KEY = 'osrsdps.setup.v1';
const LOADOUTS_KEY = 'osrsdps.loadouts.v1';

type StoredSetup = Record<string, unknown> & { monster: { name: string; version: string } };

const link = (body: unknown) =>
  `#s=${LZString.compressToEncodedURIComponent(JSON.stringify(body))}`;

async function open(page: Page, path = '') {
  await page.goto(path);
  await expect(page.locator('.hero h2')).toBeVisible();
}

/** Opent een link als nieuwe pagina, zoals wanneer je hem in een nieuw tabblad plakt. */
async function openLink(page: Page, hash: string) {
  await page.goto('about:blank');
  await open(page, hash);
}

const monsterShown = (page: Page) => page.locator('.hero .vs b').first();

const storedSetup = (page: Page) =>
  page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key) ?? 'null')?.state?.setup as StoredSetup,
    SETUP_KEY,
  );

const crashNotice = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'De calculator kan deze instelling niet tonen' });

test('een link met ontbrekende velden opent gewoon, ook na herladen', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await open(page);
  await openLink(
    page,
    link({ v: 3, setup: { monster: { name: 'Vorkath', version: '' }, skills: {}, equipment: {} } }),
  );
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect(page).not.toHaveURL(/#s=/);
  await page.reload();
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect(crashNotice(page)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('een onbekende potion of prayer uit een link valt weg', async ({ page }) => {
  await open(page);
  const setup = await storedSetup(page);
  await openLink(
    page,
    link({
      v: 3,
      setup: {
        ...setup,
        monster: { name: 'Vorkath', version: '' },
        potion: 'divine_ranging',
        prayer: 'rigour_v2',
      },
    }),
  );
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect(page.getByRole('combobox', { name: 'Potion', exact: true })).toHaveValue('');
  await expect(page.getByRole('combobox', { name: 'Prayer', exact: true })).toHaveValue('');
  expect(await storedSetup(page)).toMatchObject({ potion: null, prayer: null });
});

test('een link zonder uitrusting wordt genegeerd', async ({ page }) => {
  await open(page);
  const setup = await storedSetup(page);
  await openLink(
    page,
    link({ v: 3, setup: { ...setup, monster: { name: 'Vorkath', version: '' }, equipment: null } }),
  );
  await expect(monsterShown(page)).toHaveText(setup.monster.name);
  await expect(crashNotice(page)).toHaveCount(0);
});

test('een kapotte opgeslagen instelling en loadouts laten de pagina niet leeg', async ({
  page,
}) => {
  await open(page);
  const setup = await storedSetup(page);
  const { monster, partySize, toa, coxChallengeMode, phase, ...player } = setup;
  await page.evaluate(
    ({ keys, broken, loadouts }) => {
      localStorage.setItem(keys.setup, JSON.stringify({ state: { setup: broken }, version: 3 }));
      localStorage.setItem(keys.loadouts, JSON.stringify({ state: { loadouts }, version: 1 }));
    },
    {
      keys: { setup: SETUP_KEY, loadouts: LOADOUTS_KEY },
      broken: {
        ...setup,
        monster: { name: 'Vorkath', version: '' },
        potion: 'divine_ranging',
        buffs: null,
        toa: undefined,
        otherLevels: undefined,
      },
      loadouts: [
        { id: 'a', name: 'Goed', setup: player },
        { id: 'b', name: 'Onbekende prayer', setup: { ...player, prayer: 'rigour_v2' } },
        { id: 'c', name: 'Zonder uitrusting', setup: { ...player, equipment: null } },
      ],
    },
  );
  await page.reload();
  await expect(monsterShown(page)).toHaveText('Vorkath');
  const loadouts = page.locator('details.loadouts');
  await expect(loadouts.locator('summary')).toContainText('(2 opgeslagen)');
  await expect(loadouts.locator('tbody th[scope=row]')).toHaveText([
    /^Huidige setup/,
    /^Goed/,
    /^Onbekende prayer/,
  ]);
});

test('een link in een tabblad waar de app al openstaat, laadt ook', async ({ page }) => {
  await open(page);
  const setup = await storedSetup(page);
  await page.evaluate(() => Object.assign(window, { zelfdePagina: true }));
  // De naam bevat ook de boost van de potion, bijv. "Ranged +13".
  const ranged = page.getByRole('spinbutton', { name: /^Ranged\b/ });

  // Zoals een link in de adresbalk van dit tabblad: alleen het #-deel verandert.
  await page.goto(
    link({
      v: 3,
      setup: {
        ...setup,
        monster: { name: 'Vorkath', version: '' },
        skills: { ...(setup.skills as object), ranged: 90 },
      },
    }),
  );
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect(ranged).toHaveValue('90');
  await expect(page).not.toHaveURL(/#s=/);

  // Zoals een klik op een link binnen dezelfde pagina.
  await page.evaluate(
    (hash) => (window.location.hash = hash),
    link({ v: 3, setup: { ...setup, monster: { name: 'Zulrah', version: 'Serpentine' } } }),
  );
  await expect(monsterShown(page)).toHaveText('Zulrah');
  await expect(page).not.toHaveURL(/#s=/);
  expect(await page.evaluate(() => 'zelfdePagina' in window)).toBe(true);

  // Wat je daarna aanpast, blijft staan na herladen (de link staat niet meer in de adresbalk).
  await ranged.fill('75');
  await page.reload();
  await expect(monsterShown(page)).toHaveText('Zulrah');
  await expect(ranged).toHaveValue('75');
});

test('na een onverwachte fout kun je opnieuw beginnen met de standaardinstelling', async ({
  page,
  context,
}) => {
  // Kapotte data voor Vorkath: het tekenen van die instelling crasht.
  await context.route('**/data/monsters.json', async (route) => {
    const response = await route.fetch();
    const monsters = (await response.json()) as { name: string; skills: unknown }[];
    for (const m of monsters) if (m.name === 'Vorkath') m.skills = null;
    await route.fulfill({ response, json: monsters });
  });
  await open(page);
  const setup = await storedSetup(page);
  const vorkath = link({ v: 3, setup: { ...setup, monster: { name: 'Vorkath', version: '' } } });
  await page.goto('about:blank');
  await page.goto(vorkath);
  await expect(crashNotice(page)).toBeVisible();

  // De kapotte instelling is bewaard, maar ook na herladen blijft de pagina niet leeg.
  await page.reload();
  await expect(crashNotice(page)).toBeVisible();

  // Een geldige link helpt ook.
  await page.goto(
    link({ v: 3, setup: { ...setup, monster: { name: 'Zulrah', version: 'Serpentine' } } }),
  );
  await expect(monsterShown(page)).toHaveText('Zulrah');
  await page.goto(vorkath);
  await expect(crashNotice(page)).toBeVisible();

  await page.getByRole('button', { name: 'Opnieuw beginnen met de standaardinstelling' }).click();
  await expect(monsterShown(page)).toHaveText(setup.monster.name);
  await expect(crashNotice(page)).toHaveCount(0);
  await expect(page).not.toHaveURL(/#s=/);
  expect((await storedSetup(page)).monster.name).toBe(setup.monster.name);
  await page.reload();
  await expect(monsterShown(page)).toHaveText(setup.monster.name);
});
