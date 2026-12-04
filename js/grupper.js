// ==========================================================
// grupper.js – siden «Ingrediensgrupper» (under Annet)
// ==========================================================
// Viser DIN liste med grupper og basisvarer. Første gang er den en
// kopi av standardlista fra appen. Etter det endrer du den fritt:
// fjern varer, legg til varer, lag nye grupper og slett grupper.
// Alt lagres med lagreMineRegler() i kjokken.js, og følger med
// fila i iCloud.

'use strict';

const grupperEl = {
  side: document.getElementById('side-grupper'),
  liste: document.getElementById('mine-grupper'),
  antall: document.getElementById('antall-grupper'),
  skjemaGruppe: document.getElementById('skjema-ny-gruppe'),
  nyGruppe: document.getElementById('ny-gruppe'),
  basis: document.getElementById('mine-basisvarer'),
  skjemaBasis: document.getElementById('skjema-ny-basis'),
  nyBasis: document.getElementById('ny-basis'),
  knappStandard: document.getElementById('knapp-standard'),
  melding: document.getElementById('grupper-melding')
};

const SOPPEL_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M5 7l1 13h12l1-13M9 7V4h6v3"/></svg>';

// Reglene slik de var før siste endring, så «Angre» kan legge dem tilbake
let forrigeRegler = null;
let grupperTidtaker = null;

// ----------------------------------------------------------
// TEGNE SIDEN
// ----------------------------------------------------------
function visGrupper() {
  const regler = hentMineRegler();

  grupperEl.antall.textContent = regler.grupper.length;
  grupperEl.liste.innerHTML = regler.grupper.length === 0
    ? '<p class="tom-tekst">Ingen grupper ennå.</p>'
    : regler.grupper.map(function (gruppe, nr) {
        // Hver vare er en pille. Trykk fjerner den.
        const varer = gruppe.map(function (navn) {
          return `<button type="button" class="vare" data-handling="fjern-vare" data-nr="${nr}" data-navn="${trygg(navn)}" aria-label="Fjern ${trygg(navn)} fra gruppen">
                    <span>${trygg(navn)}</span>${KRYSS_IKON}
                  </button>`;
        }).join('');
        return `
          <div class="gruppekort">
            <div class="varer">
              ${varer}
              <button type="button" class="legg-til-vare" data-handling="ny-vare" data-nr="${nr}">+ Vare</button>
            </div>
            <button type="button" class="ikonknapp" data-handling="slett-gruppe" data-nr="${nr}" aria-label="Slett gruppen">${SOPPEL_IKON}</button>
          </div>`;
      }).join('');

  grupperEl.basis.innerHTML = regler.basisvarer.length === 0
    ? '<p class="tom-tekst">Ingen basisvarer.</p>'
    : regler.basisvarer.map(function (navn) {
        return `<button type="button" class="vare" data-handling="fjern-basis" data-navn="${trygg(navn)}" aria-label="Fjern ${trygg(navn)}">
                  <span>${trygg(navn)}</span>${KRYSS_IKON}
                </button>`;
      }).join('');
}

// ----------------------------------------------------------
// HJELPERE
// ----------------------------------------------------------

// Lagrer, husker forrige versjon (for Angre), merker at iCloud-fila
// ikke er à jour, og tegner siden på nytt.
function lagreGrupper(nye, foer) {
  forrigeRegler = foer;
  lagreMineRegler(nye); // kjokken.js
  merkUlagret();        // annet.js
  visGrupper();
}

// Viser en melding i 6 sekunder. medAngre = true gir en Angre-knapp.
function visGrupperMelding(tekst, medAngre) {
  grupperEl.melding.innerHTML = trygg(tekst) +
    (medAngre ? ' <button type="button" class="angre-knapp" data-handling="angre">Angre</button>' : '');
  grupperEl.melding.hidden = false;
  clearTimeout(grupperTidtaker);
  grupperTidtaker = setTimeout(function () {
    grupperEl.melding.hidden = true;
  }, 6000);
}

// Hvilken gruppe ligger en vare i? Svaret er gruppen, eller undefined.
function finnGruppe(grupper, navn) {
  return grupper.find(function (g) { return g.includes(navn); });
}

// Lager en kopi, så vi kan endre uten å røre originalen (til Angre)
function kopi(regler) {
  return JSON.parse(JSON.stringify(regler));
}

// ----------------------------------------------------------
// NY GRUPPE
// «kesam, cottage cheese» → ["kesam", "cottage cheese"]
// ----------------------------------------------------------
grupperEl.skjemaGruppe.addEventListener('submit', function (event) {
  event.preventDefault();
  const varer = [];
  grupperEl.nyGruppe.value.split(',').map(normaliser).forEach(function (v) {
    if (v && !varer.includes(v)) varer.push(v);
  });
  if (varer.length < 2) {
    visGrupperMelding('En gruppe trenger minst to varer, med komma mellom.');
    return;
  }

  const foer = hentMineRegler();
  const nye = kopi(foer);
  const svar = leggTilGruppe(nye.grupper, varer, true); // kjokken.js
  nye.grupper = svar.grupper;
  grupperEl.nyGruppe.value = '';
  lagreGrupper(nye, foer);
  visGrupperMelding(svar.sammenslatt
    ? 'Slått sammen med en gruppe du hadde fra før.'
    : 'Ny gruppe lagt til øverst.', true);
});

// ----------------------------------------------------------
// NY BASISVARE
// ----------------------------------------------------------
grupperEl.skjemaBasis.addEventListener('submit', function (event) {
  event.preventDefault();
  const navn = normaliser(grupperEl.nyBasis.value);
  if (!navn) return;
  const foer = hentMineRegler();
  if (foer.basisvarer.includes(navn)) {
    visGrupperMelding(navn + ' er allerede en basisvare.');
    return;
  }
  const nye = kopi(foer);
  nye.basisvarer.push(navn);
  grupperEl.nyBasis.value = '';
  lagreGrupper(nye, foer);
});

// ----------------------------------------------------------
// LEGGE TIL EN VARE I EN GRUPPE
// «+ Vare» byttes ut med et lite tekstfelt. Retur legger til.
// ----------------------------------------------------------
grupperEl.side.addEventListener('submit', function (event) {
  const skjema = event.target.closest('.vare-skjema');
  if (!skjema) return; // de andre skjemaene har egne lyttere
  event.preventDefault();

  const nr = Number(skjema.dataset.nr);
  const navn = normaliser(skjema.querySelector('input').value);
  if (!navn) { visGrupper(); return; }

  const foer = hentMineRegler();
  const annen = finnGruppe(foer.grupper, navn);
  if (annen) {
    visGrupperMelding(navn + ' er allerede i gruppen «' + annen.join(', ') + '».');
    return;
  }
  const nye = kopi(foer);
  nye.grupper[nr].push(navn);
  lagreGrupper(nye, foer);

  // Klar for en vare til i samme gruppe
  aapneVareFelt(nr);
});

// Bytter «+ Vare» i gruppe nr ut med et tekstfelt og setter markøren der.
function aapneVareFelt(nr) {
  const knapp = grupperEl.liste.querySelector('[data-handling="ny-vare"][data-nr="' + nr + '"]');
  if (!knapp) return;
  knapp.outerHTML = `
    <form class="vare-skjema" data-nr="${nr}">
      <input type="text" placeholder="Ny vare" aria-label="Ny vare i gruppen" autocomplete="off" autocapitalize="off" enterkeyhint="done">
    </form>`;
  grupperEl.liste.querySelector('.vare-skjema input').focus();
}

// Går du ut av feltet uten å skrive noe, kommer «+ Vare» tilbake.
grupperEl.liste.addEventListener('focusout', function (event) {
  if (event.target.closest('.vare-skjema') && !event.target.value.trim()) {
    setTimeout(visGrupper, 0); // vent til trykket på en annen knapp er ferdig
  }
});

// ----------------------------------------------------------
// ALLE KNAPPENE PÅ SIDEN
// ----------------------------------------------------------
grupperEl.side.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const handling = knapp.dataset.handling;

  if (handling === 'ny-vare') {
    aapneVareFelt(knapp.dataset.nr);
    return;
  }

  if (handling === 'angre') {
    if (forrigeRegler) {
      lagreMineRegler(forrigeRegler);
      merkUlagret();
      forrigeRegler = null;
      visGrupper();
    }
    grupperEl.melding.hidden = true;
    return;
  }

  const foer = hentMineRegler();
  const nye = kopi(foer);
  const nr = Number(knapp.dataset.nr);

  if (handling === 'fjern-vare') {
    const navn = knapp.dataset.navn;
    nye.grupper[nr] = nye.grupper[nr].filter(function (v) { return v !== navn; });
    lagreGrupper(nye, foer); // grupper med bare én vare igjen fjernes av ryddRegler
    visGrupperMelding(nye.grupper[nr].length < 2
      ? 'Fjernet ' + navn + '. Gruppen hadde bare én vare igjen, og ble fjernet.'
      : 'Fjernet ' + navn + '.', true);
  } else if (handling === 'slett-gruppe') {
    nye.grupper.splice(nr, 1);
    lagreGrupper(nye, foer);
    visGrupperMelding('Gruppen er slettet.', true);
  } else if (handling === 'fjern-basis') {
    const navn = knapp.dataset.navn;
    nye.basisvarer = nye.basisvarer.filter(function (b) { return b !== navn; });
    lagreGrupper(nye, foer);
    visGrupperMelding('Fjernet ' + navn + ' fra basisvarene.', true);
  }
});

// ----------------------------------------------------------
// HENT STANDARDLISTA PÅ NYTT
// Legger til det som mangler. Ingenting tas bort.
// ----------------------------------------------------------
grupperEl.knappStandard.addEventListener('click', function () {
  const foer = hentMineRegler();
  const nye = kopi(foer);
  standardRegler.grupper.forEach(function (gruppe) {
    nye.grupper = leggTilGruppe(nye.grupper, gruppe, false).grupper;
  });
  standardRegler.basisvarer.forEach(function (b) {
    if (!nye.basisvarer.includes(b)) nye.basisvarer.push(b);
  });

  if (JSON.stringify(nye) === JSON.stringify(foer)) {
    visGrupperMelding('Du har allerede alt fra standardlista.');
    return;
  }
  lagreGrupper(nye, foer);
  visGrupperMelding('Standardlista er lagt til.', true);
});
