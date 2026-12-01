# Rekenregels

Deze calculator rekent met de **rekenkern van de OSRS Wiki DPS-calculator**
([weirdgloop/osrs-dps-calc](https://github.com/weirdgloop/osrs-dps-calc), GPL-3.0). De code staat
letterlijk overgenomen in `src/engine/wiki/`, vastgepind op de commit in
`src/engine/wiki/VERSION.json`. Daardoor geven we dezelfde uitkomsten als de wiki, voor ranged,
melee en magic, inclusief alle speciale effecten die de wiki kent.

## Opbouw

| Map of bestand               | Inhoud                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| `src/engine/wiki/`           | Overgenomen rekenkern en de tests van de wiki. Niet met de hand wijzigen.                                                  |
| `src/engine/wiki/shims/`     | Dezelfde hulpfuncties als upstream, zonder React, MobX, netwerk en afbeeldingen. `data.ts` laat de app de data zelf laden. |
| `src/engine/adapter.ts`      | Vertaalt onze typen (`Player`, `Encounter`) naar die van de rekenkern.                                                     |
| `src/engine/calculate.ts`    | `calculate()`: max hit, accuracy, DPS, kill-tijd, XP per uur en alle tussenstappen.                                        |
| `src/engine/ranking.ts`      | `rankRangedCombos()`: alle ranged wapen- en ammo-combinaties, gesorteerd op DPS.                                           |
| `src/engine/formulas.ts`     | De basisformules als losse functies, voor de toelichting en om de rekenkern na te rekenen.                                 |
| `scripts/vendor-engine.ts`   | `npm run vendor-engine`: neemt een nieuwe versie van de rekenkern over.                                                    |
| `scripts/golden-generate.ts` | `npm run golden:generate`: legt de verwachte waarden van de golden tests vast.                                             |

`npm run vendor-engine` past alleen de imports aan: `@/`-paden worden relatief, afbeeldingen worden
tekst en de JSON-data komt uit `shims/data.ts`. De enige inhoudelijke aanpassing staat als patch
in het script, met de reden erbij (een lege `describe` in een testbestand, die Vitest niet toestaat).

## Basisformules

Na elke stap wordt naar beneden afgerond.

1. **Effectief level** = floor((level + boost) × prayer-factor) + stijlbonus + 8, daarna × void-factor (floor).
   Stijlbonus voor ranged: accurate +3, rapid 0, longrange +1 (alleen voor defence).
2. **Attack roll** = effectief level × (aanvalsbonus + 64), daarna de multipliers in vaste volgorde
   (salve, slayer helm, dragon hunter, twisted bow …).
3. **Defence roll** van het monster = (defence level + 9) × (defensieve bonus + 64). Bij ranged telt
   light, standard of heavy, afhankelijk van het wapen.
4. **Hit chance**: als attack roll > defence roll: 1 − (def + 2) / (2 × (att + 1)), anders att / (2 × (def + 1)).
5. **Max hit** = floor((effectief strength-level × (strength-bonus + 64) + 320) / 640), daarna de multipliers.
6. **DPS** = gemiddelde schade per aanval ÷ (aanvalssnelheid in ticks × 0,6 s). Rapid is 1 tick sneller.

## Regels die afwijken van de "klassieke" formule

- **Een geslaagde hit doet minimaal 1 schade.** De wiki rekent sinds april 2026 een geslaagde hit
  van 0 als 1 (uitgezonderd onder meer claw-specials en spells zonder schade). De gemiddelde schade
  is daardoor iets hoger dan accuracy × max hit / 2.
- **Kandarin hard diary staat standaard aan**, net als op de website: bolt-effecten hebben dan 10%
  meer kans (ruby 6% → 6,6%).
- **Max hit** toont de gewone max hit (bijv. 19): de basis-max hit, of lager als het monster de
  schade begrenst (bijv. 23 tegen de Olm-klauwen in plaats van 70). De hoogst mogelijke schade met
  effecten staat apart (`maxHitWithEffects`, bijv. 60 bij een ruby-effect tegen de Gemstone Crab).
- **Huidige HP** is standaard de maximale HP na schaling (ToA, CoX, ToB), zoals op de website.
- **Oneindig HP** (Gemstone Crab): het ruby-effect is dan 60 en er wordt geen kill-tijd berekend.

### Aansluiting met de startwaarden

De startwaarden uit de opdracht (66 Ranged, rapid, tegen de Gemstone Crab) zijn berekend zonder
Kandarin diary en zonder de regel "geslaagde hit minimaal 1". De golden tests rekenen dat na.

| Combinatie                                   | Max hit | Accuracy | DPS (startwaarde) | DPS (wiki nu, standaardinstellingen) |
| -------------------------------------------- | ------: | -------: | ----------------: | -----------------------------------: |
| Rune crossbow + Ruby bolts (e)               |      19 |   97,18% |             4,093 |                                4,209 |
| Hunters' sunlight crossbow + Sunlight antler |      14 |   96,97% |             3,771 |                                3,807 |
| Rosewood blowpipe + Adamant dart             |      10 |   94,96% |             3,957 |                                4,028 |

## Ranglijst

De ranglijst (`rankCombos`, in de app in een Web Worker) werkt per vechtstijl:

- **Ranged:** elk ranged wapen met alle ammo die het volgens de wiki-calculator kan gebruiken
  (`ammoApplicability`), en elke blowpipe met de darts die erin passen (OSRS Wiki, "Blowpipe"):
  camphor tot mithril, ironwood tot adamant, rosewood tot rune, en de toxic (en blazing) blowpipe
  alle darts. Per wapen telt de beste stijl (meestal rapid).
- **Melee:** elk wapen met elk van zijn melee-stijlen; per wapen telt de beste stijl. Unarmed-items
  (greegrees, questitems) doen niet mee.
- **Magic:** powered staves met hun ingebouwde spell, en staves die kunnen autocasten met de spell die
  je bij Speler hebt gekozen. Zonder gekozen spell rekenen ze met de sterkste standaard-spell per
  element die je met je Magic-level kunt casten (op 99: alle vier de surges). Alle elementen van
  hetzelfde niveau raken even hard, dus alleen een zwakte van het monster maakt verschil (bijv. fire
  tegen Vorkath). Zonder zwakte kiest de app wind: die heeft alleen air runes en een catalytic rune
  nodig.

Past de dart die je bij Uitrusting hebt gekozen niet in je blowpipe (bijv. dragon darts in een
rosewood blowpipe), dan rekent de app met de sterkste dart die wel past.

Levels, prayers, potions en de rest van de uitrusting blijven gelijk. Bij gelijke DPS staat het
gewone, oudste item (laagste item-nummer) voorop. Weggelaten worden: cosmetische varianten, lege of
kapotte versies en (standaard) items die alleen in een minigame werken. De kolom "Kill ≈" is
HP ÷ DPS, zonder overkill; de kill-tijd bovenaan de pagina is exact.

## Hiscores

"Levels ophalen" leest de levels uit de officiële OSRS-hiscores, via de proxy van de OSRS Wiki (Jagex
staat geen verzoeken uit een browser toe). Combat levels gaan naar de speler; de overige levels
(Slayer, Hunter …) gebruikt de app voor de level-eisen. Een rank krijgen alleen de beste 2 miljoen
spelers per skill, maar de hiscores geven het level en de XP ook daarbuiten (met rank −1). De app
gebruikt die levels gewoon. Alleen een skill zonder XP in de hiscores blijft ongewijzigd.

## Standaard-sets en sets vergelijken

Bij Uitrusting kies je uit een lijst met bekende sets per vechtstijl (van rune en leather tot torva,
masori en ancestral). Een set trekt alleen zijn eigen stukken aan; de andere slots blijven zoals ze
zijn. Achter een set staat welke levels je nog mist (de hoogste eis per skill van alle stukken).

"Vergelijk met een andere set" zet de huidige set opzij als Set A (B, C …) en opent "Sets
vergelijken". Daar staat per set de max hit, accuracy, DPS en kill-tijd, het verschil in DPS met je
huidige setup, en welke slots anders zijn.

## Mijn bank

"Mijn bank" bewaart welke uitrusting je hebt (in de browser, localStorage). Importeren kan uit de
RuneLite-plugin Bank Memory (per regel item-id, naam en aantal), met een lijst itemnamen, of met het
JSON-bestand dat de app zelf exporteert. Herkennen gaat eerst op item-id (ook varianten via
`equipment_aliases.json`), daarna op naam, ook in de schrijfwijze uit de game ("Toxic blowpipe
(empty)"). Alle versies van een item tellen als in bezit: wie een lege blowpipe heeft, kan hem
opladen. Alles is optioneel: levels kun je zelf invullen, uit de hiscores halen of niet opgeven
(dan rekent de app met 99), en de bank kun je importeren, zelf afvinken of niet gebruiken.

## Beste setup uit je bank

De optimizer (`optimizeGear`) zoekt voor één vechtstijl de uitrusting met de hoogste DPS uit je bank
(en, als je dat aanvinkt, uit wat je zelf kunt maken). Eerst het beste wapen met ammo en stijl uit de
ranglijst, daarna per slot het beste item, en dat herhaald tot er niets meer verbetert. Alleen items
waarvan je de level-eisen haalt, doen mee. Alleen DPS telt; defence en prayer-bonus niet. Een item
dat geen DPS toevoegt, komt er niet in: zo'n slot blijft leeg (of houdt wat je al droeg). Ammo die
het gekozen wapen niet gebruikt, gaat eruit, en bij autocast gaat de spell mee.

Is je bank in deze browser nog leeg, dan opent "Uit mijn bank" het blok Mijn bank met de stappen om
te importeren. Staat je bank op "Niet gebruiken", dan zet de knop hem weer aan en zoekt meteen.

## Maak-eisen

`npm run sync-recipes` haalt de recepten van de OSRS Wiki op (de gestructureerde tabel `recipe`) en
bewaart per uitrustingsitem de makkelijkste manier om het te maken, bijvoorbeeld 78 Fletching voor de
Toxic blowpipe en 49 Magic voor Ruby bolts (e). Recepten zonder skill-eis (vergiftigen, opladen) tellen
niet mee. Een item telt als "zelf te maken" als je alle levels haalt; een skill waarvan het level
onbekend is (zonder hiscores), telt als niet gehaald.

## Loadouts en deeplinks

Loadouts bewaren de speler-kant van een instelling (levels, gear, stijl, potion, prayer, spell) in de
browser en worden vergeleken tegen het monster dat je nu hebt gekozen. Een deeplink zet de hele
instelling gecomprimeerd in het #-deel van de URL; er gaat niets naar een server. Je RuneScape-naam
gaat niet mee: levels uit de hiscores worden in de link gewone ingevulde levels. "Kopieer voor
Discord" zet zo'n link met de uitkomst als korte tekst op je klembord.

## Special attacks

De special attack komt uit dezelfde rekenkern (`getSpecCalc`), met de velden die de wiki-calculator
toont: max hit (inclusief schade over tijd), accuracy, gemiddelde schade per spec, DPS met
onbeperkt energie en DPS van alleen de specs met het opladen meegerekend (10% energie per 30
seconden, met Lightbearer per 15 seconden). Hoe vaak je kunt speccen volgt daaruit: schade per spec
÷ DPS van alleen de specs. Wapens waarvan de wiki de spec (nog) niet uitrekent, krijgen een melding
in plaats van getallen. De golden tests leggen voor alle scenario's ook de special attack vast.

## Kill-tijd en de verdeling ervan

De gemiddelde kill-tijd is `getTtk`: het verwachte aantal hits tot de kill (met overkill) maal de
aanvalssnelheid. De grafiek gebruikt `getTtkDistribution`: per tick de kans dat het monster dan
dood is, met de eerste aanval op tick 1 (zoals de grafiek van de wiki). Zonder effecten die van de
HP van het monster afhangen, is het gemiddelde van de verdeling daarom (aanvalssnelheid − 1) ticks
lager dan de kill-tijd. Bij zulke effecten (ruby bolts (e), Vardorvis …) rekent de verdeling per
HP-waarde opnieuw en is ze nauwkeuriger. De berekening stopt als er minder dan 0,01% kans over is.

## Upgrade-advies

Elke regel is één wijziging ten opzichte van de huidige setup: een ander item in één slot (bij een
blowpipe de dart), een hoger level (+1, +5 en 99) of een andere prayer of potion. Wapens staan in de
ranglijst. Om het snel te houden, slaat het advies items over die nooit de beste kunnen zijn: een
item zonder eigen effect telt alleen via de aanvalsbonus van de stijl en de bijbehorende
strength-bonus, dus een item dat op beide niet beter is dan een ander gewoon item, valt af. Items die
de rekenkern bij naam kent (void, slayer helmet, salve amulet …; lijst via `npm run engine-items`)
rekent het altijd volledig door. Een test vergelijkt de uitkomst met alles uitproberen. De
prayer-levels (bijv. 74 voor Rigour) en Herblore-levels voor potions komen van de OSRS Wiki.

## Items die je in de gewone game niet gebruikt

`npm run sync-requirements` markeert items uit minigames en spelmodi op hun interne naam in de cache
(The Gauntlet, Barbarian Assault, LMS, PvP Arena …) en daarnaast via categorieën op de OSRS Wiki:
alle Leagues, Deadman Mode (seizoensitems) en verdwenen content (bijv. de Wilderness champion
amulet). Een League-item met dezelfde stats als een gewoon item (een ornament-variant zoals de
Abyssal whip (or)) doet gewoon mee; echte League-items zoals V's helm niet. Uitzonderingen op die
regel: (bh)-items (alleen in PvP-gebieden te gebruiken, ook voor PvM), echo-items uit Leagues en
(beta)-items tellen nooit mee, ook niet met dezelfde stats als een gewoon item. Met "Ook items uit
minigames, Leagues en Deadman" in de ranglijst kun je ze toch zien. De beloningen uit Barbarian
Assault (Penance-uitrusting zoals de fighter torso) draag je overal en tellen dus gewoon mee; alleen
de BA-pijlen werken alleen in de minigame.

## Level-eisen

De level-eisen komen uit de game-cache (`npm run sync-requirements`): per item maximaal zeven eisen
om het te dragen, plus bij ranged-items het Ranged-level om het te gebruiken (bijv. 46 voor ruby
bolts (e)). Sommige items hebben daar geen eis, terwijl ze er in de game wel een hebben (bijv. de
Hueycoatl hide coif: 70 Ranged en 40 Defence). Voor die items komt de eis uit de Skill Guide van de
game (tabel `skill_features`): alleen de gidsen van combat-skills, alleen eisen in combat-skills,
Agility en Slayer, en niet het betoveren van bolts, zegenen of maken. Zo'n regel geldt voor het item
van het icoon en voor de stukken die de tekst opsomt ("Mixed hide top, cape, and boots"). Een
groepsregel zoals "Rune armour" geldt alleen voor het icoon (de rune med helm). Voor losse stukken
van bekende sets die dan nog geen eis hebben (Ahrim's hood, Dharok's platebody, void, mystic …) staat
er een korte lijst in het script, nagekeken op de wiki. Een eis naar de hele set kopiëren kan niet:
binnen een set verschillen de eisen soms (de Guthix d'hide body vraagt 40 Defence, de chaps niet).
Tot slot krijgt een versie zonder eis (Locked, Broken) de eis van een versie met dezelfde naam, en
een variant zoals "Rune platebody (g)" of "Void knight top (or)" die van het basisitem; niet bij
Castle Wars-capes, want die zijn geen variant. Bij oude items die nergens een eis hebben, kan die
dus nog ontbreken. Eisen buiten combat (Slayer, Hunter …) worden getoond, maar tellen niet mee bij
"Alleen wat ik kan dragen", omdat de app die levels niet kent.

## XP per uur

XP per uur = DPS × 3.600 × XP per schadepunt. Ranged: 4 XP (longrange 2 ranged + 2 defence), plus
1⅓ hitpoints-XP. De Gemstone Crab geeft 12,5% minder XP (factor 0,875, overgenomen uit de geteste
ranged-calculator). Andere monster-specifieke XP-bonussen en de basis-XP van spells zitten nog niet
in de data.

## Tests

- **Tests van de wiki zelf** (`src/engine/wiki/tests/`): 344 tests, waaronder scenario's die in de
  game zijn nagemeten. Ze draaien op onze data en onze build van de rekenkern.
- **Golden tests** (`tests/golden/`): de startwaarden van de website, de ToA-HP en 45 scenario's,
  elk met max hit, accuracy, DPS, special attack, kill-tijd en de verdeling van de kill-tijd.
  De verwachte waarden komen uit de referentieroute van de wiki (hun eigen testhulpmiddelen);
  de tests controleren dat onze publieke API met onze eigen typen exact hetzelfde uitrekent.
- **Unit tests** per formule (`src/engine/formulas.test.ts`) en voor de koppeling.
- **Alle monsters** (`tests/golden/all-monsters.test.ts`): elk van de 2.927 monsters (elke versie)
  met een wisselende setup (melee, ranged, magic, met o.a. scythe, fang, dragon hunter crossbow,
  salve amulet, slayer helm op taak, Tumeken's shadow, Ice Barrage; ToA op raid level 300, CoX met
  drie spelers, de eerste fase waar die bestaat). Max hit, accuracy en DPS zijn exact gelijk aan de
  referentieroute van de wiki. Deze test vond één verschil: Jhallan staat twee keer in de data met
  dezelfde naam, id en versie maar andere stats; de app rekent nu met dezelfde (de eerste) die hij
  toont.
- **Upgrade-advies** (`tests/golden/upgrades.test.ts`): het overslaan van items verandert het beste
  item per slot niet (vergeleken met alles uitproberen).
- **Browsertests** (`tests/e2e/`, `npm run e2e`): de gebouwde app in Chromium op desktop en
  telefoon, inclusief een axe-controle op toegankelijkheid.
