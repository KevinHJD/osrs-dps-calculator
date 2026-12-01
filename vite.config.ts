import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// GitHub Pages serveert de app onder /<repository>/. De deploy-workflow geeft het
// juiste pad mee via BASE_PATH; lokaal valt het terug op de repositorynaam.
const base = process.env.BASE_PATH ?? '/osrs-dps-calculator/';

export default defineConfig({
  base,
  plugins: [react()],
  // De overgenomen rekenkern van de wiki leest process.env (een Next.js-instelling). In de build
  // vervangt Vite dat al; zonder deze regel crasht de calculator in de ontwikkelserver.
  define: { 'process.env.NEXT_PUBLIC_HIT_DIST_SANITY_CHECK': 'undefined' },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    // De golden tests rekenen alle wapens en upgrades door; op een drukke machine duurt dat
    // langer dan de standaard 5 seconden.
    testTimeout: 20_000,
    environment: 'node',
    setupFiles: ['tests/setup/register-data.ts'],
  },
});
