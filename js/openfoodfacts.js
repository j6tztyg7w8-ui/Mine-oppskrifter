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

// ----------------------------------------------------------
// MINE VARER (lagret på denne enheten)
// ----------------------------------------------------------
function hentMineVarer() {
  try {
    return validerMineVarer(JSON.parse(localStorage.getItem(MINE_VARER_NOKKEL) || '[]'));
  } catch (feil) {
    return []; // ødelagt lagring: start med tom liste
  }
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
    // porsjoner: { 'porsjon': 30, 'pakke': 400 } = gram per enhet
    ut.porsjoner = {};
    Object.keys(v.porsjoner || {}).forEach(function (e) {
      if (typeof v.porsjoner[e] === 'number' && v.porsjoner[e] > 0) ut.porsjoner[e] = v.porsjoner[e];
    });
    if (typeof v.strekkode === 'string') ut.strekkode = v.strekkode;
    ut.kilde = typeof v.kilde === 'string' ? v.kilde : 'Egen';
    return ut;
  });
}

// Lagrer (eller erstatter) én vare, og oppdaterer søket med en gang
function lagreMinVare(vare) {
  const liste = hentMineVarer().filter(function (v) { return v.id !== vare.id; });
  liste.unshift(vare);
  localStorage.setItem(MINE_VARER_NOKKEL, JSON.stringify(liste));
  if (typeof merkUlagret === 'function') merkUlagret(); // annet.js: prikken «ikke lagret i iCloud»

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

// Slår sammen varer fra iCloud-fila med dem du har her.
// Har begge samme vare, vinner den du har her.
function slaaSammenMineVarer(fraFila) {
  const her = hentMineVarer();
  const ider = her.map(function (v) { return v.id; });
  const nye = validerMineVarer(fraFila).filter(function (v) { return !ider.includes(v.id); });
  localStorage.setItem(MINE_VARER_NOKKEL, JSON.stringify(her.concat(nye)));
  matvareLofte = null; // naering.js: last lista på nytt neste gang
  matvarer = null;
  return nye.length;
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
    const t = typeof x === 'string' ? Number(x.replace(',', '.')) : x;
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

  return {
    id: 'egen-' + kode, navn: navn, sok: merke ? [merke.toLowerCase()] : [],
    kcal: kcal === null ? null : Math.round(kcal),
    protein: tall(n.proteins_100g), karbo: tall(n.carbohydrates_100g),
    fiber: tall(n.fiber_100g), fett: tall(n.fat_100g),
    porsjoner: porsjoner, strekkode: kode, kilde: 'Open Food Facts'
  };
}

// En tom vare, når Open Food Facts ikke har den. Du fyller inn selv.
function tomVare(kode) {
  return { id: 'egen-' + (kode || Date.now()), navn: '', sok: [], kcal: null, protein: null, karbo: null, fiber: null, fett: null,
    porsjoner: {}, strekkode: kode || undefined, kilde: 'Egen' };
}

// ----------------------------------------------------------
// SKJEMAET I MATLOGGEN
// loggValgt (matlogg.js) er { type: 'strekkode', kode, vare, status }
// mens du holder på her.
// ----------------------------------------------------------
function visStrekkodeSkjema() {
  const s = loggValgt;
  loggEl.skjema.hidden = false;
  loggEl.skjema.innerHTML = `
    <p class="logg-valgt"><strong>Vare med strekkode</strong></p>
    <div class="off-rad">
      <label class="logg-bred"><span>Strekkode</span>
        <input name="kode" type="text" inputmode="numeric" pattern="[0-9 ]*" autocomplete="off" value="${trygg(s.kode || '')}" placeholder="Tallene under strekkoden">
      </label>
      <button type="button" class="knapp" data-handling="off-sok">Søk</button>
    </div>
    <button type="button" class="knapp sekundaer off-kamera-knapp" data-handling="off-kamera">Skann med kamera</button>
    <div id="off-kamera" class="off-kamera" hidden></div>
    <p class="dempet liten" id="off-status" role="status">${trygg(s.status || '')}</p>
    ${s.vare ? vareFelt(s.vare) : ''}
    <div class="logg-skjema-knapper">
      ${s.vare ? '<button type="submit" class="knapp">Lagre i Mine varer</button>' : ''}
      <button type="button" class="knapp sekundaer" data-handling="avbryt">Avbryt</button>
    </div>`;
  if (!s.vare) loggEl.skjema.querySelector('[name=kode]').focus();
}

// Feltene for varen: navn, næring per 100 g og gram per porsjon/pakke
function vareFelt(v) {
  function verdi(x) { return x === null || x === undefined ? '' : String(x); }
  function felt(navn, tekst, x) {
    return `<label><span>${tekst}</span><input name="${navn}" type="number" inputmode="decimal" min="0" step="any" value="${verdi(x)}"${navn === 'kcal' ? ' required' : ''}></label>`;
  }
  const p = v.porsjoner || {};
  return `
    <label class="logg-bred"><span>Navn</span><input name="navn" type="text" value="${trygg(v.navn)}" placeholder="f.eks. Skyr naturell, Tine" required></label>
    <p class="dempet liten">Per 100 g (som på pakken):</p>
    <div class="logg-felt logg-felt-fire">
      ${felt('kcal', 'kcal', v.kcal)}${felt('protein', 'Protein g', v.protein)}${felt('karbo', 'Karbo g', v.karbo)}${felt('fiber', 'Fiber g', v.fiber)}${felt('fett', 'Fett g', v.fett)}
    </div>
    <p class="dempet liten">Valgfritt: hvor mye veier én porsjon og hele pakken? Da kan du logge «1 porsjon» i stedet for gram.</p>
    <div class="logg-felt">
      ${felt('porsjon', 'Porsjon g', p.porsjon)}${felt('pakke', 'Pakke g', p.pakke)}
    </div>`;
}

// Slår opp koden: først Mine varer, så Open Food Facts
async function slaaOppStrekkode(raKode) {
  const kode = renStrekkode(raKode);
  loggValgt.kode = kode;
  if (kode.length < 8 || kode.length > 14) {
    loggValgt.status = 'En strekkode har 8 til 14 siffer.';
    visStrekkodeSkjema();
    return;
  }
  const lagret = hentMineVarer().find(function (v) { return v.strekkode === kode; });
  if (lagret) {
    loggValgt.vare = lagret;
    loggValgt.status = 'Du har denne i Mine varer fra før. Du kan rette tallene og lagre på nytt.';
    visStrekkodeSkjema();
    return;
  }
  loggValgt.vare = null;
  loggValgt.status = 'Søker i Open Food Facts …';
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
  // Har du trykket Avbryt mens vi ventet? Da gjør vi ingenting.
  if (!loggValgt || loggValgt.type !== 'strekkode' || loggValgt.kode !== kode) return;
  loggValgt.vare = vare || tomVare(kode);
  loggValgt.status = status;
  visStrekkodeSkjema();
}

// «Lagre i Mine varer»: leser feltene, lagrer, og går rett videre
// til å logge varen (mengde og klokkeslett).
async function lagreStrekkodeVare() {
  const s = loggEl.skjema;
  function tall(navn) {
    const t = String(s.querySelector('[name=' + navn + ']').value).replace(',', '.').trim();
    return t === '' ? null : Number(t);
  }
  const navn = s.querySelector('[name=navn]').value.trim();
  const kcal = tall('kcal');
  if (!navn || kcal === null || !(kcal >= 0)) {
    s.querySelector('#off-status').textContent = 'Fyll inn navn og kcal per 100 g.';
    return;
  }
  const vare = {
    id: loggValgt.vare.id, navn: navn, sok: loggValgt.vare.sok || [],
    kcal: Math.round(kcal), protein: tall('protein') || 0, karbo: tall('karbo') || 0, fiber: tall('fiber') || 0, fett: tall('fett') || 0,
    porsjoner: {}, kilde: loggValgt.vare.kilde || 'Egen'
  };
  if (loggValgt.vare.strekkode) vare.strekkode = loggValgt.vare.strekkode;
  if (tall('porsjon') > 0) vare.porsjoner.porsjon = tall('porsjon');
  if (tall('pakke') > 0) vare.porsjoner.pakke = tall('pakke');

  lagreMinVare(vare);
  await hentMatvarer(); // naering.js: sørger for at lista er lastet (med varen)
  loggValgt = { type: 'matvare', matvare: matvareMedId(vare.id) };
  visLoggSkjema(); // matlogg.js: velg mengde og logg
  visLoggMelding('Lagret ' + navn + ' i Mine varer. Velg mengde og trykk Logg.');
}

// Trykk på Enter i strekkodefeltet, eller på «Lagre»
function sendStrekkodeSkjema() {
  if (loggValgt.vare) lagreStrekkodeVare();
  else slaaOppStrekkode(loggEl.skjema.querySelector('[name=kode]').value);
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
// KNAPPENE I SKJEMAET
// ----------------------------------------------------------
loggEl.skjema.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const h = knapp.dataset.handling;
  if (h === 'off-sok') slaaOppStrekkode(loggEl.skjema.querySelector('[name=kode]').value);
  if (h === 'off-kamera') startKamera();
  if (h === 'avbryt') stoppKamera(); // matlogg.js lukker skjemaet
});
