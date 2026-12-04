# Snarveier

Appen har ingen server, så iCloud-lagringen går via Snarveier-appen på iPhone og iPad. Oppskrifter og kjøkken ligger i `oppskrifter.json` (snarveien **Lagre oppskrifter**). Matloggen er personlig og ligger for seg selv i `matlogg.json` (snarveien **Lagre matlogg**).

Det finnes to måter, og du velger under **Annet › Lagring i iCloud**:
- **Delingsmeny** (standard): appen åpner delingsmenyen, og du velger snarveien **Lagre oppskrifter** eller **Lagre matlogg**. Henting gjør du ved å velge fila i Filer.
- **Direkte**: appen starter snarveiene **Lagre fra appen** og **Hent til appen** selv. Ingen delingsmeny, og du kan ikke velge feil snarvei. Se [Direkte](#direkte-lagre-fra-appen-og-hent-til-appen) nederst.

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

To snarveier som gjelder begge filene. Appen sier selv hvilken fil det gjelder (`oppskrifter.json` eller `matlogg.json`), og sender innholdet via utklippstavlen. Lag dem én gang på hver enhet, og velg **Direkte** under **Annet › Lagring i iCloud**.

**Lag «Lagre fra appen»**

1. Åpne **Snarveier** og trykk **+**.
2. Kall snarveien **Lagre fra appen** (nøyaktig slik, med liten «f» og «a»).
3. Legg til handlingen **Hent utklipp**.
4. Legg til handlingen **Angi navn**. Den skal gi **Utklipp** et nytt navn. Trykk på navnefeltet og velg den magiske variabelen **Snarvei-inndata** (her kommer filnavnet fra appen).
5. Legg til handlingen **Lagre fil**. Den skal lagre **Endret navn** (resultatet fra «Angi navn»). Trykk **›** og:
   - slå **av** «Spør hvor det skal lagres»
   - la feltet for filbane være **tomt**
   - slå **på** «Overskriv hvis filen finnes»
6. Trykk **Ferdig**.

Fila havner i **Filer → iCloud Drive → Shortcuts**, akkurat som før.

**Lag «Hent til appen»**

1. Trykk **+** og kall snarveien **Hent til appen**.
2. Legg til handlingen **Hent fil fra mappe** (heter noen ganger **Hent fil**). Velg mappen **Shortcuts** i iCloud Drive, og velg **Snarvei-inndata** som filbane. Slå **av** «Feil hvis ikke funnet» hvis den finnes, eller la den stå.
3. Legg til handlingen **Kopier til utklipp**. Den skal kopiere **Fil** fra forrige handling.
4. Trykk **Ferdig**.

**Slik bruker du det**

- **Lagre:** trykk «Lagre i iCloud» (eller «Lagre matlogg i iCloud»). Snarveier åpner seg og lagrer fila. Gå tilbake til appen med **◀** øverst til venstre, eller sveip.
- **Hent:** trykk «Hent fra iCloud» (eller «Hent matlogg fra iCloud»). Snarveier legger fila på utklippstavlen. Gå tilbake til appen og trykk **Lim inn fila fra iCloud**. iPhonen spør om appen får lime inn. Trykk **Lim inn**. Oppskrifter får forhåndsvisningen som før, matloggen slås sammen.

Godt å vite:
- Det du hadde på utklippstavlen fra før, blir erstattet.
- Første gang spør iOS kanskje om lov til å åpne Snarveier, eller om snarveien får lagre i iCloud Drive. Svar **Tillat alltid**.
- Får du en fil som heter `oppskrifter.json.txt`: slå på «Ikke inkluder filtype» i **Angi navn** hvis den finnes, og si ifra.
- Delingsmenyen og de gamle snarveiene virker fortsatt. Bytt tilbake til **Delingsmeny** hvis noe ikke virker.

## Hvorfor ikke en snarvei som åpner appen?

En snarvei åpner lenker i Safari, ikke i appen på hjem-skjermen, og de to har hver sin lagring. Derfor går alt via fila: enten gjennom delingsmenyen, eller via utklippstavlen med **Direkte**. Det er også grunnen til at du selv må gå tilbake til appen etter snarveien.
