// ==========================================================
// maltid.js – rester, mine retter og kjeler (matloggen, versjon 13)
// ==========================================================
// Tre små lister i localStorage. Alle blir med i oppskrifter.json når
// du lagrer i iCloud (annet.js), og slås sammen når du henter.
//
// Rester ('rester'): det som er igjen av en rett du har laget.
//   { id, navn, laget: '2026-12-04', andelIgjen: 0.5,
//     hele: { kcal, protein, karbo, fiber, fett }, gramHele: 440 eller null }
//   «hele» er næringen for hele retten slik den ble laget.
//   andelIgjen er hvor stor del av hele retten som er igjen.
//
// Mine retter ('mineRetter'): retter du har satt sammen og lagret.
//   { id, navn, maltid, ingredienser: [{ matvareId, navn, gram }] }
//
// Kjeler ('kjeler'): vekten av tomme kjeler, for å veie maten.
//   [{ navn: 'Stor kjele', gram: 1240 }]

'use strict';

const RESTER_NOKKEL = 'rester';
const RETTER_NOKKEL = 'mineRetter';
const KJELER_NOKKEL = 'kjeler';

function lesListe(nokkel, valider) {
  try {
    return valider(JSON.parse(localStorage.getItem(nokkel) || '[]'));
  } catch (feil) {
    return []; // ødelagt lagring: start med tom liste
  }
}

function skrivListe(nokkel, liste) {
  localStorage.setItem(nokkel, JSON.stringify(liste));
  if (typeof merkUlagret === 'function') merkUlagret(); // annet.js: «ikke lagret i iCloud»
}

function erTall(x) {
  return typeof x === 'number' && isFinite(x);
}

// Næring { kcal, protein, karbo, fiber, fett } med tall (mangler = 0)
function rensNaering(n) {
  const ut = {};
  NAERINGSTALL.forEach(function (t) { ut[t] = n && erTall(n[t]) ? n[t] : 0; }); // matlogg.js
  return ut;
}

// ---------- Rester ----------
function validerRester(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (r) {
    return r && typeof r.id === 'string' && typeof r.navn === 'string' && r.navn.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.laget) && erTall(r.andelIgjen) && r.andelIgjen > 0 && r.andelIgjen <= 1 &&
      r.hele && erTall(r.hele.kcal);
  }).map(function (r) {
    return { id: r.id, navn: r.navn.trim(), laget: r.laget, andelIgjen: r.andelIgjen,
      hele: rensNaering(r.hele), gramHele: erTall(r.gramHele) && r.gramHele > 0 ? r.gramHele : null };
  });
}
function hentRester() { return lesListe(RESTER_NOKKEL, validerRester); }
function lagreRester(liste) { skrivListe(RESTER_NOKKEL, liste); }

// ---------- Mine retter ----------
function validerRetter(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (r) {
    return r && typeof r.id === 'string' && typeof r.navn === 'string' && r.navn.trim() && Array.isArray(r.ingredienser);
  }).map(function (r) {
    return {
      id: r.id, navn: r.navn.trim(), maltid: MALTIDER.includes(r.maltid) ? r.maltid : 'Middag',
      ingredienser: r.ingredienser.filter(function (i) {
        return i && typeof i.matvareId === 'string' && typeof i.navn === 'string' && erTall(i.gram) && i.gram > 0;
      }).map(function (i) { return { matvareId: i.matvareId, navn: i.navn, gram: i.gram }; })
    };
  }).filter(function (r) { return r.ingredienser.length; });
}
function hentRetter() { return lesListe(RETTER_NOKKEL, validerRetter); }
function lagreRetter(liste) { skrivListe(RETTER_NOKKEL, liste); }

// ---------- Kjeler ----------
function validerKjeler(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (k) {
    return k && typeof k.navn === 'string' && k.navn.trim() && erTall(k.gram) && k.gram > 0;
  }).map(function (k) { return { navn: k.navn.trim(), gram: Math.round(k.gram) }; });
}
function hentKjeler() { return lesListe(KJELER_NOKKEL, validerKjeler); }
function lagreKjeler(liste) { skrivListe(KJELER_NOKKEL, liste); }

// ---------- Fra iCloud-fila ----------
// Slår sammen lista fra fila med den her. Har begge den samme
// (samme id, eller samme navn for kjeler), vinner den du har her.
function slaaSammenListe(her, fraFila, nokkelFor) {
  const finnes = her.map(nokkelFor);
  return her.concat(fraFila.filter(function (x) { return !finnes.includes(nokkelFor(x)); }));
}

function slaaSammenMaltidData(fra) {
  if (fra.rester) lagreRester(slaaSammenListe(hentRester(), fra.rester, function (r) { return r.id; }));
  if (fra.mineRetter) lagreRetter(slaaSammenListe(hentRetter(), fra.mineRetter, function (r) { return r.id; }));
  if (fra.kjeler) lagreKjeler(slaaSammenListe(hentKjeler(), fra.kjeler, function (k) { return k.navn.toLowerCase(); }));
}

// ==========================================================
// ARKET NEDERFRA
// Ett <dialog> (#ark i index.html) som får nytt innhold for hvert
// steg: endre en loggføring, «Lag et måltid», «Hvor mye spiste du?»,
// «Vei kjelen». På iPhone glir det opp nederfra, på iPad står det i midten.
// ----------------------------------------------------------
const ark = document.getElementById('ark');

// innhold: HTML for det som ruller. bunn: HTML som står fast nederst.
function visArk(innhold, bunn) {
  ark.innerHTML = `<div class="ark-innhold">${innhold}</div>${bunn ? `<div class="ark-bunn">${bunn}</div>` : ''}`;
  if (!ark.open) ark.showModal();
}

function lukkArk() {
  if (ark.open) ark.close();
  ark.innerHTML = '';
}

// Trykk utenfor arket (på den mørke hinnen) lukker det
ark.addEventListener('click', function (event) {
  if (event.target === ark) lukkArk();
});

// Overskrift med «Avbryt» til venstre eller «‹» (tilbake) til høyre
function arkTopp(tittel, undertekst, tilbake) {
  return `<div class="ark-topp">
      <div>
        <h2 id="ark-tittel">${trygg(tittel)}</h2>
        ${undertekst ? `<p class="dempet ark-undertekst">${trygg(undertekst)}</p>` : ''}
      </div>
      ${tilbake
        ? `<button type="button" class="ikonknapp ark-tilbake" data-ark="${tilbake}" aria-label="Tilbake"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`
        : '<button type="button" class="tekstknapp" data-ark="lukk">Avbryt</button>'}
    </div>`;
}

// Leser et tall fra et felt («1,5» virker også)
function feltTall(felt) {
  const t = String(felt ? felt.value : '').replace(',', '.').trim();
  return t === '' ? null : Number(t);
}

// ----------------------------------------------------------
// ENDRE EN LOGGFØRING (trykk på den i matloggen)
// Bytt måltid, mengde eller klokkeslett. Næringen regnes om i samme
// forhold som mengden (dobbel mengde = dobbel næring).
// ----------------------------------------------------------
let endreNr = null;

function apneEndreLogg(nr) {
  const l = hentMatlogg()[nr];
  if (!l) return;
  endreNr = nr;
  const erAndel = l.enhet === 'andel';
  visArk(`
    ${arkTopp('Endre', l.hva)}
    ${maltidValgHtml(maltidFor(l))}
    <div class="logg-felt">
      <label><span>${erAndel ? 'Prosent av retten' : 'Mengde'}</span>
        <input name="mengde" type="number" inputmode="decimal" min="0" step="any" value="${erAndel ? Math.round(l.mengde * 100) : String(l.mengde)}"></label>
      <label><span>Enhet</span><input type="text" value="${erAndel ? '%' : trygg(l.enhet)}" disabled></label>
      <label><span>Klokka</span><input name="tid" type="time" value="${trygg(l.tid)}"></label>
    </div>
    <p class="dempet liten" id="endre-forhandsvis"></p>`,
    '<button type="button" class="knapp" data-ark="lagre-endring">Lagre</button>');
  visEndreForhandsvisning();
}

// Loggføringen slik den blir med det som står i feltene, eller null
function endretLogg() {
  const l = hentMatlogg()[endreNr];
  const inn = feltTall(ark.querySelector('[name=mengde]'));
  if (!l || !(inn > 0)) return null;
  const ny = l.enhet === 'andel' ? Math.min(inn, 100) / 100 : inn;
  const faktor = ny / l.mengde;
  const ut = Object.assign({}, l, {
    mengde: ny, tid: ark.querySelector('[name=tid]').value || l.tid, maltid: valgtMaltidI(ark),
    kcal: Math.round(l.kcal * faktor), protein: enDesimal(l.protein * faktor), karbo: enDesimal(l.karbo * faktor), fiber: enDesimal(l.fiber * faktor)
  });
  if (typeof l.fett === 'number') ut.fett = enDesimal(l.fett * faktor);
  if (typeof l.andel === 'number') ut.andel = Math.min(1, l.andel * faktor);
  return ut;
}

function visEndreForhandsvisning() {
  const felt = document.getElementById('endre-forhandsvis');
  if (!felt) return;
  const l = endretLogg();
  felt.textContent = l ? '= ' + l.kcal + ' kcal · ' + rundAv(l.protein) + ' g protein · ' + rundAv(l.karbo) + ' g karbohydrater · ' + rundAv(l.fiber) + ' g fiber' : '';
}

function lagreEndring() {
  const l = endretLogg();
  if (!l) return;
  taAngrePunkt(); // matlogg.js
  const logg = hentMatlogg();
  logg[endreNr] = l;
  lagreMatlogg(logg);
  lukkArk();
  visMatlogg();
  visLoggMelding('Endret ' + kortNavn(l.hva) + '.', true);
}

// ----------------------------------------------------------
// KNAPPENE I ARKET
// data-ark sier hva som skal skje. Delene lenger ned (Lag et måltid,
// Hvor mye spiste du?, Vei kjelen) legger til sine egne i arkHandlinger.
// ----------------------------------------------------------
const arkHandlinger = {
  'lukk': lukkArk,
  'lagre-endring': lagreEndring
};

ark.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-ark], [data-handling="velg-maltid"]');
  if (!knapp) return;
  if (knapp.dataset.handling === 'velg-maltid') {
    knapp.parentElement.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === knapp); });
    if (typeof arkMaltidEndret === 'function') arkMaltidEndret(knapp.dataset.maltid);
    return;
  }
  const handling = arkHandlinger[knapp.dataset.ark];
  if (handling) handling(knapp);
});

ark.addEventListener('input', function () {
  visEndreForhandsvisning();
});
