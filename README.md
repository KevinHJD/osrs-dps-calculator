# OSRS DPS-calculator

Nederlandstalige DPS-calculator voor Old School RuneScape. Bereken max hit, accuracy, DPS,
kill-tijd en XP per uur tegen elke boss of elk monster, met alle items uit het spel.

Daarnaast, elk in een eigen tabblad:

- **Skill calculator**: kies een skill en een doel-level en zie per trainingsmethode hoeveel acties,
  speeltijd en GP het kost, met een skill guide die per level laat zien welke methodes en quests
  vrijkomen;
- **Trainingsplanner**: zet quests, lampen, achievement diaries en Tears of Guthix op een rij (in de
  volgorde van de optimale questgids) en vult de rest aan met trainingsmethodes: snelst,
  goedkoopst, slimst voor een ironman of het meest AFK.

Zie [docs/trainingsplanner.md](docs/trainingsplanner.md).

**Live:** https://kevinhjd.github.io/osrs-dps-calculator/

## Status

| Fase | Inhoud                                                     | Status |
| ---- | ---------------------------------------------------------- | ------ |
| 1    | Projectopzet, CI, data-sync, datamodel en typen            | klaar  |
| 2    | Rekenkern (ranged, melee, magic), met golden tests         | klaar  |
| 3    | UI voor ranged: monster, speler, gear, uitkomst, ranglijst | klaar  |
| 4    | Melee en magic, hiscores, gevecht-animatie                 | klaar  |
| 5    | Mijn bank, loadouts en deeplinks                           | klaar  |
| 6    | Special attacks, kill-tijdgrafiek, upgrade-advies, delen   | klaar  |

Het volledige plan, met mappenstructuur, datamodel en typen, staat in [docs/PLAN.md](docs/PLAN.md).

## Ontwikkelen

Vereist Node 22 (zie `.nvmrc`).

```bash
npm ci
npm run dev
```

| Commando                    | Wat het doet                                       |
| --------------------------- | -------------------------------------------------- |
| `npm run dev`               | ontwikkelserver                                    |
| `npm run build`             | productiebuild in `dist/`                          |
| `npm run lint`              | ESLint en Prettier-controle                        |
| `npm run typecheck`         | TypeScript-controle van app, scripts en tests      |
| `npm test`                  | alle tests (Vitest)                                |
| `npm run sync-data`         | data bijwerken vanuit de wiki-DPS-calculator       |
| `npm run sync-requirements` | level-eisen en minigame-items uit de game-cache    |
| `npm run sync-recipes`      | maak-eisen uit de recepten van de OSRS Wiki        |
| `npm run sync-quests`       | questdata voor de trainingsplanner van de wiki     |
| `npm run vendor-engine`     | rekenkern van de wiki-calculator opnieuw overnemen |
| `npm run golden:generate`   | verwachte waarden van de golden tests vastleggen   |
| `npm run engine-items`      | items die de rekenkern bij naam kent, vastleggen   |
| `npm run e2e`               | browsertests (Playwright) op de gebouwde app       |

GitHub Actions draait lint, typecheck, tests, build en de browsertests bij elke push en pull request,
en publiceert `main` op GitHub Pages. Voor de browsertests lokaal: `npm run build`, dan
`npx playwright install chromium` (eenmalig) en `npm run e2e`.

## Delen

De app staat op <https://kevinhjd.github.io/osrs-dps-calculator/>. "Kopieer voor Discord" in de
uitkomst zet de setup, de uitkomst en een link naar precies deze instelling op je klembord; in
Discord verschijnt de link als kaart met titel en plaatje (`public/og.png`, gemaakt uit
`scripts/og-image.html`). Ieders bank, loadouts en instellingen blijven in de eigen browser.

## Rekenkern

De berekening is de letterlijk overgenomen rekenkern van de OSRS Wiki DPS-calculator, in
`src/engine/wiki/`. Daaromheen staat onze eigen, getypeerde API (`src/engine/index.ts`). Zie
[docs/rekenregels.md](docs/rekenregels.md) voor de formules, de afrondingsvolgorde en de aansluiting
met de startwaarden.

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

`npm run sync-requirements` haalt de level-eisen van items uit de game-cache (de openbare export
[Joshua-F/osrs-dumps](https://github.com/Joshua-F/osrs-dumps)): de params in `dump.obj`. Het schrijft
ze naar `public/data/requirements.json`. Daarin staan ook de items die je alleen in een minigame of
spelmodus kunt gebruiken (The Gauntlet, Barbarian Assault, LMS, Deadman, PvP Arena, Leagues, Bounty
Hunter) of die niet meer te krijgen zijn, op basis van de cache en van categorieën op de OSRS Wiki;
de ranglijst, de beste setup en het upgrade-advies laten die standaard weg. Items zonder eis in de
params vult het script aan: eerst uit een lijst die met de hand op de OSRS Wiki is nagekeken
(`MANUAL_REQUIREMENTS`), dan uit de Skill Guide van de game (`dump.dbrow`) en een korte lijst losse
setstukken; skillcapes en max capes krijgen hun eis (99) uit de naam, en versies en varianten
zonder eis die van dezelfde naam of het basisitem. Nog niet elk item heeft zijn eis (zie Level-eisen
in `docs/rekenregels.md`).

## Skill calculator en trainingsplanner

De skill calculator (`#skill-calculator`) en de planner (`#planner`) staan in `src/planner/` en laden
pas als je hun tabblad opent. Ze gebruiken:

- `public/data/quests.json` (`npm run sync-quests`): vaste quest-XP, lampen en tomes, de eisen per
  quest en de optimale questgidsen voor ironmen en normale accounts, van de OSRS Wiki;
- `src/planner/methods/*.json`: 304 trainingsmethodes voor alle 24 skills (inclusief Sailing),
  samengesteld uit de trainingsgidsen en de Ironman Guide van de wiki. De bronnen en onzekerheden
  staan in [docs/trainingsplanner-onderzoek.md](docs/trainingsplanner-onderzoek.md).

## Betrouwbaarheid

De rekenkern en de data staan op dezelfde commit als de OSRS Wiki DPS-calculator. De workflow
**Controle wiki-calculator** kijkt elke maandag of de wiki is bijgewerkt en faalt (met instructies)
als dat zo is. Bij elke wijziging draaien de tests van de wiki zelf mee, plus onze golden tests.

## Bronnen en licenties

- **Code:** GPL-3.0, zie [LICENSE](LICENSE). De rekenkern in `src/engine/wiki/` is letterlijk
  overgenomen uit [weirdgloop/osrs-dps-calc](https://github.com/weirdgloop/osrs-dps-calc) (GPL-3.0),
  vastgepind op commit `69eb3b4`.
- **Data en afbeeldingen:** [Old School RuneScape Wiki](https://oldschool.runescape.wiki/),
  [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/). Alleen voor
  niet-commercieel gebruik, met bronvermelding.
- Old School RuneScape is een handelsmerk van Jagex Ltd. Dit project is niet verbonden aan Jagex of
  aan de OSRS Wiki.
