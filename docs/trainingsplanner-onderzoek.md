# Onderzoek trainingsplanner

Onderzoek van 1 december 2026 voor de trainingsplanner (zie [trainingsplanner.md](trainingsplanner.md)).
Alles komt van de live OSRS Wiki; er is niets uit het geheugen ingevuld.

## Werkwijze

- **Quests, lampen en volgorde** komen automatisch van de wiki met `npm run sync-quests`: de
  pagina's _Quest experience rewards_, _Module:SkillChoice_, _Antique lamp_ (regels voor diaries en
  het Varrock Museum), _Optimal quest guide_ en _Optimal quest guide/Ironman_, en de bucket
  `quest` (eisen per quest).
- **Tears of Guthix** volgt de formules van de pagina _Tears of Guthix (minigame)_.
- **Trainingsmethodes** zijn per skill samengesteld uit _&lt;Skill&gt; training_ en
  _Ironman Guide/&lt;Skill&gt;_, aangevuld met de pagina's van minigames en activiteiten. Per methode
  staat de bron (pagina en sectie) in het veld `source`. Waar de wiki geen XP per uur noemt, is de
  rate afgeleid uit XP per actie en een realistisch aantal acties per uur; dat staat dan in de
  toelichting van de methode en hieronder bij de onzekerheden. GP per XP gebruikt de
  Grand Exchange-prijzen van de wiki op 1 december 2026 en verandert dus mee met de markt.

## Herblore naar 70 als nieuwe ironman

Uitgerekend met de planner (ironman, optimale ironman-questgids vanaf het begin, strategie
"slimst"):

| Route                                                                                        | Herblore-XP | Level |
| -------------------------------------------------------------------------------------------- | ----------- | ----- |
| Alleen de vaste XP van quests                                                                | 35.351      | 39    |
| Quests + lampen + easy/medium diaries, zoals de gids ze op Herblore zet                      | 568.351     | 67    |
| Daarbij de lampen van alle 12 hard diaries op Herblore                                       | 747.151     | 70    |
| Alleen Tears of Guthix, 52 weken met 200 quest points (als Herblore je laagste skill blijft) | ±510.000    | 66    |

- De ironman-gids zet bijna alle lampen op Herblore. Je komt daarmee op 67 na While Guthix Sleeps;
  de gids zegt zelf: train Herblore tot 70 vóór Song of the Elves (stap 239). Song of the Elves
  (+40.000) en de tomes van The Blood Moon Rises (6 × 30.000, vanaf 70) helpen dus niet om 70 te
  halen.
- Het gat van 67 naar 70 is 169.277 XP: ±665 super defences en ±442 antifire potions (snelst en
  slimst), of ±1.693 super attacks (goedkoopst: eye of newt koop je in een shop).
- Zonder quests kost 3 → 70 ±737.000 XP, oftewel ruim 6.000 potions en dus ruim 6.000 herbs. Daarom
  raden de wiki-gidsen aan om lampen op Herblore te zetten en elke potion te maken waarvoor je de
  spullen hebt.
- Herbs komen vooral uit herb runs, Kingdom of Miscellania (10 workers op kruiden), Slayer-drops,
  Herbiboar (80 Hunter), chaos druids en master farmers. Na de hard Desert Diary maakt Zahur
  unfinished potions voor 200 coins per stuk; vanaf 60 Herblore is Mastering Mixology een nuttige
  bestemming voor herbs waarvoor je geen secondaries hebt.

## Per skill

### Agility

14 methodes. Bestand: `src/planner/methods/agility.json`.

**Ironman.** De Ironman Guide raadt aan de trage eerste levels over te slaan met quest-XP (Recruitment Drive, The Tourist Trap tweemaal op Agility, The Grand Tree en Death on the Isle brengen je naar circa level 36) en daarna Rooftop Agility Courses te lopen voor marks of grace: de graceful outfit en amylase crystals voor stamina potions. Van 40 tot 60 is de Brimhaven Agility Arena het snelst (circa 50–60k XP/u, met amylase packs via Brimhaven vouchers); de Colossal Wyrm Agility Course (50+, na Children of the Sun) is een rustig alternatief dat via blessed bone shards ook Prayer-XP geeft. Vanaf 72 is de Hallowed Sepulchre (Sins of the Father) de snelste methode; loot daar altijd de Grand Hallowed Coffin vanwege de ring of endurance, en verzamel desgewenst vampyre dust, planks met steel nails en cosmic runes om ook de andere kisten te openen. De Prifddinas Agility Course (75+, Song of the Elves) is het rustigere alternatief en levert crystal shards op. Agility vraagt vrijwel geen inventaris, dus combineer het met High Alchemy of dart-fletching; Barbarian Fishing levert daarnaast passief Agility-XP op.

**Normaal account.** Voor een normaal account sla je de eerste levels grotendeels over met quests (tot circa 33) en train je daarna in de Brimhaven Agility Arena (20–47), de Wilderness Agility Course (47/52–62, ook zeer winstgevend) en vanaf 62 in de Hallowed Sepulchre, die rond 87+ circa 95–105k XP/u geeft en met de Grand Hallowed Coffin winstgevend wordt. Rooftop Agility Courses en de Prifddinas Agility Course zijn langzamere maar rustigere alternatieven met marks of grace of crystal shards. De Agility Pyramid (30+) en de Wilderness Agility Course zijn de beste opties om tijdens het trainen geld te verdienen; de nieuwe Prison of Ræun (65+, na The Graveyard) geeft circa 70k XP/u en volgens de wiki de snelste marks of grace.

Onzekerheden en keuzes:

- Prison of Ræun (uitgebracht op 25 november 2026) staat nog niet in "Agility training" of de Ironman Guide; de rates (±70k actief, ±47k AFK) komen van de pagina van de course. Marks of grace per uur en de waarde van de kisten zijn niet bekend, dus GP/XP is onbekend.
- Brimhaven Agility Arena: de wiki noemt per sectie andere cijfers (28k–60k XP/u). Gebruikt: 30k op 20 en 50k op 40. De Ironman Guide vindt de arena op level 20 niet de moeite waard, de trainingsgids wel.
- Hallowed Sepulchre: mix van de trainingsgids (privé-instance) en de "realistische" tabel uit de Ironman Guide. Verdieping 4 en 5 vragen sinds augustus 2026 77 en 87 Agility.
- De pagina van de Colossal Wyrm-course is sinds augustus 2026 verouderd (langere ronden); volgens de update bleef de XP per uur ongeveer gelijk, dus 31k/42k is aangehouden.
- Rooftop-rates zonder diary-bonussen; bij Seers' het midden tussen met en zonder de teleport van de hard diary.
- GP/XP komt uit money-making-gidsen en GE-prijzen van 1 december 2026 en schommelt.
- Barbarian Fishing: de Agility-XP hangt af van je Fishing-level; geplaatst op Agility 15/30/45 volgens de eisen voor trout, salmon en sturgeon.
- Niet opgenomen: Gnome Stronghold, Shayzien, Barbarian Outpost, Dorgesh-Kaan, de Penguin-course, de monkeybars in Edgeville Dungeon en Werewolf Skullball (trager of niche).

### Attack

13 methodes. Bestand: `src/planner/methods/attack.json`.

**Ironman.** De Ironman Guide/Melee raadt aan de trage eerste levels over te slaan met veilige quests (Waterfall Quest, Death Plateau, Vampyre Slayer, Tree Gnome Village, Fight Arena, The Grand Tree); hardcores doen eerst Witch's House voor extra Hitpoints. Daarna is de Gemstone Crab (na Children of the Sun) de beste vroege AFK-methode zonder voedsel, met Ammonite Crabs (Fossil Island) en Sand Crabs als alternatieven. Vanaf circa 55 Attack zijn Sulphur Naguas (Perilous Moons) snel en AFK, en omdat je moonlight potions ter plekke maakt heb je geen eigen supplies nodig; de Nightmare Zone (5 quests, ~70k XP/u met mid-game gear) is de meest AFK optie. Met degelijke stats (70+) komt volgens de gids de meeste melee-XP uit Slayer, omdat dat tegelijk gear (abyssal whip op 85 Slayer, dragon boots) en grondstoffen oplevert. Wapens: winkels tot rune, rune scimitar van fire giants, dragon scimitar na Monkey Madness I (60), dragon defender in de Warriors' Guild; super attack/strength potions maak je zelf met Herblore.

**Normaal account.** Sla de trage beginlevels over met quests (samen ruim 61k Attack XP, tot ongeveer level 45). Train daarna AFK op de Gemstone Crab (geen kosten), van 55 tot 75 op Sulphur Naguas met een twee-hits wapen (75k–130k XP/u en winstgevend) of actief op Scurrius met een bone mace. Vanaf 75 Attack zijn maniacal monkeys met Hallowfell het snelst (200k+ XP/u); de Nightmare Zone is de meest AFK optie en gargoyles (75 Slayer) leveren de meeste winst op.

Onzekerheden en keuzes:

- Voor Gemstone Crab, Sand/Ammonite Crabs, F2P-monsters en Brutus geeft de wiki geen XP/u; deze rates zijn afgeleid met de standaard max-hit- en accuracy-formules (scimitar per level-tier, strength/super strength potions, geen prayer). Ter controle reproduceert hetzelfde model de wiki-waarden van de ironman-gids voor de Dorgeshuun crossbow (14,5k–27k XP/u).
- Slayer-rates zijn afgeleid (4 combat-XP per Slayer-XP, ~30k Slayer XP/u op goede melee-taken volgens Ironman Guide/Slayer, gecorrigeerd voor reistijd) en hangen sterk af van takenlijst en gear.
- Pest Control- en Soul Wars-rates zijn afgeleid uit de XP-per-punt-tabellen met de aannames die de wiki elders gebruikt (26 PC-games/u met 6 punten; 4 SW-games/u met 35 zeal).
- Sulphur Naguas, Scurrius, Hallowfell, NMZ, Vyrewatch Sentinels en gargoyles: de wiki geeft één of twee ankerpunten; tussen- en randwaarden zijn geïnterpoleerd.
- minLevel is bij methodes zonder harde eis het startlevel dat de wiki aanraadt (bv. NMZ 60, Slayer 70, Pest Control 70, Vyrewatch 60) en niet een spelregel.
- Rates gaan uit van ongeveer gelijke melee-stats; de XP-rate wordt vooral door Strength-level en strength bonus bepaald.
- Hermit crabs op Cape Conch (Sailing-update, november 2025; vereist de start van Troubled Tortugans) zijn een nieuw crab-alternatief, maar staan nog niet in de trainingsgidsen en zijn niet opgenomen.
- GP/XP voor mains is gebaseerd op de gecachte GE-prijzen op de wiki (december 2026) en schommelt met de markt; voor Slayer is geen waarde opgegeven (null).
- Hallowfell (Mad Angel, juli 2026) is recente content; de wiki geeft alleen grove rates (200k+, tot 300k met topgear).

### Construction

9 methodes. Bestand: `src/planner/methods/construction.json`.

**Ironman.** Begin met Daddy's Home (player-owned house en een krat bouwmaterialen) en Tower of Life, en pak passieve XP bij Wintertodt en Tempoross (train Construction eerst naar ~20 voor meer XP per reparatie). De ironman-gids bouwt daarna met oak planks crafting tables (16) en oak larders (33), met teak planks teak tables (38) en teak garden benches (66), en met mahogany planks mahogany bookcases (40) en mahogany tables (52); na Dragon Slayer II zijn mounted mythical capes (50) zuinig met teak planks. Mahogany Homes (1-99) geeft de meeste XP per plank maar is trager, dus koop zo snel mogelijk de plank sack. Planks komen van plank-spawns (Barbarian Outpost, Port Khazard), Tempoross, shipwreck salvaging (met sawmill coupons), Managing Miscellania (teak/mahogany logs), Wintertodt-crates en gangsters, maar vooral van zelf gehakte logs die je laat zagen bij een sawmill (Auburnvale, Woodcutting Guild, Prifddinas), via de (demon) butler of met Plank Make.

**Normaal account.** Quests (Daddy's Home) en eventueel Mahogany Homes of de Fishing Trawler dekken de eerste levels; bouw tot 33 gewone en oak meubels. Daarna oak larders (33-52, ~460-490k/u vanaf 50 met demon butler) en vanaf 52 mahogany tables (~800-900k/u) of gnome benches (77+, ~1m/u) als snelste maar duurste route (~13 gp/xp). Goedkopere alternatieven zijn mounted mythical capes (~7 gp/xp), oak dungeon doors (74+), teak garden benches (66+) en Mahogany Homes (~1,5-5,4 gp/xp, trager maar minder klikwerk).

Onzekerheden en keuzes:

- De wiki geeft geen XP/u voor level 1-33-meubels, oak larders onder 50 (Phials/butler) en teak tables (38-66); die rates zijn afgeleid uit XP per inventory en geschatte inventories per uur.
- Fishing Cranes: XP per reparatie staat op de wiki, maar het aantal reparaties per uur (~150) is een schatting.
- Mahogany Homes: Construction training en de Mahogany Homes-pagina noemen licht verschillende rates (bijv. beginner 35-50k vs 30-35k, expert 185-210k vs 165-190k); er is een middenwaarde zonder plank sack gebruikt.
- Shipwrights' workbench (Sailing-content) noemt rates bij hoge efficiëntie; realistisch ligt het wat lager. Of er naast planks nog andere materialen nodig zijn is niet gecontroleerd.
- Wintertodt-rates zijn geschaald vanaf de solo-rate (~20k/u op 99 Construction); de alsoXp voor Firemaking/Woodcutting geldt rond level 50 en is ook geschaald.
- GP/XP-waarden komen uit de kostentabellen van de wiki (GE-prijzen december 2026, met servant waar vermeld) en schommelen met de plankprijzen.

### Cooking

12 methodes. Bestand: `src/planner/methods/cooking.json`.

**Ironman.** Volgens de Ironman Guide trainen ironmen Cooking meestal samen met Fishing, zodat de vis meteen food wordt. Quests (Cook's Assistant, Gertrude's Cat en de RFD-subquests Mountain Dwarf en Goblin generals) brengen je naar level 18; daarna raadt de guide sardines uit vis-shops (1–15), zelf gevangen trout en salmon (15–28), sweetcorn plukken en koken in Kastori (28–65) of cakes uit een oak larder in je huis (40–65) aan. Vanaf 65 komen karambwans (Tai Bwo Wannai Trio; vooral als food), servery pineapple pizzas in de Mess (geen supplies nodig) en vanaf 68 jugs of wine als snelste optie, met grapes uit de Culinaromancer's Chest, de Vinery in Hosidius of van Zulrah en Vorkath. Gebruik ranges (Lumbridge, Hosidius Kitchen na de easy Kourend & Kebos Diary) en cooking gauntlets (Family Crest) om minder te verbranden; Tempoross, Barbarian Fishing en sacred eels geven passief extra Cooking XP.

**Normaal account.** Voor een normaal account is 1-tick karambwans koken (Tai Bwo Wannai Trio, vanaf 30) het snelst met ongeveer 460k–950k XP/h, en vanaf 68 zijn jugs of wine (ongeveer 480k XP/h, erg goedkoop) de populaire keuze; level 1–30 haal je met 1-tick poison karambwans of goedkope vis. Wie AFK wil koken, kookt karambwans of vis (lobsters, monkfish, sharks, anglerfish) in de Hosidius Kitchen, wat bij hogere vissen zelfs winst oplevert. Bake Pie (Lunar Diplomacy) is een rustige, duurdere optie die ook Magic XP geeft.

Onzekerheden en keuzes:

- Rates voor lage vis (1–30), poison karambwans, Kastori-sweetcorn op 28 en wines onder 68 zijn afgeleid uit XP per actie, aantallen per uur en slagingskansen van de wiki; ze staan niet letterlijk op de wiki.
- The Mess: de wiki geeft brede ranges (pizza 80–90k zonder, 165–180k met tick manipulation; Ironman Guide 150–200k); ik heb 130k als realistisch midden voor pizzas genomen.
- GP/XP voor vis koken (−0,5) is een gewogen gemiddelde: tuna/lobster kosten licht (0,1–0,25 gp/xp), monkfish/shark/anglerfish leveren 0,2–1 gp/xp op. Voor Frankie's Fishing Emporium en sacred eels heb ik geen GP/XP gevonden (null).
- Tempoross en Barbarian Fishing geven passief Cooking XP, maar de wiki noemt geen Cooking XP per uur; ze staan daarom alleen in de samenvatting.
- Of Kastori zonder extra quests bereikbaar is na Children of the Sun heb ik niet verder gecontroleerd; Varlamore zelf vereist Children of the Sun.

### Crafting

14 methodes. Bestand: `src/planner/methods/crafting.json`.

**Ironman.** Sla de eerste levels over met quests (o.a. Sheep Shearer, Goblin Diplomacy, Misthalin Mystery, Murder Mystery, Observatory Quest, Death on the Isle en Elemental Workshop I/II, samen ~24k XP tot ongeveer level 35); flax spinnen bij Seers' Village, gouden sieraden en gratis molten glass op Entrana (seaweed en zand) zijn vroege alternatieven. Van 35 tot 61 koop je buckets of sand en soda ash bij Trader Crewmembers (charter ships), smelt je ze tot molten glass en blaas je het hoogste glasitem; vanaf 46 zijn unpowered orbs interessant voor battlestaves. Vanaf 61 Crafting, 77 Magic en Lunar Diplomacy gebruik je Superglass Make met giant seaweed (onderwater-farmen op Fossil Island) en zand uit de sandstone-quarry (via Drew), van Bert (84 per dag na The Hand in the Sand) of uit sandpits; de charter ship-methode werkt zonder gebankte supplies. Vanaf 87 levert lampen repareren in Dorgesh-Kaan de meeste XP per molten glass, plus Firemaking-XP. Battlestaves via Zaff (Varrock Diary), sieraden, edelstenen uit gem rocks of Mor Ul Rek, drift nets van jute en golem crafting (Fallen From Grace) zijn waardevolle aanvullingen.

**Normaal account.** Maak leather items tot 20 en slijp daarna edelstenen: dat is de snelste methode tot 77 (diamonds tot ~62; dragonstones zijn sneller maar duur). Vanaf 54 zijn battlestaves snel en relatief goedkoop, en vanaf 77 zijn d'hide bodies het snelst (black vanaf 84, ~16 gp/XP). Goedkoop of winstgevend zijn Superglass Make, drift nets, sieraden en flax spinnen; glassblowing is de AFK-optie en golem crafting (60+, Fallen From Grace) is een vrijwel gratis alternatief.

Onzekerheden en keuzes:

- Zanaris en Port Phasmatys worden in de wiki-trainingsgidsen niet als trainingsmethode genoemd; beide hebben een furnace (die in Port Phasmatys ligt vlak bij de bank), maar de gids beveelt voor sieraden Wyrmscraig, Prifddinas en Edgeville aan.
- Flax spinnen: XP/u afgeleid uit de money making guide (1.400–2.000 spins/u × 15 XP); de trainingspagina noemt geen rate.
- Drift nets: de trainingspagina noemt ~60k XP/u, maar 1.000 nets/u × 55 XP = 55k; de lagere waarde is gebruikt.
- Golem crafting: wiki geeft 100k (laag-intensief) tot 185k (hoog-intensief); 140k gekozen. Mining-XP voor sunstone is niet gekwantificeerd.
- Lampen in Dorgesh-Kaan: 90–130k Crafting/u (110k gekozen); de rate met gekochte light orbs (vanaf 52) staat niet op de wiki.
- Superglass Make: de rate is alleen het casten; het blazen van de glass levert apart extra XP op. GP/XP (~-9) berekend met wiki-prijzen (sand 10, giant seaweed 36, astral 147, molten glass 88 gp).
- Charter ship-methode: shopprijzen niet onderzocht, daarom gpPerXp null.
- GP/XP voor battlestaves (4,3), d'hide (14) en edelstenen (5,5) is een XP-gewogen gemiddelde over de route met wiki-GE-prijzen van december 2026.
- Niet opgenomen: het nieuwe Sailing-spinnen/weven (flax → linen yarn 22,9k XP/u, hemp en cotton hoger), Guardians of the Rift (5–6k Crafting-XP/u als bijproduct), de tempel herstellen in Shades of Mort'ton en birdhouses (Hunter).
- Opal-, jade- en red topaz-sieraden (zilver) zijn niet apart opgenomen; ze zijn vooral relevant voor ironmen met gem rocks.

### Defence

14 methodes. Bestand: `src/planner/methods/defence.json`.

**Ironman.** Volgens de wiki verschilt Defence-training voor ironmen niet van gewone combat-training: de Ironman Guide/Defence verwijst door naar de melee-, ranged- en magic-gidsen. Holy Grail (15.300 XP) en later Dragon Slayer I en Olaf's Quest geven een vroege boost. Train daarna op de Defensive-stijl op de Gemstone Crab (Children of the Sun) of andere crabs, vanaf ~55 op Sulphur Naguas (moonlight potions ter plekke, geen eigen supplies) of AFK in de Nightmare Zone; met 70+ stats komt veel Defence-XP mee via Slayer. Op hoge levels zijn defensief casten met Ancient Magicks of chinchompas op Long fuse sneller dan melee, maar dat vraagt veel zelfgemaakte runen of zelf gevangen chinchompas (Hunter).

**Normaal account.** Quests (Holy Grail, Dragon Slayer I) slaan de eerste levels over; train daarna op Defensive op de Gemstone Crab, Sulphur Naguas of in de NMZ. Volgens de melee-gids is direct melee-training op hoge levels niet de snelste manier: defensief Ice Burst/Barrage of chinchompas op Long fuse bij maniacal monkeys geven meer Defence-XP per uur, ten koste van veel runen of chinchompas. Pest Control en Soul Wars zijn alternatieven zonder kosten.

Onzekerheden en keuzes:

- Voor Gemstone Crab, Sand/Ammonite Crabs, F2P-monsters en Brutus geeft de wiki geen XP/u; deze rates zijn afgeleid met de standaard max-hit- en accuracy-formules (scimitar per level-tier, strength/super strength potions, geen prayer). Ter controle reproduceert hetzelfde model de wiki-waarden van de ironman-gids voor de Dorgeshuun crossbow (14,5k–27k XP/u).
- Slayer-rates zijn afgeleid (4 combat-XP per Slayer-XP, ~30k Slayer XP/u op goede melee-taken volgens Ironman Guide/Slayer, gecorrigeerd voor reistijd) en hangen sterk af van takenlijst en gear.
- Pest Control- en Soul Wars-rates zijn afgeleid uit de XP-per-punt-tabellen met de aannames die de wiki elders gebruikt (26 PC-games/u met 6 punten; 4 SW-games/u met 35 zeal).
- Sulphur Naguas, Scurrius, Hallowfell, NMZ, Vyrewatch Sentinels en gargoyles: de wiki geeft één of twee ankerpunten; tussen- en randwaarden zijn geïnterpoleerd.
- minLevel is bij methodes zonder harde eis het startlevel dat de wiki aanraadt (bv. NMZ 60, Slayer 70, Pest Control 70, Vyrewatch 60) en niet een spelregel.
- Rates gaan uit van ongeveer gelijke melee-stats; de XP-rate wordt vooral door Strength-level en strength bonus bepaald.
- Hermit crabs op Cape Conch (Sailing-update, november 2025; vereist de start van Troubled Tortugans) zijn een nieuw crab-alternatief, maar staan nog niet in de trainingsgidsen en zijn niet opgenomen.
- GP/XP voor mains is gebaseerd op de gecachte GE-prijzen op de wiki (december 2026) en schommelt met de markt; voor Slayer is geen waarde opgegeven (null).
- Defensief chinnen en casten: de Defence-rate hangt af van Ranged- resp. Magic-level en gear, niet van het Defence-level; GP/XP is per Defence-XP berekend terwijl er evenveel (of meer) Ranged/Magic-XP bijkomt.
- Maniacal monkeys met Hallowfell zijn voor Defence niet opgenomen: de melee-gids wijst defensief casten/chinnen aan als snelste Defence-methodes op hoog level.

### Farming

9 methodes. Bestand: `src/planner/methods/farming.json`.

**Ironman.** Volgens de Ironman Guide is het grootste verschil voor ironmen dat je alle zaden zelf moet verzamelen, vooral in het begin. Sla de eerste levels over met quests (Goblin generals-subquest van Recipe for Disaster, Fairytale I - Growing Pains, Forgettable Tale..., The Garden of Death, Garden of Tranquillity en Enlightened Journey: samen ongeveer level 37); daarna zijn tree runs (willows vanaf 30) en fruit tree runs de hoofdbron van XP, waarbij ironmen geen beschermingsbetaling verzamelen maar ultracompost en Resurrect Crops gebruiken. Speel vanaf 34 Tithe Farm voor snelle XP richting 65 en voor de seed box, herb sack, auto-weed en het farmer's outfit. Zaden komen uit farming contracts (vanaf 45, het best vanaf 85 voor hard contracts), bird house runs (boom- en fruitboomzaden), Slayer- en bossdrops, master farmers en Wintertodt; doe daarnaast zo vaak mogelijk herb runs met magic secateurs en ultracompost voor Herblore, eventueel met limpwurt roots of snape grass in de andere patches. Vanaf 65 levert Hespori anima seeds (attas, iasor) die de opbrengst van herb runs verhogen.

**Normaal account.** Voor een normaal account zijn tree runs veruit de snelste effectieve XP: plant de hoogste bomen, fruitbomen, hardwood en speciale bomen (calquat, crystal, celastrus, redwood), betaal de gardeners voor bescherming en check ze als ze volgroeid zijn; een run van enkele minuten levert op hoog level meer dan 200k XP op (ongeveer 2,4M XP per actief uur) en 99 kost zo hooguit 3–4 maanden. De eerste levels sla je over met quests (tot ongeveer 38) of bagged plants (1–15). Herb runs zijn winstgevend en geven extra XP, en Tithe Farm is een actieve optie zonder zaadkosten (ongeveer 90–100k XP/h vanaf 74).

Onzekerheden en keuzes:

- De wiki geeft voor runs geen XP per uur behalve het voorbeeld van een high-level run (215.761 XP in ±5m20s, ongeveer 2,4M XP per actief uur). Alle andere run-rates (allotments, herbs, trees, fruit trees, hardwood) zijn door mij afgeleid uit de XP per gewas, een aangenomen aantal patches en een aangenomen runduur; ze zijn per actief uur, niet per uur speeltijd.
- Tithe Farm-rates op 34 en 54 zijn afgeleid uit de XP per fruit (wiki: 100 fruit in ongeveer 19 minuten met de 25x4-methode); alleen 90–100k vanaf 74 staat letterlijk op de wiki.
- Farming contracts en Hespori hebben op de wiki geen XP/h; mijn waarden zijn ruwe schattingen. De XP van contracts overlapt met de gewone runs, omdat het om dezelfde soort gewassen gaat.
- Bagged plants: de wiki noemt het de snelste methode voor 1–15, maar geeft geen XP/h; 30k is afgeleid.
- GP/XP voor tree-, fruit tree- en hardwoodruns zijn gemiddelden van de wiki-tabellen (inclusief bescherming); ze lopen sterk op bij magic trees (±6,7), palm (±3,9) en dragonfruit (±8,6). Voor allotments en contracts heb ik geen betrouwbare GP/XP gevonden (null).
- Giant seaweed (ironman-bron voor Crafting, 23 Farming) en de Sorceress's Garden staan op de wiki, maar zonder bruikbare Farming XP/h; ik heb ze niet als methode opgenomen.

### Firemaking

7 methodes. Bestand: `src/planner/methods/firemaking.json`.

**Ironman.** Tot level 50 train je Firemaking samen met Woodcutting: brand eerst de log spawns bovenin Lumbridge Castle (wereld hoppen) of normale logs tot 15, hak en brand daarna oaks tot ongeveer 39 en teaks tot 50; Monk's Friend slaat de eerste Woodcutting-levels over. Vanaf 50 is Wintertodt de aanbevolen methode: je hebt geen supplies nodig (rejuvenation potions maak je ter plekke) en de reward cart levert coins, logs, gems, ores, herbs, seeds en vis. De gids adviseert Wintertodt minstens te doen tot 60 Woodcutting (rond 88–90 Firemaking) voor toegang tot de Woodcutting Guild, en omdat ironmen hun logs nodig hebben voor Fletching, birdhouses en Construction is Wintertodt ook daarna vrijwel de enige zinvolle Firemaking-methode. Neem een steel axe of beter en vier stuks warme kleding mee, en zorg voor een POH en wat Construction-levels voor extra XP bij het repareren van braziers. Solo Wintertodt levert minder Firemaking-XP maar meer rewards en Construction-XP; met veel Sailing kunnen ironwood- (80 Woodcutting, 72 Sailing) en rosewood logs (92 Woodcutting, 79 Sailing) later een hak-en-brandalternatief zijn.

**Normaal account.** De snelste route is 1-tick pyre logs maken (Shades of Mort'ton, ~92k XP/u en winstgevend) of firelighter-logs branden tot 30, en daarna steeds de beste log branden bij de oostkant van de Grand Exchange: willow, teak, maple, mahogany, yew, magic (75) en redwood (90), tot ongeveer 520k XP/u. De goedkoopste route is maple en yew branden; de Forester's Campfire geeft dezelfde XP per log maar is AFK en trager. Wintertodt (50+) is langzamer, weinig intensief en winstgevend.

Onzekerheden en keuzes:

- Wintertodt: de wiki noemt het winstgevend maar geeft geen GP/XP of GP/u; gpPerXp is daarom null.
- Wintertodt-rates komen van de trainingspagina (161k–320k); de Wintertodt/Strategies-pagina noemt voor groepen zonder fletchen hogere waarden (tot 350k op 99).
- Hakken en branden (ironman 1–50): de wiki geeft geen XP/u; de rates zijn afgeleid uit ~300–400 logs/u (Woodcutting-succeskans + tijd om te branden).
- GP/XP is berekend met wiki-GE-prijzen van december 2026 (o.a. logs 20, oak 31, willow 24, teak 86, maple 8, mahogany 53, yew 90, magic 630, redwood 716 gp); arctic pine logs zijn met 719 gp ongewoon duur en daarom uit de snelste route gelaten.
- Pyre logs: winst (~-45 gp/XP) hangt sterk af van sacred oil- en pyre log-prijzen en de GE-limiet van 2.000 sacred oil per 4 uur.
- Geen Tempoross-achtige alternatieve minigame voor Firemaking gevonden; naast Wintertodt geeft alleen Shades of Mort'ton (cremeren met pyre logs) Firemaking-XP, en de lampen in Dorgesh-Kaan (staan in crafting.json) geven 65–100k Firemaking-XP/u als bijproduct.
- Sailing-logs (camphor 66, ironwood 80, rosewood 92) noemt de ironman-gids als hak-en-brandoptie, maar de wiki geeft daar geen XP/u voor; niet als aparte methode opgenomen.

### Fishing

14 methodes. Bestand: `src/planner/methods/fishing.json`.

**Ironman.** Sea Slug (genoeg voor level 24), Fishing Contest en Freeing Pirate Pete brengen Fishing naar ca. 27. Daarna fly fishing voor trout en salmon (20–58); bak de vis meteen op het vuur in Barbarian Village om Cooking mee te trainen. Vanaf 58 is Barbarian Fishing, liefst 3-tick, de snelste route: het geeft ook Agility- en Strength-XP en levert caviar en roe voor Herblore; vanaf 78 zijn leechfins (The Blood Moon Rises) nog sneller. Tempoross (35+) levert fish barrel, tackle box en grondstoffen, en voor voedsel zijn karambwans (65+), haaien via minnows (82+) en anglerfish (82+) de aangewezen bronnen. De gids merkt op dat koopbaar voedsel (zoals cooked karambwans en jugs of wine) of Saradomin brews vaak efficiënter is dan zelf vissen en koken.

**Normaal account.** Doe eerst de Fishing-quests (tot ca. 27). Met tick manipulation is 3-tick fly fishing het snelst tot 58, daarna 3-tick Barbarian Fishing en vanaf 71 2-tick harpooning met crystal harpoon (tot ca. 133k XP/u); leechfins (78+) zitten daartussen. Zonder tick manipulation: Tempoross of Barbarian Fishing, of drift net/aerial fishing als je ook Hunter wilt trainen. Winstgevend zijn onder meer karambwans, minnows, anglerfish en dark crabs.

Onzekerheden en keuzes:

- Deep sea trawling: de wiki markeert de XP-rates als onvolledig (veel "Unknown"); de gebruikte waarden zijn ruwe middenwaarden en GP/XP is onbekend.
- Leechfin-rates gaan uit van maximale efficiëntie en het volledige angler's outfit; normale spelers halen waarschijnlijk minder.
- Karambwans: de trainingsgids (29–42k XP/u met fish barrel) en de ironmangids (22,5–34k XP/u, pessimistisch) verschillen; de trainingsgids is gebruikt.
- Barbarian Fishing: de ironmangids geeft ranges (bijv. 65–71,75k AFK en 104–115k 3-tick op 99), de trainingsgids vaste waarden; de trainingsgids is gebruikt.
- Anglerfish: geen XP/u voor level 99 met sandworms op de wiki; alleen 82 en 90 opgenomen.
- Low-level rates (shrimps/sardines/herring) komen uit de free-to-play-gids (1.500–3.000 op 1, ca. 8.000 met herring).
- Niet opgenomen wegens het maximum van 14 methodes: monkfish (62+, ook op zee met 75 Sailing), cave eels (38+, ca. 40k XP/u op 90), infernal eels, dark crabs, sacred eels en Fishing Trawler.

### Fletching

14 methodes. Bestand: `src/planner/methods/fletching.json`.

**Ironman.** Ironmen trainen Fletching grotendeels zero-time naast Agility, Runecraft, Farming en quests, omdat de supplies stackable zijn en uit shops komen. Tot 52 maak je headless arrows (feathers uit feather packs van de visshops in Port Sarim of de Fishing Guild, arrow shafts uit de Ranging Guild-shop of zelf gesneden uit logs) en pijlen met arrowtips uit shops (bronze 1–15, iron 15–30, steel 30–45, mithril 45–52); iron darts uit eigen iron bars zijn vanaf 22 een alternatief. Vanaf 52 is broad arrows de snelste methode: koop Broader Fletching voor 300 Slayer-punten en broad arrowhead packs bij elke Slayer master, al kost het ~5,7 gp/XP. Goedkoper zijn maple longbows (u) van Kingdom of Miscellania-maple logs vanaf 55 (~100k XP/u, ~150k met fletching knife) en Vale Totems, dat zonder geldinvestering de meeste XP per log geeft en bird nests, bales of flax en de fletching knife oplevert. Op 92+ kun je overtollige redwood logs tot redwood shields verwerken, en bij Wintertodt verdien je passief wat Fletching-XP met bruma kindling.

**Normaal account.** Het snelst zijn darts, pijlen en bolts als zero-time-methode: broad arrows en broad bolts vanaf 52/55 (Slayer-unlock) en amethyst- of dragon arrows op hoog level (600k+ XP/u), al kosten de meeste ammo-methoden 5–10 gp/XP. Goedkoop of winstgevend zijn bows (u) snijden of besnaren (vanaf willow longbows meestal winst) en Vale Totems, dat veel XP per log geeft. AFK-opties zijn bows (u), battlestaves (40–80) en redwood shields (92+); ascension bolts (86+) zijn snel en licht winstgevend.

Onzekerheden en keuzes:

- Darts: de trainingspagina geeft geen XP/u (alleen XP per buy limit); gebruikt is de realistische ~18.000 darts/u uit de ironman-gids. Ervaren spelers halen met snel klikken veel meer.
- Dartprijzen zijn opvallend: darts verkopen veel goedkoper dan dart tips (bijv. mithril dart 5 gp vs tip 105 gp), waardoor darts nu ~9–13 gp/XP kosten; dat kan tijdelijk zijn.
- Arrow shafts: de GP/XP-kolom op de wiki (-3,80) lijkt met 1 shaft per log te rekenen; de wiki-totalen (15 shafts per log) geven ~1 gp/XP kosten, dat is gebruikt.
- Vale Totems: rates uit de ironman-gids (kolom met log basket); de Vale Totems/Strategies-pagina rekent met 104 totems/u en geeft vergelijkbare tot iets hogere waarden. Totem-verval bij yew+ en ent trails zijn niet meegerekend.
- Broad arrows: 450k XP/u veronderstelt kant-en-klare headless arrows; inclusief het maken ervan noemt de ironman-gids 247,5k XP/u.
- Bolts: iron- en steel bolts (unf) hebben vrijwel geen GE-volume; dragon bolts zijn uit de rates gelaten omdat de winst (~2 gp/XP) sterk prijsafhankelijk is.
- GP/XP per methode is een XP-gewogen gemiddelde over de route met wiki-GE-prijzen van december 2026 (o.a. bow string 138 gp, maple logs 8 gp, yew logs 90 gp, magic logs 630 gp).
- Ascension shards: bron (Fractured Archive) niet verder onderzocht; ironman-haalbaarheid onzeker.
- Trouble Brewing (scrapey bark) staat in de ironman-gids maar is gemarkeerd als verouderd en is daarom niet opgenomen.

### Herblore

25 methodes. Bestand: `src/planner/methods/herblore.json`.

**Ironman.** Volgens de Ironman Guide is Herblore een van de lastigste skills voor een ironman, omdat je alle kruiden en secondaries zelf moet verzamelen; zet daarom zoveel mogelijk XP-lampen en books of knowledge op Herblore en haal de eerste levels met quests (alleen quests brengen je al naar ongeveer level 26). Maak daarna elke potion waarvoor je de spullen hebt: attack potions (eye of newt uit shops), serum 207 (ashes) en energy potions (chocolate dust), vanaf 38 prayer potions en vervolgens super attacks (45), super energies (52), super strengths (55), super restores (63), super defences (66), antifires (69), ranging potions (72) en magic potions (76). Kruiden komen vooral uit herb runs (zaden uit farming contracts, het beste vanaf 85 Farming, plus Slayer-drops en master farmers), Kingdom of Miscellania (10 workers op kruiden, tot ongeveer 61 grimy herbs per dag), Herbiboar (80 Hunter), chaos druids en raids; de meeste secondaries kweek of raap je zelf (snape grass, limpwurt roots, white berries, potato cacti, mort myre fungus, blue dragon scales). Na de hard Desert Diary maakt Zahur in Nardah unfinished potions voor 200 coins per stuk (ook van genoteerde kruiden en vials) en Wesley maalt secondaries voor 50 coins per stuk, wat veel tijd scheelt. Wie alle hard diaries afrondt en alle verzamelde potions maakt, zit volgens de guide rond 67–69 Herblore, net genoeg om te boosten voor ranging potions; vanaf 60 (Children of the Sun) is Mastering Mixology de beste bestemming voor overtollige kruiden zonder secondaries en levert het onder meer de prescription goggles, het alchemist's amulet en potion storage op.

**Normaal account.** Voor een normaal account is potions maken veruit het snelst: koop unfinished potions en secondaries en maak steeds de potion met de beste XP/h of GP/XP, zoals prayer potions (38), super attacks (45), super energies (52), super strengths (55), super restores (63), super defences (66), ranging potions (72), magic potions (76) en Saradomin brews (81); met ongeveer 2.500 potions per uur haal je 200k–560k XP/h. Goedkope of winstgevende alternatieven zijn herbs schoonmaken en tar maken, en met tick manipulation (o.a. stamina potions en anti-venoms) zijn nog hogere rates mogelijk. Mastering Mixology (60+) is trager, maar vooral de moeite waard voor de beloningen zoals prescription goggles en het alchemist's amulet.

Onzekerheden en keuzes:

- Het herblore-bestand bevat bewust meer dan 14 methoden: de opdracht vroeg om elke potion-stap die een ironman tot ongeveer 78 gebruikt, met XP per potion en herkomst van kruid en secondary.
- Herblore begint pas na de quest Druidic Ritual (250 XP, level 3); level 1–2 heeft daarom geen trainingsmethode.
- XP/h voor potions komt uit de wiki-tabel (2.500 potions per uur, 2.750 voor 27x1-potions, 2.166 voor super combats); voor een ironman die zelf ingrediënten unnote of via Zahur werkt ligt de werkelijke rate lager.
- Mastering Mixology: de minigame-pagina noemt ongeveer 70k XP/h actief en 45k passief op 81 Herblore, terwijl Herblore training 'tot 105k' noemt; de rates op 60 en 70 zijn door mij afgeleid (op 60 alleen de 190 XP-potions). GP/XP (3) is afgeleid uit de goedkoopste kruiden per paste.
- Herb cleaning-rates zijn afgeleid: de wiki-tabel rekent met 10.000 herbs per uur (snelle speler), auto-clean haalt ongeveer 3.000; ik heb 6.000 per uur aangehouden.
- Herbiboar Herblore XP/h (3.000) is afgeleid uit 59–66 herbiboars per uur en 25 XP per extra kruid; de wiki geeft alleen Hunter-rates.
- GP/XP-waarden komen uit de live wiki-tabellen (GE-prijzen van december 2026) en schommelen; tar-kosten verschillen per kruid (irit tar is veel duurder, ongeveer 17 gp/xp).
- Voor Armadyl brews is de bron van umbral coral (coral nursery) alleen kort op de wiki beschreven; de ironman-haalbaarheid heb ik niet verder uitgezocht.
- Kingdom of Miscellania levert maximaal ongeveer 61 grimy herbs per dag met 10 workers, Royal Trouble en volle coffers; zonder Royal Trouble minder. Passieve kruidenbronnen (herb runs, Miscellania, chaos druids, farming contracts, bird house-nests) staan alleen als context in supplies/notes, niet als aparte Herblore-methode, omdat ze zelf geen Herblore XP geven.

### Hitpoints

13 methodes. Bestand: `src/planner/methods/hitpoints.json`.

**Ironman.** Hitpoints train je als ironman net als op een main account: het komt vanzelf mee met alle combat-training (1,33 HP-XP per schadepunt, ongeveer een derde van de combat-XP), en de Ironman Guide/Hitpoints verwijst daarom naar de melee-, ranged- en magic-gidsen. Witch's House (6.325 HP-XP, geen eisen) is de aanbevolen eerste quest, zeker voor hardcores, als veiligheidsmarge voor de andere combat-quests. Daarna loopt HP mee met de Gemstone Crab, Sulphur Naguas (geen eigen supplies dankzij moonlight potions), de Nightmare Zone en vooral Slayer. De snelste HP-XP komt van chinchompas of Ice Burst/Barrage op maniacal monkeys, maar daarvoor moet je zelf chinchompas vangen (63+ Hunter) of grote hoeveelheden chaos/death runes maken.

**Normaal account.** Hitpoints stijgt automatisch mee met Attack, Strength, Defence, Ranged en Magic (ongeveer een derde van de combat-XP). De snelste HP-XP komt van chinchompas of Ice Burst/Barrage op maniacal monkeys (100k–200k HP-XP/u); voor AFK-training de Gemstone Crab of de Nightmare Zone. Wie HP los wil trainen, kan Pest Control- of Soul Wars-punten op Hitpoints zetten.

Onzekerheden en keuzes:

- Hitpoints begint op level 10; methodes zonder eis hebben daarom minLevel 10.
- Alle HP-rates zijn 1/3 van de combat-rates van de onderliggende methode (wiki: 1,33 HP-XP per schadepunt). Het HP-level is gebruikt als benadering voor het combat-level dat de rate echt bepaalt (Strength, Ranged of Magic).
- De onderliggende rates voor crabs, F2P-monsters, Brutus en Slayer zijn zelf afgeleid (zie de melee-bestanden); Scurrius en Sulphur Naguas hebben een HP-waarde uit de money making guide.
- GP/XP is per HP-XP berekend, terwijl de kosten gedeeld worden met de combat-skill die je tegelijk traint; daardoor lijken dure methodes (chinning, bursting) duurder dan per totale XP.
- De dwarf multicannon geeft geen Hitpoints-XP (wiki) en is daarom niet opgenomen.
- Pest Control- en Soul Wars-rates zijn afgeleid met aannames die de wiki elders gebruikt (26 PC-games/u met 6 punten; 4 SW-games/u met 35 zeal).
- Training manuals uit Intelligence Gathering (Kourend) geven ook HP-XP, maar slechts één boek per gang-meeting (elke 30 minuten); niet opgenomen.

### Hunter

14 methodes. Bestand: `src/planner/methods/hunter.json`.

**Ironman.** Begin met de Natural History Quiz (1 naar 9) en quests als The Birds and the Wasps, Sheep Herder en The Ascent of Arceuus, en doe vanaf dan op alle levels bird house runs op Fossil Island (Bone Voyage): die leveren bird nests voor Herblore en boomzaden voor Farming. Actief train je volgens de Ironman Guide met Feldip weasels (9–13), desert devils (13–25), sapphire glacialis (25–39), embertailed jerboas (39–43) en falconry (43–60). Vanaf 46 kun je Hunters' Rumours doen in de Hunter Guild in Varlamore (Children of the Sun; master-rumours vereisen At First Light); de loot sacks leveren herbs, logs, hunter meat, bird nests en botten. Vanaf 63/73/80 vang je chinchompas als Ranged-munitie (black chinchompas in de Wilderness zijn niets voor hardcore ironmen; haal voor red chinchompas eerst 80 voor vijf traps), en vanaf 80 is herbiboar een rustig alternatief dat herbs oplevert. Belangrijke unlocks zijn Eagles' Peak (box traps), Bone Voyage en Children of the Sun; de benodigdheden zijn vooral logs, clockworks en zaden voor de bird houses en stamina potions.

**Normaal account.** Ook een normaal account slaat de eerste levels over met de Natural History Quiz en quests en doet daarna bird house runs (sinds augustus 2026 minder XP, maar circa 50% meer bird nests). De snelste actieve route is red crabs (21–39), embertailed jerboas (39–43), falconry (43–49), razor-backed kebbits (49–73, tot circa 130k XP/u) en daarna black chinchompas in de Wilderness (73–99, ook zeer winstgevend). Wie de Wilderness wil vermijden doet Hunters' Rumours (vergelijkbare XP vanaf 72), carnivorous chinchompas of herbiboar; drift net fishing is de efficiëntste manier om Hunter en Fishing tegelijk te trainen.

Onzekerheden en keuzes:

- Bird houses gaven op 19 augustus 2026 15–60% minder XP (behalve redwood), met ±50% meer nests. De gebruikte tabel heeft de nieuwe waarden; de tekst eromheen is mogelijk ouder. Gerekend met ±80 seconden per run.
- De verbeteringen aan deadfall-vallen en falconry van augustus 2026 zitten mogelijk nog niet in de rates van maniacal monkeys en falconry.
- Voor level 1–9 geeft de wiki geen XP per uur; de 6k op level 1 is afgeleid. De wiki raadt daar de Natural History Quiz aan (telt als quest-XP).
- Hunters' Rumours: geen rates onder 72, dus de methode begint op 72. De 160k/195k/250k gaan uit van een volle blocklijst, de guild hunter outfit en goede teleports.
- Herbiboar: teruggeschaald naar ±62 vangsten per uur (midden van de 59–66 die de wiki noemt).
- Black chinchompa-rates gaan uit van tick manipulation; red chinchompa's het midden van met en zonder.
- Beste plek voor red chinchompa's: de trainingsgids zegt Tlati Rainforest, de Ironman Guide nog de gebieden van Song of the Elves of de hard Western Provinces Diary.
- Niet opgenomen (maximaal 14 methodes): aerial fishing, swamp lizards, ruby harvests, moonlight moths, antelopes, rainbow crabs (77 Hunter + 64 Sailing), stymphikes en goat hunting op Wyrmscraig.
- GP/XP uit GE-prijzen van 1 december 2026; de buit van Hunters' Rumours is onbekend.

### Magic

14 methodes. Bestand: `src/planner/methods/magic.json`.

**Ironman.** De ironman-gids slaat de eerste ~33 levels over met quests (Witch's Potion, Imp Catcher, The Grand Tree, Watchtower en The Giant Dwarf). Daarna train je met strike spells via splashing, op crabs of de Gemstone Crab en vooral tijdens Slayer, met een elemental staff van Zaff en runes uit winkels (Betty's Magic Emporium, Aubury, de Void Knight Magic Store, Tal Teklan en Lundail; later Ali Morrisane, de Wizards' Guild en Baba Yaga voor astral runes). Van 43 tot 65 staan utility spells centraal: Superheat Item (43), High Level Alchemy op drops en zelfgemaakte items (55) en de Mage Training Arena vanaf 33 voor Bones to Peaches; werk intussen naar Lunar Diplomacy en Dream Mentor. Vanaf ~65-70 komt de meeste XP uit bursten/barragen op Slayer-taken, bossing, teleports en alchen, met Plank Make (86) als AFK-optie. De Arceuus Library is een gratis alternatief op elk level; runes voor bursten komen uit winkels (death/chaos runes), Runecraft (blood runes in Arceuus, Guardians of the Rift) en Slayer-drops.

**Normaal account.** Sla de eerste levels over met Witch's Potion en Imp Catcher (tot 10) of meer quests (tot 34), en train daarna goedkoop met splashen of combat spells op crabs, of snel maar duur met bolts enchanten. Low Level Alchemy (21-55) en High Level Alchemy (55+) zijn de klassieke passieve routes met weinig verlies of zelfs winst; jewellery enchanten en Plank Make zijn winstgevend. Vanaf 70 is bursten/barragen het snelst: maniacal monkeys halen ~250-400k XP/u, en op Slayer-taken betalen de drops de runes meestal terug.

Onzekerheden en keuzes:

- De wiki geeft geen XP/u voor combat spells op crabs of zwakke monsters (behalve ~70k/u voor Fire Blast op ice giants); de rates zijn afgeleid uit basis-XP per cast + 2 XP per schadepunt bij ~1.100 casts/u.
- Magic-XP bij bursten/barragen op Slayer-taken staat niet op de wiki; afgeleid uit de Slayer-XP per uur op dust devils/nechryael (Slayer training#Task summary) en de ironman-taakrates.
- Maniacal monkeys: gekozen waarde is het midden tussen de AFK- en actieve rate die de wiki noemt.
- Enchanting bolts: wiki-rates gaan uit van ~5.500 handmatige casts/u; normaal autocasten is ~1/3 daarvan. GP/XP-waarden zijn berekend met de GE-prijzen op de wiki van december 2026 en kunnen sterk schommelen.
- Mage Training Arena: de wiki geeft per kamer een 'casual' rate (60k-130k/u); de gebruikte waarden zijn een eigen mix daarvan.
- Plank Make: de AFK-rate (90k/u) is gebruikt; handmatig is ~166k/u mogelijk.
- Low/High Level Alchemy-winst of -verlies hangt volledig af van het gekozen item; de gebruikte GP/XP (2 resp. -1) is een benadering.
- Niet als aparte methode opgenomen: Cure Me (tot 414k/u, zeer duur en klikintensief), Stun-alching, Potion Share en Lunar-hulpspreuken (Superglass Make, Tan Leather, Spin Flax, Bake Pie, Magic Imbue) die vooral andere skills trainen.
- Lvl-1 t/m Lvl-4 Enchant zijn F2P-spells, maar de methode is als members gemarkeerd omdat de winstgevende items members-items zijn.

### Mining

12 methodes. Bestand: `src/planner/methods/mining.json`.

**Ironman.** Volgens de wiki-ironmangids traint een ironman Mining vrijwel hetzelfde als een main: quests (o.a. Doric's Quest, The Dig Site, Plague City) brengen je naar ca. 37, daarna copper/tin tot 15 en iron ore. Vanaf 30 en vooral vanaf 55 is de Motherlode Mine waardevol voor golden nuggets (prospector kit, coal bag, gem bag) en voor coal, gold en mithril voor de Blast Furnace. Shooting Stars (vanaf 10) leveren stardust voor de celestial ring en bags full of gems voor Crafting, en calcified rocks (vanaf 41, Perilous Moons gestart) leveren blessed bone shards voor Prayer. 3-tick granite is het snelst maar levert alleen XP; de Volcanic Mine is de bron van een (broken) dragon pickaxe, terwijl pickaxes tot rune bij Nurmof te koop zijn. Mijn daarnaast gericht ash piles, barronite, daeyalt en salts als je die grondstoffen nodig hebt.

**Normaal account.** Doe eerst de Mining-quests (tot ca. 37), mijn iron ore tot 45 en schakel dan over op 3-tick granite (ca. 87k tot 126k XP/u) voor de snelste route. Zonder tick manipulation: iron tot ca. 70 in de Mining Guild en daarna Volcanic Mine of Blast Mine. Voor winst of lage aandacht zijn Motherlode Mine, gem rocks, rubium rocks (60 Sailing) en vanaf 92 amethyst geschikt.

Onzekerheden en keuzes:

- Motherlode Mine: de trainingsgids noemt in de tekst ca. 52k XP/u op 90 en in de vergelijkingstabel ca. 62k; gebruikt is de tabel van de Motherlode Mine-pagina (59k op 90, 64k op 99).
- Copper/tin (1–15), iron op 15 en 31, Shooting Stars op 10 en 41, calcified rocks op 41 en alle lead rocks-rates zijn afgeleid uit XP per actie × succeskans; de wiki geeft daar geen XP/u.
- Volcanic Mine is toegankelijk vanaf 50 en Blast Mine vanaf 43, maar de wiki geeft pas rates vanaf 70 resp. 75; minLevel is daarom op 70/75 gezet.
- Shooting Stars: de trainingsgids noemt "60–99" (sterren landen op tier 6+), de ironmangids "10–99"; minLevel 10 aangehouden met een afgeleide lage rate.
- Zalcano: de wiki geeft bewust geen representatieve XP/u (afhankelijk van beloningsmodus en team); niet als methode opgenomen.
- Infernal shale (78+, A Kingdom Divided) en barronite (Below Ice Mountain, ca. 18–20k XP/u op 75) niet opgenomen; beide zijn niche.
- GP/XP-waarden zijn berekend uit de live GE-prijzen die de wiki in december 2026 toonde en schommelen.

### Prayer

11 methodes. Bestand: `src/planner/methods/prayer.json`.

**Ironman.** Prayer gaat voor ironmen langzamer omdat je alle bones zelf moet verzamelen; sla de eerste levels over met quests (The Restless Ghost, Priest in Peril, Holy Grail, Recruitment Drive, Ghosts Ahoy, Spirits of the Elid e.a.: samen ongeveer level 37) en mik op 43 voor de protection prayers. Gebruik daarna elke bone op een XP-altaar: de Ironman Guide noemt de chaos altar in de Wilderness (gemiddeld 700% XP, ongeveer 500k XP/h, maar met PK-risico) als efficiëntste, met de gilded altar (75 Construction), de libation bowl in Varlamore (30 Prayer, Children of the Sun) en de Ectofuntus (veilig, aanbevolen voor hardcore ironmen) als alternatieven, en vanaf ongeveer 70 offering spells tijdens Slayer. Bones komen vooral van green dragons in de Wilderness (de snelste bron, met looting bag), blue dragons met safespots, Slayer-taken en bosses zoals Vorkath, Zulrah en de Dagannoth Kings; Minotaurs' Rest (54 Sailing) levert big bones. Ensouled heads, een bonecrusher/ash sanctifier en Pest Control geven extra XP zonder bones te verbruiken.

**Normaal account.** Voor een normaal account is bones offeren op een gilded altar met twee aangestoken incense burners het snelst (ongeveer 640k XP/h met dragon bones, 1,3M met superior dragon bones), eventueel op het altaar van een house party als je geen 75 Construction hebt. De chaos altar in de Wilderness kost door de 50% kans op behoud van de bone ongeveer de helft per XP, maar met PK-risico; de libation bowl zit qua prijs en snelheid daartussen. Ensouled heads zijn een goedkoop, rustiger alternatief, en offering spells (84/92 Magic) geven tegelijk Magic XP.

Onzekerheden en keuzes:

- Altaar-rates gebruiken dragon bones als referentie (wiki-tabel 'Comparison between bone offering methods'); andere bones geven naar verhouding minder (bijv. big bones ongeveer 134k gilded, 105k chaos altar).
- Ectofuntus-rate (52k) is afgeleid uit 'ongeveer 180 worships per uur' met dragon bones; met gekochte slime en Robin-bonemeal is het sneller.
- Libation bowl op level 30 (480k) is afgeleid; de wiki geeft de gecombineerde rate (shards zelf maken) alleen voor 62+ Prayer.
- Pest Control: alleen de 40k XP/h rond 80 Prayer staat in de Ironman Guide; de andere levels zijn afgeleid uit de formule floor(level²/600) × 18 per punt bij ongeveer 200 punten per uur.
- Bonecrusher/ash sanctifier: XP/h hangt af van het monster; 3.000 is een ruwe schatting zonder wiki-bron.
- GP/XP komt uit de live wiki-tabellen (GE-prijzen december 2026); Ectofuntus-GP/XP heb ik afgeleid uit de dragon bone-prijs gedeeld door 288 XP.
- Na het onderzoek toegevoegd: de gilded altar in een house party als aparte methode voor normale accounts; een ironman kan niet in het huis van een andere speler en heeft een eigen altaar nodig (75 Construction).

### Ranged

14 methodes. Bestand: `src/planner/methods/ranged.json`.

**Ironman.** Weinig quests geven Ranged-XP: kies de 10.000 combat-XP van Shadow of the Storm voor Ranged en doe Death to the Dorgeshuun en Horror from the Deep om op 32 te komen; Animal Magnetism op 30 levert de Ava's attractor (later accumulator), die veel munitie spaart. Van 28 tot 55 raadt de Ironman Guide/Ranged de Dorgeshuun crossbow met bone bolts aan (beide goedkoop bij Nardok in Dorgesh-Kaan na The Lost Tribe), op de Gemstone Crab of andere crabs (14,5k–27k XP/u); loar shades of jungle spiders met knives of darts zijn alternatieven. Vanaf 55 is chinning op maniacal monkeys (Monkey Madness II) verreweg het snelst, met zelf gevangen rode chinchompas (63 Hunter, beter 80+ voor 5 traps): reken op meerdere uren Hunter per uur chinnen. De Nightmare Zone (vanaf 55) is de AFK-optie; vanaf 75 haal je de rest bij bosses en monsters met waardevolle drops (Zulrah, Alchemical Hydra, demonic gorillas, lizardman shamans) of met de eclipse atlatl uit Moons of Peril bij een hoog Strength-level. Een dwarf multicannon raadt de gids voor ironmen af vanwege de tijd die het smithen van cannonballs kost.

**Normaal account.** Quests (Shadow of the Storm, Death to the Dorgeshuun, Horror from the Deep, eventueel Temple of Ikov) brengen je naar 32–36. Tot 45 is de dwarf multicannon op ogres het snelst (~40k XP/u, maar duur); daarna is chinning op maniacal monkeys veruit het snelst (300k–600k+ XP/u voor ~5 gp/XP). Voor AFK-training: de Gemstone Crab met darts, en vanaf 80 de venator bow op monkeys of de Nightmare Zone.

Onzekerheden en keuzes:

- Voor de Gemstone Crab (darts), Ammonite/Sand Crabs, F2P-monsters en Brutus geeft de wiki geen XP/u; deze zijn afgeleid met de standaard ranged max-hit- en accuracy-formules. Hetzelfde model reproduceert de wiki-waarden voor de Dorgeshuun crossbow (14,5k op 28, 27k op 55).
- Chinning: de wiki-tabel is geïdealiseerd; hier is de wiki-correctie van -25% voor een rustigere speler zonder max gear toegepast. Met zwarte chins, Rigour en dancing accounts liggen rates veel hoger (tot ~1M op 99).
- NMZ- en venator-rates: de wiki geeft per wapen één waarde (meestal op 99); tussenpunten zijn geïnterpoleerd en veronderstellen een wapen-upgrade onderweg.
- Dwarf multicannon: de wiki noemt ~40k XP/u van de cannon alleen; het aantal cannonballs per uur (~2.000) is afgeleid uit 35.000 ballen voor 40→70.
- Slayer met cannon (passief) is afgeleid uit de wiki-schatting van 2–4M Ranged-XP over 1–99 Slayer; het aantal uren tot 99 Slayer is een aanname.
- Pest Control (wiki-tabel) en Soul Wars (afgeleid met de wiki-aanname van 35 zeal per 15-minutengame) gaan uit van een vol bezette, vlot lopende minigame.
- Nieuwe content die niet als aparte methode is opgenomen: rosewood blowpipe (Sailing, november 2025; 65 Ranged, 84 Fletching), het Deadeye-gebed (Royal Titans) en de eclipse atlatl (Moons of Peril); bossing op 75+ voor ironmen heeft geen wiki-rate.
- GP/XP voor mains is gebaseerd op de gecachte GE-prijzen op de wiki (december 2026; o.a. red chinchompa 1.190, steel cannonball 226, adamant dart 29, amethyst dart 136).

### Runecraft

13 methodes. Bestand: `src/planner/methods/runecraft.json`.

**Ironman.** De ironman-gids begint met Rune Mysteries, Enter the Abyss (level 11) en Temple of the Eye, wat genoeg XP geeft voor level 27 en Guardians of the Rift; die minigame is de aanbevolen hoofdmethode van 27 tot 99 omdat je geen essence nodig hebt en de Raiments of the Eye, de colossal pouch en runes verdient. Quest-minimalisten kunnen tot 77 ook de Arceuus Library gebruiken. Vanaf 77 craft je blood runes in Arceuus (soul runes op 90): rustig, winstgevend, zonder essence, en de blood runes houd je voor barrage-Slayer. Voor essence-methodes moet je zelf essence verzamelen: de rune essence mine, de Daeyalt mine (Sins of the Father), de Scar essence mine (Desert Treasure II), Temple Trekking, Soul Wars, Wizard Cromperty (Ardougne Diary) of drops van Slayer en bossing. Met die essence zijn de Ourania Altar (Lunar Diplomacy, 71 Magic), lava runes met Magic Imbue (82 Magic), astral runes (85+) en wrath runes (95+, Dragon Slayer II) goede opties.

**Normaal account.** Sla de eerste levels over met quests (Rune Mysteries tot en met The Slug Menace, daarna What Lies Below) of maak talisman tiaras tot 50 als je snel en duur wilt trainen. Daarna zijn solo lava runes de snelste solo-methode, terwijl essence runners met lava- of aether runes de absolute snelste maar zeer dure route zijn (~170 gp/xp). Winstgevende en rustigere alternatieven zijn Guardians of the Rift, de Ourania Altar, combinatierunen, blood/soul runes in Arceuus en op hoge levels double nature-, astral- en wrath runes.

Onzekerheden en keuzes:

- Guardians of the Rift: de wiki geeft pas rates vanaf level 40 (25k/u); voor 27-40 is die waarde aangehouden, maar de echte rate ligt daar waarschijnlijk lager.
- Lava runes: tot 75 zijn de rates zonder Magic Imbue gebruikt en vanaf 85 met Magic Imbue + colossal pouch (de wiki geeft beide tabellen).
- Arceuus Library-rates gaan uit van ~120 boeken per uur (wiki: 100 zonder en 150-160 met plugins/stamina's).
- F2P air runes op level 1: rate afgeleid (140 XP per inventory, ~50 trips per uur); de wiki noemt alleen earth (~6.900/u) en body runes met teleports (~20k/u).
- GP/XP-waarden zijn berekend uit de GP/u-tabellen van de wiki met de GE-prijzen van december 2026; bij double cosmic/nature runes zijn de kosten van essence, stamina's en glories niet meegerekend.
- Guardians of the Rift GP/XP is gebaseerd op het money making guide-cijfer (~1,13m/u, 77+ aanbevolen); op lagere levels is de winst lager.
- Desiccated pages (Royal Titans, ~20k/u in duo's) en double law runes (vereist Sailing 75) zijn niet als aparte methode opgenomen.

### Sailing

8 methodes. Bestand: `src/planner/methods/sailing.json`.

**Ironman.** Sailing begint met de quest Pandemonium; daarna doe je courier tasks tussen Port Sarim en The Pandemonium (vanaf 7 twee tegelijk, vanaf 10 ook Musa Point) en pak je onderweg zoveel mogelijk sea charting mee, met Prying Times (12, crowbar) en Current Affairs (22, current duck) voor extra charting-taken. Op 15 koop je een skiff (15.000 coins) en ga je met een salvaging hook en cargo hold salvagen: AFK, ongeveer dezelfde XP als courier tasks en nuttige grondstoffen zoals zaden, planks, bars, sawmill coupons en de sailors' amulet. Vanaf 30 zijn de Barracuda Trials het snelst: The Tempor Tantrum (iron helm en oak mast and linen sails), op 55 The Jubbly Jive (mithril helm en inoculation station) en op 72 The Gwenith Glide (Regicide en adamant keel). De grootste uitdaging is materiaal voor boot-upgrades: zorg voor planks (sawmill coupons, Managing Miscellania, Razmire Builders Merchants na Shades of Mort'ton, sawmill vouchers uit Forestry), metal bars voor nails, cannonballs en keel parts, en linen of canvas via Farming en Crafting; runite bars krijg je door rune platelegs te offeren bij de nest in Aldarin.

**Normaal account.** Train tot 30 met de Sailing-quests, sea charting (circa 10k XP/u en samen met de quests genoeg voor circa level 45–50) en courier tasks. Vanaf 30 zijn de Barracuda Trials de snelste herhaalbare methode: The Tempor Tantrum (30–54, circa 20–25k XP/u), The Jubbly Jive (55–71, circa 65–89k) en The Gwenith Glide (72–99, circa 115–185k, tot 200k met crystal extractor en rosewood hull). Rustiger zijn de courier-routes (Rellekka vanaf 62, Lunar Isle vanaf 76 met 130–160k XP/u) en shipwreck salvaging, dat AFK en winstgevend is; deep sea trawling en bounty tasks zijn vooral voor vis, drops en winst.

Onzekerheden en keuzes:

- "Sailing training" staat op de wiki als verouderd gemarkeerd; de rates van de courier-routes zijn niet opnieuw gemeten na de 10% extra courier-XP.
- Onder level 45 geeft de wiki geen XP per uur voor courier tasks: de waarde op level 1 is afgeleid, die op 15 gelijkgesteld aan shipwreck salvaging (volgens de Ironman Guide vergelijkbaar).
- Sea charting is eindig (691.270 XP in totaal); gerekend met de ±10k XP/u die de wiki rond level 22 noemt, tot level 78 (dan kun je alles charten).
- Bounty tasks: nergens een XP per uur op de wiki; de 8k is een ruwe schatting met weinig zekerheid.
- Deep sea trawling: de wiki noemt de rates zelf voorlopig, mogelijk van vóór de verdubbeling van de trawling-XP in mei 2026.
- Barracuda Trials: de plaatsing van de Marlin-rate van The Gwenith Glide op level 80 is een aanname; de 200k op 93 komt uit een opmerking over de rosewood hull.
- De eisen van de courier-route naar Lunar Isle zijn niet gecontroleerd.
- Salvaging gaat uit van actief meedoen met één bemanningslid; rates met alleen bemanning zijn niet gedocumenteerd.
- GP/XP van salvaging en trawling komt uit de money-making-gidsen (1 december 2026); van courier- en bounty tasks is het onbekend.
- Niet als aparte methode: de crystal extractor (+10–15k Sailing-XP per uur bovenop elke activiteit), sail trimming en ocean encounters.

### Slayer

9 methodes. Bestand: `src/planner/methods/slayer.json`.

**Ironman.** De Natural history quiz in het Varrock Museum brengt je direct naar level 9; de ironman-gids raadt aan pas echt te beginnen rond 80-90 combat met 70+ Attack/Strength/Defence, 43 Prayer en 48 Magic (Kourend Castle Teleport). Verzamel eerst Slayer points met Turael boosting (elke 10e taak bij Konar of de hoogste beschikbare master) of Wilderness-taken van Krystilia, en blokkeer zo snel mogelijk black demons, hellhounds, suqah en kalphite; onder 75 combat kun je bij Vannaka of Chaeldar Magic gebruiken op monsters met een elemental weakness. Daarna is Duradel de beste master, met Konar voor milestone-taken; een cannon is voor ironmen meestal niet de moeite (cannonballs kosten te veel tijd), dus barrage je greater nechryael, dust devils en smoke devils en doe je melee-taken met Protect from Melee. Slayer levert ironmen de belangrijkste loot: herbs en seeds (Herblore/Farming), bones en ensouled heads (Prayer), alchables (geld), pure essence en runes (Runecraft/Magic) en uniques zoals de abyssal whip, trident en occult necklace.

**Normaal account.** Train eerst combat tot ~70-85 en gebruik steeds de hoogste master die je combat level toelaat (Chaeldar 70, Konar 75, Nieve 85, Duradel 100 combat + 50 Slayer). Voor de snelste XP combineer je een dwarf multicannon op dagannoth, kalphites, bloodveld en araxytes met burst/barrage op dust devils, nechryael, abyssal demons en smoke devils (tot ~150k/u), en blokkeer of skip je trage taken met Slayer points en quest points. Gemiddeld is ~60-75k Slayer-XP/u haalbaar, terwijl je tegelijk veel combat-XP en loot verzamelt.

Onzekerheden en keuzes:

- De wiki geeft geen XP/u voor Turael, Mazchna/Vannaka, Chaeldar, Konar en Krystilia; die rates zijn afgeleid uit taakgroottes, monster-HP en de per-taakrates van Duradel.
- De 'efficiënte' en 'ironman'-methodes gebruiken een afgeleid gewogen gemiddelde over alle taken (inclusief trage taken en skips); individuele taken kunnen veel hoger (smoke devils ~150k/u) of lager (~15k/u) liggen. De werkelijke rate hangt sterk af van blocks, punten en uitrusting.
- alsoXp voor combat gaat uit van ~4 combat-XP en ~1,33 Hitpoints-XP per Slayer-XP, verdeeld over Attack/Strength/Defence alsof je de controlled-stijl gebruikt; in de praktijk train je meestal één skill tegelijk.
- GP/XP voor Slayer is een grove benadering (de wiki geeft alleen kwalitatief aan dat barrage-taken quitte spelen en cannon-taken geld kosten); voor Krystilia is geen schatting gemaakt (null).
- Mortimer (Fallen From Grace, 100 combat + 70 Slayer, Sailing 62) is een nieuwere master met keuze uit taken en modifiers; de wiki geeft geen XP-cijfers, dus hij is niet als aparte methode opgenomen.
- Bossen op taak (Cerberus, Alchemical Hydra, Vorkath e.d.) zijn niet als aparte methode opgenomen; de wiki noemt daar lage Slayer-XP (~22-25k/u) maar goede loot.
- Na het onderzoek toegevoegd: het minimale combat level per Slayer-master (Mazchna 20, Chaeldar 70, Konar 75, Nieve 85) als eis, zodat de planner die toetst als je levels bekend zijn.

### Smithing

9 methodes. Bestand: `src/planner/methods/smithing.json`.

**Ironman.** Quests (The Knight's Sword, Elemental Workshop I en II, The Giant Dwarf, Heroes' Quest en Freeing Pirate Pete) brengen Smithing naar ca. 37; voor The Knight's Sword vind je iron bars als spawn of uit small salvage (Sailing). Daarna maak je iron bars, door zelf gemijnde ore te superheaten of ore van Ordan in de Blast Furnace te smelten, en smeed je iron dart tips voor Fletching en Ranged. Vanaf 40 is gold ore van Ordan smelten in de Blast Furnace met goldsmith gauntlets (Family Crest) het snelst: ruim 230k XP/u voor ca. 4 gp per XP. Giants' Foundry (Sleeping Giants) is een langzamer maar goedkoper alternatief met eigen bars of winkelwapens en -armour, en steel cannonballs (Dwarf Cannon) zijn nuttig voor Ranged en Slayer. Vanaf 70 levert Zalcano ores en bars op die je later in de Giants' Foundry kunt verwerken.

**Normaal account.** Quests brengen je naar ca. 39 (The Knight's Sword alleen al 12.725 XP), smeed daarna items op een anvil tot 40. Vanaf 40 is gold bars smelten in de Blast Furnace met goldsmith gauntlets en ice gloves het snelst (ca. 315–380k XP/u voor ca. 0,8 gp per XP). Goedkoper zijn Giants' Foundry (rond break-even) of winst maken met bars smelten in de Blast Furnace, dart tips of cannonballs; adamant platebodies zijn vanaf 88 winstgevend.

Onzekerheden en keuzes:

- Blast Furnace gold: de trainingsgids noemt 380k XP/u, de Blast Furnace-pagina 314.700–370.900; 350k gebruikt. De ironmangids noemt "ruim 230k" bij het kopen van gold ore bij Ordan.
- Giants' Foundry: de wiki-tabel gaat uit van alle optimale mallen op 81 Smithing; de ironmangids geeft lagere rates met standaardmallen. Gebruikt zijn middenwaarden per level.
- Zalcano (ca. 3.000 Smithing XP/u plus ore-drops) en hastae smeden (vereist Fishing cape) staan in de ironmangids maar zijn niet als aparte methode opgenomen.
- Rune 3-bar items (95/98–99 met boosts) niet opgenomen: rond 95 verlieslatend met grogs, alleen op 98–99 winstgevend.
- Keel parts en andere Sailing-onderdelen zijn smeedbaar, maar de trainingsgids noemt ze niet als trainingsmethode.
- Superheat Item-rates komen uit de free-to-play-gids; de rate voor gold met goldsmith gauntlets is afgeleid.
- GP/XP-waarden komen uit de wiki-tabellen met GE-prijzen van december 2026 en schommelen sterk (vooral Blast Furnace-bars en dart tips).

### Strength

14 methodes. Bestand: `src/planner/methods/strength.json`.

**Ironman.** Waterfall Quest (geen eisen) brengt je direct naar 30 Attack en 30 Strength; Scorpion Catcher, Haunted Mine en Dragon Slayer I geven later extra Strength-XP. De Ironman Guide/Melee raadt aan eerst Barbarian Fishing te doen, omdat de passieve Strength-XP op lage levels het meeste uitmaakt. Daarna dezelfde route als Attack: Gemstone Crab (Children of the Sun) als AFK-basis, vanaf ~55 Sulphur Naguas met moonlight potions uit Neypotzli (geen eigen supplies), Nightmare Zone voor AFK, en met 70+ stats vooral Slayer. Gebruik voor Strength een wapen met een aggressive-stijl (dragon scimitar, later dual macuahuitl of Blood Moon-set); de abyssal whip kan geen Strength trainen. Super strength potions (55 Herblore: kwuarm + limpwurt root) maak je zelf; de herbs komen uit Slayer-drops en farm-runs.

**Normaal account.** Quests (Waterfall Quest, Scorpion Catcher, Haunted Mine, Dragon Slayer I) slaan de eerste levels over. Daarna de Gemstone Crab (AFK, gratis), Sulphur Naguas tussen 55 en 75 (snel en winstgevend) en vanaf 75 Attack maniacal monkeys met Hallowfell; NMZ met Dharok's, obsidian of Blood Moon-gear is de AFK-optie. Volgens de wiki houd je melee-stats gelijk tot de eisen van je beste gear en train je daarna eerst Strength naar 99, omdat Strength de XP-rate het meest bepaalt.

Onzekerheden en keuzes:

- Voor Gemstone Crab, Sand/Ammonite Crabs, F2P-monsters en Brutus geeft de wiki geen XP/u; deze rates zijn afgeleid met de standaard max-hit- en accuracy-formules (scimitar per level-tier, strength/super strength potions, geen prayer). Ter controle reproduceert hetzelfde model de wiki-waarden van de ironman-gids voor de Dorgeshuun crossbow (14,5k–27k XP/u).
- Slayer-rates zijn afgeleid (4 combat-XP per Slayer-XP, ~30k Slayer XP/u op goede melee-taken volgens Ironman Guide/Slayer, gecorrigeerd voor reistijd) en hangen sterk af van takenlijst en gear.
- Pest Control- en Soul Wars-rates zijn afgeleid uit de XP-per-punt-tabellen met de aannames die de wiki elders gebruikt (26 PC-games/u met 6 punten; 4 SW-games/u met 35 zeal).
- Sulphur Naguas, Scurrius, Hallowfell, NMZ, Vyrewatch Sentinels en gargoyles: de wiki geeft één of twee ankerpunten; tussen- en randwaarden zijn geïnterpoleerd.
- minLevel is bij methodes zonder harde eis het startlevel dat de wiki aanraadt (bv. NMZ 60, Slayer 70, Pest Control 70, Vyrewatch 60) en niet een spelregel.
- Rates gaan uit van ongeveer gelijke melee-stats; de XP-rate wordt vooral door Strength-level en strength bonus bepaald.
- Hermit crabs op Cape Conch (Sailing-update, november 2025; vereist de start van Troubled Tortugans) zijn een nieuw crab-alternatief, maar staan nog niet in de trainingsgidsen en zijn niet opgenomen.
- GP/XP voor mains is gebaseerd op de gecachte GE-prijzen op de wiki (december 2026) en schommelt met de markt; voor Slayer is geen waarde opgegeven (null).
- Barbarian Fishing: de Strength-XP/u hangt af van het Fishing-level, niet van Strength; de rate-punten zijn gekoppeld aan de Strength-eis per vissoort.

### Thieving

14 methodes. Bestand: `src/planner/methods/thieving.json`.

**Ironman.** Sla de eerste levels over met quests: Hazeel Cult en Fight Arena brengen je zonder vereisten naar level 18. Steel daarna cakes van de bakery stall in East Ardougne (5–25, veilig vanaf de safespot) en fruit in Hosidius (25–45; bank strange fruit voor run energy). Vanaf 45 is blackjacking in Pollnivneach de snelste methode en dé manier om startgeld voor Kingdom of Miscellania te verdienen; vanaf 55 zijn Knights of Ardougne een rustiger alternatief (medium Ardougne Diary), en stealing artefacts (49+) en stealing valuables in Varlamore (50+, laag-intensief) zijn ook goede opties. Haal vroeg de rogue equipment in Rogues' Den (50 Thieving en 50 Agility) voor dubbele loot. Op hoger level volgen Pyramid Plunder (81/91+), de Port Roberts-stalls (82/87+, 50 Sailing) en Master Farmers voor herb- en birdhouse-seeds, vooral vanaf 94 met de hard Ardougne Diary.

**Normaal account.** De snelste route is quests, de Chambers of Xeric thieving room (1–45), blackjacking (45–49 en 65–84), stealing artefacts (49–65), de Rogues' Castle-kisten in de Wilderness (84+) en Pyramid Plunder (91+). Voor weinig aandacht zijn Knights of Ardougne en stealing valuables geschikt; op hoog level zijn elves en master farmers het meest winstgevend. Thieving levert vrijwel altijd geld op in plaats van dat het geld kost.

Onzekerheden en keuzes:

- Men/women: de wiki geeft geen XP/u; ~7k is afgeleid uit 8 XP, de success-kans (180/256 op level 1) en de stun-tijd.
- Master Farmers onder 94 en elves op 85: XP/u afgeleid uit de formules van Theoretical experience rates (×~0,9 voor realistisch spel); alleen 94+ (115–120k) en elves op 99 (~150k) staan als rate op de wiki.
- Port Roberts: de wiki-tabel geeft voor 20–34 slechts 6.015 XP/u (vermoedelijk een fout), daarom begint de methode op 35.
- GP/XP voor Pyramid Plunder en Port Roberts is onbekend (null); blackjacking (-0,4) is gebaseerd op ~2,5M coins van 45 naar 91 zonder voedselkosten; stealing artefacts is exclusief stamina potions; master farmers (-7) en elves (-24) komen uit de money making guides (met rogue equipment).
- Sorceress's Garden: alleen de summer garden (65+) heeft een rate op de wiki; de lagere tuinen zijn niet opgenomen.
- Om binnen 14 methoden te blijven zijn niet opgenomen: Aldarin villa-kisten (36–45, 40–50k XP/u), Dorgesh-Kaan rich chests (78+, 190–230k), Molch stone chests (64, 90–110k rond 78), Bazaar gem stalls (75, 150–170k), vyres (82+, 120–190k), TzHaar-Hur (99+, 250k), H.A.M. store rooms en Underwater Thieving (met Agility).
- Thieving is een members-only skill; alle methoden staan daarom op members: true.

### Woodcutting

14 methodes. Bestand: `src/planner/methods/woodcutting.json`.

**Ironman.** Monk's Friend en andere quests slaan de eerste levels over; train Woodcutting daarna samen met Firemaking door regular trees, oaks (15–35) en teaks (35+) te hakken en meteen te verbranden. Wintertodt (50 Firemaking) brengt Woodcutting terloops naar ca. 60, waarna je een rune axe in de Woodcutting Guild koopt. Daarna teaks (met tick manipulation het snelst; maak de logs tot planks voor Construction), sulliusceps vanaf 65 (fossielen en numulite), bloodwood vanaf 77 (The Blood Moon Rises), ironwood vanaf 80 (72 Sailing, bark voor sawmill vouchers) en redwoods vanaf 90 als passieve methode. Axes tot adamant koop je bij Lunami's Axe Shop in Auburnvale, een dragon axe komt van de Dagannoth Kings of Wintertodt, en het lumberjack outfit haal je via Temple Trekking of de Forestry shop.

**Normaal account.** Quests brengen je naar ca. 26, daarna regular trees tot 15, oaks tot 35 en vanaf 35 teaks. 1.5-tick teaks op Fossil Island zijn het snelst (tot ca. 235k XP/u), 2-tick teaks iets trager; zonder tick manipulation teaks tot 65, dan sulliusceps en vanaf 77 bloodwood. Voor AFK-training zijn blisterwood, redwoods (90+) en rosewood (92+, 79 Sailing) geschikt; Forestry-events geven extra XP en beloningen.

Onzekerheden en keuzes:

- Regular trees en oaks: de wiki geeft geen XP/u voor lage levels; de rates zijn afgeleid uit cut chance × 25/37,5 XP per log met realistische loop- en droptijd.
- Forestry-events: rates afgeleid als teak-rates + ca. 20k (wiki-uitspraak bij teaks); op lage levels is de bonus vermoedelijk kleiner.
- Bloodwood: de wiki noemt 130–210k XP/u zonder te zeggen of dat van level of van spelersniveau afhangt; 170k vast gebruikt. GP/XP (-20) is afgeleid uit de winst per uur sap (3,6–4,1m) en negeert de verwerkingstijd en het benodigde kapitaal aan arrows.
- Engorged bloodwood tree: de trainingsgids noemt ca. 70k XP/u, de money making guide 47.520 XP/u (inclusief fletchen).
- Ironwood: wiki noemt 80k (trainingsgids) en 80–100k (ironmangids) met dragon axe; 80k op 80 en 95k op 99 gebruikt.
- Wintertodt: de Woodcutting-XP schaalt lineair met je level (0,3× level per root); het punt op level 1 is daarmee berekend. GP/XP onbekend voor dit bestand.
- Niet opgenomen: camphor (66, 45 Sailing, ca. 70k XP/u op 99), mahogany (50, ca. 46,5k op 99), maples, yews en magic trees; ze zijn trager of niche.
