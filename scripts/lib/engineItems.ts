import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

/** De broncode van alle .ts-bestanden in de map (en submappen) van de wiki-rekenkern. */
function engineSources(dir: string): string[] {
  const sources: string[] = [];
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) sources.push(...engineSources(path));
    else if (name.endsWith('.ts')) sources.push(readFileSync(path, 'utf8'));
  }
  return sources;
}

const unescape = (text: string): string => text.replace(/\\(.)/g, '$1');

/** Alle tekst tussen aanhalingstekens in de broncode van de wiki-rekenkern. */
export function engineLiterals(dir = 'src/engine/wiki/lib'): Set<string> {
  const literals = new Set<string>();
  for (const source of engineSources(dir)) {
    for (const match of source.matchAll(/'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g)) {
      literals.add(unescape(match[1] ?? match[2] ?? ''));
    }
  }
  return literals;
}

/**
 * Stukjes tekst die de rekenkern in een naam zoekt, zoals `name.includes('Virtus')`: alle tekst die
 * als enige argument aan `.includes(…)` wordt meegegeven. Soms is dat geen itemnaam (een spell of
 * monster); dan rekent het advies een paar items te veel volledig door, wat alleen tijd kost.
 */
export function engineNameParts(dir = 'src/engine/wiki/lib'): Set<string> {
  const parts = new Set<string>();
  for (const source of engineSources(dir)) {
    const calls = /\.includes\(\s*(?:'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)")\s*\)/g;
    for (const match of source.matchAll(calls)) {
      const part = unescape(match[1] ?? match[2] ?? '');
      if (part) parts.add(part);
    }
  }
  return parts;
}

/**
 * Namen van items (geen wapens) die de rekenkern bij naam controleert: die hebben een effect
 * naast hun bonussen (void, slayer helmet, salve amulet …), dus het upgrade-advies rekent ze
 * altijd volledig door. Dat zijn de namen die letterlijk in de rekenkern staan, en de namen met
 * een stukje tekst waarop de rekenkern zoekt (bijv. Virtus).
 */
export function engineItemNames(equipment: readonly { name: string; slot: string }[]): string[] {
  const literals = engineLiterals();
  const parts = [...engineNameParts()];
  const known = (name: string) => literals.has(name) || parts.some((part) => name.includes(part));
  return [
    ...new Set(
      equipment
        .filter((item) => item.slot !== 'weapon' && known(item.name))
        .map((item) => item.name),
    ),
  ].sort((a, b) => a.localeCompare(b, 'en'));
}
