// ==========================================================
// hva-har-jeg.js – siden «Hva har jeg?»
// ==========================================================
// Tegner kjøkkenet ditt (varer i kjøleskap og skap) og
// forslagene til hva du kan lage. Selve utregningen ligger
// i kjokken.js (beregnForslag).

'use strict';

const kjEl = {
  skjema: document.getElementById('kjokken-skjema'),
  nyVare: document.getElementById('ny-vare'),
  stedValg: document.getElementById('sted-valg'),
  lister: document.getElementById('kjokken-lister'),
  melding: document.getElementById('kjokken-melding'),
  forslag: document.getElementById('forslag'),
  knappLagre: document.getElementById('knapp-lagre-kjokken')
};

let valgtSted = 'Kjøleskap'; // hvor nye varer legges
let sistFjernet = null;      // { vare, plass } så «Angre» kan legge den tilbake
let meldingTidtaker = null;  // så meldingen forsvinner av seg selv

// Kryss-ikonet på hver vare
const KRYSS_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

// Tegner hele siden. Kalles fra app.js når du går hit.
function visKjokken() {
  visStedValg();
  visVarer();
  visForslag();
}

// ----------------------------------------------------------
// VARENE
// ----------------------------------------------------------
function visVarer() {
  const kjokken = hentKjokken();

  if (kjokken.length === 0) {
    kjEl.lister.innerHTML = '<p class="dempet">Kjøkkenet er tomt. Skriv inn det du har, for eksempel egg, løk og ris.</p>';
    return;
  }

  // Én seksjon per sted, med varene sortert alfabetisk
  kjEl.lister.innerHTML = STEDER.map(function (sted) {
    const varer = kjokken
      .filter(function (v) { return v.sted === sted; })
      .sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });
    if (varer.length === 0) return '';

    return `
      <section class="vare-seksjon">
        <h2 class="gruppe-tittel">${sted} · ${varer.length}</h2>
        <div class="varer">
          ${varer.map(function (v) {
            return `<button type="button" class="vare" data-navn="${trygg(v.navn)}" aria-label="Fjern ${trygg(v.navn)}">
                      <span>${trygg(v.navn)}</span>${KRYSS_IKON}
                    </button>`;
          }).join('')}
        </div>
      </section>`;
  }).join('');
}

function visStedValg() {
  kjEl.stedValg.querySelectorAll('button').forEach(function (knapp) {
    knapp.setAttribute('aria-pressed', knapp.dataset.sted === valgtSted);
  });
}

// Lagrer en ny kjøkkenliste og tegner alt på nytt.
// Kalles også fra annet.js når kjøkkenet hentes fra iCloud.
function brukNyttKjokken(liste, fraIcloud) {
  lagreKjokken(liste);
  if (!fraIcloud) merkUlagret(); // annet.js
  visVarer();
  visForslag();
  if (tilstand.valgt) visIngredienser(); // oppdaterer «Har» på åpen oppskrift (app.js)
}

// Viser en kort melding, eventuelt med «Angre»-knapp.
function visKjokkenMelding(html) {
  kjEl.melding.innerHTML = html;
  kjEl.melding.hidden = false;
  clearTimeout(meldingTidtaker);
  // Etter 6 sekunder forsvinner meldingen
  meldingTidtaker = setTimeout(function () {
    kjEl.melding.hidden = true;
    sistFjernet = null;
  }, 6000);
}

// Legg til vare (knappen «Legg til» eller Retur på tastaturet)
kjEl.skjema.addEventListener('submit', function (event) {
  event.preventDefault(); // hindrer at siden lastes på nytt
  const navn = normaliser(kjEl.nyVare.value);
  if (!navn) return;

  const kjokken = hentKjokken();
  const finnes = kjokken.find(function (v) { return v.navn === navn; });
  if (finnes) {
    visKjokkenMelding('Du har allerede ' + trygg(navn) + ' i ' + finnes.sted.toLowerCase() + '.');
  } else {
    kjokken.push({ navn: navn, sted: valgtSted });
    brukNyttKjokken(kjokken);
    kjEl.melding.hidden = true;
  }
  kjEl.nyVare.value = '';
  kjEl.nyVare.focus(); // tastaturet blir stående, så du kan skrive neste vare
});

// Velg Kjøleskap eller Skap
kjEl.stedValg.addEventListener('click', function (event) {
  const knapp = event.target.closest('button');
  if (!knapp) return;
  valgtSted = knapp.dataset.sted;
  visStedValg();
});

// Trykk på en vare for å fjerne den
kjEl.lister.addEventListener('click', function (event) {
  const knapp = event.target.closest('.vare');
  if (!knapp) return;
  const kjokken = hentKjokken();
  const plass = kjokken.findIndex(function (v) { return v.navn === knapp.dataset.navn; });
  if (plass < 0) return;

  sistFjernet = { vare: kjokken[plass], plass: plass };
  kjokken.splice(plass, 1); // splice fjerner ett element fra lista
  brukNyttKjokken(kjokken);
  visKjokkenMelding('Fjernet ' + trygg(sistFjernet.vare.navn) + '. <button type="button" class="angre-knapp" data-handling="angre">Angre</button>');
});

// «Angre» legger varen tilbake der den var
kjEl.melding.addEventListener('click', function (event) {
  if (!event.target.closest('[data-handling="angre"]') || !sistFjernet) return;
  const kjokken = hentKjokken();
  kjokken.splice(sistFjernet.plass, 0, sistFjernet.vare);
  sistFjernet = null;
  brukNyttKjokken(kjokken);
  kjEl.melding.hidden = true;
});

// «Lagre i iCloud» øverst på siden: kjøkkenet alene, med snarveien
// «Lagre kjøkken» (snarveier.js). Ingen delingsmeny.
// (Kjøkkenet er også med i oppskrifter.json.)
kjEl.knappLagre.addEventListener('click', async function () {
  const innhold = {
    app: 'oppskriftsbok',
    type: 'kjokken',
    versjon: 5,
    lagret: new Date().toISOString(),
    kjokken: hentKjokken()
  };
  try {
    await lagreViaSnarvei(JSON.stringify(innhold, null, 2), 'Lagre kjøkken');
    visKjokkenMelding('Kopiert. Snarveien «Lagre kjøkken» lagrer nå kjøkkenet i iCloud.');
  } catch (feil) {
    visKjokkenMelding(trygg('Fikk ikke kopiert til utklippstavla: ' + feil.message));
  }
});

// ----------------------------------------------------------
// FORSLAGENE
// ----------------------------------------------------------
function visForslag() {
  const kjokken = hentKjokken();

  if (kjokken.length === 0) {
    kjEl.forslag.innerHTML = '<p class="dempet">Legg inn det du har, så ser du her hva du kan lage.</p>';
    return;
  }

  const forslag = beregnForslag(tilstand.oppskrifter, kjokken);
  if (forslag.length === 0) {
    kjEl.forslag.innerHTML = '<p class="dempet">Ingen oppskrifter passer med det du har ennå.</p>';
    return;
  }

  // Hvert forslag er et kort med en lenke til oppskriften, og en knapp
  // som legger det som mangler i Oda-lista.
  // Bredden på den grønne stolpen settes direkte i style.
  kjEl.forslag.innerHTML = forslag.map(function (f) {
    const mangler = f.mangler.length ? 'Mangler: ' + f.mangler.join(', ') : 'Du har alt';
    const alleILista = f.mangler.every(function (navn) { return erIOda(f.oppskrift.id, navn); }); // oda.js
    const odaKnapp = f.mangler.length === 0 ? '' : `
        <button type="button" class="oda-knapp bred" data-handling="manglende-i-oda" data-id="${trygg(f.oppskrift.id)}" aria-pressed="${alleILista}">
          ${alleILista ? '✓ Det som mangler er i Oda-lista' : '+ Legg manglende i Oda-lista'}
        </button>`;
    return `
      <div class="forslagskort">
      <a class="forslag-lenke" href="#oppskrift/${encodeURIComponent(f.oppskrift.id)}">
        <span class="forslag-topp">
          <span class="forslag-tittel">${trygg(f.oppskrift.tittel)}</span>
          <span class="prosent">${f.prosent} %</span>
        </span>
        <span class="stolpe" aria-hidden="true"><span style="width:${f.prosent}%"></span></span>
        <span class="forslag-info">${f.har} av ${f.antall} · ${trygg(mangler)}</span>
        ${f.kanFunke.length ? `<span class="kan-funke">Kan funke: ${trygg(f.kanFunke.join(', '))}</span>` : ''}
      </a>
      ${odaKnapp}
      </div>`;
  }).join('');
}

// «Legg manglende i Oda-lista»
kjEl.forslag.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling="manglende-i-oda"]');
  if (!knapp) return;
  const oppskrift = tilstand.oppskrifter.find(function (o) { return o.id === knapp.dataset.id; });
  const forslag = beregnForslag([oppskrift], hentKjokken())[0];
  const nye = leggManglendeIOda(oppskrift, forslag.mangler); // oda.js
  visForslag();
  visKjokkenMelding(nye
    ? nye + (nye === 1 ? ' vare' : ' varer') + ' lagt i Oda-lista. <a href="#til-oda" class="angre-knapp">Se lista</a>'
    : 'Det som mangler er allerede i Oda-lista.');
});
