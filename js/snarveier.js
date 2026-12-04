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
function kjorSnarvei(navn, medUtklipp) {
  const adresse = 'shortcuts://run-shortcut?name=' + encodeURIComponent(navn) + (medUtklipp ? '&input=clipboard' : '');
  visSnarveiLenke(navn, adresse);
  location.href = adresse;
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
      if (event.target.closest('[data-lukk-reserve]')) boks.hidden = true;
    });
  }
  boks.innerHTML = '<span>Åpnet ikke Snarveier seg?</span>' +
    '<a class="knapp" href="' + adresse + '">Kjør «' + trygg(navn) + '»</a>' +
    '<button type="button" class="ikonknapp" data-lukk-reserve aria-label="Lukk">' + ODA_KRYSS + '</button>';
  boks.hidden = false;
}

// Kommer du tilbake fra Snarveier, trengs ikke lenken lenger
document.addEventListener('visibilitychange', function () {
  const boks = document.getElementById('snarvei-reserve');
  if (boks && document.visibilityState === 'visible') boks.hidden = true;
});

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
