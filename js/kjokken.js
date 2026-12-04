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
// blir ikke med. Har en standardgruppe en vare som også er i en av
// dine grupper, slås de to gruppene sammen til én.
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
    grupper = leggTilGruppe(grupper, gruppe, false).grupper;
  });
  return { grupper: grupper, basisvarer: basis, samlet: true };
}

// Legger en ny gruppe inn i lista. Finnes noen av varene allerede i
// andre grupper, slås alt sammen til én gruppe, så samme vare aldri
// står i to grupper. foerst = true legger en helt ny gruppe øverst.
// Svaret er { grupper, sammenslatt } der sammenslatt er antall
// gamle grupper den nye ble slått sammen med.
function leggTilGruppe(grupper, ny, foerst) {
  const overlapp = [];
  grupper.forEach(function (g, nr) {
    if (g.some(function (vare) { return ny.includes(vare); })) overlapp.push(nr);
  });

  if (overlapp.length === 0) {
    return { grupper: foerst ? [ny].concat(grupper) : grupper.concat([ny]), sammenslatt: 0 };
  }

  // Slå sammen: varene fra de gamle gruppene først, så de nye
  const samlet = [];
  overlapp.forEach(function (nr) { grupper[nr].forEach(function (v) { if (!samlet.includes(v)) samlet.push(v); }); });
  ny.forEach(function (v) { if (!samlet.includes(v)) samlet.push(v); });

  // Den sammenslåtte gruppen tar plassen til den første gamle gruppen
  const resultat = [];
  grupper.forEach(function (g, nr) {
    if (nr === overlapp[0]) resultat.push(samlet);
    else if (!overlapp.includes(nr)) resultat.push(g);
  });
  return { grupper: resultat, sammenslatt: overlapp.length };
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
