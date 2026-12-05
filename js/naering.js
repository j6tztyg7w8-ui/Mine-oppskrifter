// ==========================================================
// naering.js – næringsinnhold per porsjon (fase 8)
// ==========================================================
// Tallene kommer fra Matvaretabellen (data/matvarer.json), som
// GitHub henter på nytt hvert halvår. Varer som mangler der, kan
// legges i data/egne-varer.json (samme form), og de vinner.
//
// For hver ingrediens gjør appen tre ting:
//   1. finner matvaren («gul løk, finhakket» → «Løk, gul, norsk, rå»)
//   2. regner mengden om til gram («1 stk» løk → 160 g)
//   3. regner ut næringen (Matvaretabellen oppgir alt per 100 g)
// Gjetter appen feil matvare eller vekt, kan du rette det. Rettingene
// lagres i localStorage (og i fila i iCloud) og gjelder alle oppskrifter.

'use strict';

const NAERING_NOKKEL = 'naering';

// ----------------------------------------------------------
// FETTYPER (versjon 16)
// Alle i gram, ved siden av «fett». Omega-3 og omega-6 er en del av
// det flerumettede fettet. Et tall som mangler er UKJENT, ikke 0:
// det lagres ikke, og vises som «–».
// ----------------------------------------------------------
const FETTYPER = ['mettet', 'enumettet', 'flerumettet', 'trans', 'omega3', 'omega6'];
// De fire som til sammen er (nesten) hele fettet
const FETT_DELER = ['mettet', 'enumettet', 'flerumettet', 'trans'];
const FETT_NAVN = { mettet: 'Mettet fett', enumettet: 'Enumettet fett', flerumettet: 'Flerumettet fett', trans: 'Transfett', omega3: 'Omega-3', omega6: 'Omega-6' };
// Matvaretabellens navn (nutrientId) på fettypene
const FETT_MVT = { mettet: 'Mettet', enumettet: 'Enumet', flerumettet: 'Flerum', trans: 'Trans', omega3: 'Omega-3', omega6: 'Omega-6' };

function kjentTall(x) {
  return typeof x === 'number' && isFinite(x);
}

// Legger næringen n × faktor til sum, og gir sum tilbake.
// kcal, protein, karbo og fiber: et tall som mangler regnes som 0 (som før).
// Fett og fettypene: bare det som er kjent legges til. Har ingen av
// tingene en fettype, finnes den ikke i summen (ukjent, vises som «–»).
// Har bare noen den, er summen det som er kjent, og resten av fettet
// havner i «Ukjent fordeling» (se fettFordeling).
function leggTilNaering(sum, n, faktor) {
  if (!n) return sum;
  ['kcal', 'protein', 'karbo', 'fiber'].forEach(function (t) {
    sum[t] = (sum[t] || 0) + (kjentTall(n[t]) ? n[t] * faktor : 0);
  });
  ['fett'].concat(FETTYPER).forEach(function (t) {
    if (kjentTall(n[t])) sum[t] = (kjentTall(sum[t]) ? sum[t] : 0) + n[t] * faktor;
  });
  return sum;
}

// Næringen n ganget med faktor (en ny kopi)
function gangerNaering(n, faktor) {
  return leggTilNaering({ kcal: 0, protein: 0, karbo: 0, fiber: 0 }, n, faktor);
}

// Avrundet slik loggen lagrer det: kcal som heltall, protein, karbo,
// fiber og fett med én desimal, fettypene med to (omega-3 er ofte små
// tall). Fett og fettyper tas bare med når de er kjent.
function rundTilLogg(n) {
  function desimaler(x, d) { const f = Math.pow(10, d); return Math.round(x * f) / f; }
  const ut = { kcal: Math.round(n.kcal || 0), protein: desimaler(n.protein || 0, 1), karbo: desimaler(n.karbo || 0, 1), fiber: desimaler(n.fiber || 0, 1) };
  if (kjentTall(n.fett)) ut.fett = desimaler(n.fett, 1);
  FETTYPER.forEach(function (t) { if (kjentTall(n[t])) ut[t] = desimaler(n[t], 2); });
  return ut;
}

// Mangler fordelingen av fettet? (fett over 0, eller ukjent fett,
// og ingen av de fire typene)
function manglerFettyper(n) {
  if (!n || (kjentTall(n.fett) && n.fett <= 0)) return false;
  return !FETT_DELER.some(function (t) { return kjentTall(n[t]); });
}

// Fett fordelt på typer for en sum: { fett, mettet, …, ukjent }.
// ukjent = totalt fett minus de fire typene (aldri under 0).
function fettFordeling(n) {
  const ut = { fett: kjentTall(n.fett) ? n.fett : null };
  FETTYPER.forEach(function (t) { ut[t] = kjentTall(n[t]) ? n[t] : null; });
  const typer = FETT_DELER.reduce(function (s, t) { return s + (ut[t] || 0); }, 0);
  ut.ukjent = ut.fett === null ? null : Math.max(0, ut.fett - typer);
  return ut;
}

// Når appen ikke vet vekten. Gjennomsnitt, godt nok for et anslag.
const STANDARD_VEKT = { boks: 400, fedd: 5, pakke: 400, pose: 200, beger: 300, neve: 30, bunt: 50, potte: 30, klype: 0.5 };

// Enheter som skrives på flere måter
const ENHET_ALIAS = {
  gram: 'g', liter: 'l', bokser: 'boks', pakker: 'pakke', poser: 'pose', never: 'neve',
  skiver: 'skive', stilker: 'stilk', båter: 'båt', kopper: 'kopp', plater: 'plate',
  terninger: 'terning', stykk: 'stk', stykker: 'stk'
};

// Ord som sier hvordan varen er kuttet, ikke hva den er
const BESKRIVELSER = ['fersk', 'ferske', 'finhakket', 'hakket', 'grovhakket', 'revet', 'skivet', 'kokt', 'store', 'stor',
  'små', 'liten', 'lite', 'middels', 'moden', 'modne', 'myk', 'kald', 'kaldt', 'varm', 'lunken'];

// ----------------------------------------------------------
// MATVARENE
// Lastes først når en oppskrift vises (fila er ca. 80 kB pakket, 500 kB utpakket).
// ----------------------------------------------------------
let matvarer = null;      // [{ id, navn, sok, kcal, protein, karbo, fiber, fett, (fettyper), porsjoner }]
let matvareHentet = '';  // når GitHub sist hentet Matvaretabellen
let kallenavn = {};       // «rødløk» → { matvare (navnet i tabellen), enhet, vekter }
let matvareLofte = null;

function hentMatvarer() {
  if (!matvareLofte) {
    matvareLofte = Promise.all([
      fetch('data/matvarer.json').then(function (s) { return s.json(); }).then(nyesteTabell),
      fetch('data/egne-varer.json').then(function (s) { return s.ok ? s.json() : { varer: [] }; }).catch(function () { return { varer: [] }; })
    ]).then(function (svar) {
      matvareHentet = svar[0].hentet || '';
      Object.keys(svar[1].kallenavn || {}).forEach(function (navn) {
        const k = svar[1].kallenavn[navn];
        kallenavn[normaliser(navn)] = typeof k === 'string' ? { matvare: k } : k;
      });
      // Mine varer (lagret i appen, f.eks. fra strekkode, se openfoodfacts.js)
      // kommer først, så varene fra data/egne-varer.json.
      const mine = typeof hentMineVarer === 'function' ? hentMineVarer() : [];
      const egne = mine.concat(svar[1].varer || []).map(function (v) { return Object.assign({ sok: [], porsjoner: {}, egen: true }, v); });
      const egneNavn = egne.map(function (v) { return v.navn.toLowerCase(); });
      // Egne varer med samme navn som i Matvaretabellen erstatter dem
      matvarer = egne.concat(svar[0].varer.filter(function (v) { return !egneNavn.includes(v.navn.toLowerCase()); }));
      matvarer.forEach(forberedMatvare);
      return matvarer;
    }).catch(function (feil) {
      matvareLofte = null; // prøv igjen neste gang
      throw feil;
    });
  }
  return matvareLofte;
}

// Har du oppdatert tabellen i appen («Oppdater tabellen»), ligger
// en nyere kopi i localStorage. Den nyeste av de to brukes.
// En kopi uten fettyper (eldre enn versjon 2) brukes ikke.
const TABELL_NOKKEL = 'matvaretabell';
const TABELL_VERSJON = 2;

function nyesteTabell(fraFila) {
  try {
    const lagret = JSON.parse(localStorage.getItem(TABELL_NOKKEL) || 'null');
    if (lagret && Array.isArray(lagret.varer) && (lagret.versjon || 1) >= (fraFila.versjon || 1) &&
      lagret.hentet >= (fraFila.hentet || '')) return lagret;
  } catch (feil) { /* ødelagt kopi: bruk fila */ }
  return fraFila;
}

// ----------------------------------------------------------
// OPPDATERE TABELLEN FRA MATVARETABELLEN.NO
// Henter hele tabellen (ca. 1 MB over nettet), krymper den til det
// appen trenger (ca. 300 kB) og lagrer den på enheten.
// Samme krymping som verktoy/hent-matvarer.mjs: endrer du den ene,
// endre den andre også.
// ----------------------------------------------------------
const MATVARETABELL_ADRESSE = 'https://www.matvaretabellen.no/api/nb/foods.json';
const MAAL = {
  'desiliter': 'dl', 'spiseskje': 'ss', 'teskje': 'ts', 'stk': 'stk', 'stk (middels)': 'stk',
  'fedd': 'fedd', 'boks': 'boks', 'pakke': 'pakke', 'pose': 'pose', 'beger': 'beger',
  'neve': 'neve', 'bukett': 'bunt', 'skive': 'skive', 'stilk': 'stilk', 'båt': 'båt',
  'kopp': 'kopp', 'glass': 'glass', 'plate': 'plate', 'filet': 'filet', 'terning': 'terning', 'stang': 'stang'
};

// Tallet for et næringsstoff, eller null når det mangler i tabellen
function naeringEllerNull(mat, id) {
  const c = (mat.constituents || []).find(function (x) { return x.nutrientId === id; });
  return c && kjentTall(c.quantity) ? c.quantity : null;
}

function krympMatvare(mat) {
  // De fem vanlige tallene: mangler de, regnes de som 0 (som før)
  function naering(id) {
    const tall = naeringEllerNull(mat, id);
    return tall === null ? 0 : tall;
  }
  const porsjoner = {};
  (mat.portions || []).forEach(function (p) {
    const enhet = MAAL[p.portionName];
    if (enhet && p.unit === 'g' && !(enhet in porsjoner)) porsjoner[enhet] = p.quantity;
  });
  const vare = {
    id: mat.foodId, navn: mat.foodName, sok: mat.searchKeywords || [],
    kcal: mat.calories ? mat.calories.quantity : 0,
    protein: naering('Protein'), karbo: naering('Karbo'), fiber: naering('Fiber'), fett: naering('Fett')
  };
  // Fettypene tas bare med når de finnes (mangler = ukjent, ikke 0)
  FETTYPER.forEach(function (felt) {
    const tall = naeringEllerNull(mat, FETT_MVT[felt]);
    if (tall !== null) vare[felt] = tall;
  });
  vare.porsjoner = porsjoner;
  return vare;
}

async function oppdaterMatvaretabell() {
  const svar = await fetch(MATVARETABELL_ADRESSE, { cache: 'no-store' });
  if (!svar.ok) throw new Error('Matvaretabellen svarte ' + svar.status);
  const data = await svar.json();
  if (!data || !Array.isArray(data.foods) || data.foods.length < 500) throw new Error('Uventet svar fra Matvaretabellen');
  const tabell = {
    versjon: TABELL_VERSJON,
    kilde: 'Matvaretabellen, Mattilsynet, www.matvaretabellen.no (CC BY 4.0)',
    hentet: new Date().toISOString().slice(0, 10),
    varer: data.foods.map(krympMatvare).filter(function (v) { return v.id && v.navn; })
  };
  localStorage.setItem(TABELL_NOKKEL, JSON.stringify(tabell));
  // Last alt på nytt neste gang noen spør
  matvareLofte = null;
  matvarer = null;
  kallenavn = {};
  merkeHuske = new Map();
  return tabell.varer.length;
}

// Deler opp navnet én gang, så søket går raskt
function forberedMatvare(v) {
  v.deler = v.navn.toLowerCase().split(',').map(function (d) { return d.trim(); });
  v.hoved = v.deler[0];
  v.ord = v.navn.toLowerCase().split(/[\s,()]+/).filter(Boolean);
  v.sokLiten = v.sok.map(function (s) { return s.toLowerCase(); });
}

function matvareMedId(id) {
  return matvarer && matvarer.find(function (v) { return v.id === id; }) || null;
}

// ----------------------------------------------------------
// DINE RETTINGER
// { koblinger: { «gul løk»: «06.123» eller null }, vekter: { «kokosmelk|boks»: 400 } }
// null betyr «ikke regn med» (f.eks. vann eller pynt).
// ----------------------------------------------------------
function hentNaeringValg() {
  try {
    const v = JSON.parse(localStorage.getItem(NAERING_NOKKEL) || '{}');
    return validerNaeringValg(v);
  } catch (feil) {
    return { koblinger: {}, vekter: {} };
  }
}

function lagreNaeringValg(valg) {
  localStorage.setItem(NAERING_NOKKEL, JSON.stringify(valg));
  merkeHuske = new Map(); // tallene kan ha endret seg
  merkUlagret(); // annet.js
}

// Rydder (også det som kommer fra fila i iCloud)
function validerNaeringValg(v) {
  const ut = { koblinger: {}, vekter: {} };
  if (!v || typeof v !== 'object') return ut;
  Object.keys(v.koblinger || {}).forEach(function (navn) {
    const id = v.koblinger[navn];
    if (id === null || typeof id === 'string') ut.koblinger[normaliser(navn)] = id;
  });
  Object.keys(v.vekter || {}).forEach(function (nokkel) {
    const g = Number(v.vekter[nokkel]);
    if (g > 0 && g < 100000) ut.vekter[nokkel] = g;
  });
  return ut;
}

// Slår sammen to sett med rettinger. Det nye vinner.
function slaaSammenNaeringValg(gammel, ny) {
  return {
    koblinger: Object.assign({}, gammel.koblinger, ny.koblinger),
    vekter: Object.assign({}, gammel.vekter, ny.vekter)
  };
}

// ----------------------------------------------------------
// 1. FINNE MATVAREN
// ----------------------------------------------------------

// «Gul løk, finhakket» → ['gul', 'løk']
function navneord(navn) {
  return kjerneNavn(navn).split(' ').filter(function (o) { return o && !BESKRIVELSER.includes(o); });
}

// Gir hver matvare poeng for hvor godt den passer. Høyest vinner.
function poengFor(v, ord, enhet) {
  const tekst = ord.join(' ');
  const siste = ord[ord.length - 1];
  let poeng = 0;

  if (v.hoved === tekst) poeng = 100;                              // «Løk» = løk
  else if (v.sokLiten.includes(tekst)) poeng = 80;                 // søkeord
  else if (v.hoved === siste) poeng = 70;                          // «gul løk» → «Løk, gul»
  else if (v.hoved === tekst.replace(/e?r$/, '') || tekst === v.hoved.replace(/e?r$/, '')) poeng = 90; // flertall
  else if (siste.startsWith(v.hoved) && v.ord.includes(siste.slice(v.hoved.length).replace(/e?r$/, ''))) poeng = 60; // «kyllingfilet» ~ «Kylling, filet»
  else if (v.hoved.endsWith(siste) || v.hoved.startsWith(siste)) poeng = 30;
  else return 0;

  // De andre ordene i navnet bør også finnes («gul», «rød»)
  ord.forEach(function (o) {
    if (o !== siste || poeng < 70) poeng += v.ord.some(function (w) { return w === o || w.startsWith(o.replace(/e$/, '')); }) ? 8 : -6;
  });

  // Rå og vanlige varer foran tilberedte retter
  if (v.deler.includes('rå')) poeng += 6;
  if (v.deler.includes('norsk')) poeng += 1;
  if (v.deler.includes('uspesifisert')) poeng += 3;
  if (/kokt|stekt|grillet|tørket|frityr|hjemmelaget|kjøpt|ferdigrett|røkt|panert/.test(v.navn.toLowerCase())) poeng -= 6;
  if (enhet === 'boks' && v.deler.some(function (d) { return d.includes('hermetisk'); })) poeng += 12;
  if (v.egen) poeng += 20;
  poeng -= v.deler.length;          // kortere navn = mer vanlig vare
  return poeng;
}

// Navn vi prøver, i rekkefølge:
//   «Bucatini (eller spagetti)»      → bucatini, spagetti
//   «fin sammalt hvete eller rug»    → fin sammalt hvete, rug
//   «kjøttdeig av storfe og svin»    → kjøttdeig av storfe og svin, kjøttdeig
//   «laksefileter»                   → laksefileter, laksefilet
function navneForslag(navn) {
  const ut = [];
  function legg(n) {
    n = navneord(n).join(' ');
    if (!n) return;
    [n, n.replace(/er$/, ''), n.replace(/r$/, ''), n.replace(/e$/, '')].forEach(function (x) {
      if (x.length > 1 && !ut.includes(x)) ut.push(x);
    });
  }
  const kjerne = kjerneNavn(navn);
  kjerne.split(/ eller /).forEach(function (del) {
    legg(del);
    if (del.includes(' av ')) legg(del.split(' av ')[0]);
  });
  const parentes = String(navn).match(/\(([^)]*)\)/);
  if (parentes) legg(parentes[1].replace(/^(eller|f\.eks\.?|for eksempel)\s+/i, ''));
  return ut;
}

// Kallenavnet som passer navnet (fra data/egne-varer.json), eller null
function finnKallenavn(navn) {
  const forslag = navneForslag(navn);
  for (const n of forslag) if (kallenavn[n]) return kallenavn[n];
  return null;
}

// Finner beste matvare, eller null
function finnMatvare(navn, enhet) {
  const k = finnKallenavn(navn);
  if (k) {
    const v = matvarer.find(function (m) { return m.navn === k.matvare; });
    if (v) return v;
  }
  for (const n of navneForslag(navn)) {
    const treff = sokMatvarer(n, enhet, 1);
    if (treff.length) return treff[0];
  }
  return null;
}

// De beste treffene for et navn (brukes også i søket når du retter)
function sokMatvarer(navn, enhet, antall) {
  if (!matvarer) return [];
  const ord = navneord(navn);
  if (!ord.length) return [];
  return matvarer
    .map(function (v) { return { v: v, p: poengFor(v, ord, enhet) }; })
    .filter(function (x) { return x.p > 0; })
    .sort(function (a, b) { return b.p - a.p || a.v.navn.localeCompare(b.v.navn, 'nb'); })
    .slice(0, antall)
    .map(function (x) { return x.v; });
}

// Fritt søk når du retter: alle ordene må finnes i navnet
function friSok(tekst, antall) {
  const ord = normaliser(tekst).split(' ').filter(Boolean);
  if (!matvarer || !ord.length) return [];
  return matvarer.filter(function (v) {
    const alt = v.navn.toLowerCase() + ' ' + v.sokLiten.join(' ');
    return ord.every(function (o) { return alt.includes(o); });
  }).sort(function (a, b) {
    // Mine varer (egen) først, så de beste treffene
    return (b.egen ? 1 : 0) - (a.egen ? 1 : 0) ||
      (a.hoved.startsWith(ord[0]) ? 0 : 1) - (b.hoved.startsWith(ord[0]) ? 0 : 1) || a.navn.length - b.navn.length;
  }).slice(0, antall);
}

// Mine varer først i en treffliste. Sorteringen er stabil, så
// rekkefølgen innenfor hver gruppe blir som før.
function egneForst(liste) {
  return liste.slice().sort(function (a, b) { return (b.egen ? 1 : 0) - (a.egen ? 1 : 0); });
}

// ----------------------------------------------------------
// 2. GRAM
// ----------------------------------------------------------
function rensEnhet(enhet) {
  const e = String(enhet || '').toLowerCase().replace(/\.$/, '');
  return ENHET_ALIAS[e] || e;
}

// Gram for én ingrediens, eller null hvis vi ikke vet.
// Svaret sier også hvor vekten kom fra, så vi kan vise det.
function gramFor(ingrediens, matvare, valg) {
  if (typeof ingrediens.mengde !== 'number') return null;
  const mengde = ingrediens.mengde;
  const k = finnKallenavn(ingrediens.navn) || {};
  const enhet = rensEnhet(ingrediens.enhet) || k.enhet || 'stk';
  const egen = valg.vekter[kjerneNavn(ingrediens.navn) + '|' + enhet];
  if (egen) return { gram: mengde * egen, per: egen, kilde: 'din' };
  if (k.vekter && k.vekter[enhet]) return { gram: mengde * k.vekter[enhet], per: k.vekter[enhet], kilde: 'tabell' };

  const fast = { g: 1, kg: 1000, hg: 100, mg: 0.001 }[enhet];
  if (fast) return { gram: mengde * fast, per: fast, kilde: 'fast' };

  const p = matvare ? matvare.porsjoner : {};
  const dl = p.dl || 100; // uten dl-vekt: som vann
  const volum = { ml: 0.01, cl: 0.1, dl: 1, l: 10, krm: 0.01 }[enhet];
  if (volum) return { gram: mengde * volum * dl, per: volum * dl, kilde: p.dl ? 'tabell' : 'anslag' };
  if (enhet === 'ss') return { gram: mengde * (p.ss || dl * 0.15), per: p.ss || dl * 0.15, kilde: p.ss || p.dl ? 'tabell' : 'anslag' };
  if (enhet === 'ts') return { gram: mengde * (p.ts || dl * 0.05), per: p.ts || dl * 0.05, kilde: p.ts || p.dl ? 'tabell' : 'anslag' };

  if (p[enhet]) return { gram: mengde * p[enhet], per: p[enhet], kilde: 'tabell' };
  if (STANDARD_VEKT[enhet]) return { gram: mengde * STANDARD_VEKT[enhet], per: STANDARD_VEKT[enhet], kilde: 'anslag' };
  return null;
}

// ----------------------------------------------------------
// 3. NÆRING
// ----------------------------------------------------------

// Regner ut hele oppskriften. Svaret:
//   { perPorsjon: { kcal, protein, karbo, fiber, fett, (fettyper) }, rader: [...], med, telles, utenFettyper }
// utenBytter (valgfritt): ingrediensnavn der erstatningen du har valgt
// IKKE skal brukes (true = ingen av dem). Brukes når du logger og tar
// bort krysset i «Byttene dine blir med» (matlogg.js).
function regnUtNaering(oppskrift, utenBytter) {
  const valg = hentNaeringValg();
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0 };
  const kjokken = typeof hentKjokken === 'function' ? hentKjokken() : [];
  const rader = oppskrift.ingredienser.map(function (ing) {
    // Har du valgt en erstatning («Bruk denne», kjokken.js)? Da regnes
    // næringen med kjøkkenvaren, og varianten du har valgt for den.
    const hopp = utenBytter === true || (Array.isArray(utenBytter) && utenBytter.includes(normaliser(ing.navn)));
    const erstattet = !hopp && oppskrift.id && typeof valgtErstatning === 'function' ? valgtErstatning(oppskrift.id, ing.navn) : '';
    const brukt = erstattet && harVare(kjokken, erstattet) ? erstattet : '';
    const navn = brukt || ing.navn;
    const kjerne = kjerneNavn(navn);
    const valgt = valg.koblinger[kjerne];
    const rad = { ingrediens: ing, kjerne: kjerne, erstattetMed: brukt, enhet: rensEnhet(ing.enhet) || (finnKallenavn(ing.navn) || {}).enhet || 'stk' };

    if (typeof ing.mengde !== 'number') { rad.status = 'uten-mengde'; return rad; }
    if (valgt === null) { rad.status = 'ikke-med'; return rad; }

    rad.matvare = valgt ? matvareMedId(valgt) : finnMatvare(navn, rad.enhet);
    rad.valgtAvDeg = Boolean(valgt);
    if (!rad.matvare) { rad.status = 'ingen-matvare'; return rad; }

    rad.vekt = gramFor(ing, rad.matvare, valg);
    if (!rad.vekt) { rad.status = 'ingen-vekt'; return rad; }

    rad.status = 'ok';
    const faktor = rad.vekt.gram / 100;
    rad.kcal = rad.matvare.kcal * faktor;
    leggTilNaering(sum, rad.matvare, faktor); // fettypene bare når de er kjent
    return rad;
  });

  const porsjoner = oppskrift.porsjoner || 1;
  const perPorsjon = gangerNaering(sum, 1 / porsjoner);

  const telles = rader.filter(function (r) { return r.status !== 'uten-mengde' && r.status !== 'ikke-med'; });
  const ok = telles.filter(function (r) { return r.status === 'ok'; });
  return {
    perPorsjon: perPorsjon,
    rader: rader,
    med: ok.length,
    telles: telles.length,
    // Ingrediensene med fett, men uten fettyper (til teksten under fordelingen)
    utenFettyper: ok.filter(function (r) { return manglerFettyper(r.matvare); }).map(function (r) { return r.ingrediens.navn; })
  };
}

// ----------------------------------------------------------
// VEKT OG SKIVER
// Hvor mye veier én porsjon ferdig (f.eks. ett brød)? Brukes til å
// logge i gram og i skiver i matloggen.
// ----------------------------------------------------------
const STEKETAP = 0.12;   // bakst mister ca. 10–15 % vann i ovnen
const SKIVE_GRAM = 45;   // en skive hjemmebakt brød (Matvaretabellen)
const GRAM_PER_ENHET = { g: 1, kg: 1000, ml: 1, dl: 100, l: 1000 };

// { gram, anslag } for én porsjon, eller null.
// - vekt_g i oppskriften (du har veid): brukes som den er
// - ellers, for bakst (har porsjonsenhet eller deles_i): summen av
//   ingrediensene minus steketap. Det er et anslag.
function porsjonsvekt(o) {
  if (o.vekt_g) return { gram: o.vekt_g, anslag: false };
  if (!o.porsjonsenhet && !o.deles_i) return null;
  let sum = 0;
  regnUtNaering(o).rader.forEach(function (r) {
    const ing = r.ingrediens;
    if (r.status === 'ok') {
      sum += r.vekt.gram;
    } else if (typeof ing.mengde === 'number' && GRAM_PER_ENHET[rensEnhet(ing.enhet)]) {
      sum += ing.mengde * GRAM_PER_ENHET[rensEnhet(ing.enhet)]; // f.eks. vann i dl
    }
  });
  if (sum <= 0) return null;
  return { gram: sum / (o.porsjoner || 1) * (1 - STEKETAP), anslag: true };
}

// Skivene i én porsjon: { navn, antall, gram, anslag }, eller null.
// - med deles_i: som du har skrevet (gram = vekten delt på antallet)
// - uten deles_i, men med porsjonsenhet og vekt: skiver à 45 g
function skiveInfo(o) {
  const v = porsjonsvekt(o);
  if (o.deles_i) {
    return { navn: o.deles_i.navn, antall: o.deles_i.antall, gram: v ? v.gram / o.deles_i.antall : null, anslag: false };
  }
  if (o.porsjonsenhet && v) {
    return { navn: 'skive', antall: Math.max(2, Math.round(v.gram / SKIVE_GRAM)), gram: SKIVE_GRAM, anslag: true };
  }
  return null;
}

// Hvor stor del av én porsjon er 1 skive?
function skiveAndel(sk, v) {
  return sk.gram && v ? sk.gram / v.gram : 1 / sk.antall;
}

// ----------------------------------------------------------
// «MYE PROTEIN» OG «MYE FIBER»
// Samme grenser som reglene for ernæringspåstander (EU, gjelder i Norge):
//   Mye protein: minst 20 % av kaloriene kommer fra protein (1 g = 4 kcal)
//   Mye fiber:   minst 3 g fiber per 100 kcal
// Grensene er i forhold til kaloriene, så porsjonsstørrelsen spiller ingen rolle.
// ----------------------------------------------------------
const NAERING_MERKER = ['Mye protein', 'Mye fiber'];
let merkeHuske = new Map(); // oppskrift → merker, så lista ikke regner hver gang

function naeringMerker(oppskrift) {
  if (!matvarer) return [];
  if (merkeHuske.has(oppskrift)) return merkeHuske.get(oppskrift);
  const r = regnUtNaering(oppskrift);
  const n = r.perPorsjon;
  const merker = [];
  if (r.med > 0 && n.kcal > 0) {
    if (n.protein * 4 / n.kcal >= 0.20) merker.push('Mye protein');
    if (n.fiber / n.kcal * 100 >= 3) merker.push('Mye fiber');
  }
  merkeHuske.set(oppskrift, merker);
  return merker;
}

// 12,3 → «12», 0,46 → «0,5»
function rundAv(tall) {
  return tall >= 10 ? String(Math.round(tall)) : String(Math.round(tall * 10) / 10).replace('.', ',');
}

// ----------------------------------------------------------
// KORTET PÅ OPPSKRIFTEN
// ----------------------------------------------------------
const PIL_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// Fem tall: kcal (bred rute øverst), protein, karbohydrater, fiber og fett.
// valg (valgfritt):
//   kcalTekst: teksten etter kcal («kcal i dag»)
//   fett: { id, mangler: [navn], antall, hva: 'føringer', utenFett: antall }
//     Da er Fett-ruten en knapp som folder ut «Fett fordelt på typer».
function naeringTallHtml(n, valg) {
  valg = valg || {};
  const fett = kjentTall(n.fett) ? rundAv(n.fett) + ' g' : '–';
  const apen = valg.fett && localStorage.getItem('fettApen') === 'ja';
  const fettRute = valg.fett
    ? `<button type="button" class="fett-knapp" data-fett aria-expanded="${apen}" aria-controls="${valg.fett.id}">
        <strong>${fett}${PIL_NED_IKON}</strong><span>Fett</span></button>`
    : `<div><strong>${fett}</strong><span>Fett</span></div>`;
  return `
    <div class="naering-tall">
      <div class="naering-kcal"><strong>${rundAv(n.kcal)}</strong><span>${valg.kcalTekst || 'kcal'}</span></div>
      <div><strong>${rundAv(n.protein)} g</strong><span>Protein</span></div>
      <div><strong>${rundAv(n.karbo)} g</strong><span>Karbo&shy;hydrater</span></div>
      <div><strong>${rundAv(n.fiber)} g</strong><span>Fiber</span></div>
      ${fettRute}
    </div>
    ${valg.fett ? fettDetaljHtml(n, valg.fett, apen) : ''}`;
}

const PIL_NED_IKON = '<svg class="fett-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// 19.43 → «19,4», ukjent → «–»
function fettGram(x) {
  return kjentTall(x) ? (Math.round(x * 10) / 10).toFixed(1).replace('.', ',') + ' g' : '–';
}

// «Fett fordelt på typer»: tall og en tynn stolpe for hver type, omega-3
// og omega-6 innrykket under flerumettet, og «Ukjent fordeling».
function fettDetaljHtml(n, info, apen) {
  const f = fettFordeling(n);
  function rad(t, under) {
    const andel = f.fett > 0 && kjentTall(f[t]) ? Math.min(100, f[t] / f.fett * 100) : 0;
    return `<li class="fett-rad${under ? ' fett-under' : ''}">
        <span>${FETT_NAVN[t]}</span><strong>${fettGram(f[t])}</strong>
        ${under ? '' : `<span class="fett-stolpe fett-${t}" aria-hidden="true"><span style="width:${andel.toFixed(1)}%"></span></span>`}
      </li>`;
  }
  const visUkjent = f.ukjent !== null && f.ukjent > 0.5;
  const ukjentRad = visUkjent ? `<li class="fett-rad fett-ukjent-rad">
      <span>Ukjent fordeling</span><strong>${fettGram(f.ukjent)}</strong>
      <span class="fett-stolpe fett-ukjent" aria-hidden="true"><span style="width:${Math.min(100, f.ukjent / f.fett * 100).toFixed(1)}%"></span></span>
    </li>` : '';

  // Teksten under: hvor mange som mangler fettyper, med ett eksempel
  const tekst = [];
  const m = info.mangler || [];
  if (m.length) {
    tekst.push(m.length + ' av ' + info.antall + ' ' + (info.hva || 'føringer') + ' mangler fettyper (f.eks. «' + trygg(m[0].navn || m[0]) + '»' +
      (m[0].tillegg ? ', ' + trygg(m[0].tillegg) : '') + ').' +
      (visUkjent ? ' De ' + fettGram(f.ukjent) + ' står som ukjent fordeling.' : ''));
  } else if (visUkjent) {
    tekst.push('Typene blir aldri helt det samme som totalt fett, så litt ukjent fordeling er normalt.');
  }
  if (info.utenFett) {
    tekst.push(info.utenFett + ' ' + (info.utenFett === 1 ? 'eldre føring mangler' : 'eldre føringer mangler') + ' fett og er ikke regnet med.');
  }
  return `
    <div class="fett-detalj" id="${info.id}"${apen ? '' : ' hidden'}>
      <h4 class="fett-tittel">Fett fordelt på typer</h4>
      <ul class="fett-liste">
        ${rad('mettet')}${rad('enumettet')}${rad('flerumettet')}${rad('omega3', true)}${rad('omega6', true)}${rad('trans')}${ukjentRad}
      </ul>
      ${tekst.length ? '<p class="dempet liten fett-tekst">' + tekst.join(' ') + '</p>' : ''}
    </div>`;
}

// Trykk på Fett-ruten: folder ut eller lukker, og husker valget
document.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-fett]');
  if (!knapp) return;
  const apen = knapp.getAttribute('aria-expanded') !== 'true';
  localStorage.setItem('fettApen', apen ? 'ja' : 'nei');
  knapp.setAttribute('aria-expanded', apen);
  const detalj = document.getElementById(knapp.getAttribute('aria-controls'));
  if (detalj) detalj.hidden = !apen;
});

// «1 brød veier ca. 1050 g …» og «1 skive (ca. 45 g): 120 kcal …»
function vektLinjer(o, r) {
  const v = porsjonsvekt(o);
  const sk = skiveInfo(o);
  let html = '';
  if (v && o.porsjonsenhet) {
    html += '<p class="dempet liten naering-del">1 ' + trygg(o.porsjonsenhet) + ' veier ' +
      (v.anslag ? 'ca. ' : '') + Math.round(v.gram) + ' g' +
      (v.anslag ? ' (anslått: ingrediensene minus 12 % steketap)' : '') +
      (sk && sk.anslag ? '. Det blir ca. ' + sk.antall + ' skiver à ' + SKIVE_GRAM + ' g.' : '') + '</p>';
  }
  if (sk) {
    const del = skiveAndel(sk, v);
    html += '<p class="dempet liten naering-del">1 ' + trygg(sk.navn) + (sk.gram ? ' (ca. ' + Math.round(sk.gram) + ' g)' : '') + ': ' +
      Math.round(r.perPorsjon.kcal * del) + ' kcal · ' + rundAv(r.perPorsjon.protein * del) + ' g protein · ' +
      rundAv(r.perPorsjon.fiber * del) + ' g fiber</p>';
  }
  return html;
}

function visNaeringKort(oppskrift) {
  const kort = document.getElementById('naering-kort');
  if (!kort || !oppskrift) return;
  kort.innerHTML = '<p class="naering-kort dempet">Regner ut næringsinnhold …</p>';
  hentMatvarer().then(function () {
    // Har du byttet oppskrift mens vi ventet? Da er kortet borte.
    if (!kort.isConnected || tilstand.valgt !== oppskrift) return;
    const r = regnUtNaering(oppskrift);
    if (r.telles === 0) { kort.innerHTML = ''; return; }
    kort.innerHTML = `
      <section class="naering-kort">
        <div class="naering-topp">
          <h4>Næring per ${trygg(oppskrift.porsjonsenhet || 'porsjon')}</h4>
          <span class="dempet liten">ca.</span>
        </div>
        ${naeringMerker(oppskrift).length ? '<p class="naering-merker">' + naeringMerker(oppskrift).map(function (m) { return '<span class="naering-merke">' + m + '</span>'; }).join(' ') + '</p>' : ''}
        ${naeringTallHtml(r.perPorsjon, { fett: { id: 'oppskrift-fett', mangler: r.utenFettyper, antall: r.med, hva: 'ingredienser' } })}
        ${vektLinjer(oppskrift, r)}
        <a class="naering-lenke" href="#naering/${encodeURIComponent(oppskrift.id)}">
          <span>${r.med === r.telles ? 'Regnet ut fra alle ingrediensene' : 'Regnet ut fra ' + r.med + ' av ' + r.telles + ' ingredienser'}</span>
          ${PIL_IKON}
        </a>
      </section>`;
  }).catch(function () {
    kort.innerHTML = '<p class="naering-kort dempet">Fikk ikke lastet næringstabellen. Sjekk nettet og åpne oppskriften igjen.</p>';
  });
}

// ----------------------------------------------------------
// SIDEN «NÆRINGSINNHOLD» (#naering/<id>)
// Viser hver ingrediens: hvilken matvare, hvor mange gram og kcal.
// Her kan du bytte matvare, rette vekten eller ta en ingrediens ut.
// ----------------------------------------------------------
const naeringSide = document.getElementById('side-naering');
let naeringOppskrift = null;
let naeringApen = null;    // nummeret på ingrediensen du retter, eller null

function visNaeringSide(id) {
  naeringOppskrift = tilstand.oppskrifter.find(function (o) { return o.id === id; }) || null;
  naeringApen = null;
  if (!naeringOppskrift) {
    naeringSide.innerHTML = '<a href="#oppskrifter" class="tilbake-lenke">' + TILBAKE_PIL + 'Oppskrifter</a><p class="dempet">Fant ikke oppskriften.</p>';
    return;
  }
  naeringSide.innerHTML = '<p class="dempet">Laster …</p>';
  hentMatvarer().then(tegnNaeringSide).catch(function () {
    naeringSide.innerHTML = '<a href="#oppskrift/' + encodeURIComponent(id) + '" class="tilbake-lenke">' + TILBAKE_PIL + trygg(naeringOppskrift.tittel) + '</a>' +
      '<p class="melding feil">Fikk ikke lastet næringstabellen. Sjekk nettet og prøv igjen.</p>';
  });
}

const TILBAKE_PIL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';

// Teksten under en ingrediens: hvilken matvare, og hva som mangler
function radTekst(rad) {
  switch (rad.status) {
    case 'uten-mengde': return 'Ingen mengde, ikke med';
    case 'ikke-med': return 'Du har valgt å ikke regne den med';
    case 'ingen-matvare': return 'Fant ingen matvare. Trykk «Endre» og søk.';
    case 'ingen-vekt': return trygg(rad.matvare.navn) + ' · <span class="naering-advarsel">vet ikke vekten av 1 ' + trygg(rad.enhet) + '</span>';
    default: return (rad.erstattetMed ? 'Bruker ' + trygg(rad.erstattetMed) + ': ' : '') + trygg(rad.matvare.navn) + (rad.valgtAvDeg ? ' <span class="naering-merke">valgt av deg</span>' : '');
  }
}

function tegnNaeringSide() {
  const o = naeringOppskrift;
  const r = regnUtNaering(o);
  const hele = {};
  Object.keys(r.perPorsjon).forEach(function (n) { hele[n] = r.perPorsjon[n] * o.porsjoner; });

  naeringSide.innerHTML = `
    <a href="#oppskrift/${encodeURIComponent(o.id)}" class="tilbake-lenke">${TILBAKE_PIL}${trygg(o.tittel)}</a>
    <h1>Næringsinnhold</h1>
    <p class="dempet">Per porsjon, når oppskriften gir ${o.porsjoner} porsjoner. Hele oppskriften er ca. ${rundAv(hele.kcal)} kcal.</p>
    ${naeringTallHtml(r.perPorsjon)}
    <h2 class="naering-undertittel">Slik er det regnet ut</h2>
    <p class="dempet liten">Trykk «Endre» hvis appen har valgt feil vare eller vekt. Det du retter, gjelder alle oppskrifter med samme ingrediens.</p>
    <ul class="naering-rader">
      ${r.rader.map(function (rad, nr) {
        const ing = rad.ingrediens;
        const mengde = regnOmMengde(ing, o.porsjoner, o.porsjoner); // oppskrifter.js
        const tall = rad.status === 'ok'
          ? `<span class="naering-gram">${rundAv(rad.vekt.gram)} g${rad.vekt.kilde === 'anslag' ? '*' : ''}</span><span class="naering-kcal-rad">${rundAv(rad.kcal)} kcal</span>`
          : '';
        return `
          <li class="naering-rad${rad.status === 'ok' ? '' : ' ikke-ok'}" data-nr="${nr}">
            <div class="naering-rad-topp">
              <div class="naering-rad-navn">
                <strong class="ingrediensnavn">${trygg(ing.navn)}</strong>
                <span class="dempet">${trygg(mengde)}</span>
              </div>
              <div class="naering-rad-tall">${tall}</div>
            </div>
            <div class="naering-rad-bunn">
              <span class="naering-matvare">${radTekst(rad)}</span>
              ${rad.status === 'uten-mengde' ? '' : `<button type="button" class="tekstknapp" data-handling="endre" aria-expanded="${naeringApen === nr}">Endre</button>`}
            </div>
            ${naeringApen === nr ? endrePanel(rad) : ''}
          </li>`;
      }).join('')}
    </ul>
    <p class="dempet liten naering-kilde">* = anslått vekt. Tallene er anslag fra Matvaretabellen (Mattilsynet)${matvareHentet ? ', hentet ' + trygg(formaterDato(matvareHentet)) : ''}.</p>
    <button type="button" class="knapp sekundaer naering-oppdater" data-handling="oppdater-tabell">Oppdater tabellen</button>
    <p class="dempet liten" id="naering-oppdater-melding" aria-live="polite"></p>`;

  const sok = naeringSide.querySelector('.naering-sok input');
  if (sok) sok.focus({ preventScroll: true });
}

// Panelet der du retter én ingrediens
function endrePanel(rad) {
  const vektKanRettes = rad.matvare && !['g', 'kg', 'hg', 'mg'].includes(rad.enhet);
  const per = rad.vekt ? rad.vekt.per : '';
  return `
    <div class="naering-panel">
      <label class="naering-sok">
        <span>Søk i Matvaretabellen</span>
        <input type="search" value="${trygg(navneord(rad.ingrediens.navn).join(' '))}" autocomplete="off" enterkeyhint="search">
      </label>
      <ul class="naering-treff">${treffHtml(rad, navneord(rad.ingrediens.navn).join(' '))}</ul>
      ${vektKanRettes ? `
      <form class="naering-vekt">
        <label>
          <span>Gram per ${trygg(rad.enhet)}</span>
          <input type="number" inputmode="decimal" min="0" step="any" value="${per ? Math.round(per * 10) / 10 : ''}" placeholder="f.eks. 150">
        </label>
        <button type="submit" class="knapp sekundaer">Lagre vekt</button>
      </form>` : ''}
      <div class="naering-panel-knapper">
        ${rad.status === 'ikke-med' || rad.valgtAvDeg ? '<button type="button" class="knapp sekundaer" data-handling="auto">Bruk appens forslag</button>' : ''}
        ${rad.status === 'ikke-med' ? '' : '<button type="button" class="knapp sekundaer" data-handling="ikke-med">Ikke regn med</button>'}
      </div>
    </div>`;
}

function treffHtml(rad, tekst) {
  // Den valgte matvaren først, så appens forslag for ordene og fritt søk
  const ord = tekst.trim() || rad.kjerne;
  // Mine varer kommer først blant forslagene (egneForst)
  const forslag = [];
  [sokMatvarer(ord, rad.enhet, 16), friSok(ord, 16)].forEach(function (del) {
    del.forEach(function (v) { if (v && !forslag.includes(v)) forslag.push(v); });
  });
  const liste = rad.matvare ? [rad.matvare] : [];
  egneForst(forslag).forEach(function (v) { if (!liste.includes(v) && liste.length < 8) liste.push(v); });
  if (!liste.length) return '<li class="dempet">Ingen treff. Prøv et kortere ord.</li>';
  return liste.map(function (v) {
    const valgt = rad.matvare && rad.matvare.id === v.id;
    return `<li><button type="button" class="naering-treff-knapp${valgt ? ' valgt' : ''}" data-handling="velg" data-id="${trygg(v.id)}">
      <span>${trygg(v.navn)}</span><span class="dempet">${v.egen ? 'Min vare · ' : ''}${rundAv(v.kcal)} kcal/100 g</span></button></li>`;
  }).join('');
}

// Lagrer et valg for ingrediensen og tegner siden på nytt
function lagreKobling(rad, id) {
  const valg = hentNaeringValg();
  if (id === undefined) delete valg.koblinger[rad.kjerne];
  else valg.koblinger[rad.kjerne] = id;
  lagreNaeringValg(valg);
  naeringApen = null;
  tegnNaeringSide();
}

function radNr(element) {
  const li = element.closest('.naering-rad');
  return li ? Number(li.dataset.nr) : null;
}

naeringSide.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp || !naeringOppskrift) return;
  const nr = radNr(knapp);
  const rad = regnUtNaering(naeringOppskrift).rader[nr];

  if (knapp.dataset.handling === 'oppdater-tabell') {
    const melding = document.getElementById('naering-oppdater-melding');
    knapp.disabled = true;
    melding.textContent = 'Henter Matvaretabellen (ca. 1 MB) …';
    oppdaterMatvaretabell().then(function (antall) {
      return hentMatvarer().then(function () {
        tegnNaeringSide();
        document.getElementById('naering-oppdater-melding').textContent = 'Oppdatert: ' + antall + ' matvarer.';
      });
    }).catch(function () {
      knapp.disabled = false;
      melding.textContent = 'Fikk ikke hentet tabellen. Sjekk nettet og prøv igjen.';
    });
    return;
  }
  if (knapp.dataset.handling === 'endre') {
    naeringApen = naeringApen === nr ? null : nr;
    tegnNaeringSide();
  }
  if (knapp.dataset.handling === 'velg') lagreKobling(rad, knapp.dataset.id);
  if (knapp.dataset.handling === 'ikke-med') lagreKobling(rad, null);
  if (knapp.dataset.handling === 'auto') lagreKobling(rad, undefined);
});

// Søket oppdateres mens du skriver
naeringSide.addEventListener('input', function (event) {
  if (!event.target.closest('.naering-sok')) return;
  const nr = radNr(event.target);
  const rad = regnUtNaering(naeringOppskrift).rader[nr];
  event.target.closest('.naering-panel').querySelector('.naering-treff').innerHTML = treffHtml(rad, event.target.value);
});

// «Lagre vekt»: gram per enhet for denne ingrediensen
naeringSide.addEventListener('submit', function (event) {
  event.preventDefault();
  const nr = radNr(event.target);
  const rad = regnUtNaering(naeringOppskrift).rader[nr];
  const gram = Number(String(event.target.querySelector('input').value).replace(',', '.'));
  const valg = hentNaeringValg();
  const nokkel = rad.kjerne + '|' + rad.enhet;
  if (gram > 0) valg.vekter[nokkel] = gram;
  else delete valg.vekter[nokkel];
  lagreNaeringValg(valg);
  naeringApen = null;
  tegnNaeringSide();
});
