import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';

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
} as const;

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
