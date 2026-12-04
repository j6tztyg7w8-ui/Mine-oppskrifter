// ==========================================================
// kjokken.js – kjøkkenlista og matchingen
// ==========================================================
// Denne fila handler bare om DATA, akkurat som oppskrifter.js:
// hva du har i kjøleskapet og skapet, og hvor mye av hver
// oppskrift du kan lage med det. Den tegner ingenting.
// Det gjør hva-har-jeg.js.

'use strict';

const KJOKKEN_NOKKEL = 'kjokken';
const STEDER = ['Kjøleskap', 'Skap'];

// Reglene for matching hentes fra data/ingrediensgrupper.json.
// grupper:    varer som kan erstatte hverandre («Kan funke»)
// basisvarer: varer vi går ut fra at du alltid har (telles ikke)
// Verdiene her brukes hvis fila ikke kan hentes.
// Standardreglene fra appen (repoet). Ingen personlige data.
let standardRegler = {
  grupper: [],
  basisvarer: ['salt', 'pepper', 'olje', 'vann']
};

// Reglene som faktisk brukes: standard + dine egne, minus det du har skjult.
// Settes av oppdaterRegler().
let ingrediensregler = standardRegler;

async function hentIngrediensregler() {
  try {
    const svar = await fetch('data/ingrediensgrupper.json');
    const data = await svar.json();
    standardRegler = {
      grupper: (data.grupper || []).map(function (gruppe) { return gruppe.map(normaliser); }),
      basisvarer: (data.basisvarer || []).map(normaliser)
    };
  } catch (feil) {
    console.warn('Fant ikke ingrediensgruppene, bruker standard:', feil);
  }
  oppdaterRegler();
}

// ----------------------------------------------------------
// DINE EGNE REGLER
// Lagres i localStorage og følger med fila i iCloud.
//   grupper:    dine egne grupper, f.eks. [["kesam", "cottage cheese"]]
//   basisvarer: varer du alltid har, f.eks. ["smør", "sukker"]
//   skjulte:    standardgrupper du ikke vil bruke (lagret som nøkkel)
// ----------------------------------------------------------
const REGLER_NOKKEL = 'mineRegler';

function hentMineRegler() {
  try {
    return ryddRegler(JSON.parse(localStorage.getItem(REGLER_NOKKEL) || '{}'));
  } catch (feil) {
    return ryddRegler({});
  }
}

function lagreMineRegler(regler) {
  localStorage.setItem(REGLER_NOKKEL, JSON.stringify(ryddRegler(regler)));
  oppdaterRegler();
}

// Sørger for at reglene har riktig form, også når de kommer fra fila.
function ryddRegler(regler) {
  regler = regler && typeof regler === 'object' ? regler : {};
  const tekster = function (liste) {
    return (Array.isArray(liste) ? liste : []).map(normaliser).filter(Boolean);
  };
  return {
    grupper: (Array.isArray(regler.grupper) ? regler.grupper : [])
      .map(tekster)
      .filter(function (g) { return g.length >= 2; }), // en gruppe trenger minst to varer
    basisvarer: tekster(regler.basisvarer),
    skjulte: (Array.isArray(regler.skjulte) ? regler.skjulte : []).filter(function (s) { return typeof s === 'string'; })
  };
}

// En gruppe som tekst, f.eks. «løk|gul løk|rødløk». Brukes til å
// huske hvilke standardgrupper du har skjult.
function gruppeNokkel(gruppe) {
  return gruppe.join('|');
}

// Setter sammen reglene som brukes i matchingen.
function oppdaterRegler() {
  const mine = hentMineRegler();
  const synlige = standardRegler.grupper.filter(function (g) {
    return !mine.skjulte.includes(gruppeNokkel(g));
  });
  const basis = standardRegler.basisvarer.slice();
  mine.basisvarer.forEach(function (b) {
    if (!basis.includes(b)) basis.push(b);
  });
  ingrediensregler = {
    grupper: mine.grupper.concat(synlige), // dine egne først
    basisvarer: basis
  };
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
function validerKjokken(liste) {
  const ryddet = [];
  (Array.isArray(liste) ? liste : []).forEach(function (vare) {
    const navn = normaliser(typeof vare === 'string' ? vare : vare && vare.navn);
    if (!navn) return;
    const sted = vare && STEDER.includes(vare.sted) ? vare.sted : 'Kjøleskap';
    if (!ryddet.some(function (v) { return v.navn === navn; })) {
      ryddet.push({ navn: navn, sted: sted });
    }
  });
  return ryddet;
}

// ----------------------------------------------------------
// SAMMENLIGNE NAVN
// ----------------------------------------------------------

// Små bokstaver, ingen mellomrom foran/bak og bare ett mellomrom
// mellom ordene. «  Sorte  Bønner » → «sorte bønner».
function normaliser(navn) {
  return String(navn || '').toLowerCase().trim().replace(/\s+/g, ' ');
}

// Er to varer «den samme»? Ja hvis navnene er like, eller hvis det
// ene navnet slutter med hele det andre som eget ord:
//   «rød paprika» og «paprika»  → ja
//   «hvitløk» og «løk»          → nei (løk er ikke et eget ord der)
function likNavn(a, b) {
  a = normaliser(a);
  b = normaliser(b);
  return a === b || a.endsWith(' ' + b) || b.endsWith(' ' + a);
}

// Er dette en basisvare som ikke skal telles?
// «salt og pepper etter smak» begynner med «salt», og
// «olivenolje» slutter med «olje», så begge regnes som basisvarer.
function erBasisvare(navn) {
  const n = normaliser(navn);
  return ingrediensregler.basisvarer.some(function (basis) {
    return n === basis || n.startsWith(basis + ' ') || n.endsWith(basis);
  });
}

// Har jeg denne varen i kjøkkenet?
function harVare(kjokken, navn) {
  return kjokken.some(function (vare) { return likNavn(vare.navn, navn); });
}

// Har jeg noe som kan erstatte varen? Finner gruppen varen hører til,
// og ser om noe annet i den samme gruppen ligger i kjøkkenet.
// Svaret er navnet på erstatningen, eller null.
function finnErstatning(kjokken, navn) {
  const gruppe = ingrediensregler.grupper.find(function (g) {
    return g.some(function (x) { return likNavn(x, navn); });
  });
  if (!gruppe) return null;
  const funnet = kjokken.find(function (vare) {
    return gruppe.some(function (x) { return likNavn(x, vare.navn); });
  });
  return funnet ? funnet.navn : null;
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
      const erstatning = finnErstatning(kjokken, ing.navn);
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
