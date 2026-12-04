# Oppskriftsbok – plan for Claude Code

Les hele denne fila før du begynner på en fase. Den beskriver hva appen skal gjøre, hvilke valg som allerede er tatt, og i hvilken rekkefølge ting skal bygges.

## Om meg og hvordan du skal jobbe

- Jeg er nybegynner i koding og vil lære underveis.
- **Forklar med teskje:** For hver fil du lager eller endrer, forklar kort hva den gjør, og forklar viktige linjer og variabler. Si hvorfor, ikke bare hva.
- **Én fase om gangen.** Ikke start på neste fase før jeg sier fra.
- **Små, tydelige commits** med norske commit-meldinger.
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
- **Oppskrifter:** `oppskrifter.json` ligger i iCloud Drive. Knappen «Importer oppskrifter» åpner Filer (`<input type="file">`), og appen leser fila.
- **Eksport og backup:** Appen lager en JSON-fil og åpner delingsmenyen med `navigator.share({ files })`. Der velger jeg en snarvei som lagrer fila i iCloud.
- **Kjøkkenlista mellom iPhone og iPad:**
  - *Lagre:* Appen åpner `shortcuts://run-shortcut?name=Lagre%20kjøkken&input=text&text=<URL-kodet JSON>`. Snarveien lagrer teksten som `kjokken.json` i iCloud.
  - *Hente:* Jeg åpner appen via snarveien «Åpne oppskriftsbok». Den leser `kjokken.json` og åpner appen med `#data=<URL-kodet JSON>`. Appen leser `location.hash`, lagrer dataene, og fjerner hashen med `history.replaceState`.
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
  "tagger": ["Vegetar"],
  "kilde": "HelloFresh",
  "lagt_til": "2026-12-04"
}
```

- `id` lages fra tittelen hvis den mangler.
- `mengde` kan være `null`, for eksempel for «salt etter smak».
- Tagger velges fra: Vegetar, Kylling, Fisk, Kjøtt, Pasta, Suppe, Under 30 min, Dessert, Bakst.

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
- Snarvei-synk med `#data=` og «Lagre i iCloud» som beskrevet over.

### Fase 4: Til Oda
- «+ Oda» på manglende ingredienser og «Legg manglende i Oda-lista» i «Hva har jeg?».
- Siden «Til Oda», gruppert per oppskrift.
- «Kopier og åpne Oda-handleliste» kopierer ODA-LISTE-teksten og åpner Oda-artefakten (lenke kommer).

### Fase 5: Sjekk skjermbilde
- Tesseract.js (norsk og engelsk) leser en ingrediensliste fra et skjermbilde.
- Linjene kan redigeres, og hver merkes Har, Kan funke eller Mangler.
- «Legg manglende i Til Oda» og «Lagre som oppskrift».

### Fase 6: Næringsinnhold
- GitHub Action som henter Matvaretabellen 1. januar og 1. juli og lagrer `data/matvarer.json`.
- `data/egne-varer.json` for varer som mangler. Disse overstyrer Matvaretabellen.
- Omregningstabell fra stk, boks, fedd, ss, ts og dl til gram per vare.
- Næringsinnhold per porsjon på oppskriftssiden: kcal, protein, karbohydrater og fiber.

### Fase 7: Matlogg
- Logg oppskrifter (per porsjon) og varer (gram eller lagret enhet, for eksempel «1 beger skyr = 160 g»).
- Favoritter og dagsoversikt over protein, karbohydrater og fiber.

## Eksterne deler som ikke bygges i repoet
- **Oppskriftsskanneren:** https://claude.ai/artifact/Te5wemJ897PHJ8yGzXj7dL. Den lager oppskrift-JSON fra bilder.
- **Oda-handleliste:** En Claude-artefakt som bruker Oda-connectoren. Den bygges i Claude-chatten.
- **Snarveier:** «Åpne oppskriftsbok», «Lagre kjøkken» og «Lagre oppskrifter». Lag en oppskrift på hver av dem for meg i fase 2 og 3, steg for steg.
