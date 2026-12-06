// ==========================================================
// snarveier.js – lagre og hente i iCloud med snarveier
// ==========================================================
// LAGRE (ingen delingsmeny): i ett og samme trykk kopierer appen
//   JSON-en til utklippstavla med navigator.clipboard.writeText, og
//   åpner så shortcuts://run-shortcut?name=<snarvei>&input=clipboard.
//   Snarveiene: «Lagre oppskrifter» (Annet og Hva har jeg?) og «Lagre matlogg».
//
// HENTE: appen åpner «Hent oppskrifter» eller «Hent matlogg».
//   Snarveien kopierer teksten i fila og åpner appen igjen. Da
//   trykker du «Lim inn fila fra iCloud». Du kan også velge fila i Filer.
//
// Oppskrift på snarveiene står i SNARVEIER.md.

'use strict';

const SNARVEI_HENT = { 'oppskrifter.json': 'Hent oppskrifter', 'matlogg.json': 'Hent matlogg' };

// Starter en snarvei. Viser også en lenke nederst på skjermen,
// i tilfelle iPhonen ikke åpner Snarveier av seg selv. Et trykk
// rett på en lenke virker alltid.
// medUtklipp = true gir snarveien utklippstavla som inndata.
//
// Versjon 20: lenken vises ikke med en gang. Vi venter 2,5 sekunder.
// Har appen blitt forlatt i mellomtiden (Snarveier åpnet seg), vises
// den ikke. Noen ganger kjører iPhonen snarveien med bare et banner
// øverst, uten å bytte app; da forsvinner meldingen av seg selv etter
// 10 sekunder.
const SNARVEI_VENT = 2500;   // ms før «Åpnet ikke Snarveier seg?» vises
const SNARVEI_VIS = 10000;   // ms før den skjules av seg selv
let snarveiVentTid = null;   // ventetiden før meldingen
let snarveiSkjulTid = null;  // tiden før meldingen skjules
let snarveiForlatt = false;  // ble appen forlatt mens vi ventet?

function kjorSnarvei(navn, medUtklipp) {
  const adresse = 'shortcuts://run-shortcut?name=' + encodeURIComponent(navn) + (medUtklipp ? '&input=clipboard' : '');
  // Trykker du igjen før tiden er ute, starter vi på nytt
  clearTimeout(snarveiVentTid);
  skjulSnarveiLenke();
  snarveiForlatt = false;
  location.href = adresse;
  snarveiVentTid = setTimeout(function () {
    snarveiVentTid = null;
    if (!snarveiForlatt) visSnarveiLenke(navn, adresse);
  }, SNARVEI_VENT);
}

function visSnarveiLenke(navn, adresse) {
  let boks = document.getElementById('snarvei-reserve');
  if (!boks) {
    boks = document.createElement('div');
    boks.id = 'snarvei-reserve';
    boks.className = 'snarvei-reserve';
    boks.setAttribute('role', 'status');
    document.body.appendChild(boks);
    boks.addEventListener('click', function (event) {
      if (event.target.closest('[data-lukk-reserve]')) skjulSnarveiLenke();
    });
  }
  boks.innerHTML = '<span>Åpnet ikke Snarveier seg?</span>' +
    '<a class="knapp" href="' + adresse + '">Kjør «' + trygg(navn) + '»</a>' +
    '<button type="button" class="ikonknapp" data-lukk-reserve aria-label="Lukk">' + ODA_KRYSS + '</button>';
  boks.hidden = false;
  clearTimeout(snarveiSkjulTid);
  snarveiSkjulTid = setTimeout(skjulSnarveiLenke, SNARVEI_VIS);
}

function skjulSnarveiLenke() {
  clearTimeout(snarveiSkjulTid);
  snarveiSkjulTid = null;
  const boks = document.getElementById('snarvei-reserve');
  if (boks) boks.hidden = true;
}

// Appen ble forlatt (Snarveier åpnet seg): ikke vis lenken
function snarveiAppenForlatt() {
  snarveiForlatt = true;
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') snarveiAppenForlatt();
  else skjulSnarveiLenke(); // tilbake fra Snarveier: lenken trengs ikke
});
window.addEventListener('pagehide', snarveiAppenForlatt);
window.addEventListener('blur', snarveiAppenForlatt);
// Tilbake i appen (Hjem-skjerm-apper sender ikke alltid visibilitychange)
window.addEventListener('pageshow', skjulSnarveiLenke);
window.addEventListener('focus', skjulSnarveiLenke);

// LAGRE: kopierer teksten til utklippstavla og åpner snarveien.
// Må kalles rett fra et trykk, uten venting før (ellers nekter
// iPhonen å skrive til utklippstavla).
async function lagreViaSnarvei(tekst, snarvei) {
  if (!navigator.clipboard || !navigator.clipboard.writeText) {
    throw new Error('Appen får ikke skrive til utklippstavla her.');
  }
  await navigator.clipboard.writeText(tekst);
  kjorSnarvei(snarvei, true);
}

// HENTE: ber snarveien legge fila på utklippstavla
function hentMedSnarvei(filnavn) {
  kjorSnarvei(SNARVEI_HENT[filnavn], false);
}

// Leser utklippstavlen. iPhonen spør først om lov («Lim inn»).
async function lesUtklipp() {
  if (!navigator.clipboard || !navigator.clipboard.readText) {
    throw new Error('Appen får ikke lest utklippstavlen her.');
  }
  return navigator.clipboard.readText();
}
