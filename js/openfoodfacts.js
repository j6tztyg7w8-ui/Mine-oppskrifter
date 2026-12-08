// ==========================================================
// openfoodfacts.js – slå opp varer med strekkode
// ==========================================================
// Open Food Facts er en åpen og gratis database over matvarer fra
// hele verden. Appen spør den med strekkoden (tallene under
// strekene på pakken) og får tilbake navn og næring per 100 g.
//
// Slik virker det i matloggen:
//   1. Du trykker «+ Strekkode», og skriver eller skanner koden.
//   2. Appen ser først i «Mine varer» (det du har lagret før),
//      og spør Open Food Facts bare hvis varen er ny.
//   3. Du sjekker tallene mot pakken og trykker «Lagre i Mine varer».
//   4. Varen er nå med i søket og i næringsutregningen for
//      oppskriftene, akkurat som varene fra Matvaretabellen.
//
// Mine varer lagres i localStorage (nøkkelen 'mineVarer') og blir
// med i oppskrifter.json når du lagrer i iCloud (annet.js).

'use strict';

const MINE_VARER_NOKKEL = 'mineVarer';

// Adressen vi spør. «fields» ber om bare det vi trenger, så svaret
// blir lite (raskere på mobilnett).
const OFF_ADRESSE = 'https://world.openfoodfacts.org/api/v2/product/';
const OFF_FELT = 'product_name,product_name_nb,product_name_no,brands,product_quantity,serving_quantity,nutriments';

// Kameraskanneren er et ferdig bibliotek (html5-qrcode). Det lastes
// først når du trykker «Skann med kamera», så appen ikke blir tregere.
// Versjonsnummeret står fast, så en ny versjon ikke kan ødelegge noe.
const SKANNER_SKRIPT = 'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js';

// Næringstallene vi lagrer per 100 g (samme navn som i matvarer.json)
const VARE_TALL = ['kcal', 'protein', 'karbo', 'fiber', 'fett'];
// Fettypene (FETTYPER i naering.js) heter slik hos Open Food Facts
const FETT_OFF = { mettet: 'saturated-fat_100g', enumettet: 'monounsaturated-fat_100g', flerumettet: 'polyunsaturated-fat_100g',
  trans: 'trans-fat_100g', omega3: 'omega-3-fat_100g', omega6: 'omega-6-fat_100g' };

// ----------------------------------------------------------
// MINE VARER (lagret på denne enheten)
// ----------------------------------------------------------
function hentMineVarer() {
  return lesLagret(MINE_VARER_NOKKEL, [], validerMineVarer); // oppskrifter.js
}

// Bare varer med navn og kcal, og bare feltene vi kjenner.
// Brukes både for det som er lagret og for det som kommer fra fila.
function validerMineVarer(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (v) {
    return v && typeof v.id === 'string' && typeof v.navn === 'string' && v.navn.trim() &&
      typeof v.kcal === 'number' && isFinite(v.kcal);
  }).map(function (v) {
    const ut = { id: v.id, navn: v.navn.trim(), sok: Array.isArray(v.sok) ? v.sok.filter(function (s) { return typeof s === 'string'; }) : [] };
    VARE_TALL.forEach(function (t) { ut[t] = typeof v[t] === 'number' && isFinite(v[t]) ? v[t] : 0; });
    // Fettypene er valgfrie: bare de som finnes (mangler = ukjent)
    FETTYPER.forEach(function (t) { if (kjentTall(v[t]) && v[t] >= 0) ut[t] = v[t]; }); // naering.js
    // porsjoner: { 'porsjon': 30, 'pakke': 400 } = gram per enhet
    ut.porsjoner = {};
    Object.keys(v.porsjoner || {}).forEach(function (e) {
      if (typeof v.porsjoner[e] === 'number' && v.porsjoner[e] > 0) ut.porsjoner[e] = v.porsjoner[e];
    });
    if (typeof v.strekkode === 'string') ut.strekkode = v.strekkode;
    ut.kilde = typeof v.kilde === 'string' ? v.kilde : 'Egen';
    // Når varen sist ble lagret (versjon 22). Brukes når iCloud-fila
    // hentes: den nyeste vinner. Eldre varer har det ikke.
    if (typeof v.endret === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v.endret)) ut.endret = v.endret;
    return ut;
  });
}

// Lagrer (eller erstatter) én vare, og oppdaterer søket med en gang
function lagreMinVare(vare) {
  vare.endret = new Date().toISOString();
  glemSlettetVare(vare.id); // lagret på nytt: ikke slettet lenger
  const liste = hentMineVarer().filter(function (v) { return v.id !== vare.id; });
  liste.unshift(vare);
  localStorage.setItem(MINE_VARER_NOKKEL, JSON.stringify(liste));
  merkUlagret(); // annet.js: prikken «ikke lagret i iCloud»

  // Er Matvaretabellen allerede lastet (naering.js), legger vi varen
  // rett inn i lista der, så søket finner den uten omstart.
  if (matvarer) {
    matvarer = matvarer.filter(function (v) { return v.id !== vare.id; });
    const kopi = Object.assign({ egen: true }, vare);
    forberedMatvare(kopi); // naering.js: gjør klar for søk
    matvarer.unshift(kopi);
    merkeHuske = new Map(); // naering.js: oppskriftene regnes ut på nytt
  }
}

// SLETTEDE VARER (versjon 22)
// Når du sletter en vare, husker appen id-en og når den ble slettet:
//   { 'egen-123': '2026-12-08T10:00:00.000Z' }
// Lista blir med i iCloud-fila, så en slettet vare ikke kommer tilbake
// når du henter fila igjen (verken her eller på iPaden).
// Slettinger eldre enn et halvt år glemmes.
const SLETTEDE_VARER_NOKKEL = 'mineVarerSlettet';
const SLETTET_GLEMMES_MS = 183 * 24 * 60 * 60 * 1000;

function validerSlettedeVarer(x) {
  const ut = {};
  if (!x || typeof x !== 'object' || Array.isArray(x)) return ut;
  const grense = Date.now() - SLETTET_GLEMMES_MS;
  Object.keys(x).forEach(function (id) {
    const t = Date.parse(x[id]);
    if (typeof x[id] === 'string' && t > grense) ut[id] = x[id];
  });
  return ut;
}

function hentSlettedeVarer() {
  return lesLagret(SLETTEDE_VARER_NOKKEL, {}, validerSlettedeVarer);
}

function glemSlettetVare(id) {
  const s = hentSlettedeVarer();
  if (!s[id]) return;
  delete s[id];
  localStorage.setItem(SLETTEDE_VARER_NOKKEL, JSON.stringify(s));
}

// Fjerner én vare (Mine varer › Slett, mine-varer.js)
function fjernMinVare(id) {
  const liste = hentMineVarer().filter(function (v) { return v.id !== id; });
  localStorage.setItem(MINE_VARER_NOKKEL, JSON.stringify(liste));
  const s = hentSlettedeVarer();
  s[id] = new Date().toISOString();
  localStorage.setItem(SLETTEDE_VARER_NOKKEL, JSON.stringify(s));
  merkUlagret(); // annet.js
  if (matvarer) {
    matvarer = matvarer.filter(function (v) { return v.id !== id; });
    merkeHuske = new Map(); // naering.js: oppskriftene regnes ut på nytt
  }
}

// Slår sammen varer fra iCloud-fila med dem du har her (versjon 22):
//   - varer bare i fila legges til
//   - har begge samme vare, vinner den som er endret sist
//     (har ingen av dem dato, eller er datoene like, vinner den her)
//   - en vare som er slettet (her eller i fila) etter at den sist ble
//     endret, blir borte
// Svaret er { nye, oppdatert, slettet } (antall).
function slaaSammenMineVarer(fraFila, slettedeIFila) {
  const her = hentMineVarer();
  const fila = validerMineVarer(fraFila);

  // Slettingene fra begge steder (den nyeste datoen for hver id)
  const slettet = hentSlettedeVarer();
  const fraSlettet = validerSlettedeVarer(slettedeIFila);
  Object.keys(fraSlettet).forEach(function (id) {
    if (!slettet[id] || fraSlettet[id] > slettet[id]) slettet[id] = fraSlettet[id];
  });

  const svar = { nye: 0, oppdatert: 0, slettet: 0 };
  const ut = her.slice();
  fila.forEach(function (v) {
    const i = ut.findIndex(function (h) { return h.id === v.id; });
    if (i < 0) { ut.push(v); svar.nye++; }
    else if ((v.endret || '') > (ut[i].endret || '')) { ut[i] = v; svar.oppdatert++; }
  });
  const resten = ut.filter(function (v) {
    const borte = slettet[v.id] && slettet[v.id] > (v.endret || '');
    if (borte && her.some(function (h) { return h.id === v.id; })) svar.slettet++;
    if (borte && !her.some(function (h) { return h.id === v.id; })) svar.nye--; // kom fra fila, men er slettet
    return !borte;
  });

  localStorage.setItem(MINE_VARER_NOKKEL, JSON.stringify(resten));
  localStorage.setItem(SLETTEDE_VARER_NOKKEL, JSON.stringify(slettet));
  matvareLofte = null; // naering.js: last lista på nytt neste gang
  matvarer = null;
  merkeHuske = new Map();
  return svar;
}

// ----------------------------------------------------------
// OPPSLAG I OPEN FOOD FACTS
// ----------------------------------------------------------

// Tar bort alt som ikke er siffer: «7038 0100 69307» → «7038010069307»
function renStrekkode(kode) {
  return String(kode || '').replace(/\D/g, '');
}

// Svaret er en vare (i samme form som Mine varer), eller null hvis
// Open Food Facts ikke kjenner strekkoden.
async function sokOpenFoodFacts(kode) {
  const svar = await fetch(OFF_ADRESSE + kode + '.json?fields=' + OFF_FELT);
  if (svar.status === 404) return null; // ukjent strekkode
  if (!svar.ok) throw new Error('Open Food Facts svarte med feil ' + svar.status + '.');
  const data = await svar.json();
  if (data.status !== 1 || !data.product) return null;
  return offTilVare(kode, data.product);
}

// Gjør om svaret fra Open Food Facts til vår form
function offTilVare(kode, p) {
  const n = p.nutriments || {};
  // Tall kan komme som tekst («12.5»). Tomt blir null, ikke 0,
  // så du ser hvilke felt som mangler.
  function tall(x) {
    const t = typeof x === 'string' ? lesTall(x) : x;
    return typeof t === 'number' && isFinite(t) ? t : null;
  }
  // Energi: helst kcal. Finnes bare kJ, regner vi om (1 kcal = 4,184 kJ).
  let kcal = tall(n['energy-kcal_100g']);
  if (kcal === null && tall(n['energy_100g']) !== null) kcal = tall(n['energy_100g']) / 4.184;

  const merke = String(p.brands || '').split(',')[0].trim();
  let navn = String(p.product_name_nb || p.product_name_no || p.product_name || '').trim();
  // «Skyr naturell» + merket «Tine» → «Skyr naturell, Tine»
  if (merke && !navn.toLowerCase().includes(merke.toLowerCase())) navn = navn ? navn + ', ' + merke : merke;

  const porsjoner = {};
  if (tall(p.serving_quantity) > 0) porsjoner.porsjon = Math.round(tall(p.serving_quantity));
  if (tall(p.product_quantity) > 0) porsjoner.pakke = Math.round(tall(p.product_quantity));

  const vare = {
    id: 'egen-' + kode, navn: navn, sok: merke ? [merke.toLowerCase()] : [],
    kcal: kcal === null ? null : Math.round(kcal),
    protein: tall(n.proteins_100g), karbo: tall(n.carbohydrates_100g),
    fiber: tall(n.fiber_100g), fett: tall(n.fat_100g),
    porsjoner: porsjoner, strekkode: kode, kilde: 'Open Food Facts'
  };
  // Fettypene: bare de Open Food Facts har (mangler = tomt felt)
  FETTYPER.forEach(function (t) { vare[t] = tall(n[FETT_OFF[t]]); });
  return vare;
}

// En tom vare, når Open Food Facts ikke har den. Du fyller inn selv.
function tomVare(kode) {
  return { id: 'egen-' + (kode || Date.now()), navn: '', sok: [], kcal: null, protein: null, karbo: null, fiber: null, fett: null,
    porsjoner: {}, strekkode: kode || undefined, kilde: 'Egen' };
}

// ----------------------------------------------------------
// SKJEMAET (i matloggen, i Kjøkkenet mitt og i «Lag et måltid»)
// strekkodeOkt holder på det du gjør nå:
//   { boks: <form> skjemaet tegnes i, kode, vare, status,
//     kobling: kjøkkenvaren varen kobles til ('' = ingen),
//     utenKode: true for «Skriv inn» (ingen strekkode),
//     tittel: overskriften i skjemaet (f.eks. «Endre Skyr», mine-varer.js),
//     lagreTekst: teksten på lagre-knappen,
//     bunnHtml: noe som vises under knappene (f.eks. «Bare logg én gang»),
//     ferdig: function (vare) kalles når varen er lagret }
// ----------------------------------------------------------
let strekkodeOkt = null;

function startStrekkode(boks, valg) {
  stoppKamera();
  strekkodeOkt = Object.assign({ boks: boks, kode: '', vare: null, status: '', kobling: null, utenKode: false }, valg);
  if (strekkodeOkt.utenKode && !strekkodeOkt.vare) strekkodeOkt.vare = tomVare('');
  visStrekkodeSkjema();
}

function avsluttStrekkode() {
  stoppKamera();
  strekkodeOkt = null;
}

function visStrekkodeSkjema() {
  const s = strekkodeOkt;
  if (!s) return;
  // Hvilken kjøkkenvare? Står den ikke fast, foreslår vi ut fra navnet
  if (s.vare && s.kobling === null) s.kobling = kjokkenvareFor(s.vare) || forslagKjokkenvare(s.vare.navn) || '';
  s.boks.hidden = false;
  s.boks.innerHTML = `
    <p class="logg-valgt"><strong>${trygg(s.tittel || (s.utenKode ? 'Skriv inn en vare' : 'Vare med strekkode'))}</strong></p>
    ${s.utenKode ? '' : `
    <div class="off-rad">
      <label class="logg-bred"><span>Strekkode</span>
        <input name="kode" type="text" inputmode="numeric" pattern="[0-9 ]*" autocomplete="off" value="${trygg(s.kode || '')}" placeholder="Tallene under strekkoden">
      </label>
      <button type="button" class="knapp" data-off="sok">Søk</button>
    </div>
    <button type="button" class="knapp sekundaer off-kamera-knapp" data-off="kamera">Skann med kamera</button>
    <div id="off-kamera" class="off-kamera" hidden></div>`}
    <p class="dempet liten" id="off-status" role="status">${trygg(s.status || '')}</p>
    ${s.vare ? vareFelt(s.vare) + koblingHtml(s) : ''}
    <div class="logg-skjema-knapper">
      ${s.vare ? `<button type="submit" class="knapp">${trygg(s.lagreTekst || 'Lagre i Mine varer')}</button>` : ''}
      <button type="button" class="knapp sekundaer" data-handling="avbryt" data-off="avbryt">Avbryt</button>
    </div>
    ${s.bunnHtml || ''}`;
  // Markøren i det første feltet du må fylle inn
  const forst = !s.vare ? s.boks.querySelector('[name=kode]') : (!s.vare.navn ? s.boks.querySelector('[name=navn]') : null);
  if (forst) forst.focus();
}

// «Koble til vare i kjøkkenet»: knapper for kjøkkenvarene (de som
// passer med navnet først) og «Ingen». Den du velger, får varen som
// variant (se Kjøkkenet mitt).
function koblingHtml(s) {
  const kjokken = hentKjokken(); // kjokken.js
  const navn = s.vare.navn || '';
  const passer = kjokken.filter(function (k) { return navnPasser(k.navn, navn); });
  const resten = kjokken.filter(function (k) { return !passer.includes(k); })
    .sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });
  const varer = passer.concat(resten);
  // «+ Legg i kjøkkenet» åpner en liten rad med navn, sted og «Legg til».
  // Raden ligger i skjemaet hele tiden (skjult), så det du har skrevet
  // i de andre feltene blir stående når du åpner den.
  const apen = Boolean(s.nyKjokken);
  return `
    <div class="kobling">
      <span class="kobling-tittel" id="kobling-tittel">Koble til vare i kjøkkenet</span>
      <div class="vare-brikker" role="group" aria-labelledby="kobling-tittel">
        <button type="button" class="vare-brikke ny-kjokken-brikke" data-off="ny-kjokken" aria-expanded="${apen}" aria-controls="ny-kjokken-rad">+ Legg i kjøkkenet</button>
        ${varer.map(function (k) {
          const kjerne = kjerneNavn(k.navn);
          return `<button type="button" class="vare-brikke brikke-kutt" data-off="koble" data-kjerne="${trygg(kjerne)}" aria-pressed="${s.kobling === kjerne}"${brikkeAttr(k.navn)}>${brikkeInnhold(k.navn)}</button>`; // app.js
        }).join('')}
        <button type="button" class="vare-brikke" data-off="koble" data-kjerne="" aria-pressed="${!s.kobling}">Ingen</button>
      </div>
      <div class="ny-kjokken-rad" id="ny-kjokken-rad"${apen ? '' : ' hidden'}>
        <label class="logg-bred ny-kjokken-navn"><span>Navn i kjøkkenet</span>
          <input name="ny-kjokken-navn" type="text" autocomplete="off" enterkeyhint="done" value="${trygg(s.nyKjokkenNavn || '')}">
        </label>
        <label class="logg-bred ny-kjokken-sted"><span>Sted</span>
          ${stedValgHtml('name="ny-kjokken-sted"', s.nyKjokkenSted || STEDER[0])}
        </label>
        <button type="button" class="knapp" data-off="legg-i-kjokken">Legg til</button>
      </div>
      <span class="dempet liten">${kjokken.length ? 'Da blir varen en variant av kjøkkenvaren, og du kan velge den der.' : 'Kjøkkenet er tomt. Legg varen i kjøkkenet, så blir den koblet med en gang.'}</span>
    </div>`;
}

// Tegner bare «Koble til vare i kjøkkenet» på nytt (resten av skjemaet,
// med det du har skrevet, blir stående)
function tegnKoblingPaaNytt(okt) {
  const gammel = okt.boks.querySelector('.kobling');
  if (!gammel) return;
  const mal = document.createElement('div');
  mal.innerHTML = koblingHtml(okt);
  gammel.replaceWith(mal.firstElementChild);
}

// «Legg til» i raden: varen havner i kjøkkenet og blir valgt som kobling
function leggSkjemavareIKjokken(okt) {
  const felt = okt.boks.querySelector('[name=ny-kjokken-navn]');
  const sted = okt.boks.querySelector('[name=ny-kjokken-sted]').value;
  const lagt = leggIKjokken(felt.value, sted); // kjokken.js
  if (!lagt) { felt.focus(); return; }
  okt.kobling = kjerneNavn(lagt.navn);
  okt.nyKjokken = false;
  okt.nyKjokkenNavn = '';
  tegnKoblingPaaNytt(okt);
  const status = okt.boks.querySelector('#off-status');
  if (status) status.textContent = (lagt.ny ? 'La ' + lagt.navn + ' i ' + lagt.sted.toLowerCase() + '.' : 'Du har allerede ' + lagt.navn + ' i kjøkkenet.') + ' Varen blir koblet til den når du lagrer.';
  const valgt = okt.boks.querySelector('[data-off=koble][aria-pressed=true]');
  if (valgt) valgt.focus();
}

// Står kjøkkenvarens navn som eget ord (eller ord) i varenavnet?
// «Sorte bønner på boks, økologisk» passer med «sorte bønner».
function navnPasser(kjokkenNavn, vareNavn) {
  const k = kjerneNavn(kjokkenNavn);
  const v = ' ' + normaliser(vareNavn).replace(/[,()]/g, ' ').replace(/\s+/g, ' ') + ' ';
  return Boolean(k) && v.includes(' ' + k + ' ');
}

function forslagKjokkenvare(vareNavn) {
  const passer = hentKjokken().filter(function (k) { return navnPasser(k.navn, vareNavn); });
  // Lengst navn vinner («rød paprika» før «paprika»)
  passer.sort(function (a, b) { return b.navn.length - a.navn.length; });
  return passer.length ? kjerneNavn(passer[0].navn) : '';
}

// Feltene for varen: navn, næring per 100 g og gram per porsjon/pakke
function vareFelt(v) {
  function verdi(x) { return x === null || x === undefined ? '' : String(x); }
  function felt(navn, tekst, x) {
    return `<label><span>${tekst}</span><input name="${navn}" type="number" inputmode="decimal" min="0" step="any" value="${verdi(x)}"${navn === 'kcal' ? ' required' : ''}></label>`;
  }
  const p = v.porsjoner || {};
  // Fettypene ligger bak en knapp, så skjemaet ikke blir lengre til vanlig.
  // Har varen noen av dem, er de åpne fra start.
  const harTyper = FETTYPER.some(function (t) { return kjentTall(v[t]); });
  return `
    <label class="logg-bred"><span>Navn</span><input name="navn" type="text" value="${trygg(v.navn)}" placeholder="f.eks. Skyr naturell, Tine" required></label>
    <p class="dempet liten">Per 100 g (som på pakken):</p>
    <div class="logg-felt logg-felt-fire">
      ${felt('kcal', 'kcal', v.kcal)}${felt('protein', 'Protein g', v.protein)}${felt('karbo', 'Karbo g', v.karbo)}${felt('fiber', 'Fiber g', v.fiber)}${felt('fett', 'Fett g', v.fett)}
    </div>
    <button type="button" class="tekstknapp fettyper-knapp" data-off="fettyper" aria-expanded="${harTyper}" aria-controls="off-fettyper">
      Fettyper (valgfritt)<svg class="vare-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>
    </button>
    <div id="off-fettyper" class="fettyper-felt"${harTyper ? '' : ' hidden'}>
      <p class="dempet liten">Per 100 g. La feltet stå tomt hvis det ikke står på pakken.</p>
      <div class="logg-felt logg-felt-fire">
        ${FETTYPER.map(function (t) { return felt(t, FETT_NAVN[t].replace(' fett', '').replace('fett', '') + ' g', v[t]); }).join('')}
      </div>
    </div>
    <p class="dempet liten">Valgfritt: hvor mye veier én porsjon og hele pakken? Da kan du logge «1 porsjon» i stedet for gram.</p>
    <div class="logg-felt">
      ${felt('porsjon', 'Porsjon g', p.porsjon)}${felt('pakke', 'Pakke g', p.pakke)}
    </div>`;
}

// Slår opp koden: først Mine varer, så Open Food Facts
async function slaaOppStrekkode(raKode) {
  const okt = strekkodeOkt;
  if (!okt) return;
  const kode = renStrekkode(raKode);
  okt.kode = kode;
  if (kode.length < 8 || kode.length > 14) {
    okt.status = 'En strekkode har 8 til 14 siffer.';
    visStrekkodeSkjema();
    return;
  }
  const lagret = hentMineVarer().find(function (v) { return v.strekkode === kode; });
  if (lagret) {
    okt.vare = lagret;
    okt.status = 'Du har denne i Mine varer fra før. Du kan rette tallene og lagre på nytt.';
    visStrekkodeSkjema();
    return;
  }
  okt.vare = null;
  okt.status = 'Søker i Open Food Facts …';
  visStrekkodeSkjema();
  let vare = null;
  let status;
  try {
    vare = await sokOpenFoodFacts(kode);
    status = vare
      ? 'Funnet i Open Food Facts. Sjekk tallene mot pakken før du lagrer.' + (vare.kcal === null ? ' kcal mangler, så den må du fylle inn.' : '')
      : 'Fant ikke varen i Open Food Facts. Skriv inn tallene fra pakken (per 100 g), eller les dem med skanneren (Næringsdeklarasjon).';
  } catch (feil) {
    status = 'Fikk ikke kontakt med Open Food Facts (' + feil.message + '). Skriv inn tallene fra pakken selv.';
  }
  // Har du trykket Avbryt (eller startet på nytt) mens vi ventet? Da gjør vi ingenting.
  if (strekkodeOkt !== okt || okt.kode !== kode) return;
  okt.vare = vare || tomVare(kode);
  okt.status = status;
  visStrekkodeSkjema();
}

// «Lagre i Mine varer»: leser feltene, lagrer varen og koblingen,
// og gir varen videre til den som startet (ferdig).
async function lagreStrekkodeVare() {
  const okt = strekkodeOkt;
  const s = okt.boks;
  function tall(navn) { return lesTall(s.querySelector('[name=' + navn + ']').value); }
  const navn = s.querySelector('[name=navn]').value.trim();
  const kcal = tall('kcal');
  if (!navn || kcal === null || !(kcal >= 0)) {
    s.querySelector('#off-status').textContent = 'Fyll inn navn og kcal per 100 g.';
    return;
  }
  const id = okt.vare.id && okt.vare.id !== 'egen-' ? okt.vare.id : 'egen-' + Date.now();
  const vare = {
    id: id, navn: navn, sok: okt.vare.sok || [],
    kcal: Math.round(kcal), protein: tall('protein') || 0, karbo: tall('karbo') || 0, fiber: tall('fiber') || 0, fett: tall('fett') || 0,
    porsjoner: {}, kilde: okt.vare.kilde || 'Egen'
  };
  // Fettypene: tomt felt = ukjent, og lagres ikke
  FETTYPER.forEach(function (t) { if (tall(t) >= 0 && tall(t) !== null) vare[t] = tall(t); });
  // Andre enheter fra skanneren («beger» = 160 g) beholdes
  Object.keys(okt.vare.porsjoner || {}).forEach(function (e) {
    if (e !== 'porsjon' && e !== 'pakke') vare.porsjoner[e] = okt.vare.porsjoner[e];
  });
  if (okt.vare.strekkode) vare.strekkode = okt.vare.strekkode;
  if (tall('porsjon') > 0) vare.porsjoner.porsjon = tall('porsjon');
  if (tall('pakke') > 0) vare.porsjoner.pakke = tall('pakke');

  lagreMinVare(vare);
  kobleVare(vare.id, okt.kobling || ''); // kjokken.js: variant av kjøkkenvaren
  await hentMatvarer(); // naering.js: sørger for at lista er lastet (med varen)
  stoppKamera();
  strekkodeOkt = null;
  if (okt.ferdig) okt.ferdig(matvareMedId(vare.id) || vare, okt);
}

// Trykk på Enter i strekkodefeltet, eller på «Lagre»
function sendStrekkodeSkjema() {
  const okt = strekkodeOkt;
  if (!okt) return;
  if (okt.vare) lagreStrekkodeVare();
  else slaaOppStrekkode(okt.boks.querySelector('[name=kode]').value);
}

// ----------------------------------------------------------
// KAMERA
// ----------------------------------------------------------
let offLeser = null; // skanneren mens kameraet er på

// Laster et skript fra nettet én gang
function lastSkript(adresse) {
  return new Promise(function (ok, feil) {
    if (window.Html5Qrcode) { ok(); return; }
    const s = document.createElement('script');
    s.src = adresse;
    s.onload = function () { ok(); };
    s.onerror = function () { feil(new Error('Fikk ikke lastet skanneren. Har du nett?')); };
    document.head.appendChild(s);
  });
}

async function startKamera() {
  const status = document.getElementById('off-status');
  status.textContent = 'Starter kameraet …';
  try {
    await lastSkript(SKANNER_SKRIPT);
    await stoppKamera();
    document.getElementById('off-kamera').hidden = false;
    // Bare vanlige strekkoder på matvarer (EAN og UPC), ikke QR-koder
    const f = Html5QrcodeSupportedFormats;
    offLeser = new Html5Qrcode('off-kamera', { verbose: false, formatsToSupport: [f.EAN_13, f.EAN_8, f.UPC_A, f.UPC_E] });
    await offLeser.start(
      { facingMode: 'environment' },          // kameraet på baksiden
      { fps: 10, qrbox: { width: 260, height: 120 } }, // en bred ramme passer strekkoder
      async function (kode) {                  // kjøres når en kode er lest
        await stoppKamera();
        if (navigator.vibrate) navigator.vibrate(60);
        slaaOppStrekkode(kode);
      },
      function () { /* ingen kode i bildet ennå: prøv igjen */ }
    );
    status.textContent = 'Hold strekkoden inne i rammen.';
  } catch (feil) {
    await stoppKamera();
    status.textContent = 'Kameraet startet ikke: ' + (feil && feil.message ? feil.message : feil) + ' Har du gitt appen lov til å bruke kameraet? Du kan også skrive koden.';
  }
}

async function stoppKamera() {
  if (!offLeser) return;
  const leser = offLeser;
  offLeser = null;
  try { await leser.stop(); leser.clear(); } catch (feil) { /* allerede stoppet */ }
  const boks = document.getElementById('off-kamera');
  if (boks) boks.hidden = true;
}

// ----------------------------------------------------------
// KNAPPENE I SKJEMAET (samme for alle stedene skjemaet vises)
// ----------------------------------------------------------
document.addEventListener('click', function (event) {
  const okt = strekkodeOkt;
  const knapp = event.target.closest('[data-off]');
  if (!knapp || !okt || !okt.boks.contains(knapp)) return;
  const h = knapp.dataset.off;
  if (h === 'sok') slaaOppStrekkode(okt.boks.querySelector('[name=kode]').value);
  if (h === 'kamera') startKamera();
  if (h === 'fettyper') {
    const apen = knapp.getAttribute('aria-expanded') !== 'true';
    knapp.setAttribute('aria-expanded', apen);
    okt.boks.querySelector('#off-fettyper').hidden = !apen;
    if (apen) okt.boks.querySelector('[name=mettet]').focus();
  }
  if (h === 'koble') {
    // Husk det du har skrevet i feltene, så tegn knappene på nytt
    okt.kobling = knapp.dataset.kjerne;
    okt.boks.querySelectorAll('[data-off=koble]').forEach(function (b) { b.setAttribute('aria-pressed', b === knapp); });
  }
  if (h === 'ny-kjokken') {
    // Navnet fylles ut med kjernenavnet til varen («Kyllingkjøttdeig, Ytterøy» → «kyllingkjøttdeig»)
    const rad = okt.boks.querySelector('#ny-kjokken-rad');
    okt.nyKjokken = rad.hidden;
    rad.hidden = !okt.nyKjokken;
    knapp.setAttribute('aria-expanded', okt.nyKjokken);
    if (okt.nyKjokken) {
      const felt = rad.querySelector('[name=ny-kjokken-navn]');
      const navnFelt = okt.boks.querySelector('[name=navn]');
      if (!felt.value) felt.value = kjerneNavn(navnFelt ? navnFelt.value : okt.vare.navn);
      felt.focus();
    }
  }
  if (h === 'legg-i-kjokken') leggSkjemavareIKjokken(okt);
  if (h === 'avbryt') {
    const avbrutt = okt.avbrutt;
    avsluttStrekkode(); // matlogg.js lukker skjemaet sitt selv (data-handling="avbryt")
    if (avbrutt) avbrutt();
  }
});

// Retur i navnefeltet for kjøkkenet legger varen i kjøkkenet (ikke lagre hele skjemaet)
document.addEventListener('keydown', function (event) {
  const okt = strekkodeOkt;
  if (event.key !== 'Enter' || !okt || !event.target.matches('[name=ny-kjokken-navn]') || !okt.boks.contains(event.target)) return;
  event.preventDefault();
  leggSkjemavareIKjokken(okt);
});

// Enter i et skjema som ikke er matloggens (den har sin egen lytter)
document.addEventListener('submit', function (event) {
  const okt = strekkodeOkt;
  if (!okt || event.target !== okt.boks || okt.boks === loggEl.skjema) return;
  event.preventDefault();
  sendStrekkodeSkjema();
});

// ----------------------------------------------------------
// #vare= FRA SKANNEREN (versjon 16)
// Oppskriftsskanneren (Claude-artefakten) kan lese næringsdeklarasjonen
// på en pakke og åpne appen med #vare=<URL-kodet JSON>:
//   { navn, merke, pakning_g, strekkode,
//     per_100g: { kcal, fett, mettet_fett, enumettet_fett, flerumettet_fett,
//                 transfett, omega_3, omega_6, karbohydrater, fiber, protein, … },
//     enheter: [{ navn: '1 beger', gram: 160 }] }
// Appen gjør den om til samme form som Mine varer, åpner matloggen
// og viser skjemaet ferdig utfylt. Du sjekker tallene og lagrer.
// ----------------------------------------------------------
const SKANNER_FELT = {
  kcal: 'kcal', protein: 'protein', karbo: 'karbohydrater', fiber: 'fiber', fett: 'fett',
  mettet: 'mettet_fett', enumettet: 'enumettet_fett', flerumettet: 'flerumettet_fett',
  trans: 'transfett', omega3: 'omega_3', omega6: 'omega_6'
};

// Skannerens JSON → en vare i samme form som Mine varer.
// Tall som mangler blir null (tomme felt i skjemaet), ikke 0.
function skannerTilVare(d) {
  if (!d || typeof d !== 'object' || !d.per_100g || typeof d.per_100g !== 'object') return null;
  function tall(x) {
    const t = typeof x === 'string' ? lesTall(x) : x;
    return kjentTall(t) && t >= 0 ? t : null; // naering.js
  }
  const merke = typeof d.merke === 'string' ? d.merke.trim() : '';
  let navn = typeof d.navn === 'string' ? d.navn.trim() : '';
  if (merke && !navn.toLowerCase().includes(merke.toLowerCase())) navn = navn ? navn + ', ' + merke : merke;
  const kode = renStrekkode(d.strekkode);
  const gyldigKode = kode.length >= 8 && kode.length <= 14;

  // kilde: «Oda» o.l. fra JSON-en hvis den er en tekst, ellers «Skanner»
  const kilde = typeof d.kilde === 'string' && d.kilde.trim() ? d.kilde.trim().slice(0, 40) : 'Skanner';
  const vare = { id: gyldigKode ? 'egen-' + kode : 'egen-' + Date.now(), navn: navn, sok: merke ? [merke.toLowerCase()] : [],
    porsjoner: {}, kilde: kilde };
  Object.keys(SKANNER_FELT).forEach(function (felt) { vare[felt] = tall(d.per_100g[SKANNER_FELT[felt]]); });
  if (vare.kcal !== null) vare.kcal = Math.round(vare.kcal);
  if (gyldigKode) vare.strekkode = kode;
  if (tall(d.pakning_g) > 0) vare.porsjoner.pakke = Math.round(tall(d.pakning_g));
  // «1 beger» = 160 g → porsjoner.beger = 160. «2 skiver» = 70 g → skiver = 35.
  (Array.isArray(d.enheter) ? d.enheter : []).forEach(function (e) {
    if (!e || typeof e.navn !== 'string' || !(tall(e.gram) > 0)) return;
    const m = e.navn.trim().toLowerCase().replace(/\(.*?\)/g, '').match(/^([\d.,]+)?\s*(.+)$/);
    if (!m) return;
    const antall = m[1] ? lesTall(m[1]) : 1;
    const enhet = m[2].trim();
    if (enhet && antall > 0 && enhet !== 'g') vare.porsjoner[enhet] = enDesimal(tall(e.gram) / antall);
  });
  return vare;
}

// Kalles fra app.js med teksten etter «#vare=». Adressen er da
// allerede byttet til #matlogg.
function taImotVare(kodetTekst) {
  let vare = null;
  try {
    vare = skannerTilVare(JSON.parse(decodeURIComponent(kodetTekst)));
  } catch (feil) {
    vare = null;
  }
  if (!vare) {
    visLoggMelding('Varen fra skanneren kunne ikke leses. Prøv å sende den på nytt.'); // matlogg.js
    return;
  }
  apneVareSkjema(vare, 'Fra skanneren. Sjekk tallene mot pakken før du lagrer.');
}

// Åpner matloggen med skjemaet for Mine varer ferdig utfylt.
// Brukes av #vare= (over) og «Lim inn oppskrift eller vare» (annet.js).
// Matloggen må allerede vises.
function apneVareSkjema(vare, statusTekst) {
  // Har du varen i Mine varer fra før? Da oppdateres den i stedet for
  // at du får to like. Samme strekkode, eller (uten strekkode) samme navn.
  const mine = hentMineVarer();
  const lagret = (vare.strekkode && mine.find(function (v) { return v.strekkode === vare.strekkode; })) ||
    (!vare.strekkode && vare.navn && mine.find(function (v) { return normaliser(v.navn) === normaliser(vare.navn); })) || null; // kjokken.js
  if (lagret) {
    vare.id = lagret.id;
    if (lagret.strekkode && !vare.strekkode) vare.strekkode = lagret.strekkode;
  }

  apneLoggNy(null); // matlogg.js
  loggValgt = { type: 'strekkode' };
  startStrekkode(loggEl.skjema, {
    ferdig: strekkodeTilLogg, vare: vare, kode: vare.strekkode || '',
    status: (lagret ? 'Du har denne i Mine varer fra før. ' : '') + statusTekst +
      (vare.kcal === null ? ' kcal mangler, så den må du fylle inn.' : '')
  });
  // Rett til skjemaet (ikke søkefeltet, som apneLoggNy ga fokus)
  setTimeout(function () {
    if (document.activeElement === loggEl.sok) loggEl.sok.blur();
    const navn = loggEl.skjema.querySelector('[name=navn]');
    (navn || loggEl.skjema).scrollIntoView({ block: 'center' });
  }, 50);
}
