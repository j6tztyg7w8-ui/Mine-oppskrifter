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
