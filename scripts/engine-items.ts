/**
 * npm run engine-items
 *
 * Schrijft src/engine/engineItems.generated.ts: de items (geen wapens) die de rekenkern van de wiki
 * bij naam controleert, ook aan een stukje van de naam (zoals Virtus). Opnieuw draaien na
 * `npm run vendor-engine`; een test bewaakt dat de lijst bij de overgenomen code past.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { engineItemNames } from './lib/engineItems';

const equipment = JSON.parse(readFileSync('public/data/equipment.json', 'utf8')) as {
  name: string;
  slot: string;
}[];
const names = engineItemNames(equipment);
writeFileSync(
  'src/engine/engineItems.generated.ts',
  `// Gegenereerd met \`npm run engine-items\`; niet met de hand wijzigen.
/**
 * Items (geen wapens) die de rekenkern van de wiki bij naam controleert, ook aan een stukje van de
 * naam (effect naast de bonussen).
 */
export const ENGINE_ITEM_NAMES: readonly string[] = ${JSON.stringify(names, null, 2)};
`,
);
console.log(`${names.length} items met een eigen effect vastgelegd`);
