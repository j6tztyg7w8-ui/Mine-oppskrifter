# Snarveier

Appen har ingen server, så iCloud-lagringen går via Snarveier-appen på iPhone og iPad. Oppskrifter og kjøkken ligger i `oppskrifter.json` (snarveien **Lagre oppskrifter**). Matloggen er personlig og ligger for seg selv i `matlogg.json` (snarveien **Lagre matlogg**).

Det finnes to måter, og du velger under **Annet › Lagring i iCloud**:
- **Direkte** (standard): appen starter snarveiene **Lagre fra appen** og **Hent til appen** selv. Ingen delingsmeny, og du kan ikke velge feil snarvei. Se [Direkte](#direkte-lagre-fra-appen-og-hent-til-appen) nederst.
- **Delingsmeny**: appen åpner delingsmenyen, og du velger snarveien **Lagre oppskrifter** eller **Lagre matlogg**. Henting gjør du ved å velge fila i Filer.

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

## Direkte: «Lagre fra appen» og «Hent til appen»

To korte snarveier som gjelder begge filene. Appen sier selv hvilken fil det gjelder (`oppskrifter.json` eller `matlogg.json`), og sender innholdet via utklippstavlen. Til slutt tar snarveien deg tilbake til appen. Lag dem én gang på hver enhet. **Direkte** er valgt fra start under **Annet › Lagring i iCloud**.

Begge filene ligger i **én mappe du velger selv** i Filer (for eksempel en oppskriftsmappe i iCloud Drive). Velg den samme mappen i begge snarveiene. Appen bryr seg ikke om hvor mappen er.

**Lagre fra appen**

1. **Hent utklipp**
2. **Angi navn** på **Utklipp** til **Snarvei-inndata** (trykk på navnefeltet og velg Snarvei-inndata)
3. **Lagre fil** – lagre **Endret navn** til **mappen din** (trykk på mappenavnet og velg den). Trykk **›**: slå **av** «Spør hvor det skal lagres», la filbanen være **tom**, slå **på** «Overskriv hvis filen finnes»
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Lagret i iCloud.»

**Hent til appen**

1. **Hent fil fra** **mappen din** (den samme som i «Lagre fra appen») i banen **Snarvei-inndata**. Den henter `oppskrifter.json` eller `matlogg.json` fra akkurat den mappen.
2. **Hent teksten fra Fil** (så utklippet blir ren tekst som appen kan lese)
3. **Kopier Tekst til utklipp**
4. **Åpne** `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/`
5. (Valgfritt) **Vis varslingen** «Fila er kopiert. Trykk «Lim inn fila fra iCloud» i appen.»

Navnene må være nøyaktig **Lagre fra appen** og **Hent til appen**, for appen starter snarveiene etter navn.

**Slik bruker du det**

- **Lagre:** trykk «Lagre i iCloud» (eller «Lagre matlogg i iCloud»). Snarveien lagrer fila og sender deg tilbake til appen.
- **Hent:** trykk «Hent fra iCloud» (eller «Hent matlogg fra iCloud»). Snarveien kopierer fila og sender deg tilbake. Trykk **Lim inn fila fra iCloud**, og **Lim inn** når iPhonen spør. Oppskrifter får forhåndsvisningen som før, matloggen slås sammen.

Godt å vite:
- Det du hadde på utklippstavlen fra før, blir erstattet.
- Første gang spør iOS kanskje om lov til å åpne Snarveier, eller om snarveien får lagre i iCloud Drive. Svar **Tillat alltid**.
- Får du en fil som heter `oppskrifter.json.txt`: slå på «Ikke inkluder filtype» i **Angi navn** hvis den finnes, og si ifra.
- Bytter du mappe, flytter du de gamle filene dit én gang i Filer (eller lagrer på nytt fra enheten med det nyeste).
- Delingsmenyen og de gamle snarveiene virker fortsatt, men de lagrer i Shortcuts-mappen. Bytt tilbake til **Delingsmeny** hvis noe ikke virker.

## Tilbake til appen med webapp://

En vanlig https-lenke åpner Safari, som har sin egen lagring. Lenken `webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/` åpner i stedet appen på hjem-skjermen. Derfor kan snarveiene ta deg rett tilbake. Selve fila går likevel via utklippstavlen, for en snarvei kan ikke skrive rett inn i appen.
