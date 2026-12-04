// ==========================================================
// snarveier.js – lagre og hente i iCloud DIREKTE med snarveier
// ==========================================================
// «Direkte» er standard (kan byttes under Annet › Lagring i iCloud),
// så du slipper delingsmenyen. Appen gjør dette:
//
// LAGRE: kopierer innholdet i fila til utklippstavlen, og starter
//   snarveien «Lagre fra appen» med filnavnet (oppskrifter.json eller
//   matlogg.json). Snarveien lagrer utklippet som en fil med det navnet.
//   Du kan ikke velge feil snarvei, for appen velger den selv.
//
// HENTE: starter snarveien «Hent til appen» med filnavnet. Snarveien
//   kopierer fila til utklippstavlen. Når du er tilbake i appen,
//   trykker du «Lim inn fila fra iCloud».
//
// Begge snarveiene slutter med å åpne
// webapp://j6tztyg7w8-ui.github.io/Mine-oppskrifter/, som tar deg
// rett tilbake til appen på hjem-skjermen.
//
// Snarveiene startes med en shortcuts://-lenke. Oppskrift på
// snarveiene står i SNARVEIER.md.

'use strict';

const SNARVEI_LAGRE = 'Lagre fra appen';
const SNARVEI_HENT = 'Hent til appen';
const ICLOUD_MATE_NOKKEL = 'icloudMate'; // 'deling' = delingsmenyen, ellers Direkte

// Bruker vi snarveiene direkte? Det er standard. Bare hvis du har
// valgt «Delingsmeny», brukes delingsmenyen.
function brukerSnarveier() {
  return localStorage.getItem(ICLOUD_MATE_NOKKEL) !== 'deling';
}

// Starter en snarvei og gir den filnavnet som inndata
function kjorSnarvei(navn, filnavn) {
  location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(navn) +
    '&input=text&text=' + encodeURIComponent(filnavn);
}

// Lagrer tekst som filnavn i iCloud
async function lagreMedSnarvei(tekst, filnavn) {
  await kopier(tekst); // oda.js
  kjorSnarvei(SNARVEI_LAGRE, filnavn);
}

// Ber snarveien legge fila på utklippstavlen
function hentMedSnarvei(filnavn) {
  kjorSnarvei(SNARVEI_HENT, filnavn);
}

// Leser utklippstavlen. iPhonen spør først om lov («Lim inn»).
async function lesUtklipp() {
  if (!navigator.clipboard || !navigator.clipboard.readText) {
    throw new Error('Appen får ikke lest utklippstavlen her.');
  }
  return navigator.clipboard.readText();
}

// ----------------------------------------------------------
// VALGET: Delingsmeny eller Direkte
// Tekstene på knappene endres etter hva du har valgt.
// ----------------------------------------------------------
function visIcloudMate() {
  const direkte = brukerSnarveier();
  const tekster = {
    'beskr-backup': direkte ? 'Direkte med snarveien «Lagre fra appen»' : 'Oppskrifter og kjøkken, med snarveien «Lagre oppskrifter»',
    'beskr-importer': direkte ? 'Direkte med snarveien «Hent til appen»' : 'Velg oppskrifter.json i Filer',
    'beskr-lagre-matlogg': direkte ? 'Direkte med snarveien «Lagre fra appen»' : 'Med snarveien «Lagre matlogg»',
    'beskr-hent-matlogg': direkte ? 'Direkte med snarveien «Hent til appen». Slås sammen med loggen her.' : 'Velg matlogg.json i Filer. Slås sammen med loggen her.'
  };
  Object.keys(tekster).forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.textContent = tekster[id];
  });
  document.querySelectorAll('#icloud-mate button').forEach(function (knapp) {
    knapp.setAttribute('aria-pressed', (knapp.dataset.mate === 'snarvei') === direkte);
  });
}

document.getElementById('icloud-mate').addEventListener('click', function (event) {
  const knapp = event.target.closest('button');
  if (!knapp) return;
  if (knapp.dataset.mate === 'deling') localStorage.setItem(ICLOUD_MATE_NOKKEL, 'deling');
  else localStorage.removeItem(ICLOUD_MATE_NOKKEL);
  // Venter en «Lim inn»-knapp fra forrige gang? Den hører til den gamle måten.
  document.querySelectorAll('.lim-inn-fil').forEach(function (k) { k.hidden = true; });
  visIcloudMate();
});

visIcloudMate();
