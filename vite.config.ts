import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// GitHub Pages serveert de app onder /<repository>/. De deploy-workflow geeft het
// juiste pad mee via BASE_PATH; lokaal valt het terug op de repositorynaam.
const base = process.env.BASE_PATH ?? '/osrs-dps-calculator/';

export default defineConfig({
  base,
  // De overgenomen rekenkern leest process.env.NEXT_PUBLIC_HIT_DIST_SANITY_CHECK. In de build
  // vervangt Vite process.env al door {}, in de dev-server niet: daar bestaat `process` niet en
  // crasht elke berekening. Zo krijgt ook de dev-server (pagina en worker) een lege process.env.
  // Vitest slaat deze define over; de tests lezen gewoon de process.env van Node.
  define: { 'process.env': '{}' },
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    // De golden tests rekenen alle wapens en upgrades door; op een drukke machine duurt dat
    // langer dan de standaard 5 seconden.
    testTimeout: 20_000,
    environment: 'node',
    setupFiles: ['tests/setup/register-data.ts'],
  },
});
