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

- **Ranged:** elk ranged wapen met elk van zijn ranged-stijlen en alle ammo die het volgens de
  wiki-calculator kan gebruiken (`ammoApplicability`), en elke blowpipe met de darts die erin passen
  (OSRS Wiki, "Blowpipe"): camphor tot mithril, ironwood tot adamant, rosewood tot rune, en de toxic
  (en blazing) blowpipe alle darts.
- **Melee:** elk wapen met elk van zijn melee-stijlen. Unarmed-items (greegrees, questitems) doen
  niet mee.
- **Magic:** powered staves met hun ingebouwde spell, en staves die kunnen autocasten met de spell die
  je bij Speler hebt gekozen. Zonder gekozen spell rekenen ze met de sterkste standaard-spell per
  element die je met je Magic-level kunt casten (op 99: alle vier de surges). Alle elementen van
  hetzelfde niveau raken even hard, dus alleen een zwakte van het monster maakt verschil (bijv. fire
  tegen Vorkath). Zonder zwakte kiest de app wind: die heeft alleen air runes en een catalytic rune
  nodig. De regel noemt de spell, en klikken neemt die spell over.
- **Salamanders** staan in alle drie, met hun tar: Scorch (melee), Flare (ranged) en Blaze (magic).

Past de dart die je bij Uitrusting hebt gekozen niet in je blowpipe (bijv. dragon darts in een
rosewood blowpipe), dan rekent de app met de sterkste dart die wel past.

Per wapen (en ammo) telt de beste aanvalsstijl, ook bij ranged: de stance van je huidige wapen zegt
niets als dat een melee- of magic-wapen is; bij autocast telt ook de beste spell. Levels, prayers,
potions en de rest van de uitrusting blijven gelijk. Met alleen de items uit je bank telt, als je
geen passende ammo hebt, de ammo uit je setup (als die bij het wapen past; anders valt het wapen af),
en bij een blowpipe zonder passende losse darts de dart uit je setup, als die erin past: die zit in
de blowpipe en staat niet in een bankexport. Bij gelijke DPS staat het gewone, oudste item (laagste
item-nummer) voorop, en blijft van de stijlen en spells de eerste staan (bij magic dus wind).
Weggelaten worden: cosmetische varianten, lege of kapotte versies (ook Barrows-items op 0; van
Barrows telt de onbeschadigde versie) en (standaard) items die alleen in een minigame werken. De
kolom "Kill ≈" is HP ÷ DPS, zonder overkill; de kill-tijd bovenaan de pagina is exact. Verbergt
"Alleen wat ik kan dragen" sterkere wapens, dan noemt de ranglijst er tot drie, met het level dat je
mist.

**Rekentijd.** Een volledige ranged-ranglijst is zo'n 2.800 pogingen (wapen × ammo × stijl). Om die
vlot te houden, zonder iets aan de uitkomst te veranderen:

- Het monster wordt per ranglijst één keer opgebouwd (en bevroren, zodat de rekenkern het niet kan
  wijzigen), niet per poging.
- Per poging rekent de ranglijst alleen de DPS uit; max hit, accuracy en XP alleen voor de beste stijl
  per wapen en ammo, uit dezelfde berekening.
- De bonussen van de uitrusting rekent de ranglijst één keer per uitrusting uit, niet per stijl: de
  stijlen van een wapen met dezelfde ammo hebben dezelfde bonussen (alleen Manual Cast en de
  cast-stances tellen apart, voor Tumeken's shadow en Virtus). Dat scheelt veel, want de wiki zoekt
  daarvoor bij elk item het basisitem op door alle varianten te doorlopen.
- Ook bij het aanmaken van elke berekening zoekt de rekenkern de basisitems op; dat doen we via een
  opzoektabel, met dezelfde uitkomst.

De beste setup en het upgrade-advies rekenen op dezelfde manier. Een test vergelijkt de ranglijst
regel voor regel met de gewone berekening (`calculate`) per poging, voor zes gevechten en alle drie
de vechtstijlen. Een volledige ranged-ranglijst kost zo in Node ongeveer 0,6 s in plaats van 2,5 s.

## Hiscores

"Levels ophalen" leest de levels uit de officiële OSRS-hiscores, via de proxy van de OSRS Wiki (Jagex
staat geen verzoeken uit een browser toe). Combat levels gaan naar de speler. De overige levels
(Agility, Slayer, Crafting …) bewaart de app apart, ook als je daarna weer zelf invult; ze tellen
mee voor de level-eisen (bijv. "Alleen wat ik kan dragen") en de maak-eisen ("… of zelf kan
maken"). Zelf invullen kan alleen voor combat levels. Een rank krijgen alleen de beste 2 miljoen
spelers per skill, maar de hiscores geven het level en de XP ook daarbuiten (met rank −1). De app
gebruikt die levels gewoon. Geven de hiscores voor een skill geen XP, dan blijft een combat level
zoals het was; een overig level is dan onbekend (de overige levels van een eerder opgezochte naam
vervallen) en telt bij de level-eisen als gehaald.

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

## Beste setup

De optimizer (`optimizeGear`) zoekt voor één vechtstijl de uitrusting met de hoogste DPS uit je bank
(en, als je dat aanvinkt, uit wat je zelf kunt maken), of met "Voor mijn levels" uit alle items die
je met je levels kunt dragen (best in slot, of je ze hebt of niet). Eerst het beste wapen met ammo
en stijl uit de ranglijst, daarna per slot het beste item, en dat herhaald tot er niets meer
verbetert. Alleen items waarvan je de level-eisen haalt, doen mee, en geen items die je in de
gewone game niet gebruikt (zie hieronder). Alleen DPS telt; defence en prayer-bonus niet. Wat je nu draagt maar niet
tussen die items staat, gaat eerst uit; daardoor kan het voorstel lager uitkomen dan je huidige
setup, en dan staat erbij waarom. Heb je een wapen van een andere vechtstijl vast (of ging je wapen
er zo uit), dan komt er altijd het beste wapen van de gekozen stijl in, ook als dat met je huidige
prayers en potions minder DPS geeft. Staat er geen wapen voor die stijl tussen, dan verandert er
niets en meldt de optimizer dat (`noWeaponForStyle`).

Een item dat geen DPS toevoegt, komt er niet in: zo'n slot blijft leeg (of houdt wat je al droeg).
Bij gelijke DPS wint het item met de betere strength- en aanvalsbonus. Ammo die het gekozen wapen
niet gebruikt, gaat eruit. Het voorstel noemt ook een andere aanvalsstijl, dart of spell (bij
autocast), en "Overnemen" neemt alleen over wat het voorstel noemt.

Is je bank in deze browser nog leeg, dan opent "Uit mijn bank" het blok Mijn bank met de stappen om
te importeren. Staat je bank op "Niet gebruiken", dan zet de knop hem weer aan en zoekt meteen.

## Maak-eisen

`npm run sync-recipes` haalt de recepten van de OSRS Wiki op (de gestructureerde tabel `recipe`) en
bewaart per uitrustingsitem de makkelijkste manier om het te maken, bijvoorbeeld 78 Fletching voor de
Toxic blowpipe en 49 Magic voor Ruby bolts (e). Recepten zonder skill-eis (vergiftigen, opladen) tellen
niet mee. Een item telt als "zelf te maken" als je alle levels haalt; een skill waarvan het level
onbekend is (zonder hiscores), telt als niet gehaald. Met "Niet opgeven" telt elk recept, net als
met level 99 in alle skills.

## Loadouts en deeplinks

Loadouts bewaren de speler-kant van een instelling (levels, gear, stijl, potion, prayer, spell) in de
browser en worden vergeleken tegen het monster dat je nu hebt gekozen. Een deeplink zet de hele
instelling gecomprimeerd in het #-deel van de URL; er gaat niets naar een server. Je RuneScape-naam
gaat niet mee: levels uit de hiscores worden in de link gewone ingevulde levels. "Kopieer voor
Discord" zet zo'n link met de uitkomst als korte tekst op je klembord. Een link werkt ook in een
tabblad waar de app al openstaat (dan verandert alleen het #-deel). Na het laden haalt de app de
link uit de adresbalk, zodat herladen je latere wijzigingen niet vervangt door die van de link.

Van het monster bewaart de instelling (en dus ook een link) de naam, de versie en het id. Sommige
monsters staan meer dan eens met dezelfde naam en versie in de data, elk met een eigen id en
andere stats: Metzli valt aan met magic of met ranged, de Outlaw uit Mudfoot's Big Adventure is er
als ranger, mage en warrior (level 6, 6 en 8), en de Totems van de Nightmare met en zonder zwakte
voor fire. De keuzelijst Versie toont ze apart. Zou het label gelijk zijn, dan komt er een kort
detail bij: het eerste van aanvalsstijl, level, HP, Defence en zwakte dat verschilt ("Standaard
(ranged)", "Before confrontation (slash)"). Monsters die alleen in id en plaatje verschillen
(Fortress Guard vijf keer, Xamphur, Assassin) zijn één keuze (`src/data/monsterVersions.ts`). Een
oudere link of opgeslagen instelling zonder id krijgt, zoals voorheen, de eerste met die naam en
versie. Jhallan staat twee keer in de data met hetzelfde id, dezelfde naam en dezelfde versie: met
1500 HP en met 1 HP (de klonen). De app en de rekenkern zoeken een monster op id, naam en versie
en rekenen dus allebei met de eerste; de klonen zijn niet apart te kiezen.

Staat de app in meer tabbladen open, dan blijven loadouts, bank en inventaris gelijk: slaat een
tabblad ze op, dan lezen de andere tabbladen ze opnieuw in (`src/state/sync.ts`). De instelling zelf
(monster, levels, gear) houdt elk tabblad voor zich, zodat je twee setups naast elkaar kunt
bekijken; na het herladen zie je de instelling die je het laatst hebt gewijzigd.

Een link, de opgeslagen instelling en elke opgeslagen loadout worden bij het openen gecontroleerd
(`sanitizeSetup` in `src/state/setup.ts`), ook als ze van dezelfde versie zijn. Wat ontbreekt of
niet klopt, krijgt de standaardwaarde: een onbekende potion of prayer valt weg, net als een
ongeldig monster-id, levels worden begrensd op 1–99 (een ontbrekend level wordt 99) en alleen
item-id's in bekende slots blijven staan. Zonder monster, levels of uitrusting is er niets te
herstellen: zo'n link wordt genegeerd en zo'n loadout valt weg. Kan de calculator een instelling
toch niet tonen, dan zie je een melding met een knop om opnieuw te beginnen met de
standaardinstelling; je bank en loadouts blijven dan bewaard.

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
HP-waarde opnieuw en is ze nauwkeuriger. De berekening stopt als er minder dan 0,01% kans over is,
of na 1.000 aanvallen (`TTK_DIST_MAX_ITER_ROUNDS`). Bij een lange kill is de verdeling daar
afgekapt: met een Rune crossbow en Runite bolts tegen de Corporeal Beast duurt een kill gemiddeld
1:15:08, maar de verdeling stopt bij 49:58, en dan is vrijwel geen kill klaar. De app noemt alleen
de delen die binnen die grens vallen (de snelste 10%, de helft, 9 van de 10 …) en zegt tot welke
tijd de rekenkern rekent en welk deel van de kills dan klaar is. Komt minder dan 10% van de kills
binnen de grens, dan vervallen de grafiek en de tabel.

## Upgrade-advies

Elke regel is één wijziging ten opzichte van de huidige setup: een ander item in één slot (bij een
blowpipe de dart), een hoger level (+1, +5 en 99) of een andere prayer of potion. Wapens staan in de
ranglijst. Om het snel te houden, slaat het advies items over die nooit de beste kunnen zijn: een
item zonder eigen effect telt alleen via de aanvalsbonus van de stijl en de bijbehorende
strength-bonus, dus een item dat op beide niet beter is dan een ander gewoon item, valt af. Items
die de rekenkern bij naam kent (void, slayer helmet, salve amulet …), ook aan een stukje van de naam
(Virtus: `includes('Virtus')`; lijst via `npm run engine-items`), rekent het altijd volledig door.
Een test vergelijkt de uitkomst met alles uitproberen. Bij gelijke winst staat het item met de
betere strength- en aanvalsbonus voorop, en bij een blowpipe stelt het advies alleen darts voor die
erin passen. De prayer-levels (bijv. 74 voor Rigour) en Herblore-levels voor potions komen van de
OSRS Wiki.

## Items die je in de gewone game niet gebruikt

`npm run sync-requirements` markeert items uit minigames en spelmodi op hun interne naam in de cache
(The Gauntlet, Barbarian Assault, LMS, PvP Arena …) en daarnaast via categorieën op de OSRS Wiki:
alle Leagues, Deadman Mode (seizoensitems) en verdwenen content (bijv. de Wilderness champion
amulet). Een League-item met dezelfde stats als een gewoon item (een ornament-variant zoals de
Abyssal whip (or)) doet gewoon mee; echte League-items zoals V's helm niet. Uitzonderingen op die
regel: (bh)-items (alleen in PvP-gebieden te gebruiken, ook voor PvM), echo-items uit Leagues en
(beta)- en "(unobtainable item)"-items tellen op hun naam nooit mee, ook niet met dezelfde stats als
een gewoon item. Met "Ook items uit minigames, Leagues en Deadman" in de ranglijst kun je ze toch
zien. Van Barbarian Assault gelden alleen de items uit het spel zelf (de Barbed, Blunt, Bullet en
Field arrow) als minigame-item; de beloningen van Commander Connad (Fighter torso, Penance skirt,
de hats, Runner boots en Penance gloves) draag je overal en doen gewoon mee.

Ook Bounty Hunter-items herkent het script aan hun interne naam ("alleen in Bounty Hunter"): de
(bh)-versies van de uitrusting van de Ancient Warriors (Vesta's longsword (bh), Zuriel's robe top
(bh) …) en de wapens met een imbue scroll (Abyssal dagger (bh), Dark bow (bh) …) werken alleen in
PvP-gebieden (Daimon's Crater, Castle Wars, Clan Wars, Soul Wars, de TzHaar Fight Pit en de
gevechtsringen in een huis of Clan Hall), en Vesta's blighted longsword alleen op Bounty
Hunter-werelden. De cosmetische Bounty Hunter-items (de hats, de (cr)- en (or)-versies) doen gewoon
mee. Items die je alleen tijdens een quest gebruikt, staan met de hand in `RESTRICTED_ITEMS`: de
Silvthrill ballista en javelin ("alleen in The Blood Moon Rises").

## Level-eisen

De level-eisen komen uit de game-cache (`npm run sync-requirements`): per item maximaal zeven eisen
om het te dragen, plus bij ranged-items het Ranged-level om het te gebruiken (bijv. 46 voor ruby
bolts (e)). Bij gemaakte items zet de cache in dezelfde velden het level om ze te maken,
bijvoorbeeld 62 Crafting bij de Fire battlestaff en 58 Fletching bij de Camphor blowpipe (empty).
Het script laat daarom Crafting, Fletching, Smithing, Herblore, Cooking en Construction weg
(`MAKE_LEVEL_SKILLS`); die staan in de cache nooit als eis om te dragen. Eisen buiten combat die
overblijven: Agility (crystal armour, Bow of Faerdhinen), Slayer (leaf-bladed wapens, Boots of
Brimstone) en Firemaking (Bruma torch).

Niet elke eis staat in de cache: bij veel, vooral oudere items ontbreekt hij, en ook bij nieuwere
(bijv. de Hueycoatl hide coif: 70 Ranged en 40 Defence). Geeft de cache een item geen eis, dan vult
het script die aan (`deriveRequirements`), in deze volgorde:

1. Een lijst die per item op de OSRS Wiki is nagekeken (`MANUAL_REQUIREMENTS`):
   - battlestaves, ook de elementaire en de combinatie-battlestaves (lava, mud, steam, smoke, dust,
     mist): 30 Attack en 30 Magic;
   - mystic staves: 40 Attack en 40 Magic (de Mystic smoke staff heeft die eis al in de cache);
   - ongeladen, lege en inactieve versies die je wel kunt dragen, met de eis van de geladen versie:
     Bryophyta's staff (uncharged), Scythe of Vitur (uncharged), Thammaron's sceptre en Accursed
     sceptre (u) en (au), Viggora's en Ursine chainmace (u), de lege tomes en de inactieve crystal
     helm, body en legs;
   - een selectie veelgebruikte items met hoge bonussen waarvoor de cache ook in de gewone versie
     geen eis heeft: de ancient sceptres, Iban's staff, mystic gloves en boots, Crystal halberd en
     shield, Dragon halberd en battleaxe, Sarachnis cudgel, de rune-wapens (longsword, warhammer,
     battleaxe, halberd, mace, claws, dagger, spear), de vergiftigde versies van dragon dagger,
     dragon spear, dragon hasta en abyssal dagger, de salamanders, de blessed d'hide bodies, granite
     body en boots, de Slayer helmet en de steel- tot adamant full helm, en een paar Bounty
     Hunter-wapens (bh).
2. De Skill Guide van de game (tabel `skill_features` in `dump.dbrow`): alleen de gidsen van
   combat-skills, alleen eisen in combat-skills, Agility en Slayer, en niet het betoveren van bolts,
   zegenen of maken. Zo'n regel geldt voor het item van het icoon en voor de stukken die de tekst
   opsomt ("Mixed hide top, cape, and boots"). Een groepsregel zoals "Rune armour" geldt alleen voor
   het icoon (de rune med helm). De gids werkt per naam en noemt bij een groep soms maar één skill:
   bij de Rune en Dragon halberd alleen Strength, terwijl ze ook 40 en 60 Attack vragen. Daarom gaat
   de nagekeken lijst voor; wijkt de gids daarvan af, dan meldt het script dat.
3. Een korte lijst losse stukken van bekende sets die dan nog geen eis hebben
   (`WIKI_REQUIREMENTS`: Ahrim's hood, Dharok's platebody, void, granite legs, lunar …), nagekeken
   op de wiki. Een eis naar de hele set kopiëren kan niet: binnen een set verschillen de eisen soms
   (de Guthix d'hide body vraagt 40 Defence, de chaps niet).

Ook skillcapes en max capes hebben hun eis niet in de cache; het script leidt die af uit de naam
(`capeRequirements`): een skillcape en de hood vragen 99 in die skill, een max cape en de max hood
99 in alle skills. Zo stelt de beste setup geen Dizana's max cape voor aan wie 66 Ranged heeft.

Tot slot krijgt een versie zonder eis (Locked, Broken, Empty …) de eis van een versie met dezelfde
naam, en een variant zoals "Rune platebody (g)", "Lava battlestaff (or)" of "Void knight top (or)"
die van het basisitem (`inheritRequirements`); niet bij Castle Wars-capes, want die zijn geen
variant. Zo krijgen ook de lege Camphor-, Ironwood- en Rosewood-blowpipe, die je niet kunt dragen,
de eis van de geladen versie in plaats van het Fletching-level uit de cache, en de Sanguinesti
staff (uncharged) 82 Magic (de cache geeft hem de optie Wield). Een variant zonder eigen regel
krijgt ook in de app de eisen van het basisitem (via `canonicalItemId`). Geeft de cache na een sync
zelf een eis, dan wint de cache.

Behalve de Skill Guide is er geen automatische bron. De wiki heeft de eisen niet als
gestructureerde data (geen veld in een Bucket of infobox, alleen tekst op de itempagina's), en
osrsreboxed-db (eisen per item) is sinds 2024 niet bijgewerkt: waar het en de cache allebei een eis
geven, is maar 84% gelijk. Daardoor hebben nog 3.127 van de 4.688 items buiten minigames en
spelmodi geen eis. Veel daarvan hebben ook echt geen eis (de meeste ringen en amuletten, bronze- en
iron-uitrusting, de Fire cape), maar de app controleert bijvoorbeeld niet: steel- tot
adamant-wapens en -armour die de Skill Guide niet noemt (Mithril scimitar 20 Attack, Adamant
platebody 30 Defence), de god-versies van rune armour (Saradomin platebody 40 Defence), de meeste
Bounty Hunter-armour (bh) en gereedschap dat ook een wapen is (Dragon axe 60 Attack). Quest- en
diary-eisen (Regicide voor de Dragon halberd …) controleert de app nooit.

De eisen tellen mee bij "Hiervoor heb je nodig" in de uitkomst, "Alleen wat ik kan dragen" in de
ranglijst en het upgrade-advies, en in de optimizer. Combat levels komen van de speler, levels
buiten combat uit de hiscores; een skill waarvan het level onbekend is, telt als gehaald. Met "Niet
opgeven" rekent de app met level 99 en tellen de eisen niet mee.

## XP per uur

XP per uur = DPS × 3.600 × XP per schadepunt. Ranged: 4 XP (longrange 2 ranged + 2 defence), plus 1⅓
hitpoints-XP. Magic: 2 magic-XP; defensief casten en een powered staff op Longrange geven 1⅓ magic +
1 defence (zoals de OSRS Wiki), ook plus 1⅓ hitpoints-XP. De Gemstone Crab geeft 12,5% minder XP
(factor 0,875, overgenomen uit de geteste ranged-calculator). Andere monster-specifieke XP-bonussen
en de basis-XP van spells zitten nog niet in de data.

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
  telefoon, inclusief een axe-controle op toegankelijkheid; op een smalle telefoon (360 px) alleen de
  tests waarbij de breedte uitmaakt (opmaak, meelopende balk, toegankelijkheid). Naast de
  hoofdroutes (`app.spec.ts`) zijn er tests voor links en opslag (`links.spec.ts`), invoervelden en
  zoeken (`inputs.spec.ts`), de kaarten met uitkomst, bank, optimizer en ranglijst
  (`cards.spec.ts`), monsterversies (`monsters.spec.ts`) en de skill calculator en
  trainingsplanner (`skills.spec.ts`).
