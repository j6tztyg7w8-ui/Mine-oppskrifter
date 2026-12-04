# Snarveier

Appen har ingen server, så iCloud-lagringen går via Snarveier-appen på iPhone og iPad. Oppskrifter og kjøkken ligger i `oppskrifter.json` (snarveien **Lagre oppskrifter**). Matloggen er personlig og ligger for seg selv i `matlogg.json` (snarveien **Lagre matlogg**).

Navnene på knapper og menyer kan variere litt mellom iOS-versjoner. Ser noe annerledes ut, se etter noe som ligner.

## Lagre oppskrifter

Brukes av «Lagre i iCloud» i appen (under **Annet**, og øverst på **Hva har jeg?**). Snarveien tar imot fila fra delingsmenyen og lagrer den i iCloud Drive. Den gamle fila blir overskrevet, så du har alltid én oppdatert fil.

Har du allerede laget denne snarveien i fase 2, trenger du ikke gjøre noe. Den samme snarveien lagrer nå også kjøkkenet.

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

## Slik bruker du det

**Lagre (på den enheten der du har endret noe)**

1. Trykk **Lagre i iCloud**.
2. Velg **Lagre oppskrifter** i delingsmenyen. (Ser du den ikke, rull til bunnen og trykk **Rediger handlinger** for å legge den til.)

Har du endret noe uten å lagre, får **Annet** i menyen en oransje prikk.

**Hente (på den andre enheten)**

1. **Annet → Hent fra iCloud**.
2. Velg **iCloud Drive → Shortcuts → oppskrifter.json**.
3. Sjekk forhåndsvisningen og trykk **Hent**.

Oppskriftene slås sammen: ingenting slettes, og oppskrifter med samme id blir oppdatert. Kjøkkenlista erstattes av den i fila.

**Tips:** Lagre på den ene enheten før du henter på den andre. Ellers kan du hente en gammel kjøkkenliste.

## Lagre matlogg

Brukes av «Lagre matlogg i iCloud» (under **Annet › Personlig › Matlogg**). Matloggen er personlig og ligger derfor i en egen fil, `matlogg.json`, med en egen snarvei. Den lages nesten likt som «Lagre oppskrifter».

**Lag snarveien**

1. Åpne **Snarveier** og trykk **+** øverst til høyre.
2. Trykk på navnet øverst og gi snarveien navnet **Lagre matlogg**.
3. Trykk på **ⓘ** (eller navnet → **Detaljer**) og slå på **Vis i delingsark**. Trykk **Ferdig**.
4. Øverst i snarveien står det nå «Motta **Alle** fra **Delingsark**». Trykk på **Alle** og velg bare **Filer**.
5. Søk etter handlingen **Lagre fil** og legg den til. Den skal lagre **Snarvei-inndata**.
6. Trykk på pila **›** i handlingen og:
   - slå **av** «Spør hvor det skal lagres»
   - skriv `matlogg.json` i feltet for undermappe/filbane
   - slå **på** «Overskriv hvis filen finnes»
7. Trykk **Ferdig**.

Fila havner i **Filer → iCloud Drive → Shortcuts → matlogg.json**, ved siden av `oppskrifter.json`.

**Lagre**

1. **Annet → Matlogg → Lagre matlogg i iCloud**.
2. Velg **Lagre matlogg** i delingsmenyen. (Ser du den ikke, rull til bunnen og trykk **Rediger handlinger** for å legge den til.)

Pass på å velge **Lagre matlogg** og ikke **Lagre oppskrifter**. Velger du feil, overskriver matloggen oppskriftsfila. (Skjer det, lagrer du oppskriftene på nytt med «Lagre i iCloud».)

**Hente (på den andre enheten)**

1. **Annet → Matlogg → Hent matlogg fra iCloud**.
2. Velg **iCloud Drive → Shortcuts → matlogg.json**.

Loggen i fila slås sammen med den på enheten. Ingenting slettes, og det som finnes begge steder, telles én gang.

## Hvorfor ikke en snarvei som åpner appen?

En snarvei åpner lenker i Safari, ikke i appen på hjem-skjermen, og de to har hver sin lagring. Derfor går alt via fila og delingsmenyen.
