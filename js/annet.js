// ==========================================================
// annet.js – siden «Annet»
// ==========================================================
// Her ligger alt som har med import, innliming, backup og
// utseende (lys/mørk) å gjøre. Fila bruker funksjoner fra
// oppskrifter.js (tolkJson, validerOppskrifter, slaaSammen)
// og app.js (tilstand, brukNyListe, trygg).

'use strict';

const annetEl = {
  antallInfo: document.getElementById('antall-info'),
  melding: document.getElementById('annet-melding'),
  filvelger: document.getElementById('filvelger'),
  knappImporter: document.getElementById('knapp-importer'),
  knappLimInn: document.getElementById('knapp-lim-inn'),
  knappBackup: document.getElementById('knapp-backup'),
  temaValg: document.getElementById('tema-valg'),

  dialogLimInn: document.getElementById('dialog-lim-inn'),
  limInnTekst: document.getElementById('lim-inn-tekst'),
  limInnFeil: document.getElementById('lim-inn-feil'),
  knappFortsett: document.getElementById('knapp-lim-inn-fortsett'),

  dialogForhandsvis: document.getElementById('dialog-forhandsvis'),
  forhandsvisTittel: document.getElementById('forhandsvis-tittel'),
  forhandsvisInnhold: document.getElementById('forhandsvis-innhold'),
  knappLeggTil: document.getElementById('knapp-legg-til')
};

// Oppskriftene som vises i forhåndsvisningen og venter på «Legg til».
let ventendeOppskrifter = [];

// ----------------------------------------------------------
// SIDEN
// ----------------------------------------------------------

// Oppdaterer teksten om hvor mange oppskrifter du har, og
// markerer valgt tema. Kalles hver gang siden vises.
function visAnnet() {
  const antall = tilstand.oppskrifter.length;
  if (tilstand.erEksempler) {
    annetEl.antallInfo.textContent = 'Du ser ' + antall + ' eksempeloppskrifter. De forsvinner når du legger til dine egne.';
  } else {
    annetEl.antallInfo.textContent = 'Du har ' + antall + (antall === 1 ? ' oppskrift.' : ' oppskrifter.');
  }
  visTemaValg();
}

// Viser en melding under knappene. type kan være 'ok' eller 'feil'.
function visMelding(tekst, type) {
  annetEl.melding.textContent = tekst;
  annetEl.melding.classList.toggle('feil', type === 'feil');
  annetEl.melding.hidden = false;
}

// ----------------------------------------------------------
// FELLES: fra tekst til forhåndsvisning
// Brukes av import, innliming og #ny=.
// Svaret er en feilmelding (tekst), eller null hvis alt gikk bra.
// ----------------------------------------------------------
function behandleTekst(tekst) {
  const tolket = tolkJson(tekst);
  if (tolket.feil) return tolket.feil;

  const resultat = validerOppskrifter(tolket.data);
  if (resultat.oppskrifter.length === 0) {
    return 'Fant ingen oppskrifter som kunne legges til.\n' + resultat.feil.join('\n');
  }

  // Oppskrifter med feil hoppes over. Vi viser hvorfor sammen med advarslene.
  const merknader = resultat.feil.map(function (f) { return 'Hoppet over – ' + f; }).concat(resultat.advarsler);
  visForhandsvisning(resultat.oppskrifter, merknader);
  return null;
}

// Viser hva som skal legges til, og venter på at du trykker «Legg til».
function visForhandsvisning(oppskrifter, merknader) {
  ventendeOppskrifter = oppskrifter;

  // Hvilke finnes fra før? (Eksempeloppskriftene teller ikke.)
  const eksisterendeId = tilstand.erEksempler ? [] : tilstand.oppskrifter.map(function (o) { return o.id; });
  const finnes = oppskrifter.filter(function (o) { return eksisterendeId.includes(o.id); }).length;
  const nye = oppskrifter.length - finnes;

  let html = '';

  if (oppskrifter.length === 1) {
    const o = oppskrifter[0];
    annetEl.forhandsvisTittel.textContent = 'Legge til oppskriften?';
    const deler = [];
    if (o.tid_min) deler.push(o.tid_min + ' min');
    deler.push(o.porsjoner + ' pers');
    deler.push(o.ingredienser.length + ' ingredienser');
    deler.push(o.steg.length + ' steg');
    html += `
      <div class="forhandsvis-kort">
        <strong>${trygg(o.tittel)}</strong>
        <span class="dempet">${trygg(deler.join(' · '))}</span>
        ${o.kilde ? `<span class="dempet">Kilde: ${trygg(o.kilde)}</span>` : ''}
        ${finnes ? '<span class="merke">Finnes fra før og blir erstattet</span>' : ''}
      </div>`;
  } else {
    annetEl.forhandsvisTittel.textContent = 'Legge til ' + oppskrifter.length + ' oppskrifter?';
    let oppsummering = nye + ' nye';
    if (finnes) oppsummering += ' og ' + finnes + ' som finnes fra før og blir oppdatert';
    // Viser maks 8 titler, så vinduet ikke blir altfor langt
    const viste = oppskrifter.slice(0, 8).map(function (o) { return '<li>' + trygg(o.tittel) + '</li>'; }).join('');
    const resten = oppskrifter.length > 8 ? '<li class="dempet">… og ' + (oppskrifter.length - 8) + ' til</li>' : '';
    html += `<p>${trygg(oppsummering)}.</p><ul class="tittelliste">${viste}${resten}</ul>`;
  }

  if (tilstand.erEksempler) {
    html += '<p class="dempet liten">Eksempeloppskriftene fjernes når du legger til dine egne.</p>';
  }

  if (merknader.length > 0) {
    html += `
      <details class="merknader">
        <summary>Merknader (${merknader.length})</summary>
        <ul>${merknader.map(function (m) { return '<li>' + trygg(m) + '</li>'; }).join('')}</ul>
      </details>`;
  }

  annetEl.forhandsvisInnhold.innerHTML = html;
  annetEl.dialogForhandsvis.showModal(); // åpner vinduet
}

// «Legg til» i forhåndsvisningen
annetEl.knappLeggTil.addEventListener('click', function () {
  const utgangspunkt = tilstand.erEksempler ? [] : tilstand.oppskrifter;
  const svar = slaaSammen(utgangspunkt, ventendeOppskrifter);
  brukNyListe(svar.liste); // lagrer og tegner på nytt (app.js)
  annetEl.dialogForhandsvis.close();

  const deler = [];
  if (svar.antallNye) deler.push(svar.antallNye + ' lagt til');
  if (svar.antallOppdatert) deler.push(svar.antallOppdatert + ' oppdatert');
  visMelding('Ferdig: ' + deler.join(', ') + '.', 'ok');
  visAnnet();

  // Én oppskrift? Åpne den med en gang.
  if (ventendeOppskrifter.length === 1) {
    location.hash = '#oppskrift/' + encodeURIComponent(ventendeOppskrifter[0].id);
  }
  ventendeOppskrifter = [];
});

// Alle knapper med data-lukk lukker vinduet de ligger i.
document.querySelectorAll('[data-lukk]').forEach(function (knapp) {
  knapp.addEventListener('click', function () {
    knapp.closest('dialog').close();
  });
});

// ----------------------------------------------------------
// IMPORTER OPPSKRIFTER (fil fra Filer)
// ----------------------------------------------------------
annetEl.knappImporter.addEventListener('click', function () {
  annetEl.filvelger.value = ''; // så samme fil kan velges to ganger på rad
  annetEl.filvelger.click();    // åpner Filer
});

// «change» skjer når du har valgt en fil
annetEl.filvelger.addEventListener('change', async function () {
  const fil = annetEl.filvelger.files[0];
  if (!fil) return;
  const tekst = await fil.text(); // leser innholdet i fila som tekst
  const feil = behandleTekst(tekst);
  if (feil) visMelding('Kunne ikke importere «' + fil.name + '». ' + feil, 'feil');
});

// ----------------------------------------------------------
// LIM INN OPPSKRIFT (tekst fra skanneren)
// ----------------------------------------------------------
annetEl.knappLimInn.addEventListener('click', function () {
  annetEl.limInnTekst.value = '';
  annetEl.limInnFeil.hidden = true;
  annetEl.dialogLimInn.showModal();
  annetEl.limInnTekst.focus();
});

annetEl.knappFortsett.addEventListener('click', function () {
  const feil = behandleTekst(annetEl.limInnTekst.value);
  if (feil) {
    // Vinduet blir stående, så du kan rette teksten
    annetEl.limInnFeil.textContent = feil;
    annetEl.limInnFeil.hidden = false;
  } else {
    annetEl.dialogLimInn.close();
  }
});

// ----------------------------------------------------------
// #ny= FRA SKANNEREN
// Kalles fra app.js. tekst er den URL-kodede oppskriften.
// ----------------------------------------------------------
function taImotNyOppskrift(kodetTekst) {
  let tekst;
  try {
    tekst = decodeURIComponent(kodetTekst);
  } catch (feil) {
    tekst = '';
  }
  const feil = behandleTekst(tekst);
  if (feil) {
    // Vis feilen på Annet-siden, så du ser hva som gikk galt
    location.hash = '#annet';
    visMelding('Oppskriften fra skanneren kunne ikke leses. ' + feil, 'feil');
  }
}

// ----------------------------------------------------------
// DEL BACKUP
// Lager fila oppskrifter.json og åpner delingsmenyen. Der velger
// du snarveien «Lagre oppskrifter», som lagrer den i iCloud.
// ----------------------------------------------------------
annetEl.knappBackup.addEventListener('click', async function () {
  // null, 2 gir pent innrykk, så fila er lett å lese
  const json = JSON.stringify(tilstand.oppskrifter, null, 2);
  const fil = new File([json], 'oppskrifter.json', { type: 'application/json' });

  // canShare sjekker om enheten kan dele filer
  if (navigator.canShare && navigator.canShare({ files: [fil] })) {
    try {
      await navigator.share({ files: [fil] });
      visMelding('Backup delt.', 'ok');
    } catch (feil) {
      // AbortError betyr at du lukket delingsmenyen. Det er ikke en feil.
      if (feil.name !== 'AbortError') {
        visMelding('Klarte ikke å dele backup: ' + feil.message, 'feil');
      }
    }
  } else {
    // Reserveløsning (for eksempel på Mac): last ned fila i stedet
    const lenke = document.createElement('a');
    lenke.href = URL.createObjectURL(fil);
    lenke.download = 'oppskrifter.json';
    lenke.click();
    URL.revokeObjectURL(lenke.href);
    visMelding('Deling støttes ikke her, så fila ble lastet ned i stedet.', 'ok');
  }
});

// ----------------------------------------------------------
// UTSEENDE: Automatisk / Lys / Mørk
// brukTema() ligger øverst i index.html.
// ----------------------------------------------------------
function visTemaValg() {
  const valg = localStorage.getItem('tema') || 'auto';
  annetEl.temaValg.querySelectorAll('button').forEach(function (knapp) {
    knapp.setAttribute('aria-pressed', knapp.dataset.tema === valg);
  });
}

annetEl.temaValg.addEventListener('click', function (event) {
  const knapp = event.target.closest('button');
  if (!knapp) return;
  if (knapp.dataset.tema === 'auto') {
    localStorage.removeItem('tema');
  } else {
    localStorage.setItem('tema', knapp.dataset.tema);
  }
  brukTema();
  visTemaValg();
});

// Bytter telefonen mellom lys og mørk (f.eks. automatisk om kvelden),
// følger appen etter når «Automatisk» er valgt.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', brukTema);
