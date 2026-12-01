# Skill calculator en trainingsplanner

Naast de DPS-calculator heeft de site twee tabbladen voor het trainen van skills. Ze delen geen
instellingen met de DPS-calculator en worden pas geladen als je ze opent. Onderling delen ze wel je
account, skill, XP en doel-level: wat je in het ene tabblad kiest, staat ook in het andere.

| Tabblad          | Adres               | Waarvoor                                                                                  |
| ---------------- | ------------------- | ----------------------------------------------------------------------------------------- |
| Skill calculator | `#skill-calculator` | Per methode: acties, speeltijd en GP van je XP naar je doel; skill guide per level        |
| Trainingsplanner | `#planner`          | Je route: quests, lampen, diaries en Tears of Guthix, aangevuld met trainen per strategie |

## Skill calculator

- **Calculator**: voor elke trainingsmethode van de skill het aantal acties (potions, logs, ronden
  …), de speeltijd en de kosten van je huidige XP tot je doel. Een methode die pas later begint of
  eerder stopt, telt alleen voor dat stuk van je traject (bijvoorbeeld "level 38 → 70"). Sorteren
  kan op minste tijd, minste acties, goedkoopst of level. Bij een ironman staat in plaats van GP hoe
  lastig de supplies zijn; methodes die niet bij je account passen, kun je erbij laten zien.
- **Banked XP**: lees je bank in (de export van de RuneLite-plugin Bank Memory, of een lijst met
  aantallen) en zie hoeveel XP erin zit voor Herblore, Cooking, Crafting, Fletching, Smithing of
  Construction. De bank uit "Mijn bank" in de DPS-calculator telt ook mee.
  - Recepten van de wiki, met de hele keten: grimy herb → schoonmaken (XP) → unfinished potion →
    potion, en het fijnmaken van secondaries (unicorn horn → dust, chocolate bar → dust …).
  - Eerst het product met de meeste XP per schaars ingrediënt; wat overblijft, gaat naar het
    volgende beste product. Zo gaan je ranarrs naar prayer potions zolang je snape grass hebt.
  - Secondaries die in een shop voor coins te koop zijn (eye of newt, vial of water, chocolate dust
    …) tellen als beschikbaar, met een boodschappenlijst. Uit te zetten.
  - Alleen recepten tot je doel-level. De uitkomst zegt hoeveel XP je nu meteen kunt maken en welk
    level je eerst nodig hebt voor de rest. De calculator kan vanaf je bank verder rekenen.
  - Nooit iets waardevols uit elkaar halen: als hulprecept alleen het fijnmaken van gangbare
    secondaries.
- **Skill guide**: per level wat er vrijkomt: trainingsmethodes, quests met een eis in deze skill
  (met "boostbaar") en de trainingsdoelen uit de optimale questgids, plus het advies van de wiki
  voor ironmen of normale accounts. Levels die je al hebt, krijgen een vinkje; het volgende level
  waarop iets vrijkomt, is gemarkeerd.

## Trainingsplanner

De trainingsplanner staat in het tabblad **Trainingsplanner** (adres `#planner`).

Je kiest een skill, je huidige XP (zelf ingevuld of uit de hiscores) en een doel-level. De planner
zet daarna een route op een rij:

1. **Gratis XP**: quests, lampen en tomes, achievement diaries en Tears of Guthix, in de volgorde van
   de optimale questgids van de wiki;
2. **Trainen**: de rest vult hij aan met trainingsmethodes, per level gekozen volgens jouw
   strategie: snelst, goedkoopst, slimst voor een ironman of het meest AFK.

### Bediening van de planner

| Onderdeel          | Wat het doet                                                                                                                                                |
| ------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Account            | Ironman (ook hardcore en group) of normaal. Bij ironman vallen methodes af die een ironman niet zelf kan doen, en zie je waar de supplies vandaan komen.    |
| Skill en doel      | Alle 24 skills, inclusief Sailing. Level of exacte XP nu, en het doel-level. Met je RuneScape-naam haalt de planner de XP van al je skills uit de hiscores. |
| Bronnen            | Quests, achievement diaries, Tears of Guthix en trainen staan los aan of uit. Zo zie je bijvoorbeeld hoe ver je komt met alleen quests en diaries.          |
| Lampen             | Zoals de optimale gids ze verdeelt (de ironman-gids zet bijna alles op Herblore), allemaal op de gekozen skill, of niet meetellen.                          |
| Questvoortgang     | Gids voor ironmen of voor normale accounts, en de laatste stap die je hebt afgerond. De route rekent alleen met de stappen daarna.                          |
| Tears of Guthix    | Aantal weken, quest points (standaard uit je questvoortgang) en de bonus van de hard Lumbridge & Draynor Diary.                                             |
| Hard/elite diaries | Aantal diaries buiten de gids dat je nog haalt; telt mee als de lampen op deze skill gaan.                                                                  |
| Strategie          | Snelst, goedkoopst, slimst (ironman) of meest AFK; plus welke soorten methodes mogen (skilling, minigames, passieve runs, combat).                          |
| Route              | Elke stap met XP en levels. Bij een trainingsstap staan alternatieven: kies er een en de methodes erboven gaan uit. "Alles terugzetten" maakt dat ongedaan. |
| Methodes           | Alle methodes van de skill met advies van de wiki, eisen, verbruik, opbrengst, ironman-supplies en GP per XP. Uitvinken haalt een methode uit de route.     |
| Quest als doel     | Kies een quest: de planner telt de skill-eisen van die quest en alle quests die eerst moeten op, en zet met één klik een route klaar per skill die je mist. |

## Rekenregels

### XP-tabel

Level _L_ vraagt ⌊¼ · Σ<sub>n=1</sub><sup>L−1</sup> ⌊n + 300 · 2<sup>n/7</sup>⌋⌋ XP (level 70 = 737.627 XP,
level 99 = 13.034.431 XP).

### Quests en lampen

- De volgorde is die van de optimale questgids op de wiki (`Optimal quest guide/Ironman` of
  `Optimal quest guide`). Dat is ook de volgorde van de "optimal"-sortering in de Quest
  Helper-plugin van RuneLite.
- Vaste quest-XP komt van de pagina **Quest experience rewards**; lampen, tomes en boeken met
  keuze-XP van **Module:SkillChoice**, aangevuld met de regels van de pagina **Antique lamp**
  (diaries en het Varrock Museum).
- Een quest komt pas in de route als je level in de skill hoog genoeg is voor de quest (eis uit de
  bucket `quest` van de wiki). Een lamp pas als je het minimumlevel van de lamp hebt; je kunt een
  lamp bewaren, dus de planner zet hem op het eerste moment dat het mag.
- Lampmodus **zoals de gids**: de XP die de gids op deze skill zet. Modus **op deze skill**: elke
  lamp die op deze skill mag. Monkey Madness I telt dan als 35.000 XP (het gekozen paar skills).
- Skill-eisen van een quest in andere skills worden gemeld als je levels bekend zijn ("je haalt
  nog niet: …"), maar houden de quest niet tegen: de route gaat ervan uit dat je de gids volgt.

### Achievement diaries

| Niveau | XP per lamp | Minimumlevel | Karamja     |
| ------ | ----------- | ------------ | ----------- |
| Easy   | 2.500       | 30           | 1.000, geen |
| Medium | 7.500       | 40           | 5.000, 30   |
| Hard   | 15.000      | 50           | 10.000, 40  |
| Elite  | 50.000      | 70           | 50.000, 70  |

Easy en medium staan als stappen in de optimale gids. Hard en elite vul je zelf in.

### Tears of Guthix

- XP per traan: min(60, 10 + ⌊XP / 27⌋ / 10); vanaf 13.500 XP is dat 60.
- Tranen per keer, realistisch maximum volgens de wiki: ⌊(QP − 4) / 16 × 13⌋ + 12.
- +10% met de hard Lumbridge & Draynor Diary.
- De XP gaat naar je **laagste** skill (bij gelijke XP de eerste in de volgorde van de game). Als
  je XP van alle skills bekend is, waarschuwt de planner als dat niet de gekozen skill is.
- De route telt Tears of Guthix pas mee vanaf 43 quest points (eis van de quest).

### Trainen

- Per level kiest de planner uit de methodes die mogen: juiste skill, level binnen het bereik,
  soort aan, niet uitgezet, members alleen zonder "alleen free-to-play", bij ironman alleen
  methodes die een ironman zelf kan doen, en eisen in andere skills en het combat level gehaald
  (als die bekend zijn, bijvoorbeeld uit de hiscores). Onbekende levels tellen als gehaald; de eisen
  staan dan wel bij de stap in de route.
- XP per uur wordt lineair geïnterpoleerd tussen de punten van de methode.
- De planner traint tot het eerstvolgende level waarop een quest of lamp vrijkomt, zet die in de
  route en gaat dan verder. Opeenvolgende levels met dezelfde methode worden één stap.
- Strategieën (hoger is beter):
  - **snelst**: XP per uur;
  - **goedkoopst**: normaal account: laagste GP per XP (winst eerst), daarna XP per uur. Ironman:
    XP per uur × weging voor de moeite van supplies (0 → 1; 1 → 0,6; 2 → 0,3; 3 → 0,12), zodat
    weinig supplies zwaar weegt, maar een methode zonder supplies met heel weinig XP per uur niet
    automatisch wint;
  - **slimst (ironman)**: XP per uur × weging voor supplies (0 → 1; 1 → 0,9; 2 → 0,75; 3 → 0,55)
    × 1,3 als de Ironman Guide van de wiki de methode aanraadt × (1 + 0,08 per andere skill die
    profiteert van de opbrengst);
  - **meest AFK**: laagste klik-intensiteit, daarna XP per uur.
- Bij supplies-gebonden methodes voor ironmen (Herblore, Prayer …) toont de samenvatting hoeveel
  acties je nodig hebt (bijvoorbeeld 665 super defences); de tijd is dan alleen de tijd om te maken.
- Trainingsdoelen die de gids zelf noemt ("train Herblore tot 70 vóór Song of the Elves") staan in
  de samenvatting.

## Data

| Bestand                      | Bron                                                                                                                                                             | Bijwerken                  |
| ---------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------- |
| `public/data/quests.json`    | OSRS Wiki: Quest experience rewards, Module:SkillChoice, Optimal quest guide (beide), bucket `quest`, categorieën free-to-play quests en miniquests              | `npm run sync-quests`      |
| `public/data/banked.json`    | OSRS Wiki: recepten (bucket `recipe`) en shops (bucket `storeline`), voor banked XP; zonder beloningswinkels en schijnprijzen                                    | `npm run sync-banked`      |
| `src/planner/methods/*.json` | Zelf samengesteld uit `<Skill> training` en `Ironman Guide/<Skill>` op de wiki (december 2026), 304 methodes; zie [het onderzoek](trainingsplanner-onderzoek.md) | met de hand, zie hieronder |

`npm run sync-quests` controleert de uitkomst met de zod-schema's in `src/planner/schema.ts` en
meldt waar de XP in de gids afwijkt van de vaste beloningen plus lampen (bijvoorbeeld als de gids
een beloning niet meetelt). Die meldingen zijn ter informatie; de planner gebruikt de vaste XP van
de wiki als ondergrens.

### Velden van een trainingsmethode

| Veld                   | Betekenis                                                                                               |
| ---------------------- | ------------------------------------------------------------------------------------------------------- |
| `kind`                 | `skilling`, `minigame`, `passief` (runs naast ander spel) of `combat`                                   |
| `minLevel`, `maxLevel` | levelbereik; `maxLevel` alleen als de wiki zegt dat het daarna niet meer loont                          |
| `rates`                | XP per uur op een of meer levels; bij supplies-gebonden skills met de supplies op zak                   |
| `xpPerAction`          | XP per actie (potion, log, ronde …), voor het aantal acties in de route                                 |
| `intensity`            | 1 = AFK, 2 = gemiddeld, 3 = klik-intensief                                                              |
| `main.gpPerXp`         | kosten per XP voor een normaal account (negatief = winst, null = onbekend)                              |
| `ironman`              | `viable`, `recommended` (door de Ironman Guide), `supplyEffort` (0–3) en waar de supplies vandaan komen |
| `requirements`         | eisen in andere skills, quests, minimaal combat level en overige eisen als tekst                        |
| `consumes`, `yields`   | wat het verbruikt en wat het oplevert                                                                   |
| `feeds`, `needsFrom`   | welke skills profiteren van de opbrengst, en van welke skills de supplies komen                         |
| `source`               | wiki-pagina en sectie                                                                                   |

`tests/data/methods.test.ts` bewaakt dat elke skill een bestand heeft, dat id's uniek zijn, dat de
XP-punten op volgorde staan en dat er voor elk level van 1 tot 99 een methode is, voor ironmen en
voor normale accounts.

## Beperkingen

- XP per uur zijn richtwaarden van de wiki voor een gemiddelde speler. Bij passieve methodes
  (herb runs, birdhouses) is het de tijd die je er actief aan besteedt; de doorlooptijd is langer.
- Bij een ironman is voor skills als Herblore niet de speeltijd maar het verzamelen van supplies
  de beperking. De route noemt daarom het aantal acties (bijvoorbeeld potions) en waar je de
  supplies vandaan haalt.
- De route volgt de optimale questgids. Wie in een andere volgorde quest, kiest de stap die het
  best past of zet lampen "op deze skill".
- Quest-voortgang wordt niet automatisch opgehaald (de hiscores geven alleen skills).
