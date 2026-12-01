import { readFileSync } from 'node:fs';
import { registerData } from '../../src/engine/wiki/shims/data';

/* Laadt de data uit public/data voor de rekenkern, zoals de app dat bij het opstarten doet. */
const read = (file: string): never =>
  JSON.parse(readFileSync(new URL(`../../public/data/${file}`, import.meta.url), 'utf8')) as never;

registerData({
  equipment: read('equipment.json'),
  monsters: read('monsters.json'),
  spells: read('spells.json'),
});
