import { defineConfig, devices } from '@playwright/test';

/*
 * Browsertests van de gebouwde app (npm run build, daarna npm run e2e). In CI installeert de
 * workflow Chromium; lokaal kan PW_CHROMIUM naar een eigen Chromium wijzen.
 */
const PORT = 4173;
const executablePath = process.env.PW_CHROMIUM;

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: {
    baseURL: `http://localhost:${PORT}/osrs-dps-calculator/`,
    trace: 'off',
    ...(executablePath ? { launchOptions: { executablePath } } : {}),
  },
  webServer: {
    command: `npm run preview -- --port ${PORT} --strictPort`,
    url: `http://localhost:${PORT}/osrs-dps-calculator/`,
    reuseExistingServer: !process.env.CI,
  },
  projects: [
    {
      name: 'desktop',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1366, height: 900 } },
    },
    { name: 'telefoon', use: { ...devices['Pixel 7'] } },
    // Smalle telefoon (360 px breed), waar eerder de tabel Equipment Stats buiten beeld liep. Hier
    // alleen de tests waarbij de breedte uitmaakt (opmaak, meelopende balk, toegankelijkheid); de
    // rest draait al op desktop en telefoon, en zo blijven de browsertests in CI vlot.
    {
      name: 'smalle telefoon',
      use: { ...devices['Pixel 7'], viewport: { width: 360, height: 780 } },
      grep: /startinstelling|horizontaal scrollen|uitkomstbalk|toegankelijkheid|320 px/,
    },
  ],
});
