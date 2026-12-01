# OSRS DPS-calculator

Nederlandstalige DPS-calculator voor Old School RuneScape. Bereken max hit, accuracy, DPS,
kill-tijd en XP per uur tegen elke boss of elk monster, met alle items uit het spel.

**Live:** https://kevinhjd.github.io/osrs-dps-calculator/

## Status

| Fase | Inhoud                                                     | Status    |
| ---- | ---------------------------------------------------------- | --------- |
| 1    | Projectopzet, CI, data-sync, datamodel en typen            | in review |
| 2    | Rekenlogica voor ranged, met golden tests                  | gepland   |
| 3    | UI voor ranged: monster, speler, gear, uitkomst, ranglijst | gepland   |
| 4    | Melee en magic                                             | gepland   |
| 5    | Mijn bank, loadouts, vergelijken en deeplinks              | gepland   |
| 6    | Speciale effecten, special attacks, kill-tijd, publicatie  | gepland   |

Het volledige plan, met mappenstructuur, datamodel en typen, staat in [docs/PLAN.md](docs/PLAN.md).

## Ontwikkelen

Vereist Node 22 (zie `.nvmrc`).

```bash
npm ci
npm run dev
```

| Commando            | Wat het doet                                  |
| ------------------- | --------------------------------------------- |
| `npm run dev`       | ontwikkelserver                               |
| `npm run build`     | productiebuild in `dist/`                     |
| `npm run lint`      | ESLint en Prettier-controle                   |
| `npm run typecheck` | TypeScript-controle van app, scripts en tests |
| `npm test`          | alle tests (Vitest)                           |
| `npm run sync-data` | data bijwerken vanuit de wiki-DPS-calculator  |

GitHub Actions draait lint, typecheck, tests en build bij elke push en pull request, en publiceert
`main` op GitHub Pages.

## Data bijwerken

`npm run sync-data` haalt `equipment.json`, `monsters.json`, `spells.json` en
`equipment_aliases.json` op uit [weirdgloop/osrs-dps-calc](https://github.com/weirdgloop/osrs-dps-calc),
valideert ze met de zod-schema's in `src/data/schema.ts` en schrijft ze naar `public/data/`.
`meta.json` legt de datum, de bron-commit, de aantallen en checksums vast; de app toont die datum
onderaan de pagina.

- `npm run sync-data -- --ref <commit>` haalt een vaste versie op; `--dry-run` valideert alleen.
- Kleine, bekende datafouten worden automatisch rechtgezet en gemeld (bijvoorbeeld wapencategorie
  `blunt` → `Blunt`). Bij een echte schemafout stopt het script met een overzicht per item.
- Achter een proxy: `NODE_USE_ENV_PROXY=1 npm run sync-data`.

## Bronnen en licenties

- **Code:** GPL-3.0, zie [LICENSE](LICENSE). De rekenlogica is een port van
  [weirdgloop/osrs-dps-calc](https://github.com/weirdgloop/osrs-dps-calc) (GPL-3.0), vastgepind op
  commit `69eb3b4`.
- **Data en afbeeldingen:** [Old School RuneScape Wiki](https://oldschool.runescape.wiki/),
  [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Alleen voor
  niet-commercieel gebruik, met bronvermelding.
- Old School RuneScape is een handelsmerk van Jagex Ltd. Dit project is niet verbonden aan Jagex of
  aan de OSRS Wiki.
