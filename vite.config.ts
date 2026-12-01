import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

// GitHub Pages serveert de app onder /<repository>/. De deploy-workflow geeft het
// juiste pad mee via BASE_PATH; lokaal valt het terug op de repositorynaam.
const base = process.env.BASE_PATH ?? '/osrs-dps-calculator/';

export default defineConfig({
  base,
  plugins: [react()],
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.{ts,tsx}'],
    environment: 'node',
    setupFiles: ['tests/setup/register-data.ts'],
  },
});
