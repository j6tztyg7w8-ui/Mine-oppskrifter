// ==========================================================
// oppskrifter.js – henting og behandling av oppskrifter
// ==========================================================
// Denne fila handler bare om DATA: hente oppskrifter, søke i dem
// og regne om mengder. Den tegner ingenting på skjermen. Det gjør
// app.js. Når ting er delt slik, er det lettere å finne fram.

'use strict';

// Taggene vi tillater, i den rekkefølgen filterknappene skal vises.
// «const» betyr at variabelen ikke kan få en ny verdi senere.
const TAGGER = ['Vegetar', 'Kylling', 'Fisk', 'Kjøtt', 'Pasta', 'Suppe', 'Under 30 min', 'Dessert', 'Bakst'];

// Navnet oppskriftene lagres under i localStorage (nettleserens lille
// lagringsplass for denne nettsiden). Fra fase 2 skriver import hit.
const LAGRINGSNOKKEL = 'oppskrifter';

// Henter oppskriftene. Finnes det lagrede oppskrifter, brukes de.
// Hvis ikke, hentes eksempeldataene fra data-mappa.
// «async» betyr at funksjonen kan vente på noe (her: fila fra nettet)
// uten at resten av appen fryser.
async function hentOppskrifter() {
  let liste = [];

  const lagret = localStorage.getItem(LAGRINGSNOKKEL);
  if (lagret) {
    // try/catch: hvis teksten ikke er gyldig JSON, krasjer ikke appen.
    // Vi skriver en advarsel og faller tilbake på eksempeldataene.
    try {
      liste = JSON.parse(lagret);
    } catch (feil) {
      console.warn('Klarte ikke å lese lagrede oppskrifter:', feil);
    }
  }

  if (!Array.isArray(liste) || liste.length === 0) {
    const svar = await fetch('data/eksempel-oppskrifter.json');
    liste = await svar.json();
  }

  // Sørger for at alle oppskrifter har en id, og at lister og tall
  // finnes, så resten av koden slipper å sjekke det hver gang.
  return liste.map(function (oppskrift) {
    return {
      ...oppskrift, // «...» kopierer alle feltene fra originalen
      id: oppskrift.id || lagId(oppskrift.tittel),
      porsjoner: oppskrift.porsjoner || 1,
      ingredienser: oppskrift.ingredienser || [],
      steg: oppskrift.steg || [],
      tagger: oppskrift.tagger || []
    };
  });
}

// Lager en id fra tittelen, for eksempel
// «Mormors kjøttkaker» → «mormors-kjottkaker».
// Id-en brukes i adressen (#oppskrift/mormors-kjottkaker).
function lagId(tittel) {
  return String(tittel || 'oppskrift')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-') // alt som ikke er bokstav eller tall blir bindestrek
    .replace(/^-|-$/g, '');      // fjern bindestrek helt først og sist
}

// Finner oppskriftene som passer søketeksten og valgt tagg.
// Søket ser både i tittelen og i ingrediensnavnene.
function finnTreff(oppskrifter, sok, tagg) {
  const ord = sok.trim().toLowerCase();

  return oppskrifter.filter(function (oppskrift) {
    const passerTagg = tagg === 'Alle' || oppskrift.tagger.includes(tagg);
    if (!passerTagg) return false;
    if (ord === '') return true;

    const iTittel = oppskrift.tittel.toLowerCase().includes(ord);
    // «some» er sann hvis minst én ingrediens passer
    const iIngredienser = oppskrift.ingredienser.some(function (ingrediens) {
      return ingrediens.navn.toLowerCase().includes(ord);
    });
    return iTittel || iIngredienser;
  });
}

// Taggene som faktisk er brukt i minst én oppskrift, i fast rekkefølge.
// Da slipper vi filterknapper som alltid gir tom liste.
function brukteTagger(oppskrifter) {
  return TAGGER.filter(function (tagg) {
    return oppskrifter.some(function (oppskrift) {
      return oppskrift.tagger.includes(tagg);
    });
  });
}

// Regner om en mengde fra oppskriftens porsjoner til valgt antall,
// og gjør tallet pent: 1.5 → «1,5», 0.333 → «0,3», 2.0 → «2».
// Er mengden null (for eksempel «salt etter smak»), blir svaret tomt.
function regnOmMengde(ingrediens, fraPorsjoner, tilPorsjoner) {
  if (ingrediens.mengde === null || ingrediens.mengde === undefined) {
    return '';
  }
  const ny = ingrediens.mengde * tilPorsjoner / fraPorsjoner;
  // Store mengder (som gram) rundes til hele tall, små til én desimal.
  const avrundet = ny >= 10 ? Math.round(ny) : Math.round(ny * 10) / 10;
  const tekst = String(avrundet).replace('.', ',');
  return ingrediens.enhet ? tekst + ' ' + ingrediens.enhet : tekst;
}

// Gjør «2026-12-04» om til «4. desember 2026».
function formaterDato(isoDato) {
  if (!isoDato) return '';
  const dato = new Date(isoDato + 'T12:00:00');
  if (isNaN(dato)) return isoDato;
  return dato.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
}
