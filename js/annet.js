// ==========================================================
// annet.js – siden «Annet»
// ==========================================================
// Her ligger alt som har med iCloud-fila, innliming og
// utseende (lys/mørk) å gjøre. Fila bruker funksjoner fra
// oppskrifter.js (tolkJson, validerOppskrifter, slaaSammen),
// kjokken.js (hentKjokken, validerKjokken), hva-har-jeg.js
// (brukNyttKjokken) og app.js (tilstand, brukNyListe, trygg).

'use strict';

const annetEl = {
  antallInfo: document.getElementById('antall-info'),
  ulagretVarsel: document.getElementById('ulagret-varsel'),
  melding: document.getElementById('annet-melding'),
  filvelger: document.getElementById('filvelger'),
  knappImporter: document.getElementById('knapp-importer'),
  knappLimInn: document.getElementById('knapp-lim-inn'),
  knappBackup: document.getElementById('knapp-backup'),
  temaValg: document.getElementById('tema-valg'),
  menyAnnet: document.querySelector('.meny a[data-side="annet"]'),

  dialogLimInn: document.getElementById('dialog-lim-inn'),
  limInnTekst: document.getElementById('lim-inn-tekst'),
  limInnFeil: document.getElementById('lim-inn-feil'),
  knappFortsett: document.getElementById('knapp-lim-inn-fortsett'),

  dialogForhandsvis: document.getElementById('dialog-forhandsvis'),
  forhandsvisTittel: document.getElementById('forhandsvis-tittel'),
  forhandsvisInnhold: document.getElementById('forhandsvis-innhold'),
  knappLeggTil: document.getElementById('knapp-legg-til')
};

// Det som vises i forhåndsvisningen og venter på at du trykker på knappen.
let ventende = { oppskrifter: [], kjokken: null, fraFil: false };

// Navnet på fila i iCloud
const FILNAVN = 'oppskrifter.json';

// ----------------------------------------------------------
// SIDEN
// ----------------------------------------------------------

// Oppdaterer tekstene på siden. Kalles hver gang siden vises.
function visAnnet() {
  const antall = tilstand.oppskrifter.length;
  const varer = hentKjokken().length;
  if (tilstand.erEksempler) {
    annetEl.antallInfo.textContent = 'Du ser ' + antall + ' eksempeloppskrifter. De forsvinner når du legger til dine egne. Kjøkkenet har ' + varer + ' varer.';
  } else {
    annetEl.antallInfo.textContent = 'Du har ' + antall + (antall === 1 ? ' oppskrift' : ' oppskrifter') + ' og ' + varer + ' varer i kjøkkenet.';
  }
  visUlagret();
  visTemaValg();
}

// Viser en melding under iCloud-knappene. type kan være 'ok' eller 'feil'.
function visMelding(tekst, type) {
  annetEl.melding.textContent = tekst;
  annetEl.melding.classList.toggle('feil', type === 'feil');
  annetEl.melding.hidden = false;
}

// ----------------------------------------------------------
// ULAGREDE ENDRINGER
// Appen husker i localStorage om noe er endret siden sist du
// lagret i iCloud. Da får «Annet» i menyen en prikk, og siden
// viser en påminnelse.
// ----------------------------------------------------------
function merkUlagret() {
  localStorage.setItem('ulagret', 'ja');
  visUlagret();
}

function merkLagret() {
  localStorage.removeItem('ulagret');
  visUlagret();
}

function visUlagret() {
  const ulagret = localStorage.getItem('ulagret') === 'ja';
  annetEl.ulagretVarsel.hidden = !ulagret;
  annetEl.menyAnnet.classList.toggle('har-varsel', ulagret);
}

// ----------------------------------------------------------
// LAGRE I iCLOUD
// Lager fila oppskrifter.json med oppskrifter og kjøkken, og åpner
// delingsmenyen. Der velger du snarveien «Lagre oppskrifter».
// visTekst er en funksjon som viser resultatet der du trykket.
// ----------------------------------------------------------
async function lagreIIcloud(visTekst) {
  const innhold = {
    app: 'oppskriftsbok',
    versjon: 1,
    lagret: new Date().toISOString(),
    // Eksempeloppskriftene er ikke dine, så de lagres ikke
    oppskrifter: tilstand.erEksempler ? [] : tilstand.oppskrifter,
    kjokken: hentKjokken()
  };
  // null, 2 gir pent innrykk, så fila er lett å lese
  const fil = new File([JSON.stringify(innhold, null, 2)], FILNAVN, { type: 'application/json' });

  // canShare sjekker om enheten kan dele filer
  if (navigator.canShare && navigator.canShare({ files: [fil] })) {
    try {
      await navigator.share({ files: [fil] });
      merkLagret();
      visTekst('Sendt til delingsmenyen. Valgte du «Lagre oppskrifter», ligger alt nå i iCloud.');
    } catch (feil) {
      // AbortError betyr at du lukket delingsmenyen. Det er ikke en feil.
      if (feil.name !== 'AbortError') {
        visTekst('Klarte ikke å dele fila: ' + feil.message);
      }
    }
  } else {
    // Reserveløsning (for eksempel på Mac): last ned fila i stedet
    const lenke = document.createElement('a');
    lenke.href = URL.createObjectURL(fil);
    lenke.download = FILNAVN;
    lenke.click();
    URL.revokeObjectURL(lenke.href);
    merkLagret();
    visTekst('Deling støttes ikke her, så fila ble lastet ned i stedet.');
  }
}

annetEl.knappBackup.addEventListener('click', function () {
  lagreIIcloud(function (tekst) { visMelding(tekst, 'ok'); });
});

// ----------------------------------------------------------
// FELLES: fra tekst til forhåndsvisning
// Brukes av «Hent fra iCloud», innliming og #ny=.
// Svaret er en feilmelding (tekst), eller null hvis alt gikk bra.
// ----------------------------------------------------------
function behandleTekst(tekst, fraFil) {
  const tolket = tolkJson(tekst);
  if (tolket.feil) return tolket.feil;
  const data = tolket.data;

  // Er dette hele fila fra iCloud (med kjøkken)?
  const erHeleFila = data && !Array.isArray(data) && Array.isArray(data.kjokken);
  const kjokken = erHeleFila ? validerKjokken(data.kjokken) : null;

  // Fila kan ha null oppskrifter (bare kjøkken). Da hopper vi over sjekken.
  let resultat = { oppskrifter: [], feil: [], advarsler: [] };
  const tomListe = erHeleFila && Array.isArray(data.oppskrifter) && data.oppskrifter.length === 0;
  if (!tomListe) {
    resultat = validerOppskrifter(data);
  }

  if (resultat.oppskrifter.length === 0 && !kjokken) {
    return 'Fant ingen oppskrifter som kunne legges til.\n' + resultat.feil.join('\n');
  }

  // Oppskrifter med feil hoppes over. Vi viser hvorfor sammen med advarslene.
  const merknader = resultat.feil.map(function (f) { return 'Hoppet over – ' + f; }).concat(resultat.advarsler);
  visForhandsvisning(resultat.oppskrifter, kjokken, merknader, fraFil);
  return null;
}

// Viser hva som skal legges til, og venter på at du trykker på knappen.
function visForhandsvisning(oppskrifter, kjokken, merknader, fraFil) {
  ventende = { oppskrifter: oppskrifter, kjokken: kjokken, fraFil: fraFil };

  // Hvilke finnes fra før? (Eksempeloppskriftene teller ikke.)
  const eksisterendeId = tilstand.erEksempler ? [] : tilstand.oppskrifter.map(function (o) { return o.id; });
  const finnes = oppskrifter.filter(function (o) { return eksisterendeId.includes(o.id); }).length;
  const nye = oppskrifter.length - finnes;

  let html = '';

  if (kjokken) {
    // Hele fila fra iCloud
    annetEl.forhandsvisTittel.textContent = 'Hente fra iCloud?';
    annetEl.knappLeggTil.textContent = 'Hent';
    let tekst = oppskrifter.length === 0 ? 'Ingen oppskrifter i fila' : nye + ' nye oppskrifter';
    if (oppskrifter.length && finnes) tekst += ' og ' + finnes + ' som finnes fra før og blir oppdatert';
    html += `<p>${trygg(tekst)}.</p>`;
    html += `<p>Kjøkkenet: ${kjokken.length} varer. De erstatter de ${hentKjokken().length} varene du har nå.</p>`;
  } else if (oppskrifter.length === 1) {
    const o = oppskrifter[0];
    annetEl.forhandsvisTittel.textContent = 'Legge til oppskriften?';
    annetEl.knappLeggTil.textContent = 'Legg til';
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
    annetEl.knappLeggTil.textContent = 'Legg til';
    let oppsummering = nye + ' nye';
    if (finnes) oppsummering += ' og ' + finnes + ' som finnes fra før og blir oppdatert';
    html += `<p>${trygg(oppsummering)}.</p>`;
  }

  // Titlene (maks 8, så vinduet ikke blir altfor langt)
  if (oppskrifter.length > 1) {
    const viste = oppskrifter.slice(0, 8).map(function (o) { return '<li>' + trygg(o.tittel) + '</li>'; }).join('');
    const resten = oppskrifter.length > 8 ? '<li class="dempet">… og ' + (oppskrifter.length - 8) + ' til</li>' : '';
    html += `<ul class="tittelliste">${viste}${resten}</ul>`;
  }

  if (tilstand.erEksempler && oppskrifter.length > 0) {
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

// «Legg til» / «Hent» i forhåndsvisningen
annetEl.knappLeggTil.addEventListener('click', function () {
  const { oppskrifter, kjokken, fraFil } = ventende; // henter ut feltene fra objektet
  const deler = [];

  if (oppskrifter.length > 0) {
    const utgangspunkt = tilstand.erEksempler ? [] : tilstand.oppskrifter;
    // Hadde du oppskrifter her som ikke er i fila? Da er ikke iCloud à jour.
    const filId = oppskrifter.map(function (o) { return o.id; });
    const bareHer = utgangspunkt.some(function (o) { return !filId.includes(o.id); });

    const svar = slaaSammen(utgangspunkt, oppskrifter);
    brukNyListe(svar.liste, fraFil && kjokken && !bareHer); // lagrer og tegner (app.js)
    if (svar.antallNye) deler.push(svar.antallNye + ' oppskrifter lagt til');
    if (svar.antallOppdatert) deler.push(svar.antallOppdatert + ' oppdatert');
  }

  if (kjokken) {
    brukNyttKjokken(kjokken, true); // hva-har-jeg.js
    deler.push('kjøkkenet hentet (' + kjokken.length + ' varer)');
  }

  annetEl.dialogForhandsvis.close();
  visMelding('Ferdig: ' + deler.join(', ') + '.', 'ok');
  visAnnet();

  // Én oppskrift limt inn? Åpne den med en gang.
  if (!kjokken && oppskrifter.length === 1) {
    location.hash = '#oppskrift/' + encodeURIComponent(oppskrifter[0].id);
  }
  ventende = { oppskrifter: [], kjokken: null, fraFil: false };
});

// Alle knapper med data-lukk lukker vinduet de ligger i.
document.querySelectorAll('[data-lukk]').forEach(function (knapp) {
  knapp.addEventListener('click', function () {
    knapp.closest('dialog').close();
  });
});

// ----------------------------------------------------------
// HENT FRA iCLOUD (fil fra Filer)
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
  const feil = behandleTekst(tekst, true);
  if (feil) visMelding('Kunne ikke lese «' + fil.name + '». ' + feil, 'feil');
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
  const feil = behandleTekst(annetEl.limInnTekst.value, false);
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
  const feil = behandleTekst(tekst, false);
  if (feil) {
    // Vis feilen på Annet-siden, så du ser hva som gikk galt
    location.hash = '#annet';
    visMelding('Oppskriften fra skanneren kunne ikke leses. ' + feil, 'feil');
  }
}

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

// Vis prikken i menyen med en gang appen starter
visUlagret();
