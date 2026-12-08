# Oppskriftsbok – plan for Claude Code

Les hele denne fila før du begynner på en fase. Den beskriver hva appen skal gjøre, hvilke valg som allerede er tatt, og i hvilken rekkefølge ting skal bygges.

## Om meg og hvordan du skal jobbe

- Jeg er nybegynner i koding og vil lære underveis.
- **Forklar med teskje:** For hver fil du lager eller endrer, forklar kort hva den gjør, og forklar viktige linjer og variabler. Si hvorfor, ikke bare hva.
- **Én fase om gangen.** Ikke start på neste fase før jeg sier fra.
- **Små, tydelige commits** med norske commit-meldinger.
- **Slå sammen med main** når en fase er ferdig og testet av Claude, uten å spørre først.
- **Avslutt hver fase med en testliste** jeg kan gå gjennom på iPhone og iPad.
- **Hold koden enkel:** vanlig HTML, CSS og JavaScript. Ingen rammeverk, ingen byggesteg og ingen npm-pakker i selve appen. Jeg skal kunne åpne filene og forstå dem.
- All tekst i appen er på norsk bokmål.

## Hva appen er

En personlig oppskriftsbok som webapp for iPhone og iPad. Den lagres på hjem-skjermen og brukes på kjøkkenet. Den skal:

1. samle oppskrifter fra HelloFresh, Godtlevert, håndskrevne lapper og nettet med likt oppsett
2. vise hva jeg kan lage ut fra det jeg har i kjøleskapet og skapet
3. lage handleliste og sende den videre til Oda
4. etter hvert vise næringsinnhold og la meg loggføre hva jeg spiser

## Faste beslutninger

### Hosting og personvern
- Koden ligger i et **offentlig** GitHub-repo og publiseres med **GitHub Pages**.
- **Ingen personlige data i repoet.** Mine oppskrifter og kjøkkenlista ligger i iCloud. Repoet har bare eksempeldata i `data/eksempel-oppskrifter.json`.
- Ingen server og ingen API-nøkler i appen.

### Lagring
- Appen lagrer data lokalt med `localStorage`.
- **Én felles fil i iCloud:** Oppskrifter, kjøkkenlista (og senere søppelbøtta) ligger i én fil, `oppskrifter.json`, i iCloud Drive (se formatet under).
  - *Lagre i iCloud:* (Endret senere, se «Lagring med snarveier, uten delingsmeny».) Først åpnet appen delingsmenyen med `navigator.share({ files })`. Nå kopierer den JSON-en til utklippstavla og åpner snarveien «Lagre oppskrifter» direkte.
  - *Hent fra iCloud:* Appen åpner Filer (`<input type="file">`), og jeg velger fila. Oppskrifter slås sammen (ingenting slettes), kjøkkenlista erstattes.
  - Appen husker om noe er endret siden sist jeg lagret, og minner meg på det.
  - *Hvorfor ikke `#data=` via snarvei?* En vanlig lenke åpner Safari, som har sin egen lagring. (Senere funnet: `webapp://` åpner appen på hjem-skjermen, se «Direkte lagring» under.)
- **Ny oppskrift fra skanneren:** Skanneren (en Claude-artefakt) kan åpne appen med `#ny=<URL-kodet oppskrift-JSON>`. Appen viser oppskriften og spør om den skal legges til.

### Design
- Mockup: https://claude.ai/artifact/7VEzCePKanV9EFRGX7DoQQ (privat, jeg kan vise deg skjermbilder).
- Farger: bakgrunn `#FFFFFF`, flater `#F4F5F1`, tekst `#1C1F1A`, dempet tekst `#5B6157`, linjer `#E4E6E0`, grønn hovedfarge `#2F6B3F`, lys grønn `#E3EFE5`, oransje for «Kan funke» `#8A3E06` på `#FCEBDD`.
- Skrift: «Bricolage Grotesque» for overskrifter, «DM Sans» for tekst (Google Fonts).
- Knapper og trykkflater er minst 44 × 44 px. Skriftstørrelse i felt er minst 16 px, så iPhone ikke zoomer.
- **Telefon (under 768 px bredde):** fanelinje nederst med Oppskrifter, Hva har jeg?, Til Oda og Annet.
- **iPad (768 px og bredere):** sidemeny til venstre. Oppskrifter vises som liste i midten og valgt oppskrift til høyre. Oppskriftssiden har ingredienser og fremgangsmåte side om side.
- Kilden (HelloFresh, Godtlevert osv.) skal ikke være synlig i lista, bare under «Om oppskriften» nederst på oppskriftssiden.

## Dataformater

### Oppskrift
Samme format som skanneren lager:

```json
{
  "id": "chili-sin-carne",
  "tittel": "Chili sin carne med sorte bønner",
  "porsjoner": 4,
  "tid_min": 35,
  "ingredienser": [
    { "mengde": 2, "enhet": "boks", "navn": "sorte bønner" },
    { "mengde": 1, "enhet": "ts", "navn": "spisskummen" }
  ],
  "steg": ["Hakk løk, hvitløk og paprika.", "Stek grønnsakene i 5 minutter."],
  "tips": ["Smaker enda bedre dagen etter."],
  "tagger": ["Vegetar"],
  "kilde": "HelloFresh",
  "lagt_til": "2026-12-04"
}
```

- `id` lages fra tittelen hvis den mangler.
- `mengde` kan være `null`, for eksempel for «salt etter smak».
- Tagger velges fra: Vegetar, Kylling, Fisk, Kjøtt, Pasta, Suppe, Under 30 min, Dessert, Bakst.
- Valgfritt: `porsjonsenhet` og `deles_i`, for eksempel for brød og kaker:
  ```json
  "porsjoner": 1,
  "porsjonsenhet": "brød",
  "deles_i": { "antall": 12, "navn": "skive" },
  ```
  - `porsjonsenhet` vises i porsjonsvelgeren i stedet for «porsjoner» («1 brød», og overskriften «Brød»). Også i lista, i «Om oppskriften», i næringskortet («Næring per brød») og når du deler oppskriften.
  - `deles_i` gjelder **per porsjon**: 1 brød deles i 12 skiver, 2 brød blir 24 skiver. Næringskortet viser også tallene for 1 skive.
  - Matloggen bruker `deles_i` når den finnes. Da kan du logge for eksempel «2 skiver». Loggføringen lagres som `"mengde": 2, "enhet": "skive"`, og næringen er 2/12 av ett brød.
  - Begge kan settes i «Rediger» (Porsjonsenhet, Deles i, Hva heter delen). `deles_i` må ha både antall (minst 2) og navn.
  - Valgfritt `vekt_g`: hva én porsjon veier ferdig (f.eks. `"vekt_g": 900` for ett brød). Uten `vekt_g` anslår appen vekten for bakst (oppskrifter med porsjonsenhet eller deles_i): ingrediensene i gram minus 12 % steketap.
  - Med vekt kan matloggen logge oppskriften **i gram** («90 g» = 90/900 av brødet).
  - Uten `deles_i`, men med porsjonsenhet, regnes en skive som **45 g** (hjemmebakt brød i Matvaretabellen). Næringskortet viser vekten og antall skiver.
  - Flertall: ord som slutter på e, får r (skive → skiver, kake → kaker). Andre ord er like (brød).

### Kjøkkenet mitt
```json
[
  { "navn": "egg", "sted": "Kjøleskap" },
  { "navn": "sorte bønner", "sted": "Skap" }
]
```

### Ingrediensgrupper og basisvarer
```json
{
  "grupper": [
    ["sorte bønner", "kidneybønner", "hvite bønner"],
    ["kyllingfilet", "kyllinglår"]
  ],
  "basisvarer": ["salt", "pepper", "olje", "vann"]
}
```
Basisvarer telles aldri med i matchingen.

`data/ingrediensgrupper.json` er standardlista. Første gang appen starter, kopieres den til din egen liste (`"samlet": true`). Etter det brukes bare din liste, som lagres lokalt og i fila i iCloud. Samme vare står aldri i to grupper: overlapper en ny gruppe en gammel, slås de sammen.

### Fila i iCloud (`oppskrifter.json`)
```json
{
  "app": "oppskriftsbok",
  "versjon": 5,
  "lagret": "2026-12-04T18:30:00.000Z",
  "oppskrifter": [ … ],
  "kjokken": [ … ],
  "soppelbotte": [ { "oppskrift": { … }, "slettet": "2026-12-04T18:30:00.000Z" } ],
  "regler": { "grupper": [ [ … ] ], "basisvarer": [ … ], "samlet": true },
  "bilder": { "chili-sin-carne": "data:image/jpeg;base64,…" },
  "oda": { "liste": [ { "navn": "rød paprika", "mengde": "1 stk", "oppskrift": "Chili sin carne", "oppskriftId": "chili-sin-carne" } ], "lenke": "https://…" },
  "naering": { "koblinger": { "sorte bønner": "06.088" }, "vekter": { "mango|stk": 250 } }
}
```
`soppelbotte` og `regler` kom med i fase 4 (versjon 2), `bilder` i fase 5 (versjon 3), `oda` i fase 6 (versjon 4), `naering` i fase 8 (versjon 5).
En oppskrift med bilde har feltet `"bilde": "<tidspunkt>"`, som sier hvilken versjon av bildet som hører til. `"bilde_fokus": [x, y]` (prosent) er punktet som skal være midt i rammen; hele bildet tas vare på og kan vises med et trykk. Selve bildet ligger i IndexedDB (maks 1200 px, JPEG) og i `bilder` i fila.
Appen godtar også en ren liste med oppskrifter `[ … ]` og én enkelt oppskrift `{ … }`.

### Oda-liste (kopieres til utklippstavla)
```
ODA-LISTE
rød paprika | 1 stk | Chili sin carne
spisskummen | 1 ts | Chili sin carne

HAR
kjøleskap: egg, løk, rømme
skap: sorte bønner, hakkede tomater, ris
```

## Faser

### Fase 0: Oppsett
- Mappestruktur: `index.html`, `css/`, `js/`, `data/`, `README.md`.
- GitHub Pages fra `main`.
- `manifest.json` og ikoner, slik at appen kan legges på hjem-skjermen og åpnes i fullskjerm.
- **Ferdig når:** jeg kan åpne appen på iPhone, legge den på hjem-skjermen og se en tom forside.

### Fase 1: Oppskriftsboka
- Les oppskrifter fra `localStorage`. Er den tom, vis eksempeldataene.
- Oversikt med søk (tittel og ingredienser) og filterknapper (Alle + taggene).
- Oppskriftsside med porsjonsvelger som regner om mengdene, ingredienser, fremgangsmåte og «Om oppskriften».
- «Hold skjermen våken» med `navigator.wakeLock.request('screen')`. Lås må hentes på nytt ved `visibilitychange`.
- Responsivt oppsett for telefon og iPad som beskrevet over.
- **Ferdig når:** jeg kan bla i, søke i og lage mat fra eksempeloppskriftene på både iPhone og iPad.

### Fase 2: Lagring og backup
- «Importer oppskrifter» (fil fra Filer), «Lim inn oppskrift» (JSON fra skanneren) og `#ny=`-mottak.
- Validering med vennlige feilmeldinger hvis JSON-en er feil.
- «Del backup» med `navigator.share({ files })`.
- Siden «Annet» med disse knappene.

### Fase 3: Kjøkkenet mitt og «Hva har jeg?»
- Legg til og fjern varer, med Kjøleskap eller Skap.
- Matching: prosent av ingrediensene jeg har, sortert høyest først. Vis hva som mangler, og «Kan funke» via ingrediensgrupper.
- Én felles fil i iCloud med oppskrifter og kjøkken: «Lagre i iCloud» og «Hent fra iCloud», med påminnelse om ulagrede endringer.

### Fase 4: Redigere, tips og søppelbøtte
- Redigeringsknapp på hver oppskrift: endre tittel, porsjoner, tid, ingredienser, steg, tips, tagger og kilde.
- Tips: eget felt `"tips": ["…"]` i oppskriften, vist med eget tips-ikon, adskilt fra stegene.
- Slett oppskrift: den havner i en søppelbøtte under «Annet» og kan legges tilbake. Etter 30 dager forsvinner den for godt.
- Søppelbøtta og slettinger følger med fila i iCloud, så en slettet oppskrift ikke kommer tilbake ved neste henting.
- Hver oppskrift får `"endret"` (tidspunkt). Ved henting fra iCloud vinner det nyeste: redigert, slettet eller lagt tilbake.
- Én felles liste med ingrediensgrupper og basisvarer: standardlista kopieres inn første gang, og du endrer den fritt (fjern og legg til varer, nye grupper slås sammen med overlappende). Lagres i fila i iCloud under `"regler"`.
- «Skriv inn ny oppskrift» med det samme skjemaet som redigering.

### Fase 5: Bilder
- Legg til et bilde på oppskriften (kamera eller bildebibliotek). Bildet gjøres mindre før det lagres.
- Bildene lagres i nettleserens database (IndexedDB), fordi `localStorage` er for liten.
- Bildene følger med fila i iCloud.

### Fase 6: Til Oda
- «+ Oda» på manglende ingredienser og «Legg manglende i Oda-lista» i «Hva har jeg?».
- Siden «Til Oda», gruppert per oppskrift.
- «Kopier og åpne Oda-handleliste» kopierer ODA-LISTE-teksten og åpner Oda-artefakten (lenke kommer).
- Lenken til Oda-artefakten legges inn på siden «Til Oda» (ikke i repoet). Den og lista følger med fila i iCloud.

### Fase 7: Sjekk skjermbilde
- Tesseract.js (norsk og engelsk) leser en ingrediensliste fra et skjermbilde.
- Linjene kan redigeres, og hver merkes Har, Kan funke eller Mangler.
- «Legg manglende i Til Oda» og «Lagre som oppskrift».
- Tesseract lastes fra cdn.jsdelivr.net først når siden brukes (ca. 10 MB første gang, så tar nettleseren vare på det). Teksten leses på enheten; bildet sendes ingen steder.
- Små bilder forstørres før de leses (ikke gråtone: da ble «ø» lest som «e»). Vanlige lesefeil rettes: punkttegn foran linjen, «di»/«d!» etter et tall blir «dl», «+ Oda»-knapper fjernes, punkttegn lest som «e» eller «6» fjernes, og vanlige ord med «ø» rettes (chiafrg → chiafrø). I punktlister blir en linje uten punkt slått sammen med linja over (ord som har brutt over to linjer).
- Mengden kan stå foran («1 løk») eller bak («Gul løk, finhakket 1», som på Matprat). Statuslinja, «Porsjoner» og overskrifter hoppes over.
- Varer sammenlignes uten det etter komma eller i parentes: «Gul løk, finhakket» regnes som løk.

### Fase 8: Næringsinnhold
- GitHub Action som henter Matvaretabellen 1. januar og 1. juli og lagrer `data/matvarer.json`.
- `data/egne-varer.json` for varer som mangler. Disse overstyrer Matvaretabellen.
- Omregningstabell fra stk, boks, fedd, ss, ts og dl til gram per vare.
- Næringsinnhold per porsjon på oppskriftssiden: kcal, protein, karbohydrater og fiber.
- Gjort: `verktoy/hent-matvarer.mjs` lager `data/matvarer.json` (ca. 320 kB, 60 kB komprimert) med navn, kcal, protein, karbohydrater, fiber, fett og vekten av dl, ss, stk osv. Den lastes først når en oppskrift vises.
- Gjort: `data/egne-varer.json` har «kallenavn» (rødløk → «Løk, gul», kyllingkraft → «Kjøttbuljong»), vekter (1 laksefilet = 125 g, 1 boks bønner = 240 g avrent) og plass til egne varer.
- Gjort: Appen finner matvaren selv. Mangler en vekt, brukes et anslag (boks 400 g, fedd 5 g …), merket med *. Oppskriften vises med et kort «Næring per porsjon», og «Slik er det regnet ut» (`#naering/<id>`) lar deg bytte matvare, rette vekten eller ta en ingrediens ut. Rettingene gjelder alle oppskrifter og lagres i fila i iCloud.
- Oppdatering: Ingen GitHub-jobb (valgt bort). Knappen «Oppdater tabellen» nederst på «Slik er det regnet ut» henter Matvaretabellen rett fra matvaretabellen.no (ca. 1 MB, de tillater det med CORS), krymper den og lagrer den i localStorage (`matvaretabell`, ca. 300 kB). Den nyeste av den og `data/matvarer.json` brukes. Fila i repoet oppdateres for hånd med `node verktoy/hent-matvarer.mjs`.

### Fase 9: Matlogg (endret)
- Matloggen ligger under **Annet › Personlig › Matlogg** (`#matlogg`), ikke som egen fane i menyen.
- Logg en oppskrift (i porsjoner, eller i skiver o.l. når oppskriften har `deles_i`) eller en matvare fra Matvaretabellen (i g, eller mål tabellen kjenner, som dl, stk, beger). «Skriv inn selv» for det som ikke står i tabellen (f.eks. skyr naturell): du skriver tallene fra pakken.
- Hver loggføring lagres med **ferdig utregnet** kcal, protein, karbo og fiber, så loggen ikke endrer seg om oppskriften endres senere.
- Dagsoversikt med sum for kcal, protein, karbohydrater og fiber, og piler for å bla mellom dager. Slett med ×, med «Angre».
- «Logg igjen» (de siste 8 ulike) fungerer som favoritter: ett trykk logger samme mengde på nytt.
- Loggen er personlig og lagres for seg selv: localStorage `matlogg` og fila `matlogg.json`, **ikke** i `oppskrifter.json`.
- «Lagre matlogg i iCloud» kopierer `matlogg.json` til utklippstavla og åpner snarveien «Lagre matlogg» (se SNARVEIER.md). «Hent matlogg fra iCloud» slår fila sammen med loggen på enheten (ingenting slettes; like loggføringer telles én gang).

Formatet i `matlogg.json` (en liste, sortert på dato og klokkeslett):
```json
[
  { "dato": "2026-12-04", "tid": "12:30", "hva": "Chili sin carne", "mengde": 1, "enhet": "porsjon",
    "kcal": 520, "protein": 22, "karbo": 68, "fiber": 14, "fett": 12 },
  { "dato": "2026-12-04", "tid": "15:00", "hva": "Skyr naturell", "mengde": 1, "enhet": "beger",
    "kcal": 102, "protein": 17, "karbo": 6, "fiber": 0, "fett": 0.4 }
]
```
`kcal` er et heltall. `protein`, `karbo`, `fiber` og `fett` er gram med én desimal.
- `fett` kom med senere (fra Matvaretabellen, og et eget felt i «Skriv inn selv»). Eldre loggføringer uten `fett` beholdes som de er og regnes som 0 g i summen. Næringskortet på oppskriftene viser også fett.

#### Måltider, rester og «Lag et måltid» (versjon 13)
**Data (alt nytt er valgfritt, gamle loggføringer og filer virker som før):**
- `matlogg.json` er fortsatt en liste med samme form (treningsartefakten leser den). To nye, valgfrie felt:
  - `maltid`: `"Frokost"`, `"Lunsj"`, `"Middag"` eller `"Mellommåltid"`.
  - `andel`: 0–1 når du logget en del av en rett, f.eks. `0.5`.
  - Ny enhet `"andel"`: `mengde: 0.5` vises som «½ av retten» (¼, ⅓, ½, ⅔, ¾, «Hele retten», ellers «35 % av retten»).
  - Uten `maltid` plasseres loggføringen etter klokkeslett når den vises (endres ikke i lagringen): før 10:30 Frokost, før 15:00 Lunsj, før 20:00 Middag, ellers Mellommåltid. Samme regel er standard når du logger noe nytt.
```json
{ "dato": "2026-12-04", "tid": "18:30", "hva": "Bønner, egg og ris", "mengde": 0.5, "enhet": "andel", "andel": 0.5,
  "maltid": "Middag", "kcal": 293, "protein": 15.6, "karbo": 42.6, "fiber": 5.6, "fett": 7 }
```
- Tre nye lister i localStorage (`js/maltid.js`). De blir med i `oppskrifter.json` (versjon 7, feltene `rester`, `mineRetter` og `kjeler`) og slås sammen ved henting; har begge den samme, vinner den på enheten.
  - `rester`: `{ id, navn, laget, andelIgjen, hele: { kcal, protein, karbo, fiber, fett }, gramHele }`. `hele` er hele retten slik den ble laget, `andelIgjen` er hvor stor del av hele retten som er igjen, `gramHele` er vekten av hele retten eller `null`.
  - `mineRetter`: `{ id, navn, maltid, ingredienser: [{ matvareId, navn, gram }] }`.
  - `kjeler`: `[{ navn, gram }]`, vekten av tomme kjeler.

**Dagen delt i måltider:**
- Øverst: rester-kort (nyeste først) med hvor mye som er igjen, ca. kcal og når den ble laget («fra i går»). «Spis av restene» og «Kastet» (med Angre). Eldre enn 4 dager: «Laget for X dager siden».
- Fire måltidskort med fargestrek (Frokost `#e0a526`, Lunsj `#2F6B3F`, Middag `#2563eb`, Mellommåltid `#7c3aed`, rester `#d9822b`), sum kcal og +. Trykk på en loggføring for å endre måltid, mengde eller klokkeslett (næringen regnes om i samme forhold). × sletter, med Angre.
- «Logg en vare» åpner søket som før. + på et måltid gjør det samme, med måltidet valgt. Skjemaene har knappene Frokost/Lunsj/Middag/Mellommåltid; standard er måltidet fra +, ellers klokkeslettet (og det følger klokkeslettet til du velger selv).
- Endringer i loggen og restene kan angres med «Angre» i meldingen.

**«Lag et måltid»** (arket nederfra, `js/maltid.js`):
- Måltid og navn (valgfritt; tomt navn blir de to første ingrediensene, «Egg og ris»).
- «Mine retter» (lagrede retter) fyller inn alle ingrediensene med ett trykk.
- «Fra kjøkkenet mitt»: varene fra kjøkkenlista. Matvaren finnes med samme kobling som næringsutregningen for oppskrifter (også Mine varer og valgene du har gjort). Startvekt: 1 stk/porsjon når tabellen har det, ellers 100 g. Trykk igjen tar varen ut. Varer appen ikke finner, står med stiplet kant; trykk for å søke.
- «I retten»: −/+ 10 g, et felt for gram, kcal og ×. «Søk etter flere ingredienser» legger treffet i retten.
- Nederst: «Hele retten: … kcal · … g protein · … g fiber» og «Neste: Hvor mye spiste du?».

**«Hvor mye spiste du?»** (samme ark for retter, oppskrifter og rester):
- Andel: Alt, ¾, ½, ¼ (med små kakediagrammer) og en glidebryter 5–100 % i steg på 5.
- Gram: «Jeg spiste [ ] g» og «Hele retten veier [ ] g» (standard: summen av ingrediensene). Andelen = spist ÷ hele, vist som «= 50 % av 440 g». «Vei kjelen» åpner veiingen.
- Næringen for det du spiste vises med en gang. Mindre enn alt: «Lagre resten som rester (X %)», på som standard. For retter fra «Lag et måltid»: «Lagre som rett, så jeg kan lage den igjen» (samme navn erstatter den gamle).
- Loggføringen får `enhet: "andel"` (eller `"g"`), `andel` og `maltid`.
- Oppskrifter: i skjemaet for en oppskrift står «Andel av hele oppskriften …». Andelen gjelder alle porsjonene til sammen (hele kjelen). Hele vekten er `porsjonsvekt × porsjoner` når den er kjent, ellers skriver du den inn eller veier kjelen.

**Spis av restene:** samme ark, men 100 % er det som er igjen (og «hele vekten» er `gramHele × andelIgjen`). Loggføringen heter «Rester: navn», og `andel` er andelen av hele retten slik den ble laget. «Behold X % som rester» (på som standard); står den av, forsvinner resten. Rester eldre enn 4 dager får merknaden «Laget for X dager siden», men stopper deg ikke.

**Vei kjelen:** fra «Hvor mye spiste du?» › Gram › «Vei kjelen». To valg: «Summen av ingrediensene» (standard, med forklaring om at ris og pasta trekker vann og saus koker inn) eller «Vei kjelen med maten». Velg en lagret kjele eller «+ Ny kjele» (navn og vekt når den er tom), og skriv hva vekta viser. Appen viser netto vekt og forskjellen mot summen. «Bruk 480 g» setter «Hele retten veier». Kjelene endres og slettes her eller under Annet › Personlig › Kjeler, og blir med i oppskrifter.json.

**Mer luft i «Logg en vare» (versjon 14):** skjemaet, søket og «Logg igjen» står i en kolonne med jevn avstand og en tynn strek mellom delene. Klokke-feltet stikker ikke lenger ut på iPhone.

### Filter: «Mye protein» og «Mye fiber»
- Filterknappene på Oppskrifter kan kombineres: velger du flere, vises oppskrifter som passer **alle** (f.eks. Vegetar + Under 30 min + Mye fiber). «Alle» nullstiller.
- «Mye protein» og «Mye fiber» regnes ut fra næringsinnholdet, med grensene fra reglene for ernæringspåstander (EU, gjelder i Norge):
  - Mye protein: minst 20 % av kaloriene fra protein (1 g protein = 4 kcal)
  - Mye fiber: minst 3 g fiber per 100 kcal
- Grensene er i forhold til kaloriene, så porsjonsstørrelsen spiller ingen rolle. Merkene vises også på næringskortet på oppskriften.

### Flere grupper, Del-knapp og direkte snarveier
- **En vare kan stå i flere grupper.** Grupper du lager selv, slås ikke lenger sammen. Gresk yoghurt kan være i gruppe med mascarpone og i en annen med vanlig yoghurt. Da kan gresk yoghurt erstatte begge, men mascarpone og vanlig yoghurt regnes ikke som like. Har en gruppe alle varene fra før, lages det ingen ny.
  - «Hent standardlista på nytt»: en standardgruppe som deler varer med nøyaktig én av gruppene dine, fyller på den. Ellers blir den en egen gruppe.
- **Del-knapp** på oppskriften, ved siden av Rediger. Deler oppskriften som tekst via delingsmenyen: tittel, porsjoner (det antallet du har valgt), tid, ingredienser, fremgangsmåte, tips og kilde. Ingenting annet fra appen blir med. Uten delingsmeny kopieres teksten.
- **Lagring med snarveier, uten delingsmeny.** Alle «Lagre i iCloud»-knappene gjør dette i ett og samme trykk: kopierer JSON-en til utklippstavla med `navigator.clipboard.writeText`, og åpner så `shortcuts://run-shortcut?name=<snarveinavn>&input=clipboard`.
  - «Lagre i iCloud» under Annet → **Lagre oppskrifter** (`oppskrifter.json`, alt: oppskrifter, kjøkken, grupper, bilder, Oda, næring)
  - «Lagre i iCloud» på Hva har jeg? → også **Lagre oppskrifter** (kjøkkenet er med i den store fila). En egen «Lagre kjøkken» / `kjokken.json` ble prøvd og fjernet igjen for å holde det enkelt.
  - «Lagre matlogg i iCloud» → **Lagre matlogg** (`matlogg.json`)
  - Henting: **Hent oppskrifter** / **Hent matlogg** kopierer teksten i fila, og appen leser den med «Lim inn fila fra iCloud». Eller «Velg … i Filer».
  - En gammel `kjokken.json` (bare kjøkken) kan fortsatt velges i Filer. Den endrer bare kjøkkenet, oppskriftene røres ikke.
  - Snarveiene slutter med `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`, som åpner appen på hjem-skjermen igjen. Oppskrift i `SNARVEIER.md`.

### Alltid nyeste versjon
- `sw.js` (service worker): med nett hentes alltid nyeste versjon av appens filer, uten nett brukes kopien fra sist. Hindrer at appen på hjem-skjermen blander gamle og nye filer.
- Feil i appen vises som en melding nederst på skjermen («Feil i appen: …»), så de kan sees på iPhonen.
- Versjonsnummeret står nederst på Annet. Økes ved hver endring.

## Ideer for senere
- **Grupper per oppskrift?** Hvis «flere grupper» ikke er nok (en erstatning som bare passer i én rett).
- **OCR:** bedre lesing av skjermbilder (i bakhodet).

## Eksterne deler som ikke bygges i repoet
- **Oppskriftsskanneren:** https://claude.ai/artifact/Te5wemJ897PHJ8yGzXj7dL. Den lager oppskrift-JSON fra bilder.
- **Oda-handleliste:** En Claude-artefakt som bruker Oda-connectoren. Den bygges i Claude-chatten.
- **Snarveier:** «Lagre oppskrifter» lagrer fila i iCloud. Oppskrift steg for steg i `SNARVEIER.md`.

## Strekkode og Open Food Facts (versjon 12)
- «+ Strekkode (Open Food Facts)» i matloggen: skriv eller skann strekkoden (kamera via html5-qrcode 2.3.8 fra unpkg, lastes først når du trykker).
- Appen ser først i «Mine varer», så i Open Food Facts (`https://world.openfoodfacts.org/api/v2/product/{strekkode}.json`). Finnes ikke varen, fyller du inn tallene selv.
- Lagrede varer ligger i localStorage (`mineVarer`) med næring per 100 g og valgfrie porsjoner (`porsjon`, `pakke`). De er med i søket og i næringsutregningen, og i `oppskrifter.json` (versjon 6, feltet `mineVarer`).
- Koden ligger i `js/openfoodfacts.js`.
- **Mine varer først:** i alle søk etter matvarer (matloggen, og når du retter en ingrediens på næringskortet) står egne varer først, merket «Min vare». Appens automatiske valg av matvare for en ingrediens er som før.

## Liquid Glass-design (versjon 12)
- Samme stil som treningsappen, med matappens farger. Bare utseendet er endret; alt virker som før.
- Systemskriften (San Francisco). Google Fonts er fjernet.
- Bakgrunn `#e9efe9` (mørk: `#0c100d`) med tre uskarpe fargeflekker (`.flekker` i index.html). Kort, søkefelt, menyer og dialoger er glass (`.glass`, valgt element `.glass-valgt`). Alle fargene står som variabler øverst i `css/stil.css`, og glass-reglene ligger samlet nederst.
- «Reduser gjennomsiktighet» på iPhone/iPad gir nesten tett glass og ingen flekker.
- Fanelinja svever nederst på telefon. På iPad er sidemenyen et høyt glasskort.
- Små visningstillegg: undertitler («6 oppskrifter · 2 kan lages nå», «8 varer · 2 i kjøleskapet»), kortet øverst på Oppskrifter med oppskriften du har mest til («Kan lages nå» når du har alt, ellers «Nærmest»), farget strek etter tagg i lista, ukestripe i matloggen (trykk på en dag for å vise den), og «Hold våken» som pille øverst på oppskriften (skjules der skjermlås ikke støttes).
- Ikke med (finnes ikke i appen ennå): måltider (frokost/lunsj/middag) og «Rester» i matloggen. Fargene til måltidene er bestemt hvis det kommer.

## Samlet bestilling (versjon 15)
- **Ingen sveip tilbake:** alle sidebytter går gjennom `gaaTil(hash)` i `app.js`, som bruker `location.replace`. Adressen byttes og `hashchange` skjer som før, men det lages ingen ny oppføring i historikken. En klikklytter på `document` sender alle interne lenker (`a[href^="#"]`) gjennom `gaaTil`. Sveip fra venstre kant blar derfor ikke tilbake gjennom sidene.
- **Fokusrammen:** «Avbryt», «Lukk» og «Tøm lista» i panelhodene er avrundede glasspiller, og alle tekstknapper er avrundet. Rammen vises bare med tastatur (`:focus-visible`, 2 px, avrundet), og ikke ved vanlig trykk. Når et panel åpnes, får tittelen fokus (`tabindex="-1"`), ikke «Avbryt».
- **Varianter av varer (Kjøkkenet mitt):** hver vare i kjøkkenet er en rad. Trykk på den for å se variantene: «Standard (Matvaretabellen)» og varene fra Mine varer som er koblet til den, med protein og fiber per 100 g og kilden (Tabell, Strekkode, Skrevet inn). Du velger med en rund avkrysning. Raden viser «N varianter» og «Bruker: …». Under lista: «Skann» og «Skriv inn» (strekkode-skjemaet fra `openfoodfacts.js`, nå gjenbrukbart med `startStrekkode`), og «Fjern … fra kjøkkenet».
  - Koblingene lagres i localStorage (`varekoblinger`: varens id → kjøkkenvaren) og i `oppskrifter.json` (versjon 8).
  - Valget er det samme som «valgt av deg» på næringskortet (`naering.js`), så det gjelder alle oppskrifter, «Lag et måltid» og loggen. I søket i matloggen står varianten du har valgt, først («Ditt valg for kyllingfilet»).
  - Strekkode-skjemaet har «Koble til vare i kjøkkenet» (forslag ut fra navnet først, og «Ingen»), også i matloggen.
- **Utkast, ukjente varer, endre og slå sammen (`js/rett.js`):**
  - *Ukjente varer:* i «Lag et måltid» kan du skrive et navn og trykke «Legg til» (eller Retur). Varen legges inn uten næring, med «Mangler næring – fyll inn senere» og knappene Finn vare, Skann og Skriv inn. Summen viser «445 kcal + 1 ukjent». Når varen får næring, regnes loggføringer, rester, Mine retter og utkast med samme navn ut på nytt.
  - *Utkast:* «Lagre utkast» ved siden av «Neste». Utkastene ligger øverst i matloggen med «Fortsett», og slettes med sveip eller langt trykk (med Angre). De teller ikke i dagssummen. Lagres i `utkast` (localStorage og `oppskrifter.json`).
  - *Endre rett:* en loggføring med ingredienser har en pil og åpner «Endre rett»: navn, måltid, gram, ukjente varer, legg til/fjern, og hvor mye du spiste. «Før → Nå» nederst og «Lagre endringer». «Del opp i enkeltvarer» gir én loggføring per ingrediens.
  - *Velg og slå sammen:* «Velg» oppe til høyre gir avkrysning. Med minst to valgt: «Slå sammen til én rett» (navn, måltid til de fleste, lista, summen, «Lagre som rett»). Resultatet er én loggføring med ingrediensene og det tidligste klokkeslettet.
  - *Data:* loggføringer og rester kan ha `ingredienser: [{ matvareId, navn, gram }]` (valgfritt, med `per100` eller `fast` for varer uten id, og `matvareId: null` for ukjente). `matlogg.json` har ellers samme form.
- **Erstatninger på oppskriften:** har du ikke ingrediensen, men noe som kan erstatte den, vises en oransje sirkel (≈) i stedet for «+ Oda». Sirkelen fører ned til boksen «Kan erstattes med det du har» under ingredienslista.
  - Erstatning finnes når kjøkkenvaren er en mer generell (eller mer bestemt) form av ingrediensen («kjøttdeig» og «kjøttdeig av storfe», «ris» og «basmatiris»), eller står i samme ingrediensgruppe. Sammensatte ord som ikke er samme vare (hvitløk/løk, kokosmelk/melk …) står i lista `IKKE_SAMME` i `kjokken.js`.
  - «Bruk denne» husker erstatningen for oppskriften. Raden viser «Har (kjøttdeig)», og næringen regnes med kjøkkenvaren (og varianten du har valgt). «Kjøp likevel (+ Oda)» legger varen i Til Oda.
  - «Hva har jeg?» teller erstatninger som «har» og viser «Kan funke: …».
  - Valgte erstatninger lagres per oppskrift (`erstatninger`) og i `oppskrifter.json` (versjon 8).

## Fett delt i fettyper (versjon 16)
- Felles liste `FETTYPER` i `js/naering.js`: `mettet`, `enumettet`, `flerumettet`, `trans`, `omega3`, `omega6` (gram). Et tall som mangler er **ukjent**: det lagres ikke og vises som «–», aldri 0. Gamle loggføringer uten `fett` telles ikke som 0 g.
- **Del 1:** `data/matvarer.json` har fettypene (versjon 2 av fila, ca. 500 kB, ca. 80 kB pakket). En eldre kopi fra «Oppdater tabellen» uten fettyper brukes ikke. Open Food Facts og Mine varer har dem også, og skjemaet har «Fettyper (valgfritt)». `#vare=` fra skanneren åpner matloggen med skjemaet ferdig utfylt (`taImotVare` i `openfoodfacts.js`).
- **Del 2:** `leggTilNaering`/`gangerNaering` summerer bare det som er kjent. «Ukjent fordeling» = fett minus de fire typene, vist når den er over 0,5 g.
- **Del 3:** Fett-ruten i dagsummen og på næringskortet folder ut «Fett fordelt på typer». Åpen/lukket huskes i `fettApen`.
- **Del 4:** Nye loggføringer får fettypene, `matvareId` eller `oppskriftId`. `matlogg.json` har ellers samme form; alle nye felt er valgfrie.
- **Del 5:** `js/fettyper.js`, siden `#fettyper` («Fyll inn fettyper»). Bruker fordelingen fra kilden ganget med føringens fett. Endrer aldri kcal, protein, karbo eller fiber, overskriver ingenting, merker `fettyperEtterfylt: true` og tar kopi i `matloggForFettyper` først. «Rester: navn» finnes igjen som oppskriften «navn».

## Bytte ingredienser (versjon 17)
- **Del 1:** `oppskriftTilIngredienser(oppskrift, porsjoner, utenBytter)` i `js/rett.js` gjør en oppskrift om til ingredienser i gram for valgt antall porsjoner. Den bygger på `regnUtNaering(...).rader`, så summen blir lik kcal-tallet. Rader uten matvare eller vekt blir med som ukjente (0 g). Rader uten mengde eller «ikke med» hoppes over.
- **Del 2:** En føring med `oppskriftId` uten ingredienser får kortet «Brukte du noe annet enn oppskriften?» i «Endre». Det åpner «Endre rett» med ingrediensene for porsjonene som ble logget. Ingenting lagres før «Lagre endringer». Er oppskriften slettet, vises en melding i stedet.
- **Del 3:** «Bytt» på hver ingrediens. Forslagene er inntil 5 varer fra samme ingrediensgruppe, med kjøkkenet («Har») først. Grammene beholdes. «Byttet fra» vises bare mens du endrer.
- **Del 4:** Oppskrifter logges som retter fra start, med `ingredienser`, `oppskriftId` og `andel`. Boksen «Byttene dine blir med» har én avkrysning per bytte. Gamle føringer er uendret til du lagrer.

## Kjøkkenet, Mine varer og innliming av varer (versjon 18)
- **Del 1:** Søkefeltet i «Legg til»-rader tar all ledig plass, og «Legg til» er en liten pille på 44 px. Feilen kom fra `.ark .knapp { width: 100% }`.
- **Del 2:** «Koble til vare i kjøkkenet» vises alltid, også når kjøkkenet er tomt. «+ Legg i kjøkkenet» åpner en rad med navn (kjernenavnet), sted og «Legg til». Varen kobles med en gang. Hjelperne `leggIKjokken` og `stedValgHtml` ligger i `kjokken.js`.
- **Del 3:** «Velg fra Mine varer» i variantpanelet. Treffene sorteres slik: navnet som eget ord først, så navnet inni et ord, så resten. Varer som allerede er varianter av kjøkkenvaren vises ikke.
- **Del 4:** `STEDER = Kjøleskap, Fryser, Skap, Krydder`. Sted velges i en nedtrekksmeny (`.sted-velger`), og «Ligger i» i panelet flytter varen. Ukjent sted blir «Skap». `STED_BESTEMT` gir «kjøleskapet», «fryseren» osv.
- **Del 5:** «+ Skriv inn selv» åpner skjemaet per 100 g (`startStrekkode` med `utenKode`) og lagrer i Mine varer. «Bare logg én gang» åpner det gamle skjemaet (`visEgetSkjema`).
- **Del 6:** «Lim inn oppskrift eller vare». JSON med `per_100g` er en vare, og `apneVareSkjema` (openfoodfacts.js) åpner skjemaet. `skannerTilVare` bruker `kilde` fra JSON-en. Ugyldig tekst gir «Fant ingen oppskrift eller vare i teksten.» Merk: Mine varer lagrer fortsatt tomme hovedtall (protein, karbo, fiber, fett) som 0. Bare fettypene kan være ukjente.
- **Del 7:** `brikkeInnhold(navn, bak, foran)` og `brikkeAttr(tekst)` i `app.js`. Navnet kuttes med «…», og mengden synes alltid.

## Stedene i kjøkkenet som nedtrekksmenyer (versjon 19)
- «Kjøleskap · 14», «Fryser · 3» osv. er knapper som åpner og lukker lista under. Lukket viser overskriften de fire første varene («agurk, chili, fersk dill, fiskesaus …»).
- Hvilke steder som er åpne, huskes i localStorage (`kjokkenApne`). Første gang er alle lukket.
- Legger du til en vare, eller flytter en, åpnes stedet den havner i, så du ser den.

## «Åpnet ikke Snarveier seg?» blir ikke stående (versjon 20)
- `kjorSnarvei` (snarveier.js) venter 2,5 sekunder før meldingen vises. Blir appen forlatt i mellomtiden (`visibilitychange` til `hidden`, `pagehide` eller `blur`), vises den ikke.
- Meldingen skjules av seg selv etter 10 sekunder, og også ved `pageshow`, `focus` og `visibilitychange`.
- Trykker du Lagre igjen, avbrytes den gamle ventetiden (`clearTimeout`), og den starter på nytt.

## Rydding i koden (versjon 21)
- **Del 1:** `sw.js` finner forsiden uten nett. `caches.match` gir et løfte, så `a || b` prøvde aldri `./`.
- **Del 2:** Felles hjelpere øverst i `oppskrifter.js`: `storForbokstav`, `lesTall`, `enDesimal`, `lesLagret` og `somListe`. Ubrukt CSS er fjernet (`.bryter`, `.logg-tid`, `--bryter`).
- **Del 3:** CSS: 189 innstillinger som alltid ble overstyrt av en senere regel med samme selektor og egenskap er fjernet, sammen med 21 tomme regler og to ubrukte variabler. Utseendet er sjekket med et «fingeravtrykk» (computed style for alle elementer i 92 skjermtilstander): helt likt.
- **Del 4:** `start()` (app.js) venter på `DOMContentLoaded` før noe tegnes, og `visSideFraAdresse` gjør ingenting før appen er klar (`appKlar`). Da kan alle funksjoner brukes uten `typeof`-sjekk, og første side tegnes riktig også på tregt nett.
- Merk: mer av den gamle CSS-en kan trolig fjernes, men da må man vurdere regel for regel (en regel kan se ubrukt ut i testene, men trengs i en tilstand testene ikke dekker).

## Bugs og ideer fra Assistenten (versjon 22)
- **Del 1 (bug):** Fanene husker hvor du var (`app.js`, «FANENE HUSKER HVOR DU VAR»). Hver fane husker siste side (f.eks. Annet › Matlogg) og rullingen, også kolonnene på iPad. Trykk på fanen du står i: til toppen av fanen. Appen husker siste side i 6 timer (localStorage `faneMinne`), så den åpnes samme sted. Redigering huskes ikke (skjemaet tegnes på nytt).
- **Del 2 (idé):** Ny side Annet › Personlig › Mine varer (`js/mine-varer.js`, `#mine-varer`) med søk. Trykk på en vare: samme skjema per 100 g, «Lagre endringene» og «Slett varen». Ved sletting får retter, rester, utkast og loggede retter tallene skrevet inn (`per100`), koblingene til kjøkkenet fjernes, og «Angre» henter alt tilbake.
- **Del 3:** Varer får `endret` når de lagres. Henting fra iCloud: den som er endret sist vinner. Slettede varer huskes i `mineVarerSlettet` og i fila (`slettedeVarer`, filversjon 9), så de ikke kommer tilbake. Innliming eller skanner uten strekkode med samme navn oppdaterer varen i stedet for å lage en ny.
- **Del 4:** Etter endring spør appen om tidligere loggføringer av varen skal regnes om. Bare ved ja, med Angre. Retter med ingredienser regnes ikke om.
