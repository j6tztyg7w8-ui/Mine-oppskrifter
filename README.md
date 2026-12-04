# Mine oppskrifter

En personlig oppskriftsbok som webapp for iPhone og iPad. Laget med vanlig HTML, CSS og JavaScript, uten rammeverk og byggesteg.

Se [PLAN.md](PLAN.md) for hva appen skal gjøre og i hvilken rekkefølge den bygges.

## Mappestruktur

| Fil / mappe | Hva den er |
|---|---|
| `index.html` | Selve siden. Det er denne nettleseren åpner. |
| `css/stil.css` | Utseendet: farger, skrift og oppsett. |
| `js/oppskrifter.js` | Data: henter oppskrifter, søker og regner om mengder. |
| `js/app.js` | Det du ser og trykker på: lista, oppskriften, menyen og skjermlåsen. |
| `js/annet.js` | Siden «Annet»: import, lim inn, backup og lys/mørk modus. |
| `SNARVEIER.md` | Steg for steg: snarveiene som lagrer i iCloud. |
| `data/eksempel-oppskrifter.json` | Seks eksempeloppskrifter. Vises når du ikke har importert egne. Ingen personlige data her, repoet er offentlig. |
| `manifest.json` | Forteller telefonen navn, ikon og at appen skal åpnes i fullskjerm. |
| `ikoner/` | Ikonene på hjem-skjermen. |

## Prøve appen

Appen publiseres med GitHub Pages fra `main`:
https://j6tztyg7w8-ui.github.io/Mine-oppskrifter/

Legge den på hjem-skjermen: åpne lenken i Safari, trykk Del-knappen og velg «Legg til på Hjem-skjerm».
