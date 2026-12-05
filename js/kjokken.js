// ==========================================================
// kjokken.js – kjøkkenlista og matchingen
// ==========================================================
// Denne fila handler bare om DATA, akkurat som oppskrifter.js:
// hva du har i kjøleskapet og skapet, og hvor mye av hver
// oppskrift du kan lage med det. Den tegner ingenting.
// Det gjør hva-har-jeg.js.

'use strict';

const KJOKKEN_NOKKEL = 'kjokken';
// Fire steder (versjon 18). Gamle filer har bare Kjøleskap og Skap.
const STEDER = ['Kjøleskap', 'Fryser', 'Skap', 'Krydder'];
// «i kjøleskapet», «fra fryseren» osv.
const STED_BESTEMT = { 'Kjøleskap': 'kjøleskapet', 'Fryser': 'fryseren', 'Skap': 'skapet', 'Krydder': 'krydderhylla' };

// REGLENE FOR MATCHING
// grupper:    varer som kan erstatte hverandre («Kan funke»)
// basisvarer: varer vi går ut fra at du alltid har (telles ikke)
//
// Første gang appen starter, hentes standardlista fra
// data/ingrediensgrupper.json (fra nettet, i repoet). Den kopieres
// til DIN liste, som du kan endre fritt. Etter det brukes bare din
// liste. Den lagres i localStorage og følger med fila i iCloud.

// Standardlista fra repoet. Verdiene her brukes hvis fila ikke kan hentes.
let standardRegler = {
  grupper: [],
  basisvarer: ['salt', 'pepper', 'olje', 'vann']
};
let standardHentet = false; // ble standardlista hentet fra nettet?

// Reglene som faktisk brukes i matchingen. Settes av oppdaterRegler().
let ingrediensregler = { grupper: [], basisvarer: standardRegler.basisvarer };

async function hentIngrediensregler() {
  try {
    const svar = await fetch('data/ingrediensgrupper.json');
    const data = await svar.json();
    standardRegler = {
      grupper: (data.grupper || []).map(function (gruppe) { return gruppe.map(normaliser); }),
      basisvarer: (data.basisvarer || []).map(normaliser)
    };
    standardHentet = true;
  } catch (feil) {
    console.warn('Fant ikke ingrediensgruppene, bruker standard:', feil);
  }

  // Har du ikke din egen liste ennå (første gang, eller fra fase 4)?
  // Da lages den nå, og lagres.
  const lagret = lesLagredeRegler();
  if (standardHentet && !lagret.samlet) {
    lagreMineRegler(lagret);
  } else {
    oppdaterRegler();
  }
}

const REGLER_NOKKEL = 'mineRegler';

// Leser det som ligger i localStorage, uten å endre noe.
function lesLagredeRegler() {
  try {
    return ryddRegler(JSON.parse(localStorage.getItem(REGLER_NOKKEL) || '{}'));
  } catch (feil) {
    return ryddRegler({});
  }
}

// Din liste med grupper og basisvarer.
function hentMineRegler() {
  return samleRegler(lesLagredeRegler());
}

function lagreMineRegler(regler) {
  localStorage.setItem(REGLER_NOKKEL, JSON.stringify(samleRegler(regler)));
  oppdaterRegler();
}

// Sørger for at reglene har riktig form, også når de kommer fra fila.
// «samlet: true» betyr at standardlista allerede er tatt inn.
function ryddRegler(regler) {
  regler = regler && typeof regler === 'object' ? regler : {};
  const tekster = function (liste) {
    const ut = [];
    (Array.isArray(liste) ? liste : []).map(normaliser).forEach(function (t) {
      if (t && !ut.includes(t)) ut.push(t); // ingen tomme eller doble
    });
    return ut;
  };
  return {
    grupper: (Array.isArray(regler.grupper) ? regler.grupper : [])
      .map(tekster)
      .filter(function (g) { return g.length >= 2; }), // en gruppe trenger minst to varer
    basisvarer: tekster(regler.basisvarer),
    skjulte: (Array.isArray(regler.skjulte) ? regler.skjulte : []).filter(function (s) { return typeof s === 'string'; }),
    samlet: regler.samlet === true
  };
}

// Tar standardlista inn i din liste, hvis det ikke er gjort før.
// Dine egne grupper står først. Standardgrupper du skjulte i fase 4
// blir ikke med (se leggTilStandardgruppe for resten).
function samleRegler(regler) {
  regler = ryddRegler(regler);
  if (regler.samlet) {
    return { grupper: regler.grupper, basisvarer: regler.basisvarer, samlet: true };
  }
  const basis = standardRegler.basisvarer.slice();
  regler.basisvarer.forEach(function (b) { if (!basis.includes(b)) basis.push(b); });
  // Fikk vi ikke hentet standardlista? Da prøver vi igjen neste gang.
  if (!standardHentet) {
    return { grupper: regler.grupper, basisvarer: basis, samlet: false };
  }
  let grupper = regler.grupper;
  standardRegler.grupper.forEach(function (gruppe) {
    if (regler.skjulte.includes(gruppe.join('|'))) return;
    grupper = leggTilStandardgruppe(grupper, gruppe);
  });
  return { grupper: grupper, basisvarer: basis, samlet: true };
}

// En vare kan stå i flere grupper. Da kan gresk yoghurt være i én
// gruppe med mascarpone og i en annen med vanlig yoghurt, uten at
// mascarpone og vanlig yoghurt blir regnet som like.

// Har en av gruppene alle varene i «ny» allerede? Svaret er gruppen.
function gruppeSomDekker(grupper, ny) {
  return grupper.find(function (g) {
    return ny.every(function (vare) { return g.includes(vare); });
  });
}

// Legger en gruppe du lager selv inn i lista. Den slås ikke sammen
// med andre grupper. Svaret er { grupper, finnes }, der finnes er en
// gammel gruppe som allerede har alle varene (da endres ingenting).
// foerst = true legger den nye gruppen øverst.
function leggTilGruppe(grupper, ny, foerst) {
  const finnes = gruppeSomDekker(grupper, ny);
  if (finnes) return { grupper: grupper, finnes: finnes };
  return { grupper: foerst ? [ny].concat(grupper) : grupper.concat([ny]), finnes: null };
}

// Legger en gruppe fra standardlista inn i lista:
// - har en gruppe alle varene allerede: ingenting skjer
// - deler den varer med nøyaktig én gruppe: varene som mangler,
//   legges til i den gruppen (slik det alltid har vært)
// - ellers blir den en egen gruppe nederst
function leggTilStandardgruppe(grupper, ny) {
  if (gruppeSomDekker(grupper, ny)) return grupper;
  const overlapp = grupper.filter(function (g) {
    return g.some(function (vare) { return ny.includes(vare); });
  });
  if (overlapp.length !== 1) return grupper.concat([ny]);
  return grupper.map(function (g) {
    if (g !== overlapp[0]) return g;
    return g.concat(ny.filter(function (vare) { return !g.includes(vare); }));
  });
}

// Setter reglene som brukes i matchingen.
function oppdaterRegler() {
  const mine = hentMineRegler();
  ingrediensregler = { grupper: mine.grupper, basisvarer: mine.basisvarer };
}

// ----------------------------------------------------------
// LAGRING
// ----------------------------------------------------------

// Henter kjøkkenlista fra localStorage. Tom liste hvis ingenting er lagret.
function hentKjokken() {
  try {
    const liste = JSON.parse(localStorage.getItem(KJOKKEN_NOKKEL) || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch (feil) {
    return [];
  }
}

function lagreKjokken(liste) {
  localStorage.setItem(KJOKKEN_NOKKEL, JSON.stringify(liste));
}

// Rydder en kjøkkenliste fra fila i iCloud: gyldige navn, kjent sted,
// og ingen doble varer. Godtar også ren tekst («egg»).
// Et ukjent sted (eller ingen) blir «Skap».
function validerKjokken(liste) {
  const ryddet = [];
  (Array.isArray(liste) ? liste : []).forEach(function (vare) {
    const navn = normaliser(typeof vare === 'string' ? vare : vare && vare.navn);
    if (!navn) return;
    const sted = vare && STEDER.includes(vare.sted) ? vare.sted : 'Skap';
    if (!ryddet.some(function (v) { return v.navn === navn; })) {
      ryddet.push({ navn: navn, sted: sted });
    }
  });
  return ryddet;
}

// Legger en vare i kjøkkenet (hvis den ikke er der fra før).
// Gir { navn, sted, ny } tilbake: ny er false hvis den fantes.
function leggIKjokken(navn, sted) {
  navn = normaliser(navn);
  if (!navn) return null;
  const kjokken = hentKjokken();
  const finnes = kjokken.find(function (v) { return v.navn === navn; });
  if (finnes) return { navn: finnes.navn, sted: finnes.sted, ny: false };
  const vare = { navn: navn, sted: STEDER.includes(sted) ? sted : STEDER[0] };
  kjokken.push(vare);
  // brukNyttKjokken (hva-har-jeg.js) lagrer, merker «ikke lagret» og tegner på nytt
  if (typeof brukNyttKjokken === 'function') brukNyttKjokken(kjokken);
  else lagreKjokken(kjokken);
  return { navn: vare.navn, sted: vare.sted, ny: true };
}

// Nedtrekksmeny for sted (Kjøleskap, Fryser, …), stilt som en glass-pille.
// attr er resten av attributtene, f.eks. 'name="sted" aria-label="Sted"'.
function stedValgHtml(attr, valgt) {
  return `<select class="sted-velger" ${attr}>${STEDER.map(function (sted) {
    return `<option value="${sted}"${sted === valgt ? ' selected' : ''}>${sted}</option>`;
  }).join('')}</select>`;
}

// ----------------------------------------------------------
// VARIANTER (versjon 15)
// En vare fra Mine varer kan kobles til en vare i kjøkkenet, for
// eksempel kyllingfilet fra Prior og fra Nortura til «kyllingfilet».
// Da er den en variant. Koblingene lagres som
//   varekoblinger: { 'egen-7038…': 'kyllingfilet' }
// (varens id → kjernenavnet til kjøkkenvaren).
// Hvilken variant som brukes, er det samme som «valgt av deg» på
// næringskortet (naering.js: koblinger[kjernenavn] = varens id).
// ----------------------------------------------------------
const VAREKOBLING_NOKKEL = 'varekoblinger';

function validerVarekoblinger(v) {
  const ut = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ut;
  Object.keys(v).forEach(function (id) {
    if (typeof v[id] === 'string' && v[id].trim()) ut[id] = kjerneNavn(v[id]);
  });
  return ut;
}

function hentVarekoblinger() {
  try {
    return validerVarekoblinger(JSON.parse(localStorage.getItem(VAREKOBLING_NOKKEL) || '{}'));
  } catch (feil) {
    return {};
  }
}

function lagreVarekoblinger(k) {
  localStorage.setItem(VAREKOBLING_NOKKEL, JSON.stringify(k));
  if (typeof merkUlagret === 'function') merkUlagret(); // annet.js
}

// Kobler en vare til en kjøkkenvare ('' = ingen kobling)
function kobleVare(id, kjerne) {
  const k = hentVarekoblinger();
  if (kjerne) k[id] = kjerneNavn(kjerne);
  else delete k[id];
  lagreVarekoblinger(k);
}

// Kjøkkenvaren en vare er koblet til, eller ''
function kjokkenvareFor(vare) {
  return (vare && hentVarekoblinger()[vare.id]) || '';
}

// Id-ene til variantene av en kjøkkenvare
function variantIder(kjokkenNavn) {
  const kjerne = kjerneNavn(kjokkenNavn);
  const k = hentVarekoblinger();
  return Object.keys(k).filter(function (id) { return k[id] === kjerne; });
}

// Fra iCloud-fila: det du har her vinner
function slaaSammenVarekoblinger(fraFila) {
  lagreVarekoblinger(Object.assign(validerVarekoblinger(fraFila), hentVarekoblinger()));
}

// ----------------------------------------------------------
// SAMMENLIGNE NAVN
// ----------------------------------------------------------

// Små bokstaver, ingen mellomrom foran/bak og bare ett mellomrom
// mellom ordene. «  Sorte  Bønner » → «sorte bønner».
function normaliser(navn) {
  return String(navn || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// Selve varen, uten det etter komma eller i parentes:
//   «Gul løk, finhakket»          → «gul løk»
//   «Bucatini (eller spagetti)»   → «bucatini»
function kjerneNavn(navn) {
  return normaliser(String(navn || '').split(/[,(]/)[0]);
}

// Er to varer «den samme»? Ja hvis navnene er like, eller hvis det
// ene navnet slutter med hele det andre som eget ord:
//   «rød paprika» og «paprika»  → ja
//   «hvitløk» og «løk»          → nei (løk er ikke et eget ord der)
function likNavn(a, b) {
  a = kjerneNavn(a);
  b = kjerneNavn(b);
  return a === b || a.endsWith(' ' + b) || b.endsWith(' ' + a);
}

// Er dette en basisvare som ikke skal telles?
// «salt og pepper etter smak» begynner med «salt», og
// «olivenolje» slutter med «olje», så begge regnes som basisvarer.
function erBasisvare(navn) {
  const n = kjerneNavn(navn);
  return ingrediensregler.basisvarer.some(function (basis) {
    return n === basis || n.startsWith(basis + ' ') || n.endsWith(basis);
  });
}

// Har jeg denne varen i kjøkkenet?
function harVare(kjokken, navn) {
  return kjokken.some(function (vare) { return likNavn(vare.navn, navn); });
}

// ----------------------------------------------------------
// ERSTATNINGER (versjon 15)
// Har jeg ikke varen, men noe som kan erstatte den? To grunner:
//  'generell': kjøkkenvaren er en mer generell (eller mer bestemt) form
//     av ingrediensen. Navnet står som eget ord i det andre navnet
//     («kjøttdeig» og «kjøttdeig av storfe»), eller på slutten av et
//     sammensatt ord («ris» og «basmatiris»).
//  'gruppe': kjøkkenvaren er i samme ingrediensgruppe (grupper.js).
// ----------------------------------------------------------

// Sammensatte ord som IKKE er samme vare: hvitløk er ikke løk,
// kokosmelk er ikke melk. Utvid lista hvis appen gjetter feil.
const IKKE_SAMME = {
  'løk': ['hvit'],
  'melk': ['kokos', 'mandel', 'havre', 'soya', 'ris', 'kjerne'],
  'fløte': ['kokos', 'havre', 'soya'],
  'smør': ['peanøtt', 'nøtte', 'mandel', 'hvitløk', 'urte', 'kakao'],
  'mel': ['potet', 'mais', 'mandel', 'kokos', 'fiske'],
  'sukker': ['vanilje', 'melis'],
  'pepper': ['chili', 'paprika', 'kajenne'],
  'ost': ['krem', 'smøre'],
  'kraft': [],
  'saus': []
};

// Står «kort» som eget ord i «lang», eller på slutten av et sammensatt ord?
function dekker(kort, lang) {
  if (!kort || kort === lang) return false;
  const ord = lang.split(' ');
  if ((' ' + lang + ' ').includes(' ' + kort + ' ')) return true;
  // Sammensatt ord: «basmatiris» slutter med «ris»
  if (kort.includes(' ') || kort.length < 3) return false;
  return ord.some(function (o) {
    if (o.length <= kort.length || !o.endsWith(kort)) return false;
    const forledd = o.slice(0, o.length - kort.length);
    return !(IKKE_SAMME[kort] || []).some(function (f) { return forledd.endsWith(f); });
  });
}

// Svaret er { vare: navnet i kjøkkenet, grunn: 'generell' | 'gruppe' }, eller null
function finnErstatningMedGrunn(kjokken, navn) {
  const ing = kjerneNavn(navn);
  const generell = kjokken.find(function (vare) {
    const k = kjerneNavn(vare.navn);
    return !likNavn(k, ing) && (dekker(k, ing) || dekker(ing, k));
  });
  if (generell) return { vare: generell.navn, grunn: 'generell' };

  const grupper = ingrediensregler.grupper.filter(function (g) {
    return g.some(function (x) { return likNavn(x, navn); });
  });
  if (grupper.length === 0) return null;
  const funnet = kjokken.find(function (vare) {
    if (likNavn(vare.navn, navn)) return false; // varen selv er ingen erstatning
    return grupper.some(function (g) {
      return g.some(function (x) { return likNavn(x, vare.navn); });
    });
  });
  return funnet ? { vare: funnet.navn, grunn: 'gruppe' } : null;
}

// Som før: bare navnet på erstatningen, eller null (brukes av skjermbilde.js)
function finnErstatning(kjokken, navn) {
  const e = finnErstatningMedGrunn(kjokken, navn);
  return e ? e.vare : null;
}

// Erstatninger du har valgt («Bruk denne»), per oppskrift:
//   { 'chili-sin-carne': { 'kjøttdeig av storfe': 'kjøttdeig' } }
// Lagres i localStorage og i oppskrifter.json (versjon 8).
const ERSTATNING_NOKKEL = 'erstatninger';

function validerErstatninger(v) {
  const ut = {};
  if (!v || typeof v !== 'object' || Array.isArray(v)) return ut;
  Object.keys(v).forEach(function (id) {
    const per = v[id];
    if (!per || typeof per !== 'object') return;
    Object.keys(per).forEach(function (ing) {
      if (typeof per[ing] === 'string' && per[ing].trim()) {
        ut[id] = ut[id] || {};
        ut[id][normaliser(ing)] = normaliser(per[ing]);
      }
    });
  });
  return ut;
}

function hentErstatninger() {
  try {
    return validerErstatninger(JSON.parse(localStorage.getItem(ERSTATNING_NOKKEL) || '{}'));
  } catch (feil) {
    return {};
  }
}

function lagreErstatninger(e) {
  localStorage.setItem(ERSTATNING_NOKKEL, JSON.stringify(e));
  if (typeof merkUlagret === 'function') merkUlagret(); // annet.js
  if (typeof merkeHuske !== 'undefined') merkeHuske = new Map(); // naering.js: næringen kan ha endret seg
}

// Kjøkkenvaren du har valgt i stedet for ingrediensen, eller ''
function valgtErstatning(oppskriftId, ingrediensNavn) {
  const per = hentErstatninger()[oppskriftId];
  return (per && per[normaliser(ingrediensNavn)]) || '';
}

function settErstatning(oppskriftId, ingrediensNavn, kjokkenNavn) {
  const e = hentErstatninger();
  const nokkel = normaliser(ingrediensNavn);
  if (kjokkenNavn) {
    e[oppskriftId] = e[oppskriftId] || {};
    e[oppskriftId][nokkel] = normaliser(kjokkenNavn);
  } else if (e[oppskriftId]) {
    delete e[oppskriftId][nokkel];
    if (!Object.keys(e[oppskriftId]).length) delete e[oppskriftId];
  }
  lagreErstatninger(e);
}

// Fra iCloud-fila: det du har her vinner
function slaaSammenErstatninger(fraFila) {
  const her = hentErstatninger();
  const fra = validerErstatninger(fraFila);
  Object.keys(fra).forEach(function (id) { her[id] = Object.assign({}, fra[id], her[id] || {}); });
  lagreErstatninger(her);
}

// ----------------------------------------------------------
// MATCHING: hva kan jeg lage?
// For hver oppskrift: hvor mange av ingrediensene har jeg
// (basisvarer ikke medregnet)? Svaret sorteres med høyest
// prosent først. Oppskrifter med 0 % tas ikke med.
// ----------------------------------------------------------
function beregnForslag(oppskrifter, kjokken) {
  const forslag = [];

  oppskrifter.forEach(function (oppskrift) {
    const aktuelle = oppskrift.ingredienser.filter(function (ing) { return !erBasisvare(ing.navn); });
    if (aktuelle.length === 0) return;

    let har = 0;
    const mangler = [];
    const kanFunke = [];

    aktuelle.forEach(function (ing) {
      if (harVare(kjokken, ing.navn)) {
        har++;
        return;
      }
      // En erstatning (valgt av deg, eller en appen finner) teller som at du har den
      const valgt = valgtErstatning(oppskrift.id, ing.navn);
      const erstatning = valgt && harVare(kjokken, valgt) ? valgt : finnErstatning(kjokken, ing.navn);
      if (erstatning) {
        // En erstatning teller som at du har den
        har++;
        kanFunke.push(erstatning + ' i stedet for ' + ing.navn);
      } else {
        mangler.push(ing.navn);
      }
    });

    const prosent = Math.round(har / aktuelle.length * 100);
    if (prosent > 0) {
      forslag.push({
        oppskrift: oppskrift,
        prosent: prosent,
        har: har,
        antall: aktuelle.length,
        mangler: mangler,
        kanFunke: kanFunke
      });
    }
  });

  // sort(): negativt tall betyr at a skal stå før b.
  // Høyest prosent først, så færrest som mangler, så alfabetisk.
  forslag.sort(function (a, b) {
    return (b.prosent - a.prosent) ||
      (a.mangler.length - b.mangler.length) ||
      a.oppskrift.tittel.localeCompare(b.oppskrift.tittel, 'nb');
  });
  return forslag;
}
