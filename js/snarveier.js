// ==========================================================
// snarveier.js – lagre og hente i iCloud DIREKTE med snarveier
// ==========================================================
// «Direkte» er standard (kan byttes under Annet › Lagring i iCloud),
// så du slipper delingsmenyen. Fire faste snarveier, én per fil og
// retning, slik som i treningsappen. Ingen Snarvei-inndata.
//
// LAGRE: appen kopierer innholdet i fila til utklippstavlen og starter
//   «Lagre oppskrifter» eller «Lagre matlogg». Snarveien lagrer
//   utklippet som oppskrifter.json / matlogg.json i mappen din, og
//   åpner appen igjen med webapp://.
//
// HENTE: appen starter «Hent oppskrifter» eller «Hent matlogg».
//   Snarveien kopierer teksten i fila til utklippstavlen og åpner
//   appen igjen. Da trykker du «Lim inn fila fra iCloud».
//
// Oppskrift på snarveiene står i SNARVEIER.md.

'use strict';

// Navnet på snarveien for hver fil
const SNARVEIER = {
  lagre: { 'oppskrifter.json': 'Lagre oppskrifter', 'matlogg.json': 'Lagre matlogg' },
  hent: { 'oppskrifter.json': 'Hent oppskrifter', 'matlogg.json': 'Hent matlogg' }
};
const ICLOUD_MATE_NOKKEL = 'icloudMate'; // 'deling' = delingsmenyen, ellers Direkte

// Bruker vi snarveiene direkte? Det er standard. Bare hvis du har
// valgt «Delingsmeny», brukes delingsmenyen.
function brukerSnarveier() {
  return localStorage.getItem(ICLOUD_MATE_NOKKEL) !== 'deling';
}

// Starter en snarvei
function kjorSnarvei(navn) {
  location.href = 'shortcuts://run-shortcut?name=' + encodeURIComponent(navn);
}

// Lagrer tekst som filnavn i iCloud
async function lagreMedSnarvei(tekst, filnavn) {
  await kopier(tekst); // oda.js
  kjorSnarvei(SNARVEIER.lagre[filnavn]);
}

// Ber snarveien legge fila på utklippstavlen
function hentMedSnarvei(filnavn) {
  kjorSnarvei(SNARVEIER.hent[filnavn]);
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
    'beskr-backup': direkte ? 'Oppskrifter og kjøkken, med snarveien «Lagre oppskrifter»' : 'Del fila (f.eks. «Arkiver i Filer»)',
    'beskr-importer': direkte ? 'Med snarveien «Hent oppskrifter»' : 'Velg oppskrifter.json i Filer',
    'beskr-lagre-matlogg': direkte ? 'Med snarveien «Lagre matlogg»' : 'Del fila (f.eks. «Arkiver i Filer»)',
    'beskr-hent-matlogg': direkte ? 'Med snarveien «Hent matlogg». Slås sammen med loggen her.' : 'Velg matlogg.json i Filer. Slås sammen med loggen her.'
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
