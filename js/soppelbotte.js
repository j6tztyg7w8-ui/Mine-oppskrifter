// ==========================================================
// soppelbotte.js – siden «Søppelbøtte» (under Annet)
// ==========================================================
// Viser oppskriftene du har slettet. Du kan legge dem tilbake,
// eller slette dem for godt. Etter 30 dager forsvinner de av
// seg selv (ryddSoppel() i oppskrifter.js gjør det når appen starter).

'use strict';

const soppelEl = {
  liste: document.getElementById('soppel-liste'),
  tomKnapp: document.getElementById('knapp-tom-soppel'),
  antall: document.getElementById('soppel-antall') // teksten på Annet-siden
};

// Tegner lista. Den nyeste slettingen står øverst.
function visSoppel() {
  const soppel = ryddSoppel(hentSoppel());
  soppel.sort(function (a, b) { return b.slettet.localeCompare(a.slettet); });

  if (soppel.length === 0) {
    soppelEl.liste.innerHTML = '<p class="tom-tekst">Søppelbøtta er tom.</p>';
  } else {
    soppelEl.liste.innerHTML = soppel.map(function (s) {
      const dager = dagerIgjen(s.slettet);
      const igjen = dager === 1 ? '1 dag igjen' : dager + ' dager igjen';
      return `
        <div class="soppel-rad">
          <div class="soppel-tekst">
            <strong>${trygg(s.oppskrift.tittel)}</strong>
            <span class="dempet liten">Slettet ${trygg(formaterDato(s.slettet.slice(0, 10)))} · ${igjen}</span>
          </div>
          <div class="soppel-knapper">
            <button type="button" class="knapp sekundaer" data-handling="tilbake" data-id="${trygg(s.oppskrift.id)}">Legg tilbake</button>
            <button type="button" class="ikonknapp" data-handling="slett" data-id="${trygg(s.oppskrift.id)}" aria-label="Slett «${trygg(s.oppskrift.tittel)}» for godt">
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>
            </button>
          </div>
        </div>`;
    }).join('');
  }

  soppelEl.tomKnapp.hidden = soppel.length === 0;
  visSoppelAntall();
}

// Teksten under «Søppelbøtte» på Annet-siden: «Tom» eller «2 oppskrifter»
function visSoppelAntall() {
  const antall = hentSoppel().length;
  soppelEl.antall.textContent = antall === 0 ? 'Tom' : antall + (antall === 1 ? ' oppskrift' : ' oppskrifter');
}

// Fjerner én oppskrift fra søppelbøtta og lagrer resten.
// Svaret er oppskriften som ble fjernet.
function taUtAvSoppel(id) {
  const soppel = hentSoppel();
  const funnet = soppel.find(function (s) { return s.oppskrift.id === id; });
  lagreSoppel(soppel.filter(function (s) { return s !== funnet; }));
  return funnet ? funnet.oppskrift : null;
}

soppelEl.liste.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const id = knapp.dataset.id;

  if (knapp.dataset.handling === 'tilbake') {
    const oppskrift = taUtAvSoppel(id);
    if (!oppskrift) return;
    // Nytt tidsstempel, så den ikke slettes igjen av en gammel fil i iCloud
    oppskrift.endret = naa();
    const liste = tilstand.erEksempler ? [] : tilstand.oppskrifter.slice();
    liste.unshift(oppskrift);
    brukNyListe(liste); // app.js: lagrer og merker ulagret
  }

  if (knapp.dataset.handling === 'slett') {
    const tittel = hentSoppel().find(function (s) { return s.oppskrift.id === id; }).oppskrift.tittel;
    if (!confirm('Slette «' + tittel + '» for godt? Dette kan ikke angres.')) return;
    taUtAvSoppel(id);
    ryddBilder();  // bilder.js: bildet slettes også
    merkUlagret(); // annet.js
  }

  visSoppel();
});

soppelEl.tomKnapp.addEventListener('click', function () {
  if (!confirm('Slette alt i søppelbøtta for godt? Dette kan ikke angres.')) return;
  lagreSoppel([]);
  ryddBilder();
  merkUlagret();
  visSoppel();
});
