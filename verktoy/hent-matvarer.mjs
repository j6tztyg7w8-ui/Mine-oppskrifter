// ==========================================================
// hent-matvarer.mjs – henter Matvaretabellen og lager data/matvarer.json
// ==========================================================
// Kjøres av GitHub (se .github/workflows/matvarer.yml) 1. januar
// og 1. juli, eller for hånd med:  node verktoy/hent-matvarer.mjs
//
// Matvaretabellen (Mattilsynet) er åpne data (CC BY 4.0). Hele
// tabellen er ca. 14 MB. Appen trenger bare litt av den, så vi
// beholder navn, søkeord, kcal, protein, karbohydrater, fiber, fett
// og vekten av vanlige mål (dl, ss, stk …). Da blir fila liten.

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

const varer = foods.map(function (mat) {
  const porsjoner = {};
  (mat.portions || []).forEach(function (p) {
    const enhet = MAAL[p.portionName];
    if (enhet && p.unit === 'g' && !(enhet in porsjoner)) porsjoner[enhet] = p.quantity;
  });
  return {
    id: mat.foodId,
    navn: mat.foodName,
    sok: mat.searchKeywords || [],
    kcal: mat.calories ? mat.calories.quantity : 0,
    protein: naering(mat, 'Protein'),
    karbo: naering(mat, 'Karbo'),
    fiber: naering(mat, 'Fiber'),
    fett: naering(mat, 'Fett'),
    porsjoner: porsjoner
  };
}).sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });

const ut = {
  kilde: 'Matvaretabellen, Mattilsynet, www.matvaretabellen.no (CC BY 4.0)',
  hentet: new Date().toISOString().slice(0, 10),
  varer: varer
};

// Én vare per linje: lett å lese endringene på GitHub
const tekst = '{\n"kilde": ' + JSON.stringify(ut.kilde) + ',\n"hentet": ' + JSON.stringify(ut.hentet) +
  ',\n"varer": [\n' + varer.map(function (v) { return JSON.stringify(v); }).join(',\n') + '\n]\n}\n';
await writeFile(new URL('../data/matvarer.json', import.meta.url), tekst);
console.log(varer.length + ' matvarer lagret i data/matvarer.json');
