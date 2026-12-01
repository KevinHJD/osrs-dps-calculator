import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import type { WorkerRequest, WorkerResponse } from '../../src/workers/ranking.worker';

/*
 * Browsertests voor de uitkomst en de kaarten eromheen. Elke test zet zijn eigen instelling en
 * bank klaar in localStorage (een nieuwe browsercontext per test begint leeg).
 */

/** Item-id's uit de game (zoals in public/data/equipment.json). */
const ID = {
  runeCrossbow: 9185,
  rubyBoltsE: 9242,
  runiteBolts: 9144,
  magicShortbow: 861,
  abyssalWhip: 4151,
  slayersStaff: 4170,
  obligator: 34715,
  toxicBlowpipe: 12926,
  adamantDart: 810,
  dragonDart: 11230,
  redSalamander: 10147,
  tarrominTar: 10144,
} as const;

/** Haken in de Web Workers van de app, zodat een test antwoorden kan aanpassen of tegenhouden. */
interface WorkerHooks {
  /** Past een antwoord aan voordat de app het krijgt. */
  edit: ((request: WorkerRequest, response: WorkerResponse) => void) | null;
  /** Soorten opdrachten waarvan de antwoorden wachten tot release(). */
  hold: Set<string>;
  /** Geeft de vastgehouden antwoorden alsnog door. */
  release: () => void;
  /** Aantal antwoorden dat de app heeft gekregen. */
  delivered: number;
}

declare global {
  interface Window {
    __workers: WorkerHooks;
  }
}

async function hookWorkers(page: Page) {
  await page.addInitScript(() => {
    const held: { worker: Worker; data: WorkerResponse }[] = [];
    const seen = new WeakSet<object>();
    const hooks: WorkerHooks = {
      edit: null,
      hold: new Set(),
      delivered: 0,
      release: () => {
        for (const { worker, data } of held.splice(0)) {
          worker.dispatchEvent(new MessageEvent('message', { data }));
        }
      },
    };
    window.__workers = hooks;
    const Original = window.Worker;
    window.Worker = class extends Original {
      private readonly requests = new Map<number, WorkerRequest>();

      constructor(url: string | URL, options?: WorkerOptions) {
        super(url, options);
        // Deze luisteraar komt vóór de onmessage van de app, dus kan hij een antwoord tegenhouden.
        this.addEventListener('message', (event: MessageEvent<WorkerResponse>) => {
          const response = event.data;
          const request = this.requests.get(response.id);
          if (seen.has(response) || !request) {
            hooks.delivered++;
            return;
          }
          seen.add(response);
          hooks.edit?.(request, response);
          if (hooks.hold.has(request.kind)) {
            event.stopImmediatePropagation();
            held.push({ worker: this, data: response });
          } else {
            hooks.delivered++;
          }
        });
      }

      postMessage(message: WorkerRequest) {
        this.requests.set(message.id, message);
        super.postMessage(message);
      }
    };
  });
}

/** Wacht tot de app `count` antwoorden van de workers heeft gekregen en die heeft getekend. */
async function waitForDelivered(page: Page, count: number) {
  await page.waitForFunction((n) => window.__workers.delivered >= n, count);
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
  );
}

interface Patch {
  [key: string]: unknown;
  /** Per slot een item-id, of null om het slot leeg te maken. */
  equipment?: Record<string, number | null>;
  skills?: Record<string, number>;
}

/**
 * Opent de app met een aangepaste instelling en eventueel een bank: eerst de standaardinstelling
 * laten opslaan, die in localStorage aanpassen en de pagina opnieuw laden.
 */
async function openWith(
  page: Page,
  patch: Patch = {},
  bank?: { itemIds: number[]; mode?: 'runelite' | 'manual' },
) {
  await page.goto('');
  await expect(page.locator('.hero h2')).toBeVisible();
  await page.evaluate(
    ({ patch, bank }) => {
      const stored = JSON.parse(localStorage.getItem('osrsdps.setup.v1') ?? '{}') as {
        state: { setup: Record<string, unknown> };
      };
      const setup = stored.state.setup;
      // Een slot met null maken we leeg (de app laat lege slots weg).
      const equipment = Object.fromEntries(
        Object.entries({
          ...(setup.equipment as Record<string, number>),
          ...patch.equipment,
        }).filter(([, id]) => id !== null),
      );
      stored.state.setup = {
        ...setup,
        ...patch,
        equipment,
        skills: { ...(setup.skills as Record<string, number>), ...patch.skills },
      };
      localStorage.setItem('osrsdps.setup.v1', JSON.stringify(stored));
      if (bank) {
        localStorage.setItem(
          'osrsdps.bank.v1',
          JSON.stringify({
            state: { mode: bank.mode ?? 'runelite', itemIds: bank.itemIds, updatedAt: null },
            version: 1,
          }),
        );
      }
    },
    { patch, bank },
  );
  await page.reload();
  await expect(page.locator('.hero h2')).toBeVisible();
}

const notes = (page: Page) => page.locator('.hero .notes');

async function pickWeapon(page: Page, name: string) {
  await page.locator('.worn button.slot-weapon').click();
  const search = page.getByRole('searchbox', { name: 'Zoek een item voor Wapen' });
  await search.fill(name);
  await search.press('Enter');
  await expect(page.locator('.hero h2')).toHaveText(new RegExp(`^${name}`));
}

const bankIds = (page: Page) =>
  page.evaluate(
    () =>
      (
        JSON.parse(localStorage.getItem('osrsdps.bank.v1') ?? '{}') as {
          state: { itemIds: number[] };
        }
      ).state.itemIds,
  );

test.describe('uitkomst', () => {
  test('noemt de echte reden van 0 schade in plaats van "immuun"', async ({ page }) => {
    // Een bow met bolts in het ammo-slot.
    await openWith(page, { equipment: { weapon: ID.magicShortbow } });
    await expect(notes(page)).toContainText('Deze ammo past niet bij je wapen');
    await expect(notes(page)).not.toContainText('immuun');

    // Een crossbow zonder ammo.
    await openWith(page, { equipment: { weapon: ID.runeCrossbow, ammo: null } });
    await expect(notes(page)).toContainText('Je wapen heeft ammo nodig');
    await expect(notes(page)).not.toContainText('immuun');

    // Autocast zonder spell.
    await openWith(page, {
      equipment: { weapon: ID.slayersStaff, ammo: null },
      styleName: 'Spell',
      stance: 'Autocast',
      spellName: null,
    });
    await expect(page.locator('.figs .primary dd')).toHaveText('0,000');
    await expect(notes(page)).toContainText('Kies eerst een spell');
    await expect(notes(page)).not.toContainText('immuun');

    // Echt immuun: melee tegen een vliegend monster.
    await openWith(page, {
      monster: { name: 'Aviansie', version: 'Level 131' },
      equipment: { weapon: ID.abyssalWhip },
      styleName: 'Lash',
      stance: 'Controlled',
    });
    await expect(notes(page)).toContainText('Dit monster is immuun voor deze aanval');
  });

  test('XP per uur telt alle skills, overal hetzelfde getal', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('');
    await page
      .getByRole('group', { name: 'Aanvalsstijl' })
      .getByRole('button', { name: 'Longrange' })
      .click();
    await expect(page.locator('.hero .vs')).toContainText('stijl Longrange');
    const box = page.locator('.figs > div', { hasText: 'Ranged- en Defence-XP per uur' });
    await expect(box).toBeVisible();
    const xp = (await box.locator('dd').textContent()) ?? '';
    expect(xp).toMatch(/^\d{1,3}(\.\d{3})+$/);

    await page.getByRole('button', { name: 'Kopieer voor Discord' }).click();
    await expect(page.locator('.share [role=status]')).toContainText('Gekopieerd');
    expect(await page.evaluate(() => navigator.clipboard.readText())).toContain(`${xp} XP/uur`);
    await expect(page.locator('.mini')).toContainText(`XP/u ${xp}`);
  });

  test('toont stijlnamen zoals in de game', async ({ page }) => {
    await openWith(
      page,
      {
        equipment: { weapon: ID.obligator, ammo: null },
        styleName: 'Thrust-Agg',
        stance: 'Aggressive',
      },
      { itemIds: [ID.obligator] },
    );
    await expect(page.locator('.hero .vs')).toContainText('stijl Thrust (Aggressive)');

    // In de ranglijst (melee, alleen wat je hebt) ook geen interne namen als "Thrust-Agg".
    const rank = page.locator('section.rank');
    await rank.getByLabel('Alleen wat ik heb (Mijn bank)').check();
    const row = rank.locator('ol li button.row', { hasText: 'Obligator' });
    await expect(row).toBeVisible({ timeout: 20_000 });
    await expect(row.locator('.nm small')).toHaveText(
      /^stijl (Thrust \((Accurate|Aggressive)\)|Smash)$/,
    );
  });
});

test.describe('Mijn bank en loadouts', () => {
  test('leegmaken en de laatste loadout verwijderen klappen de kaarten niet dicht', async ({
    page,
  }) => {
    await openWith(page, {}, { itemIds: [ID.runeCrossbow] });
    const bank = page.locator('details.bank');
    await expect(bank).toHaveAttribute('open', '');
    page.once('dialog', (dialog) => void dialog.accept());
    await page.getByRole('button', { name: 'Bank leegmaken' }).click();
    await expect(bank.locator('.banklist')).toContainText('Je bank is nog leeg.');
    await expect(bank).toHaveAttribute('open', '');

    const loadouts = page.locator('details.loadouts');
    await loadouts.locator('summary').click();
    await page.getByRole('searchbox', { name: 'Naam van de loadout' }).fill('Test');
    await page.getByRole('button', { name: 'Huidige setup opslaan' }).click();
    await loadouts.getByRole('button', { name: 'Verwijderen' }).click();
    await expect(loadouts.locator('summary')).toContainText('(0 opgeslagen)');
    await expect(loadouts).toHaveAttribute('open', '');
  });

  test('een import zonder herkende items laat de bank staan', async ({ page }) => {
    await openWith(page, {}, { itemIds: [ID.runeCrossbow, ID.abyssalWhip] });
    const bank = page.locator('details.bank');
    await page
      .locator('#bank-text')
      .fill('https://oldschool.runescape.wiki/w/Vorkath\nper ongeluk');
    await expect(page.getByRole('radio', { name: 'Bank vervangen' })).toBeChecked();
    await page.getByRole('button', { name: 'Importeren', exact: true }).click();
    await expect(bank.getByRole('status')).toContainText(
      'Niets herkend; je bank is niet gewijzigd.',
    );
    await expect(bank).toHaveAttribute('open', '');
    expect(await bankIds(page)).toEqual([ID.runeCrossbow, ID.abyssalWhip]);
  });

  test('inlezen uit een bestand geeft ook bij "Zelf afvinken" een melding', async ({ page }) => {
    await openWith(page, {}, { itemIds: [ID.runeCrossbow], mode: 'manual' });
    const bank = page.locator('details.bank');
    const input = bank.locator('input[type=file]');
    await input.setInputFiles({
      name: 'bank.json',
      mimeType: 'application/json',
      buffer: Buffer.from('{"versie": 2, "itemIds": "x"}'),
    });
    await expect(bank.locator('.info.bad')).toContainText('geen export van "Mijn bank"');
    expect(await bankIds(page)).toEqual([ID.runeCrossbow]);

    await input.setInputFiles({
      name: 'bank.json',
      mimeType: 'application/json',
      buffer: Buffer.from(
        JSON.stringify({ versie: 1, datum: '2026-12-01', itemIds: [ID.abyssalWhip] }),
      ),
    });
    await expect(bank.getByRole('status')).toContainText('1 uitrustingsitems herkend');
    expect(await bankIds(page)).toEqual([ID.abyssalWhip]);
  });

  test('exporteren geeft het bestand vrij pas nadat de download is begonnen', async ({ page }) => {
    await page.addInitScript(() => {
      const revoked: string[] = [];
      (window as unknown as { revoked: string[] }).revoked = revoked;
      const revoke = URL.revokeObjectURL.bind(URL);
      URL.revokeObjectURL = (url: string) => {
        revoked.push(url);
        revoke(url);
      };
    });
    await openWith(page, {}, { itemIds: [ID.runeCrossbow] });
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Exporteren (JSON)' }).click(),
    ]);
    expect(download.suggestedFilename()).toBe('mijn-bank.json');
    expect(await page.evaluate(() => (window as unknown as { revoked: string[] }).revoked)).toEqual(
      [],
    );
    const file = JSON.parse(await readFile(await download.path(), 'utf8')) as { itemIds: number[] };
    expect(file.itemIds).toEqual([ID.runeCrossbow]);
  });
});

test.describe('inventaris', () => {
  test('"Beste items erin" houdt wat je intussen aantrekt', async ({ page }) => {
    await hookWorkers(page);
    await page.goto('');
    await page.evaluate(() => window.__workers.hold.add('upgrades'));
    await page.getByText('Inventaris (zoals in het spel)').click();
    await page.getByLabel('Item zoeken en in je inventaris zetten').fill('Abyssal whip');
    await page.locator('.invresults button', { hasText: /^Abyssal whip$/ }).click();

    const fill = page.locator('.invpanel .pre button').first();
    await fill.click();
    await expect(fill).toHaveText('Bezig…');
    // Terwijl de worker rekent: de whip aantrekken; de crossbow komt in zijn vakje.
    await page.getByRole('button', { name: 'Abyssal whip aantrekken' }).click();
    await expect(page.locator('.hero h2')).toHaveText('Abyssal whip');

    await page.evaluate(() => {
      window.__workers.hold.clear();
      window.__workers.release();
    });
    await expect(fill).toHaveText('Beste items erin');
    await expect(page.locator('.invpanel [role=status]')).toContainText('in je inventaris gezet');
    const inventory = page.locator('.inv');
    await expect(
      inventory.getByRole('button', { name: /^Rune crossbow.* aantrekken$/ }),
    ).toHaveCount(1);
    await expect(inventory.getByRole('button', { name: 'Abyssal whip aantrekken' })).toHaveCount(0);
  });

  test('"Beste items erin" meldt een fout van de worker', async ({ page }) => {
    await hookWorkers(page);
    await page.goto('');
    await page.evaluate(() => {
      window.__workers.edit = (request, response) => {
        if (request.kind !== 'upgrades') return;
        delete response.upgrades;
        response.error = 'testfout';
      };
    });
    await page.getByText('Inventaris (zoals in het spel)').click();
    await page.getByRole('button', { name: 'Beste items erin' }).click();
    await expect(page.locator('.invpanel [role=status]')).toHaveText(
      'De beste items konden niet worden gezocht: testfout',
    );
  });
});

test.describe('beste setup uit mijn bank', () => {
  const whipInDeflect: Patch = {
    monster: { name: 'Abyssal demon', version: 'Standard' },
    equipment: { weapon: ID.abyssalWhip },
    styleName: 'Deflect',
    stance: 'Defensive',
    potion: null,
    prayer: null,
  };

  test('een betere aanvalsstijl is ook een voorstel', async ({ page }) => {
    await openWith(page, whipInDeflect, { itemIds: [ID.abyssalWhip] });
    const optim = page.locator('.optim');
    await optim.getByRole('button', { name: 'Uit mijn bank' }).click();
    await expect(optim.locator('.proposal')).toContainText('Aanvalsstijl: Deflect →', {
      timeout: 20_000,
    });
    await optim.getByRole('button', { name: 'Overnemen' }).click();
    await expect(page.locator('.hero h2')).toHaveText('Abyssal whip');
    await expect(page.locator('.hero .vs')).not.toContainText('Deflect');
  });

  test('een betere dart in de blowpipe is ook een voorstel', async ({ page }) => {
    // Ranged 75 voor de blowpipe; anders doet hij in de optimizer niet mee.
    await openWith(
      page,
      {
        equipment: { weapon: ID.toxicBlowpipe, ammo: null },
        dartId: ID.adamantDart,
        skills: { ranged: 99 },
      },
      { itemIds: [ID.toxicBlowpipe, ID.dragonDart] },
    );
    const optim = page.locator('.optim');
    await optim.getByRole('button', { name: 'Uit mijn bank' }).click();
    await expect(optim.locator('.proposal')).toContainText('Dart: Adamant dart → Dragon dart', {
      timeout: 20_000,
    });
    await optim.getByRole('button', { name: 'Overnemen' }).click();
    await expect(page.getByLabel('Dart in de blowpipe')).toHaveValue(String(ID.dragonDart));
  });

  test('het voorstel verdwijnt als je setup of monster verandert', async ({ page }) => {
    await hookWorkers(page);
    await openWith(page, whipInDeflect, { itemIds: [ID.abyssalWhip] });
    const optim = page.locator('.optim');
    const search = page.getByRole('combobox', { name: 'Zoek een monster' });

    await optim.getByRole('button', { name: 'Uit mijn bank' }).click();
    await expect(optim.locator('.proposal')).toBeVisible({ timeout: 20_000 });
    await search.fill('Vorkath');
    await search.press('Enter');
    await expect(page.locator('.hero .vs b').first()).toHaveText('Vorkath');
    await expect(optim.locator('.proposal')).toHaveCount(0);

    // Ook als het monster verandert terwijl er nog wordt gezocht.
    await page.evaluate(() => window.__workers.hold.add('optimize'));
    await optim.getByRole('button', { name: 'Uit mijn bank' }).click();
    await search.fill('Abyssal demon');
    await search.press('Enter');
    await expect(page.locator('.hero .vs b').first()).toHaveText('Abyssal demon');
    const delivered = await page.evaluate(() => window.__workers.delivered);
    await page.evaluate(() => {
      window.__workers.hold.clear();
      window.__workers.release();
    });
    await waitForDelivered(page, delivered + 1);
    await expect(optim.locator('.proposal')).toHaveCount(0);
  });

  test('zegt het als je bank geen wapen voor de vechtstijl heeft', async ({ page }) => {
    await hookWorkers(page);
    await openWith(page, {}, { itemIds: [ID.runeCrossbow] });
    // De rekenkern meldt dit met noWeaponForStyle; hier zetten we dat zelf in het antwoord.
    await page.evaluate(() => {
      window.__workers.edit = (request, response) => {
        if (request.kind === 'optimize' && response.optimized) {
          response.optimized.noWeaponForStyle = true;
        }
      };
    });
    const optim = page.locator('.optim');
    await optim.getByLabel('Vechtstijl').selectOption('melee');
    await optim.getByRole('button', { name: 'Uit mijn bank' }).click();
    await expect(optim.locator('.proposal')).toContainText(
      'Je bank heeft geen wapen voor deze vechtstijl.',
      { timeout: 20_000 },
    );
    await expect(optim.locator('.proposal')).not.toContainText('al de beste');
  });
});

test.describe('ranglijst', () => {
  test('een oude tabkeuze komt niet terug bij een ander wapen', async ({ page }) => {
    await page.goto('');
    const tabs = page.locator('section.rank .tabs');
    await expect(tabs.getByRole('button', { name: 'Ranged' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await tabs.getByRole('button', { name: 'Melee' }).click();
    await pickWeapon(page, 'Ghrazi rapier');
    await pickWeapon(page, 'Rune crossbow');
    await expect(tabs.getByRole('button', { name: 'Ranged' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
  });

  test('zegt welk item niet in je bank zit', async ({ page }) => {
    await hookWorkers(page);
    await openWith(page, {}, { itemIds: [ID.runeCrossbow] });
    // Zonder ammo in je bank rekent de ranglijst met je huidige ammo (Ruby bolts (e)).
    await page.evaluate(
      ({ crossbow, ammo }) => {
        window.__workers.edit = (request, response) => {
          if (request.kind !== 'rank') return;
          for (const row of response.rows ?? []) {
            if (row.weaponId === crossbow && row.ammoId === null) row.ammoId = ammo;
          }
        };
      },
      { crossbow: ID.runeCrossbow, ammo: ID.rubyBoltsE },
    );
    const rank = page.locator('section.rank');
    await rank.getByLabel('Alleen wat ik heb (Mijn bank)').check();
    const row = rank.locator('ol li button.row', { hasText: 'Rune crossbow' }).first();
    await expect(row.locator('.nm')).toContainText('niet in je bank: Ruby bolts (e)', {
      timeout: 20_000,
    });
    await expect(row.locator('.nm')).not.toContainText('zelf te maken');

    // Met "… of zelf kan maken" telt ammo die je kunt maken, met het recept erbij.
    await rank.getByLabel('… of zelf kan maken').check();
    await expect(row.locator('.nm')).toContainText(/zelf te maken: \d+ Magic/, { timeout: 20_000 });
    await expect(row.locator('.nm')).not.toContainText('niet in je bank');
  });

  test('magic zonder gekozen spell: gewone staves met de standaard-spell', async ({ page }) => {
    await page.goto('');
    const rank = page.locator('section.rank');
    await rank.locator('.tabs').getByRole('button', { name: 'Magic' }).click();
    await expect(rank).toContainText('sterkste standaard-spell per element');
    await expect(rank).not.toContainText('Alleen staves met een ingebouwde spell');
    // Magic 99 tegen de Gemstone Crab (geen zwakte): de surges zijn even sterk, dus wind.
    await expect(
      rank.locator('ol li .nm small', { hasText: 'Wind Surge (autocast)' }).first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test('markeert je wapen ook als je niet de beste stijl gebruikt', async ({ page }) => {
    await openWith(
      page,
      { equipment: { weapon: ID.abyssalWhip }, styleName: 'Deflect', stance: 'Defensive' },
      { itemIds: [ID.abyssalWhip] },
    );
    const rank = page.locator('section.rank');
    await rank.getByLabel('Alleen wat ik heb (Mijn bank)').check();
    const row = rank.locator('ol li button.row', { hasText: 'Abyssal whip' });
    await expect(row).toBeVisible({ timeout: 20_000 });
    // De ranglijst rekent met de beste stijl van de whip, niet met Deflect.
    await expect(row.locator('.nm small')).not.toContainText('Deflect');
    await expect(row).toHaveAttribute('aria-pressed', 'true');
  });

  test('noemt de tar van een salamander, ook bij melee', async ({ page }) => {
    await hookWorkers(page);
    await openWith(
      page,
      {
        equipment: { weapon: ID.redSalamander, ammo: ID.tarrominTar },
        styleName: 'Scorch',
        stance: 'Aggressive',
      },
      { itemIds: [ID.redSalamander, ID.tarrominTar] },
    );
    // Zoals de rekenkern na de reparatie aan de ranglijst: de regel krijgt de tar mee.
    await page.evaluate(
      ({ salamander, tar }) => {
        window.__workers.edit = (request, response) => {
          if (request.kind !== 'rank') return;
          for (const row of response.rows ?? []) {
            if (row.weaponId === salamander && row.ammoId === null) row.ammoId = tar;
          }
        };
      },
      { salamander: ID.redSalamander, tar: ID.tarrominTar },
    );
    const rank = page.locator('section.rank');
    await expect(rank.locator('.tabs').getByRole('button', { name: 'Melee' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await rank.getByLabel('Alleen wat ik heb (Mijn bank)').check();
    const row = rank.locator('ol li button.row', { hasText: 'Red salamander' });
    await expect(row.locator('.nm small')).toHaveText('stijl Scorch · Tarromin tar', {
      timeout: 20_000,
    });
    await expect(row).toHaveAttribute('aria-pressed', 'true');
  });
});

test.describe('verdeling van de kill-tijd', () => {
  const corp = {
    monster: { name: 'Corporeal Beast', version: '' },
    equipment: { ammo: ID.runiteBolts },
  };

  test('verzint geen tijden voorbij de grens van de rekenkern', async ({ page }) => {
    await openWith(page, corp);
    const summary = page.locator('.ttk-sum');
    await expect(summary).toContainText('Verder dan 49:58 (1.000 aanvallen)', { timeout: 20_000 });
    await expect(summary).toContainText('vrijwel geen kill klaar');
    await expect(summary).not.toContainText('De helft');
    await expect(page.getByRole('slider', { name: /Kans dat het monster dood is/ })).toHaveCount(0);
  });

  test('toont alleen de delen die binnen de grens vallen', async ({ page }) => {
    await openWith(page, { ...corp, skills: { ranged: 85 } });
    const summary = page.locator('.ttk-sum');
    await expect(summary).toContainText(/tot dan is \d+,\d{2}% van je kills klaar/, {
      timeout: 20_000,
    });
    await expect(summary).toContainText('De helft van je kills duurt hooguit');
    await expect(summary).not.toContainText('9 van de 10');
    const chart = page.getByRole('slider', { name: /Kans dat het monster dood is/ });
    await expect(chart.locator('text.label')).toHaveText([/^50% binnen /]);
    await page.locator('.ttk-table summary').click();
    await expect(page.locator('.ttk-table tbody th')).toHaveText(['10%', '25%', '50%']);
  });
});
