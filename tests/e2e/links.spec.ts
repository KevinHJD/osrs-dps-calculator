import { AxeBuilder } from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
// lz-string is CommonJS: in Node alleen als default-import bruikbaar.
import LZString from 'lz-string';

/*
 * Links (#s=…), opgeslagen gegevens, meer tabbladen en wat er gebeurt als er iets misgaat: de
 * pagina mag nooit leeg blijven, en je moet altijd verder kunnen. Plus de opbouw van de pagina.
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

/** Wat de app onder `key` in localStorage heeft bewaard (de state van de store). */
const stored = (page: Page, key: string) =>
  page.evaluate((k) => JSON.parse(localStorage.getItem(k) ?? 'null')?.state, key);

const storedSetup = async (page: Page) =>
  ((await stored(page, SETUP_KEY)) as { setup: StoredSetup }).setup;

const crashNotice = (page: Page) =>
  page.getByRole('alert').filter({ hasText: 'De calculator kan deze instelling niet tonen' });

async function saveLoadout(page: Page, name: string) {
  const card = page.locator('details.loadouts');
  if (!(await card.evaluate((details: HTMLDetailsElement) => details.open))) {
    await card.locator('summary').click();
  }
  await card.getByLabel('Naam van de loadout').fill(name);
  await card.getByRole('button', { name: 'Huidige setup opslaan' }).click();
}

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

test('een link opent de calculator ook vanuit het tabblad Trainingsplanner', async ({ page }) => {
  await open(page);
  const setup = await storedSetup(page);
  const title = page.getByRole('heading', { level: 1 });
  await page.getByRole('link', { name: 'Trainingsplanner' }).click();
  await expect(title).toHaveText('OSRS trainingsplanner');

  await page.evaluate(
    (hash) => (window.location.hash = hash),
    link({ v: 3, setup: { ...setup, monster: { name: 'Vorkath', version: '' } } }),
  );
  await expect(title).toHaveText('OSRS DPS-calculator');
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect(page).not.toHaveURL(/#s=/);
});

test('twee tabbladen delen loadouts, bank en inventaris, maar niet de instelling', async ({
  context,
}) => {
  const a = await context.newPage();
  const b = await context.newPage();
  await open(a);
  await open(b);
  const start = await monsterShown(b).textContent();

  // Een loadout uit A staat meteen ook in B, en een loadout uit B overschrijft hem niet.
  await saveLoadout(a, 'Zulrah ranged');
  await expect(b.locator('details.loadouts summary')).toContainText('(1 opgeslagen)');
  await saveLoadout(b, 'Vorkath');
  await expect(a.locator('details.loadouts summary')).toContainText('(2 opgeslagen)');
  expect(
    ((await stored(a, LOADOUTS_KEY)) as { loadouts: { name: string }[] }).loadouts.map(
      (l) => l.name,
    ),
  ).toEqual(['Zulrah ranged', 'Vorkath']);

  // Een bank die je in A importeert, gebruikt B meteen; een wijziging in B bewaart hem.
  const bankA = a.locator('details.bank');
  await bankA.locator('summary').click();
  await a
    .locator('#bank-text')
    .fill('9185\tRune crossbow\t1\n9242\tRuby bolts (e)\t1500\n4151\tAbyssal whip\t1');
  await bankA.getByRole('button', { name: 'Importeren', exact: true }).click();
  await expect(bankA.locator('summary')).toContainText('(3 uitrustingsitems)');
  const bankB = b.locator('details.bank');
  await expect(bankB.locator('summary')).toContainText('(3 uitrustingsitems)');
  // De kaart klapt niet vanzelf open of dicht (alleen bij het laden van de pagina): in B was de
  // bank toen nog leeg, dus de kaart is dicht. Open hem zoals een gebruiker dat doet.
  if (!(await bankB.evaluate((details: HTMLDetailsElement) => details.open))) {
    await bankB.locator('summary').click();
  }
  await bankB.getByRole('button', { name: 'Zelf afvinken' }).click();
  await expect(bankA.getByRole('button', { name: 'Zelf afvinken' })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  expect(await stored(a, 'osrsdps.bank.v1')).toMatchObject({
    mode: 'manual',
    itemIds: [9185, 9242, 4151],
  });

  // Een item in de inventaris van A ligt ook in die van B.
  await a.getByText('Inventaris (zoals in het spel)').click();
  await a.getByLabel('Item zoeken en in je inventaris zetten').fill('Abyssal whip');
  await a.locator('.invresults button', { hasText: /^Abyssal whip$/ }).click();
  await b.getByText('Inventaris (zoals in het spel)').click();
  await expect(b.getByRole('button', { name: 'Abyssal whip aantrekken' })).toBeVisible();

  // Een ander monster in A verandert B niet: elk tabblad houdt zijn eigen instelling. De loadout
  // daarna laat zien dat B alles van A al heeft binnengekregen.
  const search = a.getByRole('combobox', { name: 'Zoek een monster' });
  await search.fill('Vorkath');
  await search.press('Enter');
  await expect(monsterShown(a)).toHaveText('Vorkath');
  await saveLoadout(a, 'Na het monster');
  await expect(b.locator('details.loadouts summary')).toContainText('(3 opgeslagen)');
  await expect(monsterShown(b)).toHaveText(start ?? '');
});

test('start de berekening op de achtergrond niet, dan melden de kaarten dat', async ({
  page,
  context,
}) => {
  let requests = 0;
  await context.route(/\/assets\/ranking\.worker-[^/]*\.js$/, (route) => {
    requests++;
    return route.fulfill({ status: 404, contentType: 'text/plain', body: 'Niet gevonden' });
  });
  await open(page);
  const failed = 'kon niet worden berekend: de berekening op de achtergrond kon niet starten';
  await expect(page.locator('.rank')).toContainText(failed);
  await expect(page.locator('.upg')).toContainText(failed);
  await expect(page.getByText('Bezig met rekenen…')).toHaveCount(0);

  // Na een wijziging probeert de app het opnieuw, met een nieuwe worker.
  const before = requests;
  const search = page.getByRole('combobox', { name: 'Zoek een monster' });
  await search.fill('Vorkath');
  await search.press('Enter');
  await expect(monsterShown(page)).toHaveText('Vorkath');
  await expect.poll(() => requests).toBeGreaterThan(before);
  await expect(page.locator('.rank')).toContainText(failed);
  await expect(page.getByText('Bezig met rekenen…')).toHaveCount(0);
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

test('de pagina heeft één footer, op het hoogste niveau', async ({ page }) => {
  await open(page);
  await expect(page.locator('footer')).toHaveCount(1);
  await expect(page.getByRole('contentinfo')).toHaveCount(1);
  const results = await new AxeBuilder({ page })
    .withRules(['landmark-contentinfo-is-top-level', 'landmark-no-duplicate-contentinfo'])
    .analyze();
  expect(results.violations.map((violation) => violation.id)).toEqual([]);
});
