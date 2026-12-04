// ==========================================================
// oda.js – handlelista «Til Oda»
// ==========================================================
// Når du mangler en ingrediens, trykker du «+ Oda». Da havner
// den her, sammen med hvilken oppskrift den er til og hvor mye
// du trenger (regnet om til porsjonene du valgte).
// Lista kopieres som tekst (ODA-LISTE) og limes inn i
// Oda-handlelista, som legger varene i handlekurven.

'use strict';

const ODA_NOKKEL = 'odaListe';
const ODA_LENKE_NOKKEL = 'odaLenke';

// ----------------------------------------------------------
// DATA
// Hver vare: { navn, mengde, oppskrift, oppskriftId }
//   mengde:    ferdig tekst, f.eks. «1,5 dl» (kan være tom)
//   oppskrift: tittelen, så lista er lesbar også i Oda
// ----------------------------------------------------------
function hentOda() {
  try {
    const liste = JSON.parse(localStorage.getItem(ODA_NOKKEL) || '[]');
    return Array.isArray(liste) ? liste : [];
  } catch (feil) {
    return [];
  }
}

function lagreOda(liste) {
  localStorage.setItem(ODA_NOKKEL, JSON.stringify(liste));
  visOdaAntall();
}

// Rydder lista fra fila i iCloud: bare varer med navn.
function validerOda(liste) {
  return (Array.isArray(liste) ? liste : [])
    .filter(function (v) { return v && typeof v.navn === 'string' && v.navn.trim(); })
    .map(function (v) {
      return {
        navn: normaliser(v.navn),
        mengde: typeof v.mengde === 'string' ? v.mengde : '',
        oppskrift: typeof v.oppskrift === 'string' ? v.oppskrift : '',
        oppskriftId: typeof v.oppskriftId === 'string' ? v.oppskriftId : ''
      };
    });
}

// Lenken til Oda-handlelista (en Claude-artefakt). Lagres bare her
// og i fila i iCloud, ikke i repoet.
function hentOdaLenke() {
  return localStorage.getItem(ODA_LENKE_NOKKEL) || '';
}

// Samme vare fra samme oppskrift regnes som én vare.
function sammeVare(a, oppskriftId, navn) {
  return a.oppskriftId === oppskriftId && a.navn === kjerneNavn(navn);
}

function erIOda(oppskriftId, navn) {
  return hentOda().some(function (v) { return sammeVare(v, oppskriftId, navn); });
}

// Legger til en vare, eller oppdaterer mengden hvis den finnes.
function leggIOda(oppskrift, ingrediens, porsjoner) {
  const liste = hentOda();
  const vare = {
    navn: kjerneNavn(ingrediens.navn),
    mengde: regnOmMengde(ingrediens, oppskrift.porsjoner, porsjoner),
    oppskrift: oppskrift.tittel,
    oppskriftId: oppskrift.id
  };
  const plass = liste.findIndex(function (v) { return sammeVare(v, oppskrift.id, ingrediens.navn); });
  if (plass >= 0) liste[plass] = vare;
  else liste.push(vare);
  lagreOda(liste);
}

function fjernFraOda(oppskriftId, navn) {
  lagreOda(hentOda().filter(function (v) { return !sammeVare(v, oppskriftId, navn); }));
}

// Endrer du porsjonene, følger mengdene i lista etter.
function oppdaterOdaPorsjoner(oppskrift, porsjoner) {
  const liste = hentOda();
  let endret = false;
  liste.forEach(function (v) {
    if (v.oppskriftId !== oppskrift.id) return;
    const ing = oppskrift.ingredienser.find(function (i) { return kjerneNavn(i.navn) === v.navn; });
    if (ing) {
      v.mengde = regnOmMengde(ing, oppskrift.porsjoner, porsjoner);
      endret = true;
    }
  });
  if (endret) lagreOda(liste);
}

// Legger alle manglende varer fra en oppskrift i lista
// (med oppskriftens vanlige porsjoner). Svaret er antall nye.
function leggManglendeIOda(oppskrift, manglerNavn) {
  let nye = 0;
  oppskrift.ingredienser.forEach(function (ing) {
    if (!manglerNavn.includes(ing.navn)) return;
    if (!erIOda(oppskrift.id, ing.navn)) nye++;
    leggIOda(oppskrift, ing, oppskrift.porsjoner);
  });
  return nye;
}

// Teksten som kopieres. Etter varene kommer det du HAR, så
// Oda-handlelista ikke foreslår ting du allerede har hjemme.
function odaTekst() {
  const linjer = ['ODA-LISTE'];
  hentOda().forEach(function (v) {
    linjer.push(v.navn + ' | ' + v.mengde + ' | ' + v.oppskrift);
  });

  const kjokken = hentKjokken(); // kjokken.js
  if (kjokken.length) {
    linjer.push('', 'HAR');
    STEDER.forEach(function (sted) {
      const varer = kjokken.filter(function (v) { return v.sted === sted; }).map(function (v) { return v.navn; });
      if (varer.length) linjer.push(sted.toLowerCase() + ': ' + varer.join(', '));
    });
  }
  return linjer.join('\n');
}

// ----------------------------------------------------------
// SIDEN «TIL ODA»
// ----------------------------------------------------------
const odaEl = {
  side: document.getElementById('side-til-oda'),
  grupper: document.getElementById('oda-grupper'),
  tomKnapp: document.getElementById('knapp-tom-oda'),
  melding: document.getElementById('oda-melding'),
  tekst: document.getElementById('oda-tekst'),
  kopier: document.getElementById('knapp-kopier-oda'),
  kopierHint: document.getElementById('oda-kopier-hint'),
  lenkeSkjema: document.getElementById('skjema-oda-lenke'),
  lenke: document.getElementById('oda-lenke'),
  menyAntall: document.getElementById('oda-antall')
};

const ODA_KRYSS = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

let forrigeOda = null;     // lista før «Tøm» eller fjerning, for Angre
let odaTidtaker = null;

function visOda() {
  const liste = hentOda();
  odaEl.tomKnapp.hidden = liste.length === 0;
  odaEl.kopier.disabled = liste.length === 0;

  if (liste.length === 0) {
    odaEl.grupper.innerHTML = '<p class="tom-boks">Lista er tom. Trykk «+ Oda» på en ingrediens du mangler, eller «Legg manglende i Oda-lista» under «Hva har jeg?».</p>';
  } else {
    // Grupperer på oppskrift, i den rekkefølgen de ble lagt til
    const oppskrifter = [];
    liste.forEach(function (v) { if (!oppskrifter.includes(v.oppskrift)) oppskrifter.push(v.oppskrift); });

    odaEl.grupper.innerHTML = oppskrifter.map(function (tittel) {
      const varer = liste.filter(function (v) { return v.oppskrift === tittel; });
      return `
        <section class="oda-gruppe">
          <h2 class="gruppe-tittel">${trygg(tittel || 'Uten oppskrift')}</h2>
          <ul class="oda-varer">
            ${varer.map(function (v) {
              return `<li>
                <span class="ingrediensnavn">${trygg(v.navn)}</span>
                <span class="mengde">${trygg(v.mengde)}</span>
                <button type="button" class="ikonknapp" data-handling="fjern" data-id="${trygg(v.oppskriftId)}" data-navn="${trygg(v.navn)}" aria-label="Fjern ${trygg(v.navn)}">${ODA_KRYSS}</button>
              </li>`;
            }).join('')}
          </ul>
        </section>`;
    }).join('');
  }

  odaEl.tekst.textContent = odaTekst();
  odaEl.lenke.value = hentOdaLenke();
  odaEl.kopierHint.textContent = hentOdaLenke()
    ? 'Der holder du fingeren i feltet og velger «Lim inn».'
    : 'Legg inn lenken under «Lenke til Oda-handlelista», så åpnes den også.';
}

// Tallet ved «Til Oda» i menyen
function visOdaAntall() {
  const antall = hentOda().length;
  odaEl.menyAntall.textContent = antall || '';
  odaEl.menyAntall.hidden = antall === 0;
}

function visOdaMelding(tekst, medAngre) {
  odaEl.melding.innerHTML = trygg(tekst) +
    (medAngre ? ' <button type="button" class="angre-knapp" data-handling="angre">Angre</button>' : '');
  odaEl.melding.hidden = false;
  clearTimeout(odaTidtaker);
  odaTidtaker = setTimeout(function () { odaEl.melding.hidden = true; }, 6000);
}

odaEl.side.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;

  if (knapp.dataset.handling === 'fjern') {
    forrigeOda = hentOda();
    fjernFraOda(knapp.dataset.id, knapp.dataset.navn);
    visOda();
    visOdaMelding('Fjernet ' + knapp.dataset.navn + '.', true);
  }
  if (knapp.dataset.handling === 'angre' && forrigeOda) {
    lagreOda(forrigeOda);
    forrigeOda = null;
    odaEl.melding.hidden = true;
    visOda();
  }
});

odaEl.tomKnapp.addEventListener('click', function () {
  forrigeOda = hentOda();
  lagreOda([]);
  visOda();
  visOdaMelding('Lista er tømt.', true);
});

// Kopierer teksten og åpner Oda-handlelista.
// Kopieringen må skje rett etter trykket, ellers nekter iPhone.
odaEl.kopier.addEventListener('click', async function () {
  const lenke = hentOdaLenke();
  // Åpner vinduet med en gang (også før kopieringen er ferdig),
  // ellers kan Safari stoppe det som en «popup».
  const vindu = lenke ? window.open(lenke, '_blank') : null;
  try {
    await kopier(odaTekst());
    visOdaMelding(vindu ? 'Kopiert. Lim inn i Oda-handlelista.' : 'Kopiert. Nå kan du lime inn i Oda-handlelista.');
  } catch (feil) {
    // Ingen tilgang til utklippstavla: vis teksten så du kan kopiere selv
    odaEl.tekst.closest('details').open = true;
    visOdaMelding('Klarte ikke å kopiere. Merk teksten under og kopier den selv.');
  }
});

// Kopierer tekst til utklippstavla. Den nye måten (navigator.clipboard)
// finnes bare på https-sider. Den gamle måten (et skjult tekstfelt og
// execCommand) brukes som reserve.
async function kopier(tekst) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(tekst);
  }
  const felt = document.createElement('textarea');
  felt.value = tekst;
  felt.setAttribute('readonly', '');
  felt.style.position = 'fixed';
  felt.style.opacity = '0';
  document.body.appendChild(felt);
  felt.select();
  const ok = document.execCommand('copy');
  felt.remove();
  if (!ok) throw new Error('Kopiering ble avvist');
}

// Lagre lenken til Oda-handlelista
odaEl.lenkeSkjema.addEventListener('submit', function (event) {
  event.preventDefault();
  const lenke = odaEl.lenke.value.trim();
  if (lenke && !/^https:\/\//.test(lenke)) {
    visOdaMelding('Lenken må begynne med https://');
    return;
  }
  if (lenke) localStorage.setItem(ODA_LENKE_NOKKEL, lenke);
  else localStorage.removeItem(ODA_LENKE_NOKKEL);
  merkUlagret(); // annet.js
  visOda();
  visOdaMelding(lenke ? 'Lenken er lagret.' : 'Lenken er fjernet.');
});

visOdaAntall();
