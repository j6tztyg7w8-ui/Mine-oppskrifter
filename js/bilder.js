// ==========================================================
// bilder.js – bildene til oppskriftene
// ==========================================================
// Bilder er for store for localStorage (som har plass til ca. 5 MB
// tekst). Derfor lagres de i IndexedDB, en database som finnes i
// nettleseren og har plass til mye mer.
//
// Hvert bilde lagres med oppskriftens id som nøkkel:
//   { id, data, liten, stempel }
//   data:    bildet, maks 1200 px, som JPEG-tekst («data:image/jpeg;base64,…»)
//   liten:   et lite bilde til lista (rask å vise)
//   stempel: når bildet ble valgt. Oppskriften har det samme stempelet
//            i feltet «bilde», så vi vet hvilket bilde som hører til.
//
// IndexedDB er «asynkron»: den svarer litt senere, ikke med en gang.
// For at resten av appen skal slippe å vente, leses alle bildene inn
// i minnet (bildeCache) når appen starter.

'use strict';

const BILDE_DB = 'oppskriftsbok';
const BILDE_LAGER = 'bilder';
const BILDE_MAKS = 1200;  // lengste side på det store bildet
const LITEN_MAKS = 240;   // korteste side på det lille bildet

// id → { id, data, liten, stempel }
const bildeCache = new Map();

// Åpner databasen (og lager den første gang).
// IndexedDB er gammeldags og bruker hendelser i stedet for løfter,
// så vi pakker den inn i et Promise («løfte om et svar senere»).
let dbLofte = null;
function aapneDb() {
  if (!dbLofte) {
    dbLofte = new Promise(function (ok, feil) {
      const foresporsel = indexedDB.open(BILDE_DB, 1);
      foresporsel.onupgradeneeded = function () {
        foresporsel.result.createObjectStore(BILDE_LAGER, { keyPath: 'id' });
      };
      foresporsel.onsuccess = function () { ok(foresporsel.result); };
      foresporsel.onerror = function () { feil(foresporsel.error); };
    });
  }
  return dbLofte;
}

// Kjører en handling på bildelageret og venter til den er ferdig.
// type er 'readonly' (bare lese) eller 'readwrite' (endre).
async function iLageret(type, handling) {
  const db = await aapneDb();
  return new Promise(function (ok, feil) {
    const transaksjon = db.transaction(BILDE_LAGER, type);
    const svar = handling(transaksjon.objectStore(BILDE_LAGER));
    transaksjon.oncomplete = function () { ok(svar && svar.result); };
    transaksjon.onerror = function () { feil(transaksjon.error); };
    transaksjon.onabort = function () { feil(transaksjon.error || new Error('Avbrutt')); }; // f.eks. fullt lager
  });
}

// Leser alle bildene inn i minnet. Kalles én gang når appen starter.
async function hentAlleBilder() {
  try {
    const alle = await iLageret('readonly', function (lager) { return lager.getAll(); });
    (alle || []).forEach(function (b) { bildeCache.set(b.id, b); });
  } catch (feil) {
    console.warn('Klarte ikke å lese bildene:', feil);
  }
  // Ber nettleseren om å ikke slette lagringen når det blir lite plass
  if (navigator.storage && navigator.storage.persist) {
    navigator.storage.persist().catch(function () {});
  }
}

// Bildet til en oppskrift, eller null. Sjekker at stempelet stemmer.
function bildeFor(oppskrift) {
  if (!oppskrift || !oppskrift.bilde) return null;
  const b = bildeCache.get(oppskrift.id);
  return b && b.stempel === oppskrift.bilde ? b : null;
}

// Lagrer et bilde (data er JPEG-tekst). Lager også det lille bildet.
async function lagreBilde(id, data, stempel) {
  const bilde = { id: id, data: data, liten: await krymp(data, LITEN_MAKS, true), stempel: stempel };
  bildeCache.set(id, bilde);
  await iLageret('readwrite', function (lager) { return lager.put(bilde); });
}

async function slettBilde(id) {
  bildeCache.delete(id);
  await iLageret('readwrite', function (lager) { return lager.delete(id); });
}

// Sletter bilder som ikke hører til noen oppskrift lenger
// (verken i lista eller i søppelbøtta).
async function ryddBilder() {
  const ider = tilstand.oppskrifter.map(function (o) { return o.id; })
    .concat(hentSoppel().map(function (s) { return s.oppskrift.id; }));
  for (const id of Array.from(bildeCache.keys())) {
    if (!ider.includes(id)) await slettBilde(id);
  }
}

// ----------------------------------------------------------
// GJØRE BILDER MINDRE
// Et bilde fra kameraet kan være 4000 × 3000 piksler og flere MB.
// Vi tegner det mindre på et «lerret» (canvas) og lagrer det som JPEG.
// ----------------------------------------------------------

// Leser et bilde (fil eller tekst) inn i et <img>-element.
function lastBilde(kilde) {
  return new Promise(function (ok, feil) {
    const img = new Image();
    img.onload = function () { ok(img); };
    img.onerror = function () { feil(new Error('Klarte ikke å lese bildet.')); };
    img.src = kilde;
  });
}

// Gjør bildet mindre. Vanligvis er det LENGSTE siden som blir maks.
// Med korteste = true er det den KORTESTE siden (for de små bildene
// i lista, som klippes til firkanter).
async function krymp(kilde, maks, korteste) {
  const img = await lastBilde(kilde);
  const side = korteste ? Math.min(img.naturalWidth, img.naturalHeight) : Math.max(img.naturalWidth, img.naturalHeight);
  const skala = Math.min(1, maks / side); // aldri større enn originalen
  const lerret = document.createElement('canvas');
  lerret.width = Math.round(img.naturalWidth * skala);
  lerret.height = Math.round(img.naturalHeight * skala);
  lerret.getContext('2d').drawImage(img, 0, 0, lerret.width, lerret.height);
  return lerret.toDataURL('image/jpeg', 0.8); // 0.8 = god kvalitet, liten fil
}

// Fra en fil du har valgt (kamera eller bildebibliotek) til JPEG-tekst.
async function bildeFraFil(fil) {
  const adresse = URL.createObjectURL(fil); // midlertidig adresse til fila
  try {
    return await krymp(adresse, BILDE_MAKS, false);
  } finally {
    URL.revokeObjectURL(adresse); // rydder opp adressen
  }
}

// CSS som flytter bildet i rammen, f.eks. «object-position: 50% 30%».
// object-fit: cover klipper bildet. object-position sier hvor det klippes.
function fokusStil(oppskrift) {
  const f = oppskrift && oppskrift.bilde_fokus;
  return f ? `object-position: ${f[0]}% ${f[1]}%` : '';
}

// Sjekker at en tekst ser ut som et bilde (fra fila i iCloud).
function erBildeData(data) {
  return typeof data === 'string' && /^data:image\/(jpeg|png|webp);base64,/.test(data);
}
