import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** Alle tekst tussen aanhalingstekens in de broncode van de wiki-rekenkern. */
export function engineLiterals(dir = 'src/engine/wiki/lib'): Set<string> {
  const literals = new Set<string>();
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      for (const literal of engineLiterals(path)) literals.add(literal);
      continue;
    }
    if (!name.endsWith('.ts')) continue;
    const source = readFileSync(path, 'utf8');
    for (const match of source.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
      literals.add((match[1] ?? match[2] ?? '').replace(/\\(.)/g, '$1'));
    }
  }
  return literals;
}

/**
 * Namen van items (geen wapens) die de rekenkern bij naam controleert: die hebben een effect
 * naast hun bonussen (void, slayer helmet, salve amulet …), dus het upgrade-advies rekent ze
 * altijd volledig door.
 */
export function engineItemNames(equipment: readonly { name: string; slot: string }[]): string[] {
  const literals = engineLiterals();
  return [
    ...new Set(
      equipment
        .filter((item) => item.slot !== 'weapon' && literals.has(item.name))
        .map((item) => item.name),
    ),
  ].sort((a, b) => a.localeCompare(b, 'en'));
}
