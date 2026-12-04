// ==========================================================
// grupper.js – siden «Ingrediensgrupper» (under Annet)
// ==========================================================
// Her lager du dine egne grupper og basisvarer, og skjuler
// standardgrupper du ikke er enig i. Alt lagres med
// lagreMineRegler() i kjokken.js, og følger med fila i iCloud.

'use strict';

const grupperEl = {
  mine: document.getElementById('mine-grupper'),
  skjemaGruppe: document.getElementById('skjema-ny-gruppe'),
  nyGruppe: document.getElementById('ny-gruppe'),
  basis: document.getElementById('mine-basisvarer'),
  skjemaBasis: document.getElementById('skjema-ny-basis'),
  nyBasis: document.getElementById('ny-basis'),
  standardBasis: document.getElementById('standard-basis'),
  standard: document.getElementById('standard-grupper'),
  melding: document.getElementById('grupper-melding')
};

const KRYSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

// Én gruppe som et kort: «løk · gul løk · rødløk» og en knapp til høyre.
function gruppeKort(gruppe, knappHtml, skjult) {
  return `
    <div class="gruppekort${skjult ? ' skjult' : ''}">
      <span class="gruppevarer">${gruppe.map(trygg).join(' · ')}</span>
      ${knappHtml}
    </div>`;
}

function visGrupper() {
  const mine = hentMineRegler();
  grupperEl.melding.hidden = true;

  // Dine egne grupper
  grupperEl.mine.innerHTML = mine.grupper.length === 0
    ? '<p class="tom-tekst">Ingen egne grupper ennå.</p>'
    : mine.grupper.map(function (gruppe, nr) {
        return gruppeKort(gruppe,
          `<button type="button" class="ikonknapp" data-handling="fjern-gruppe" data-nr="${nr}" aria-label="Fjern gruppen">${KRYSS}</button>`);
      }).join('');

  // Dine egne basisvarer, som piller (samme stil som i kjøkkenet)
  grupperEl.basis.innerHTML = mine.basisvarer.length === 0
    ? '<p class="tom-tekst">Ingen egne basisvarer ennå.</p>'
    : mine.basisvarer.map(function (navn) {
        return `<button type="button" class="vare" data-handling="fjern-basis" data-navn="${trygg(navn)}" aria-label="Fjern ${trygg(navn)}">
                  <span>${trygg(navn)}</span>${KRYSS}
                </button>`;
      }).join('');

  grupperEl.standardBasis.textContent = standardRegler.basisvarer.join(', ');

  // Standardgruppene, med Skjul/Vis
  grupperEl.standard.innerHTML = standardRegler.grupper.map(function (gruppe) {
    const nokkel = gruppeNokkel(gruppe);
    const skjult = mine.skjulte.includes(nokkel);
    return gruppeKort(gruppe,
      `<button type="button" class="liten-knapp" data-handling="skjul" data-nokkel="${trygg(nokkel)}" aria-pressed="${skjult}">${skjult ? 'Vis' : 'Skjul'}</button>`,
      skjult);
  }).join('');
}

// Lagrer, merker at iCloud-fila ikke er à jour, og tegner på nytt.
function lagreOgVis(regler) {
  lagreMineRegler(regler); // kjokken.js
  merkUlagret();           // annet.js
  visGrupper();
}

function visGrupperFeil(tekst) {
  grupperEl.melding.textContent = tekst;
  grupperEl.melding.hidden = false;
}

// Ny gruppe: «kesam, cottage cheese» → ["kesam", "cottage cheese"]
grupperEl.skjemaGruppe.addEventListener('submit', function (event) {
  event.preventDefault();
  const varer = grupperEl.nyGruppe.value.split(',').map(normaliser).filter(Boolean);
  if (varer.length < 2) {
    visGrupperFeil('En gruppe trenger minst to varer, med komma mellom.');
    return;
  }
  const regler = hentMineRegler();
  regler.grupper.push(varer);
  grupperEl.nyGruppe.value = '';
  lagreOgVis(regler);
});

// Ny basisvare
grupperEl.skjemaBasis.addEventListener('submit', function (event) {
  event.preventDefault();
  const navn = normaliser(grupperEl.nyBasis.value);
  if (!navn) return;
  const regler = hentMineRegler();
  if (!regler.basisvarer.includes(navn) && !standardRegler.basisvarer.includes(navn)) {
    regler.basisvarer.push(navn);
  }
  grupperEl.nyBasis.value = '';
  lagreOgVis(regler);
});

// Alle knappene på siden
document.getElementById('side-grupper').addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const regler = hentMineRegler();

  switch (knapp.dataset.handling) {
    case 'fjern-gruppe':
      regler.grupper.splice(Number(knapp.dataset.nr), 1);
      break;
    case 'fjern-basis':
      regler.basisvarer = regler.basisvarer.filter(function (b) { return b !== knapp.dataset.navn; });
      break;
    case 'skjul': {
      const nokkel = knapp.dataset.nokkel;
      if (regler.skjulte.includes(nokkel)) {
        regler.skjulte = regler.skjulte.filter(function (s) { return s !== nokkel; });
      } else {
        regler.skjulte.push(nokkel);
      }
      break;
    }
    default:
      return;
  }
  lagreOgVis(regler);
});
