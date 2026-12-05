// ==========================================================
// fettyper.js – fyll inn fettyper i ettertid (versjon 16)
// ==========================================================
// Eldre loggføringer har bare ett tall for fett. Her regner appen ut
// mettet, enumettet, flerumettet, trans, omega-3 og omega-6 for dem,
// der det går. Siden ligger under Annet › Matlogg › «Fyll inn fettyper».
//
// Slik regnes det: appen finner kilden (retten, oppskriften eller
// varen) og bruker FORDELINGEN derfra, ganget med fettet som allerede
// står på føringen:
//   mettet = føringens fett × (kildens mettet ÷ kildens fett)
// Da stemmer det med porsjoner, andeler og rester uten å regne dem om.
// Mangler føringen fett, regnes fettet ut fra kilden og mengden.
//
// Regler:
//   - kcal, protein, karbo og fiber endres aldri
//   - bare felt som mangler fylles inn, ingenting overskrives
//   - føringer som er fylt inn får «fettyperEtterfylt: true»
//   - loggen kopieres til localStorage ('matloggForFettyper') først

'use strict';

const FETTYPER_KOPI_NOKKEL = 'matloggForFettyper';

const fettSide = document.getElementById('side-fettyper');
let fettResultat = null; // { fylt: { rett: 3, … }, ikke: { … } } etter «Fyll inn nå»

// De fire gruppene på siden, i rekkefølge
const FETT_GRUPPER = [
  { kilde: 'rett', navn: 'Retter med ingredienser', tekst: 'Regnes nøyaktig ut fra varene og grammene.' },
  { kilde: 'oppskrift', navn: 'Oppskrifter', tekst: 'Regnes ut fra oppskriften slik den er nå.' },
  { kilde: 'vare', navn: 'Enkeltvarer', tekst: 'Finnes igjen på navnet i Matvaretabellen og Mine varer.' },
  { kilde: 'selv', navn: 'Tastet inn selv', tekst: 'Har ikke noe å regne ut fra. Viser «–», ikke 0.' }
];

// ----------------------------------------------------------
// HVOR KOMMER FØRINGEN FRA?
// ----------------------------------------------------------

// «Rester: Chili sin carne» → «Chili sin carne»
function utenRester(hva) {
  return String(hva).replace(/^Rester: /, '');
}

// Oppskriften: på oppskriftId, ellers på navnet (også «Rester: navn»)
function oppskriftFor(l) {
  const liste = tilstand.oppskrifter; // app.js
  if (l.oppskriftId) {
    const o = liste.find(function (x) { return x.id === l.oppskriftId; });
    if (o) return o;
  }
  return liste.find(function (o) { return o.tittel === l.hva || o.tittel === utenRester(l.hva); }) || null;
}

// Varen: på matvareId, ellers bare eksakt navnetreff
// (Matvaretabellen og Mine varer, naering.js)
function vareFor(l) {
  if (!matvarer) return null;
  if (l.matvareId) {
    const v = matvareMedId(l.matvareId);
    if (v) return v;
  }
  return matvarer.find(function (v) { return v.navn === l.hva; }) || null;
}

// Hvor kommer loggføringen fra? Brukes her og i teksten under
// fettypene i matloggen (matlogg.js).
//   'rett'      har ingredienser
//   'oppskrift' har oppskriftId, eller samme navn som en oppskrift
//   'vare'      har matvareId, eller samme navn som en vare
//   'selv'      ingen av delene (tastet inn selv)
// Er Matvaretabellen ikke lastet ennå, vet vi ikke om det er en vare: null.
function loggKilde(l) {
  if (l.ingredienser && l.ingredienser.length) return 'rett';
  if (oppskriftFor(l)) return 'oppskrift';
  if (l.matvareId) return 'vare';
  if (!matvarer) return null;
  return vareFor(l) ? 'vare' : 'selv';
}

// ----------------------------------------------------------
// REGNE UT
// ----------------------------------------------------------

// Kilden for én føring: { n: næring med fettyper, faktor } der
// n × faktor er det føringen gjelder (brukes bare når fett mangler).
// faktor er null hvis mengden ikke kan regnes om.
function fettKilde(l, kilde) {
  if (kilde === 'rett') {
    return { n: rettSum(l.ingredienser).naering, faktor: kjentTall(l.andel) ? l.andel : 1 }; // maltid.js
  }
  if (kilde === 'oppskrift') {
    const o = oppskriftFor(l);
    const n = regnUtNaering(o).perPorsjon; // naering.js
    let porsjoner = null;
    if (kjentTall(l.andel)) porsjoner = l.andel * (o.porsjoner || 1);          // andel av hele (og rester)
    else if (l.enhet !== 'andel') porsjoner = l.mengde * porsjonsandel(o, l.enhet); // matlogg.js
    return { n: n, faktor: porsjoner > 0 ? porsjoner : null };
  }
  if (kilde === 'vare') {
    const v = vareFor(l);
    const gram = gramForMatvare(v, l.mengde, l.enhet); // matlogg.js
    return { n: v, faktor: gram > 0 ? gram / 100 : null };
  }
  return null;
}

// Det som kan fylles inn i én føring: { fett?, mettet?, … }, eller null.
// Endrer ikke føringen.
function fettyperFor(l) {
  if (!manglerFettyper(l)) return null; // naering.js
  const kilde = loggKilde(l);
  if (!kilde || kilde === 'selv') return null;
  const k = fettKilde(l, kilde);
  if (!k || !k.n) return null;
  const ny = {};

  // Fettet: det som står på føringen, ellers fra kilden og mengden
  let fett = l.fett;
  if (!kjentTall(fett)) {
    if (!kjentTall(k.n.fett)) return null;
    let faktor = k.faktor;
    // Kan ikke mengden regnes om? Bruk kcal: føringens kcal ÷ kildens kcal
    if (!(faktor > 0) && k.n.kcal > 0) faktor = l.kcal / k.n.kcal;
    if (!(faktor >= 0)) return null;
    fett = Math.round(k.n.fett * faktor * 10) / 10;
    ny.fett = fett;
  }

  // Fordelingen fra kilden, ganget med føringens fett
  if (k.n.fett > 0) {
    FETTYPER.forEach(function (t) {
      if (!kjentTall(l[t]) && kjentTall(k.n[t])) ny[t] = Math.round(fett * k.n[t] / k.n.fett * 100) / 100;
    });
  }
  return Object.keys(ny).length ? ny : null;
}

// Går gjennom loggen: hvor mange mangler fettyper i hver gruppe, og
// hva kan fylles inn. { grupper: { rett: { mangler, kan } … }, mangler, kan, endringer: [[nr, ny]] }
function fettPlan(logg) {
  const plan = { grupper: {}, mangler: 0, kan: 0, endringer: [] };
  FETT_GRUPPER.forEach(function (g) { plan.grupper[g.kilde] = { mangler: 0, kan: 0 }; });
  logg.forEach(function (l, nr) {
    if (!manglerFettyper(l)) return;
    const kilde = loggKilde(l) || 'selv';
    plan.mangler++;
    plan.grupper[kilde].mangler++;
    const ny = fettyperFor(l);
    // Telles som «kan fylles inn» bare når minst én fettype kommer med
    if (ny && FETT_DELER.some(function (t) { return t in ny; })) {
      plan.kan++;
      plan.grupper[kilde].kan++;
    }
    if (ny) plan.endringer.push([nr, ny]);
  });
  return plan;
}

// «Fyll inn nå»: sikkerhetskopi, så fyll inn det som mangler
function fyllInnFettyper() {
  const logg = hentMatlogg(); // matlogg.js
  const plan = fettPlan(logg);
  const fylt = {};
  FETT_GRUPPER.forEach(function (g) { fylt[g.kilde] = 0; });
  if (plan.endringer.length) {
    localStorage.setItem(FETTYPER_KOPI_NOKKEL, JSON.stringify(logg));
    plan.endringer.forEach(function (x) {
      const l = logg[x[0]];
      const kilde = loggKilde(l) || 'selv';
      Object.keys(x[1]).forEach(function (t) {
        if (!kjentTall(l[t])) l[t] = x[1][t]; // overskriver aldri
      });
      l.fettyperEtterfylt = true;
      if (FETT_DELER.some(function (t) { return t in x[1]; })) fylt[kilde]++;
    });
    lagreMatlogg(logg); // merker matloggen som ulagret
  }
  fettResultat = { fylt: fylt, antall: plan.kan, endret: plan.endringer.length, igjen: fettPlan(logg) };
  tegnFettyperSide(fettResultat.igjen);
}

// ----------------------------------------------------------
// SIDEN
// ----------------------------------------------------------
function visFettyperSide() {
  fettResultat = null;
  fettSide.innerHTML = tilbakeTilMatlogg() + '<h1>Fyll inn fettyper</h1><p class="dempet">Laster …</p>';
  hentMatvarer().then(function () { // naering.js
    tegnFettyperSide(fettPlan(hentMatlogg()));
  }).catch(function () {
    fettSide.innerHTML = tilbakeTilMatlogg() + '<h1>Fyll inn fettyper</h1><p class="melding feil">Fikk ikke lastet Matvaretabellen. Sjekk nettet og prøv igjen.</p>';
  });
}

function tilbakeTilMatlogg() {
  return '<a href="#matlogg" class="tilbake-lenke">' + TILBAKE_PIL + 'Matlogg</a>'; // naering.js
}

function tegnFettyperSide(plan) {
  const r = fettResultat;
  const rader = FETT_GRUPPER.map(function (g) {
    const tall = plan.grupper[g.kilde];
    let under = g.tekst;
    let antall = tall.mangler;
    if (r) {
      antall = r.fylt[g.kilde];
      if (g.kilde === 'selv') under = tall.mangler ? 'Står fortsatt med «–».' : 'Ingen.';
      else under = (antall ? 'Fylt inn.' : 'Ingen å fylle inn.') + (tall.mangler ? ' ' + tall.mangler + ' har ingen fettyper i kilden.' : '');
      if (g.kilde === 'selv') antall = tall.mangler;
    }
    return `<li class="fett-gruppe">
        <span class="fett-gruppe-tekst"><strong>${g.navn}</strong><span class="dempet">${trygg(under)}</span></span>
        <strong class="fett-gruppe-tall">${antall}</strong>
      </li>`;
  }).join('');

  const overskrift = r
    ? (r.antall ? 'Fylte inn ' + r.antall + (r.antall === 1 ? ' loggføring' : ' loggføringer') : 'Ingenting å fylle inn')
    : plan.mangler + (plan.mangler === 1 ? ' loggføring mangler fettyper' : ' loggføringer mangler fettyper');

  const bunn = r
    ? `<p class="melding">${r.antall ? 'Ferdig. kcal, protein, karbohydrater og fiber er ikke endret. Matloggen er ikke lagret i iCloud ennå: kjør snarveien «Lagre matlogg».' : 'Det var ingenting som kunne fylles inn.'}</p>
       ${r.endret ? '<button type="button" class="knapp" data-fett-side="lagre">Lagre matlogg i iCloud</button>' : ''}
       <a href="#matlogg" class="knapp sekundaer">Tilbake til matloggen</a>`
    : `<button type="button" class="knapp" data-fett-side="fyll"${plan.kan ? '' : ' disabled'}>${plan.kan ? 'Fyll inn nå' : 'Ingenting å fylle inn'}</button>`;

  fettSide.innerHTML = `
    ${tilbakeTilMatlogg()}
    <h1>Fyll inn fettyper</h1>
    <p class="dempet fett-ingress">Regner ut mettet, enumettet, flerumettet og transfett for eldre loggføringer. Endrer ikke kcal eller andre tall.</p>
    <section class="glass fett-kort">
      <h2 class="fett-tittel">${overskrift}</h2>
      <ul class="fett-grupper">${rader}</ul>
      <div class="fett-bunn">${bunn}</div>
    </section>`;
}

fettSide.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-fett-side]');
  if (!knapp) return;
  if (knapp.dataset.fettSide === 'fyll') {
    knapp.disabled = true;
    fyllInnFettyper();
    const tittel = fettSide.querySelector('.fett-tittel');
    if (tittel) { tittel.tabIndex = -1; tittel.focus({ preventScroll: true }); }
  }
  if (knapp.dataset.fettSide === 'lagre') {
    // Samme som knappen i matloggen (matlogg.js); meldingen vises der
    gaaTil('#matlogg'); // app.js
    document.getElementById('knapp-lagre-matlogg').click();
  }
});

// ----------------------------------------------------------
// RADEN I MATLOGGEN
// Vises bare når noen føringer mangler fettyper og kan fylles inn.
// ----------------------------------------------------------
function visFettyperRad(logg) {
  const rad = document.getElementById('logg-fettyper-rad');
  if (!rad) return;
  if (!logg.some(manglerFettyper)) { rad.hidden = true; return; }
  if (!matvarer) {
    // Trenger tabellen for å vite hva som kan fylles inn
    hentMatvarer().then(function () { visFettyperRad(hentMatlogg()); }).catch(function () {});
    rad.hidden = true;
    return;
  }
  const plan = fettPlan(logg);
  rad.hidden = plan.kan === 0;
  document.getElementById('logg-fettyper-antall').textContent =
    plan.kan + (plan.kan === 1 ? ' loggføring kan få fettyper' : ' loggføringer kan få fettyper');
}
