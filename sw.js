// ==========================================================
// sw.js – service worker: sørger for at appen alltid er oppdatert
// ==========================================================
// En app på hjem-skjermen kan holde på gamle filer en stund. Da kan
// en ny index.html og gamle skript (eller omvendt) blandes, og
// knapper slutter å virke. Denne fila gjør dette:
// - Med nett: henter ALLTID nyeste versjon av appens filer
//   (cache: 'no-cache' spør GitHub om fila er endret).
// - Uten nett: bruker kopien fra sist, så appen åpner likevel.
// Filer fra andre steder (skrifter, Matvaretabellen, OCR) røres ikke.

const LAGER = 'mine-oppskrifter';

self.addEventListener('install', function () {
  self.skipWaiting(); // ta over med en gang
});

self.addEventListener('activate', function (e) {
  e.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  if (new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' })
      .then(function (svar) {
        if (svar.ok) {
          const kopi = svar.clone();
          caches.open(LAGER).then(function (lager) { lager.put(e.request, kopi); });
        }
        return svar;
      })
      .catch(function () {
        // Uten nett: kopien fra sist. Finnes den ikke (f.eks. en adresse
        // med #), prøver vi forsiden, først som ./index.html og så som ./
        // (caches.match gir et løfte, så hvert steg må vente på det forrige).
        return caches.match(e.request)
          .then(function (r) { return r || caches.match('./index.html'); })
          .then(function (r) { return r || caches.match('./'); })
          .then(function (r) { return r || Response.error(); });
      })
  );
});
