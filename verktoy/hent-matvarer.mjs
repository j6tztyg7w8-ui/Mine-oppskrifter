// ==========================================================
// hent-matvarer.mjs – henter Matvaretabellen og lager data/matvarer.json
// ==========================================================
// Kjøres av GitHub (se .github/workflows/matvarer.yml) 1. januar
// og 1. juli, eller for hånd med:  node verktoy/hent-matvarer.mjs
//
// Matvaretabellen (Mattilsynet) er åpne data (CC BY 4.0). Hele
// tabellen er ca. 14 MB. Appen trenger bare litt av den, så vi
// beholder navn, søkeord, kcal, protein, karbohydrater, fiber, fett,
// fettypene (mettet, enumettet, flerumettet, trans, omega-3 og -6)
// og vekten av vanlige mål (dl, ss, stk …). Da blir fila liten.
// En fettype som mangler i tabellen, tas ikke med (ukjent, ikke 0).

import { writeFile } from 'node:fs/promises';

const KILDE = 'https://www.matvaretabellen.no/api/nb/foods.json';

// Matvaretabellens navn på målene → enhetene i oppskriftene
const MAAL = {
  'desiliter': 'dl', 'spiseskje': 'ss', 'teskje': 'ts', 'stk': 'stk', 'stk (middels)': 'stk',
  'fedd': 'fedd', 'boks': 'boks', 'pakke': 'pakke', 'pose': 'pose', 'beger': 'beger',
  'neve': 'neve', 'bukett': 'bunt', 'skive': 'skive', 'stilk': 'stilk', 'båt': 'båt',
  'kopp': 'kopp', 'glass': 'glass', 'plate': 'plate', 'filet': 'filet', 'terning': 'terning', 'stang': 'stang'
};

const svar = await fetch(KILDE);
if (!svar.ok) throw new Error('Matvaretabellen svarte ' + svar.status);
const { foods } = await svar.json();

function naering(mat, id) {
  const c = (mat.constituents || []).find(function (x) { return x.nutrientId === id; });
  return c && typeof c.quantity === 'number' ? c.quantity : 0;
}

// Fettypene: Matvaretabellens navn → våre felt (samme som FETTYPER i js/naering.js)
const FETT_MVT = { mettet: 'Mettet', enumettet: 'Enumet', flerumettet: 'Flerum', trans: 'Trans', omega3: 'Omega-3', omega6: 'Omega-6' };

// Tallet, eller null når det mangler
function naeringEllerNull(mat, id) {
  const c = (mat.constituents || []).find(function (x) { return x.nutrientId === id; });
  return c && typeof c.quantity === 'number' && isFinite(c.quantity) ? c.quantity : null;
}

const varer = foods.map(function (mat) {
  const porsjoner = {};
  (mat.portions || []).forEach(function (p) {
    const enhet = MAAL[p.portionName];
    if (enhet && p.unit === 'g' && !(enhet in porsjoner)) porsjoner[enhet] = p.quantity;
  });
  const vare = {
    id: mat.foodId,
    navn: mat.foodName,
    sok: mat.searchKeywords || [],
    kcal: mat.calories ? mat.calories.quantity : 0,
    protein: naering(mat, 'Protein'),
    karbo: naering(mat, 'Karbo'),
    fiber: naering(mat, 'Fiber'),
    fett: naering(mat, 'Fett')
  };
  Object.keys(FETT_MVT).forEach(function (felt) {
    const tall = naeringEllerNull(mat, FETT_MVT[felt]);
    if (tall !== null) vare[felt] = tall;
  });
  vare.porsjoner = porsjoner;
  return vare;
}).sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });

// versjon 2: med fettyper. Appen bruker en eldre kopi fra «Oppdater
// tabellen» bare hvis den har samme versjon (se nyesteTabell i naering.js).
const ut = {
  versjon: 2,
  kilde: 'Matvaretabellen, Mattilsynet, www.matvaretabellen.no (CC BY 4.0)',
  hentet: new Date().toISOString().slice(0, 10),
  varer: varer
};

// Én vare per linje: lett å lese endringene på GitHub
const tekst = '{\n"versjon": ' + ut.versjon + ',\n"kilde": ' + JSON.stringify(ut.kilde) + ',\n"hentet": ' + JSON.stringify(ut.hentet) +
  ',\n"varer": [\n' + varer.map(function (v) { return JSON.stringify(v); }).join(',\n') + '\n]\n}\n';
await writeFile(new URL('../data/matvarer.json', import.meta.url), tekst);
console.log(varer.length + ' matvarer lagret i data/matvarer.json');
