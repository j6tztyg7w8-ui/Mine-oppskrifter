# Snarveier

Appen har ingen server, så iCloud-lagringen går via Snarveier-appen på iPhone og iPad. Denne fila forklarer hvordan du lager hver snarvei, steg for steg.

Navnene på knapper og menyer kan variere litt mellom iOS-versjoner. Ser noe annerledes ut, se etter noe som ligner.

## Lagre oppskrifter

Brukes av «Del backup» i appen. Snarveien tar imot fila `oppskrifter.json` fra delingsmenyen og lagrer den i iCloud Drive. Den gamle fila blir overskrevet, så du har alltid én oppdatert backup.

**Lag snarveien**

1. Åpne **Snarveier** og trykk **+** øverst til høyre.
2. Trykk på navnet øverst og gi snarveien navnet **Lagre oppskrifter**.
3. Trykk på **ⓘ** (eller navnet → **Detaljer**) og slå på **Vis i delingsark**. Trykk **Ferdig**.
4. Øverst i snarveien står det nå «Motta **Alle** fra **Delingsark**». Trykk på **Alle** og velg bare **Filer**.
5. Søk etter handlingen **Lagre fil** og legg den til. Den skal lagre **Snarvei-inndata**.
6. Trykk på pila **›** i handlingen og:
   - slå **av** «Spør hvor det skal lagres»
   - skriv `oppskrifter.json` i feltet for undermappe/filbane
   - slå **på** «Overskriv hvis filen finnes»
7. Trykk **Ferdig**.

Fila havner i **Filer → iCloud Drive → Shortcuts → oppskrifter.json**.

**Bruke den**

1. I appen: **Annet → Del backup**.
2. Velg **Lagre oppskrifter** i delingsmenyen. (Ser du den ikke, rull til bunnen og trykk **Rediger handlinger** for å legge den til.)

**Hente oppskriftene tilbake** (for eksempel på iPaden)

1. I appen: **Annet → Importer oppskrifter**.
2. Velg **iCloud Drive → Shortcuts → oppskrifter.json**.
3. Sjekk forhåndsvisningen og trykk **Legg til**.

Import sletter aldri noe. Oppskrifter med samme id blir oppdatert, nye blir lagt til.

## Åpne oppskriftsbok og Lagre kjøkken

Kommer i fase 3.
