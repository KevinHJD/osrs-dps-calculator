# Plan — OSRS DPS-calculator (Nederlandstalig)

Status: **goedgekeurd** op 1 december 2026, inclusief de voorstellen in §8

## 1. Uitgangspunten

| Onderwerp   | Keuze                                                                            | Toelichting                                                                                                              |
| ----------- | -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------ |
| Repository  | `KevinHJD/osrs-dps-calculator`, **public**                                       | GitHub Pages is gratis alleen voor public repo's; past bij GPL-3.0                                                       |
| Stack       | Vite + React 19 + TypeScript (strict) + Vitest                                   | conform opdracht                                                                                                         |
| Styling     | CSS Modules + CSS-variabelen (OSRS-thema)                                        | stenen panelen, perkament en hitsplat zijn maatwerk; sluit direct aan op de stijl van `reference/ranged-calculator.html` |
| State       | Zustand                                                                          | klein; makkelijk te koppelen aan localStorage en de URL                                                                  |
| Validatie   | zod                                                                              | één set schema's voor het sync-script én de app                                                                          |
| Rekenlogica | port van `weirdgloop/osrs-dps-calc`, vastgepind op commit `69eb3b4` (23-11-2026) | reproduceerbaar; afwijkingen leg ik vast in `docs/rekenregels.md`                                                        |
| Node        | 22 LTS (lokaal = CI)                                                             |                                                                                                                          |
| Getallen    | `Intl.NumberFormat('nl-NL')`                                                     | DPS 3 decimalen (4,093), accuracy 2 decimalen (97,18%), duizendtallen met punt                                           |
| Navigatie   | één pagina, instelling in de URL-hash                                            | werkt op GitHub Pages zonder serverconfiguratie                                                                          |

## 2. Fasen

Elke fase: eigen branch → kleine commits → pull request met samenvatting en testresultaten → stoppunt (ik ga pas verder na jouw akkoord/merge).

### Fase 1 · `fase-1-projectopzet` (licht)

- Vite/React/TS-opzet, ESLint + Prettier, Vitest, strikte tsconfig.
- `ci.yml`: lint, typecheck, tests en build bij elke push en pull request.
- `deploy.yml`: build en publicatie naar GitHub Pages bij een push op `main`.
- `npm run sync-data`: haalt `equipment.json` en `monsters.json` op (plus `spells.json` en `equipment_aliases.json` voor fase 4/5), valideert met zod, normaliseert kleine datafouten (bijv. wapencategorie `blunt` → `Blunt`) en schrijft naar `public/data/` met `meta.json` (datum, upstream-commit, aantallen, checksum). Bij een schemafout stopt het script met een duidelijke melding.
- Typen en schema's (zie §4); app-shell in OSRS-stijl met "Data: OSRS Wiki, bijgewerkt op …" en bronvermelding.
- README (bronnen, licenties), LICENSE (GPL-3.0), dit plan in `docs/`.
- **Klaar als:** CI groen, site live op Pages, datum van de data zichtbaar.

### Fase 2 · `fase-2-ranged-engine` (zwaar)

- Pure functies in `src/engine/`: effectieve levels, attack roll, defence roll, hit chance, max hit en multipliers in de upstream-volgorde, met afronding naar beneden na elke stap.
- Prayers (Sharp Eye, Hawk Eye, Eagle Eye, Deadeye, Rigour), potions (ranging, super ranging, divine, bastion, overload (+), smelling salts …), aanvalsstijlen (accurate, rapid, longrange), void en elite void, slayer helm (i), salve (i)/(ei), Kandarin hard diary.
- Ranged-schadetype light/standard/heavy per wapencategorie (port van `getRangedDamageType`).
- Ammo-regels: welke pijlen/bolts bij welk wapen, blowpipe-darts (port van `ammoApplicability`).
- Bolt-effecten opal, pearl, ruby, diamond, dragonstone en onyx als schadeverdeling, met Kandarin-bonus en immuniteiten.
- Monsterschaling: ToA (raid level, party size, path level), Royal Titans, Zulrah, oneindig HP (Gemstone Crab).
- **Voorstel:** de _passieve_ ranged-wapeneffecten (twisted bow, dragon hunter crossbow, crystal bow/Bow of faerdhinen met crystal armour, scorching bow …) al in deze fase. Anders klopt de ranglijst van fase 3 niet voor die wapens. Special attacks blijven in fase 6.
- Unit tests per formule en golden tests (§6).
- **Klaar als:** alle tests groen, ≥ 20 golden scenario's exact gelijk aan de wiki-calculator.

### Fase 3 · `fase-3-ranged-ui` (zwaar)

- Monster: zoeken, versie of fase kiezen, stats tonen; extra invoer voor ToA (velden voor CoX/ToB alvast voorbereid).
- Speler: combat levels, potion, prayer, aanvalsstijl per wapen.
- Gear: 11 slots, zoeken over alle items met plaatjes (lazy loading), totale bonussen zoals het Equipment Stats-scherm.
- Uitkomst: max hit (rode hitsplat), accuracy, DPS, kill-tijd, XP per uur, plus een uitklapbare berekening met elke tussenstap (handig om af te stemmen met de wiki).
- Ranglijst: alle wapen- en ammo-combinaties tegen het gekozen monster, gesorteerd op DPS, met level-eisen; klikken selecteert de combinatie. Rekent in een Web Worker, zodat de pagina vlot blijft.

### Fase 4 · `fase-4-melee-magic` (middel/zwaar)

- Melee: stijlen per wapencategorie, Piety/Chivalry e.d., super combat, void melee, salve/slayer, obsidian, inquisitor, berserker necklace.
- Magic: spellbooks (standard, ancient, arceuus), autocast/manual cast, Charge, powered staves, magic damage %, elementaire zwaktes (uit de data), void mage.
- Ranglijst uitgebreid met melee- en magic-wapens (en spells).

### Fase 5 · `fase-5-bank-loadouts` (middel)

- Mijn bank: items afvinken, of een lijst itemnamen plakken (ook de RuneLite Bank Memory-export); opslag in localStorage; export/import als JSON; ranglijstfilter "alleen wat ik heb". Niet-herkende namen worden apart getoond.
- Loadouts: meerdere sets opslaan en naast elkaar vergelijken.
- Deeplinks: de huidige instelling (gecomprimeerd) in de URL, met kopieerknop.

### Fase 6 · `fase-6-specials-afwerking` (zwaar)

- Overige wapeneffecten (scythe, keris, Osmumten's fang, soulreaper axe …) en special attacks.
- Overkill en de verdeling van de kill-tijd (grafiek); exacte gemiddelde kill-tijd.
- Afwerking: toegankelijkheid, laadtijd, mobiel; optioneel een wekelijkse data-sync-workflow die zelf een PR opent.

## 3. Mappenstructuur

```
osrs-dps-calculator/
├── .github/workflows/
│   ├── ci.yml                 # lint, typecheck, test, build (push + PR)
│   └── deploy.yml             # GitHub Pages (push op main)
├── docs/
│   ├── PLAN.md                # dit document
│   └── rekenregels.md         # formules, afrondingsvolgorde, afwijkingen t.o.v. upstream
├── public/data/               # gegenereerd door `npm run sync-data`
├── reference/ranged-calculator.html
├── scripts/
│   ├── sync-data.ts
│   └── golden/generate.ts     # verwachte waarden uit de wiki-rekenkern (alleen voor ontwikkeling)
├── src/
│   ├── engine/                # pure TypeScript, geen React of DOM
│   │   ├── types/             # equipment, monster, player, encounter, result
│   │   ├── constants/         # prayers, potions, stijlen per wapencategorie, item-id's
│   │   ├── equipment/         # bonussen optellen, ammo-regels, sets (void, crystal …)
│   │   ├── player/            # boosts, effectieve levels
│   │   ├── monster/           # schaling: ToA, CoX, ToB, Royal Titans, defence-verlaging
│   │   ├── calc/              # rolls, hit chance, max hit; ranged, melee, magic
│   │   ├── dist/              # schadeverdelingen, bolt-effecten
│   │   ├── ttk.ts, xp.ts
│   │   └── index.ts           # publieke API: calculate(), rankCombos()
│   ├── data/                  # zod-schema's (ook gebruikt door sync-data), laden, zoeken
│   ├── state/                 # store, localStorage, URL-deeplinks
│   ├── ui/
│   │   ├── components/        # Panel, ItemIcon, Hitsplat, SearchSelect, NumberInput …
│   │   ├── features/          # monster, speler, gear, uitkomst, ranglijst, bank, loadouts
│   │   ├── format.ts          # nl-NL getalnotatie
│   │   └── theme.css          # OSRS-thema
│   ├── workers/ranking.worker.ts
│   ├── App.tsx
│   └── main.tsx
├── tests/golden/              # scenario's met vastgelegde verwachte waarden
├── LICENSE                    # GPL-3.0
├── README.md
└── package.json, vite.config.ts, tsconfig*.json, eslint.config.js
```

npm-scripts: `dev`, `build`, `preview`, `lint`, `typecheck`, `test`, `sync-data`, `golden:generate`.

## 4. Datamodel en belangrijkste typen

### 4.1 Statische data (`public/data/`)

| Bestand                  | Inhoud                                                                     |
| ------------------------ | -------------------------------------------------------------------------- |
| `equipment.json`         | 5.100 items, velden zoals in de opdracht                                   |
| `monsters.json`          | 2.927 monsters inclusief versies en fases                                  |
| `spells.json`            | spells (fase 4)                                                            |
| `equipment_aliases.json` | varianten van hetzelfde item (geladen/leeg, (i) enz.), voor de bank-import |
| `requirements.json`      | level-eisen van wapens en ammo (zie §8, punt 2)                            |
| `meta.json`              | `{ syncedAt, upstreamCommit, counts, sha256 }`                             |

### 4.2 Opslag in de browser (localStorage, met versienummer voor latere migraties)

- `osrsdps.bank.v1` → `{ itemIds: number[] }`
- `osrsdps.loadouts.v1` → `Loadout[]`
- `osrsdps.settings.v1` → laatst gekozen monster en voorkeuren

### 4.3 Deeplink

`#s=<gecomprimeerde instelling>`: monster-id en versie, encounter-invoer en loadout(s) als item-id's; alleen wat afwijkt van de standaard.

### 4.4 Typen (kern)

Veldnamen volgen de bron-JSON, zodat er geen vertaallaag nodig is.

```ts
// src/engine/types/equipment.ts
export type EquipmentSlot =
  | 'head'
  | 'cape'
  | 'neck'
  | 'ammo'
  | 'weapon'
  | 'body'
  | 'shield'
  | 'legs'
  | 'hands'
  | 'feet'
  | 'ring';

export interface StyleBonuses {
  stab: number;
  slash: number;
  crush: number;
  magic: number;
  ranged: number;
}

export interface EquipmentPiece {
  id: number;
  name: string;
  version: string; // '' of bijv. 'Charged', 'Empty'
  slot: EquipmentSlot;
  image: string; // bestandsnaam op de wiki
  speed: number; // aanvalssnelheid in ticks (wapens)
  category: WeaponCategory | ''; // 'Bow', 'Crossbow', 'Thrown', 'Whip', 'Powered Staff', …
  isTwoHanded: boolean;
  weight: number;
  offensive: StyleBonuses;
  defensive: StyleBonuses;
  bonuses: { str: number; ranged_str: number; magic_str: number; prayer: number };
}

// src/engine/types/monster.ts
export interface Monster {
  id: number;
  name: string;
  version: string; // versie of fase
  image: string;
  level: number;
  size: number;
  speed: number;
  style: string[] | null;
  max_hit: string; // tekst uit de wiki
  skills: { atk: number; def: number; hp: number; magic: number; ranged: number; str: number };
  offensive: {
    atk: number;
    str: number;
    magic: number;
    magic_str: number;
    ranged: number;
    ranged_str: number;
  };
  defensive: {
    stab: number;
    slash: number;
    crush: number;
    magic: number;
    light: number;
    standard: number;
    heavy: number;
    flat_armour: number;
  };
  attributes: MonsterAttribute[]; // 'undead' | 'demon' | 'dragon' | 'fiery' | 'kalphite' | …
  is_slayer_monster: boolean;
  weakness: { element: 'air' | 'water' | 'earth' | 'fire'; severity: number } | null;
  immunities: { burn: string | null };
}

// src/engine/types/player.ts
export type CombatType = 'stab' | 'slash' | 'crush' | 'ranged' | 'magic';
export type Stance =
  | 'Accurate'
  | 'Aggressive'
  | 'Controlled'
  | 'Defensive'
  | 'Rapid'
  | 'Longrange'
  | 'Autocast'
  | 'Defensive Autocast'
  | 'Manual Cast';
export interface CombatStyle {
  name: string;
  type: CombatType | null;
  stance: Stance;
}

export interface Skills {
  atk: number;
  str: number;
  def: number;
  ranged: number;
  magic: number;
  hp: number;
  prayer: number;
}

export interface Player {
  skills: Skills;
  boosts: Skills; // afgeleid van potions, handmatig aan te passen
  potions: PotionId[]; // 'ranging' | 'super_combat' | 'overload_plus' | 'smelling_salts' | …
  prayers: PrayerId[]; // 'eagle_eye' | 'deadeye' | 'rigour' | 'piety' | 'augury' | …
  style: CombatStyle;
  equipment: Record<EquipmentSlot, EquipmentPiece | null>;
  spell: Spell | null; // vanaf fase 4
  buffs: {
    onSlayerTask: boolean;
    kandarinHardDiary: boolean;
    inWilderness: boolean;
    chargeSpell: boolean;
  };
}

// src/engine/types/encounter.ts — invoer die bij het gevecht hoort
export interface Encounter {
  monster: Monster;
  toa: { raidLevel: number; partySize: number; pathLevel: number };
  cox: { partySize: number; challengeMode: boolean };
  tob: { partySize: number; hardMode: boolean };
  defenceReductions: {
    dwh: number;
    elderMaul: number;
    bgs: number;
    arclight: number;
    accursed: boolean;
    vulnerability: boolean;
  };
  currentHp: number | null;
  inMeleeRange: boolean; // o.a. Royal Titans
}

// src/engine/types/result.ts
export interface CalcResult {
  maxHit: number;
  accuracy: number; // 0–1, getoond als 97,18%
  attackRoll: number;
  defenceRoll: number;
  attackSpeed: number; // ticks; seconden = ticks × 0,6
  expectedHit: number;
  dps: number;
  hitDist: HitDist; // kansverdeling van de schade per aanval
  killTime: number | null; // seconden
  xpPerHour: Partial<Record<'atk' | 'str' | 'def' | 'ranged' | 'magic' | 'hp', number>>;
  steps: CalcStep[]; // alle tussenstappen voor de toelichting
}
export interface CalcStep {
  key: string;
  label: string;
  value: number | string;
}

export interface RankingRow {
  weapon: EquipmentPiece;
  ammo: EquipmentPiece | null;
  result: CalcResult;
  requirements: { skill: keyof Skills; level: number }[];
  owned: boolean; // aanwezig in "Mijn bank"
}

// src/engine/index.ts — publieke API
export function calculate(player: Player, encounter: Encounter): CalcResult;
export function rankCombos(
  base: Player,
  encounter: Encounter,
  candidates: EquipmentPiece[],
): RankingRow[];
```

## 5. Rekenmodel (volgorde van de berekening)

1. **Monster voorbereiden** — `scaleMonster()`: ToA-, CoX- en ToB-schaling, defence-verlagingen.
2. **Gear optellen** — totalen zoals het Equipment Stats-scherm; ammo telt alleen mee waar dat hoort (bijv. niet bij de blowpipe of crystal bow).
3. **Effectief level** — `floor((level + boost) × prayer-factor) + stijlbonus + 8`, daarna × void-factor (floor).
4. **Attack roll** — `effectief level × (aanvalsbonus + 64)`, daarna de multipliers in vaste volgorde (salve, slayer helm, dragon hunter …), floor na elke stap.
5. **Defence roll** — `(defence level + 9) × (defensieve bonus + 64)`; bij ranged light/standard/heavy volgens de wapencategorie.
6. **Hit chance** — `att > def ? 1 − (def + 2) / (2 × (att + 1)) : att / (2 × (def + 1))`, daarna speciale regels (Royal Titans buiten melee range enz.).
7. **Max hit** — `floor((effectief strength-level × (strength-bonus + 64) + 320) / 640)`, daarna de multipliers (floor per stap).
8. **Schadeverdeling** — uniform 0 t/m max hit, met bewerkingen: bolt-effecten, Zulrah (hits boven 50 → 5–45), flat armour, regels voor oneindig HP.
9. **DPS** — verwachte schade per aanval ÷ (ticks × 0,6 s); rapid is 1 tick sneller.
10. **Kill-tijd en XP per uur.**

## 6. Teststrategie

- **Unit tests** per formule (Vitest), naast de code (`*.test.ts`).
- **Golden tests** in `tests/golden/`: minstens 20 scenario's met vastgelegde verwachte waarden (max hit, accuracy, DPS; bij ToA ook de HP).
  - De officiële site (tools.runescape.wiki) is vanuit mijn cloudomgeving niet bereikbaar. Daarom laat ik de verwachte waarden berekenen door de rekenkern van de wiki-calculator zelf (dezelfde code als de website, vastgepinde commit) met `scripts/golden/generate.ts`. De uitkomsten staan daarna als vaste getallen in de tests.
  - Jouw vier startwaarden (3 × ranged tegen de Gemstone Crab, ToA-HP) zijn de onafhankelijke controle, want die komen rechtstreeks van de website. Kloppen die, dan is de methode bevestigd. Je kunt daarnaast steekproefsgewijs een paar scenario's op de site naleggen.
  - Mix van scenario's: alle zes bolt-effecten (met en zonder Kandarin, ook tegen immune monsters), aanvalsstijlen, prayers, potions, void, slayer helm, salve, ToA-schaling, Royal Titans, Zulrah, Gemstone Crab.
- **CI** draait lint, typecheck, tests en build; de resultaten staan in elke PR.

## 7. Licenties en bronnen

- Code: GPL-3.0, omdat de rekenlogica een port is van `weirdgloop/osrs-dps-calc` (GPL-3.0). Bron en commit staan in de README en bovenin de engine-bestanden.
- Data en afbeeldingen: OSRS Wiki, CC BY-NC-SA 3.0. Bronvermelding in de app (footer); niet-commercieel gebruik.
- Old School RuneScape is een merk van Jagex; disclaimer in de README.

## 8. Besluiten (akkoord op 1 december 2026)

1. **Passieve ranged-wapeneffecten al in fase 2** (in plaats van fase 6), zodat de ranglijst in fase 3 klopt. **Akkoord.**
2. **Level-eisen** zitten niet in de data van de wiki-calculator. **Akkoord:** een apart `requirements.json`, eerst voor wapens en ammo, gevuld met een script (OSRS Wiki of osrsreboxed-db) en met de hand aangevuld voor nieuwe items. De wiki zelf is vanuit mijn omgeving nu niet bereikbaar; daarvoor vraag ik in fase 3 toegang, of ik laat het script via GitHub Actions draaien.
3. **Golden-waarden via de rekenkern van de wiki-calculator** (zie §6). **Akkoord.**
4. **Volgende fase pas na merge** van de vorige pull request. **Akkoord.**
5. **XP per uur**: standaard (4 XP in de aanvalsskill + 1,33 HP-XP per schadepunt). Monster-specifieke XP-bonussen staan niet in de data. **Akkoord: voorlopig weglaten.**
6. **Kill-tijd tot fase 6**: benadering (HP ÷ DPS), duidelijk als benadering gelabeld; exact met overkill in fase 6.

## 9. Benodigd van Kevin

1. Lege repository aanmaken: github.com/new → naam `osrs-dps-calculator`, **Public**, zonder README, licentie of .gitignore. (Ik kan dat hier niet zelf; de omgeving heeft geen GitHub-token met die rechten.)
2. De Claude GitHub-app toegang geven tot die repository, via https://claude.ai/connect-github of GitHub → Settings → Applications → Claude → Configure → Repository access.
3. `ranged-calculator.html` aanleveren: in de chat uploaden of in de nieuwe repository zetten onder `reference/`.
4. Na fase 1: Settings → Pages → Source: **GitHub Actions**.

## 10. Wijzigingen tijdens de bouw

- **Fase 2 (1 december 2026):** de rekenkern van de wiki-calculator is letterlijk overgenomen
  (`npm run vendor-engine`) in plaats van met de hand geport. Dat mag onder GPL-3.0 en geeft exact
  dezelfde uitkomsten als de wiki, ook voor melee, magic en speciale effecten. Fase 4 en 6 worden
  daardoor vooral UI-werk. De typen `Player`, `Encounter` en `CalcResult` zijn afgestemd op de
  invoer van de rekenkern (alle buffs, raid-instellingen, fases, `maxHitWithEffects`).
- **Fase 3 (1 december 2026):** de level-eisen komen uit de game-cache (`npm run sync-requirements`,
  bron: de openbare export Joshua-F/osrs-dumps), omdat ze niet in de data van de wiki-calculator
  staan. Hetzelfde script markeert items die alleen in een minigame werken; de ranglijst laat die
  standaard weg. De laatst gebruikte instelling wordt al in localStorage bewaard; bank, loadouts en
  deeplinks volgen in fase 5.
- **Fase 4 (1 december 2026):** ranglijst per vechtstijl (ranged, melee, magic), spells met autocast,
  effecten voor magic (Charge, Mark of Darkness, Sunfire runes) en melee (Soulreaper-stacks), levels
  ophalen uit de hiscores (ook Slayer, Hunter … voor de level-eisen) en een klein gevecht als
  animatie in de uitkomst. De uitkomst is leesbaarder gemaakt (DPS voorop, gewone cijfers).
- **Fase 5, deel 1 (1 december 2026):** "Mijn bank" met import uit RuneLite (Bank Memory), een
  namenlijst of JSON, zelf afvinken, export en import als JSON, en de filters "Alleen wat ik heb"
  (ranglijst) en "Alleen uit mijn bank" (itemkiezer). Op verzoek is alles optioneel: levels zelf
  invullen, uit de hiscores of niet opgeven; de bank importeren, afvinken of niet gebruiken.
  Volgende stappen: beste setup uit je bank, maak-eisen (recepten van de wiki), loadouts en
  deeplinks.
- **Fase 5, deel 2 (1 december 2026):** beste setup uit je bank (optimizer in de worker), maak-eisen
  uit de recepten van de OSRS Wiki (`npm run sync-recipes`, met filter "… of zelf kan maken"),
  loadouts opslaan en vergelijken, deeplinks, en een wekelijkse controle of rekenkern en data nog
  gelijk zijn aan de wiki-calculator. Voor de wiki-toegang heeft het project een eigen cloudomgeving
  (`osrs-dps-calculator`) met oldschool.runescape.wiki als toegestane host.
- **Fase 6 (1 december 2026):** special attacks (zelfde velden als de wiki-calculator), de verdeling
  van de kill-tijd als grafiek met tabel, en upgrade-advies (beste item per slot, hogere levels,
  prayer en potion). De getoonde accuracy is nu die van de wiki (`getDisplayHitChance`, bijv. met de
  Brimstone ring). Items uit Leagues, Deadman Mode en verdwenen content worden gemarkeerd via
  wiki-categorieën, zodat ze niet meer in de ranglijst en het advies opduiken. Op verzoek erbij:
  delen via Discord (kopieerknop met link en een linkvoorvertoning), vier opmaakvarianten
  (Standaard, Horizontaal, Verticaal, Spelclient) en browsertests met Playwright en axe in CI. De
  optionele wekelijkse data-sync-workflow die zelf een PR opent, is nog niet gebouwd; de wekelijkse
  controle meldt wel wanneer de wiki is bijgewerkt.
- **Na fase 6 (1 december 2026):** de weergave "In het spel" (eerst "Spelclient") heeft een
  inventaris van 28 vakjes: klik op een item om het aan te trekken (wat je droeg, gaat terug naar dat
  vakje; tweehandig wapen en schild volgen de regels van de game). Gedragen gear uitdoen door er bij
  Uitrusting op te klikken kon tot "Eén opmaak" (zie hieronder). Items zoek je erbij of zet je erin
  met "Beste items erin" (het upgrade-advies, uit je bank als die er is). Alles in onze eigen
  tekenstijl; alleen de item-plaatjes komen van de wiki. De weergaves verschillen nu ook in een
  smaller venster (601–900 pixels); daaronder is alles één kolom, met een tip bij de keuze.
- **Eén opmaak (1 december 2026):** op verzoek gekozen voor de overzichtelijkste opmaak met zo min
  mogelijk klikken: Standaard (links de invoer, rechts de uitkomst; op de telefoon één kolom). De
  keuzeknop, Horizontaal, Verticaal en de tabbladen van "In het spel" zijn weg; de inventaris staat
  dichtgeklapt bij Uitrusting. Gear uitdoen naar de inventaris is ook weg: een klik op een gedragen
  item bij Uitrusting opent de itemkiezer, en "Leegmaken" doet het uit (het gaat niet naar de
  inventaris). Minder klikken: de ranglijst volgt de vechtstijl van je wapen, "Alleen wat ik kan
  dragen" staat standaard aan, en Mijn bank en Loadouts zijn dichtgeklapt zolang je ze niet
  gebruikt. De uitkomstbalk loopt bij scrollen mee.
