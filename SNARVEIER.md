# Snarveier

Appen har ingen server, så iCloud-lagringen går via Snarveier-appen på iPhone og iPad. Det er to filer, og begge ligger i **én mappe du velger selv** i Filer (for eksempel en oppskriftsmappe i iCloud Drive):

- `oppskrifter.json`: oppskrifter, kjøkken, grupper, bilder, Oda-liste og næringsvalg
- `matlogg.json`: matloggen (personlig, ligger for seg selv)
- `kjokken.json`: bare kjøkkenet (fra «Lagre i iCloud» på Hva har jeg?). Kjøkkenet er også med i `oppskrifter.json`.

Appen starter snarveiene selv. Ingen delingsmeny.

- **Lagre:** i ett og samme trykk kopierer appen JSON-en til utklippstavla og åpner `shortcuts://run-shortcut?name=<snarvei>&input=clipboard`. Tre snarveier: **Lagre oppskrifter**, **Lagre kjøkken**, **Lagre matlogg**.
- **Hent:** appen åpner **Hent oppskrifter** eller **Hent matlogg**. De bruker ikke inndata.

Snarveiene starter med **Hent utklipp**, så de virker både når appen starter dem og når du kjører dem rett fra Snarveier-appen.

Navnene må være nøyaktig som under, for appen starter snarveiene etter navn. Navnene på handlingene kan variere litt mellom iOS-versjoner.

## Lagre oppskrifter

Appen kopierer fila til utklippstavlen og starter snarveien.

1. **Hent utklipp**
2. **Angi navnet på Utklipp til** `oppskrifter.json`
3. **Lagre Endret navn til** mappen din. Trykk **›**:
   - slå **av** «Spør hvor det skal lagres»
   - slå **på** «Overskriv hvis filen finnes»
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Oppskriftene er lagret i iCloud.»

## Lagre kjøkken

1. **Hent utklipp**
2. **Angi navnet på Utklipp til** `kjokken.json`
3. **Lagre Endret navn til** mappen din (av: «Spør hvor», på: «Overskriv»)
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Kjøkkenet er lagret i iCloud.»

Vil du hente kjøkkenet alene: velg `kjokken.json` med «Eller velg … i Filer» under Annet. Bare kjøkkenet endres, oppskriftene røres ikke.

## Hent oppskrifter

1. **Hent fil fra** mappen din **i banen** `oppskrifter.json`
2. **Hent teksten fra Fil**
3. **Kopier Tekst til Utklipp**
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Trykk «Lim inn fila fra iCloud» i appen.»

## Lagre matlogg

Som «Lagre oppskrifter», men med `matlogg.json`:

1. **Hent utklipp**
2. **Angi navnet på Utklipp til** `matlogg.json`
3. **Lagre Endret navn til** mappen din (av: «Spør hvor», på: «Overskriv»)
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Matloggen er lagret i iCloud.»

## Hent matlogg

1. **Hent fil fra** mappen din **i banen** `matlogg.json`
2. **Hent teksten fra Fil**
3. **Kopier Tekst til Utklipp**
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Trykk «Lim inn fila fra iCloud» i appen.»

## Slik bruker du det

- **Lagre:** «Lagre i iCloud» under Annet (oppskrifter), «Lagre i iCloud» øverst på Hva har jeg? (kjøkken) og «Lagre matlogg i iCloud» i Matloggen. Snarveien lagrer fila og sender deg tilbake til appen.
- **Hent:** trykk «Hent fra iCloud» eller «Hent matlogg fra iCloud». Snarveien kopierer fila og sender deg tilbake. Trykk **Lim inn fila fra iCloud**, og **Lim inn** når iPhonen spør.
  - Oppskrifter: du får en forhåndsvisning før noe endres. Det som er nyest, vinner.
  - Matlogg: loggen i fila slås sammen med den på enheten. Ingenting slettes, og det som finnes begge steder, telles én gang.

Godt å vite:
- Det du hadde på utklippstavlen fra før, blir erstattet.
- Første gang spør iOS kanskje om lov til å åpne Snarveier, eller om snarveien får lagre i mappen. Svar **Tillat alltid**.
- Får du en fil som heter `oppskrifter.json.txt`: slå på «Ikke inkluder filtype» i **Angi navn** hvis den finnes, og si ifra.
- Gjør dette på både iPhone og iPad, med samme mappe.

## Uten snarvei: velg fila selv

Under «Hent fra iCloud» og «Hent matlogg fra iCloud» står det «Eller velg … i Filer». Da velger du fila selv. Det fungerer også med `kjokken.json`.

## Hvorfor utklippstavlen og webapp://?

En vanlig https-lenke åpner Safari, som har sin egen lagring. `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/` åpner i stedet appen på hjem-skjermen, så snarveiene kan ta deg rett tilbake. Selve fila går via utklippstavlen, for en snarvei kan ikke skrive rett inn i appen, og oppskriftsfila (med bilder) er for stor til å sendes i en lenke.
