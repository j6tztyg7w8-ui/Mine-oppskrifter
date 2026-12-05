# Mine oppskrifter

En personlig oppskriftsbok som webapp for iPhone og iPad. Laget med vanlig HTML, CSS og JavaScript, uten rammeverk og byggesteg.

Se [PLAN.md](PLAN.md) for hva appen skal gjøre og i hvilken rekkefølge den bygges.

## Mappestruktur

| Fil / mappe | Hva den er |
|---|---|
| `index.html` | Selve siden. Det er denne nettleseren åpner. |
| `css/stil.css` | Utseendet: farger, skrift og oppsett. |
| `js/oppskrifter.js` | Data: henter oppskrifter, søker og regner om mengder. |
| `js/kjokken.js` | Data: kjøkkenlista og utregningen av hva du kan lage. |
| `js/bilder.js` | Bildene: krymper dem og lagrer dem i nettleserens database (IndexedDB). |
| `js/app.js` | Det du ser og trykker på: lista, oppskriften, menyen og skjermlåsen. |
| `js/hva-har-jeg.js` | Siden «Hva har jeg?»: kjøkkenet og forslagene. |
| `js/rediger.js` | Skjemaet for å redigere en oppskrift eller skrive inn en ny. |
| `js/soppelbotte.js` | Søppelbøtta: slettede oppskrifter i 30 dager. |
| `js/grupper.js` | Dine egne ingrediensgrupper og basisvarer. |
| `js/oda.js` | Handlelista «Til Oda»: varer du mangler, og teksten som kopieres til Oda. |
| `js/skjermbilde.js` | «Sjekk skjermbilde»: leser en ingrediensliste fra et bilde og sjekker den mot kjøkkenet. |
| `js/naering.js` | Næringsinnhold per porsjon: finner matvaren, regner om til gram og lar deg rette. |
| `sw.js` | Sørger for at appen på hjem-skjermen alltid henter nyeste versjon (og åpner uten nett). |
| `js/snarveier.js` | Lagring uten delingsmeny: kopierer til utklippstavla og starter snarveiene «Lagre oppskrifter/kjøkken/matlogg» og «Hent oppskrifter/matlogg». |
| `js/matlogg.js` | Matloggen (Annet › Personlig): hva du spiser, sum per dag, og matlogg.json til iCloud. |
| `js/openfoodfacts.js` | Strekkode i matloggen: slår opp i Mine varer og Open Food Facts, og lagrer varen i Mine varer. |
| `js/annet.js` | Siden «Annet»: lagre i og hente fra iCloud, lim inn og lys/mørk modus. |
| `data/ingrediensgrupper.json` | Varer som kan erstatte hverandre («Kan funke»), og basisvarer som ikke telles. |
| `data/matvarer.json` | Matvaretabellen (Mattilsynet, CC BY 4.0), krympet til det appen trenger. Lages av `verktoy/hent-matvarer.mjs`. |
| `data/egne-varer.json` | Kallenavn («rødløk» → løk), vekter (1 laksefilet = 125 g) og egne varer som mangler i Matvaretabellen. |
| `verktoy/hent-matvarer.mjs` | Henter Matvaretabellen på nytt: `node verktoy/hent-matvarer.mjs`. Brukes ikke av appen selv. |
| `SNARVEIER.md` | Steg for steg: snarveien som lagrer i iCloud. |
| `data/eksempel-oppskrifter.json` | Seks eksempeloppskrifter. Vises når du ikke har importert egne. Ingen personlige data her, repoet er offentlig. |
| `manifest.json` | Forteller telefonen navn, ikon og at appen skal åpnes i fullskjerm. |
| `ikoner/` | Ikonene på hjem-skjermen. |

## Prøve appen

Appen publiseres med GitHub Pages fra `main`:
https://j6tztyg7w8-ui.github.io/Mine-oppskrifter/

Legge den på hjem-skjermen: åpne lenken i Safari, trykk Del-knappen og velg «Legg til på Hjem-skjerm».
