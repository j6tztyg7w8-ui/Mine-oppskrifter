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

// Kryss-ikonet (brukes også av grupper.js)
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
  // «9 varer · 4 i kjøleskapet» under overskriften
  const iKjoleskap = kjokken.filter(function (v) { return v.sted === 'Kjøleskap'; }).length;
  document.getElementById('kjokken-undertittel').textContent = kjokken.length
    ? kjokken.length + (kjokken.length === 1 ? ' vare' : ' varer') + ' · ' + iKjoleskap + ' i kjøleskapet'
    : 'Ingen varer ennå';

  if (kjokken.length === 0) {
    kjEl.lister.innerHTML = '<p class="dempet">Kjøkkenet er tomt. Skriv inn det du har, for eksempel egg, løk og ris.</p>';
    return;
  }

  // Én seksjon per sted, med varene sortert alfabetisk.
  // Hver vare er en rad. Trykk på raden for å se variantene.
  kjEl.lister.innerHTML = STEDER.map(function (sted) {
    const varer = kjokken
      .filter(function (v) { return v.sted === sted; })
      .sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });
    if (varer.length === 0) return '';

    return `
      <section class="vare-seksjon">
        <h2 class="gruppe-tittel">${sted} · ${varer.length}</h2>
        <ul class="vare-rader">
          ${varer.map(vareRadHtml).join('')}
        </ul>
      </section>`;
  }).join('');

  // Tallene for «Standard (Matvaretabellen)» trenger tabellen
  if (apenVare && typeof matvarer !== 'undefined' && !matvarer && typeof hentMatvarer === 'function') {
    hentMatvarer().then(visVarer).catch(function () { /* uten nett: uten tall */ });
  }
}

// ----------------------------------------------------------
// VARIANTER (versjon 15)
// En vare i kjøkkenet kan ha varianter: «Standard (Matvaretabellen)»
// og varene fra Mine varer som er koblet til den (kjokken.js).
// Den du velger, brukes i næringen for alle oppskrifter, i «Lag et
// måltid» og når du logger. Valget er det samme som «valgt av deg»
// på næringskortet (naering.js).
// ----------------------------------------------------------
let apenVare = null; // navnet på varen som er åpen

const PIL_HOYRE = '<svg class="vare-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

// Matvaren for en id, også før Matvaretabellen er lastet
function varenMedId(id) {
  if (typeof matvareMedId === 'function' && matvareMedId(id)) return matvareMedId(id);
  const mine = typeof hentMineVarer === 'function' ? hentMineVarer() : [];
  return mine.find(function (v) { return v.id === id; }) || null;
}

// Hva som er valgt for kjøkkenvaren: undefined (standard), en id, eller null (ikke regn med)
function valgtFor(navn) {
  if (typeof hentNaeringValg !== 'function') return undefined;
  return hentNaeringValg().koblinger[kjerneNavn(navn)];
}

function vareRadHtml(v) {
  const ider = variantIder(v.navn); // kjokken.js
  const valgt = valgtFor(v.navn);
  const brukt = valgt ? varenMedId(valgt) : null;
  const under = valgt === null ? 'Ikke regnet med i næringen'
    : brukt ? 'Bruker: ' + brukt.navn
    : 'Standard fra Matvaretabellen';
  const apen = apenVare === v.navn;
  return `
    <li class="vare-rad-boks${apen ? ' apen' : ''}">
      <button type="button" class="vare-rad" data-handling="apne-vare" data-navn="${trygg(v.navn)}" aria-expanded="${apen}">
        <span class="vare-rad-tekst"><strong>${trygg(v.navn)}</strong><span class="dempet liten">${trygg(under)}</span></span>
        ${ider.length ? `<span class="variant-merke">${ider.length + 1} varianter</span>` : ''}
        ${PIL_HOYRE}
      </button>
      ${apen ? variantPanelHtml(v, ider, valgt) : ''}
    </li>`;
}

function per100Tekst(m) {
  return rundAv(m.protein || 0) + ' g protein · ' + rundAv(m.fiber || 0) + ' g fiber / 100 g';
}

function variantKortHtml(id, tittel, tekst, merke, valgt) {
  return `
    <button type="button" class="variant-kort" role="radio" aria-checked="${valgt}" data-handling="velg-variant" data-id="${trygg(id)}">
      <span class="vei-rund" aria-hidden="true"></span>
      <span class="variant-tekst"><strong>${trygg(tittel)}</strong><span class="dempet liten">${trygg(tekst)}</span></span>
      ${merke ? `<span class="variant-kilde">${trygg(merke)}</span>` : ''}
    </button>`;
}

function variantPanelHtml(v, ider, valgt) {
  // Standard: det appen velger selv (som på næringskortet uten ditt valg)
  const standard = typeof finnMatvare === 'function' && typeof matvarer !== 'undefined' && matvarer ? finnMatvare(v.navn) : null;
  const kort = [variantKortHtml('', 'Standard (Matvaretabellen)',
    standard ? per100Tekst(standard) + (standard.egen ? ' · ' + standard.navn : '') : (typeof matvarer !== 'undefined' && matvarer ? 'Fant ingen i tabellen' : 'Laster tallene …'),
    standard && standard.egen ? 'Mine varer' : 'Tabell', valgt === undefined)];
  ider.forEach(function (id) {
    const m = varenMedId(id);
    if (m) kort.push(variantKortHtml(id, m.navn, per100Tekst(m), m.strekkode ? 'Strekkode' : 'Skrevet inn', valgt === id));
  });
  // Valgt på næringskortet, men ikke en av variantene
  if (valgt && !ider.includes(valgt)) {
    const m = varenMedId(valgt);
    kort.push(variantKortHtml(valgt, m ? m.navn : 'Ukjent vare', 'Valgt på næringskortet' + (m ? ' · ' + per100Tekst(m) : ''), 'Valgt av deg', true));
  }
  if (valgt === null) kort.push(variantKortHtml('ikke-med', 'Ikke regn med', 'Valgt på næringskortet', '', true));

  return `
    <div class="variant-panel">
      <div class="variant-liste" role="radiogroup" aria-label="Varianter av ${trygg(v.navn)}">${kort.join('')}</div>
      <div class="variant-knapper">
        <button type="button" class="knapp sekundaer" data-handling="variant-skann">${SKANN_IKON}Skann</button>
        <button type="button" class="knapp sekundaer" data-handling="variant-skriv">${SKRIV_IKON}Skriv inn</button>
      </div>
      <form class="variant-skjema logg-skjema" hidden></form>
      <button type="button" class="tekstknapp fjern-vare" data-handling="fjern-vare" data-navn="${trygg(v.navn)}">Fjern ${trygg(v.navn)} fra kjøkkenet</button>
    </div>`;
}

const SKANN_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M8 8v8M11 8v8M14 8v8M17 8v8"/></svg>';
const SKRIV_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20h4L19 9l-4-4L4 16z"/></svg>';

// Velger en variant (samme som «valgt av deg» på næringskortet)
function velgVariant(navn, id) {
  const valg = hentNaeringValg(); // naering.js
  const kjerne = kjerneNavn(navn);
  if (id === '') delete valg.koblinger[kjerne];
  else if (id !== 'ikke-med') valg.koblinger[kjerne] = id;
  lagreNaeringValg(valg); // naering.js (merker også «ikke lagret i iCloud»)
  visVarer();
  if (tilstand.valgt) visIngredienser(); // åpen oppskrift (app.js)
}

// «Skann» og «Skriv inn»: strekkode-skjemaet (openfoodfacts.js) i panelet.
// Varen kobles til kjøkkenvaren du står på.
function startVariantSkjema(navn, utenKode) {
  const boks = kjEl.lister.querySelector('.vare-rad-boks.apen .variant-skjema');
  if (!boks) return;
  kjEl.lister.querySelector('.vare-rad-boks.apen .variant-knapper').hidden = true;
  startStrekkode(boks, {
    utenKode: utenKode, kobling: kjerneNavn(navn), lagreTekst: 'Lagre som variant',
    ferdig: function (vare, okt) {
      visVarer();
      visKjokkenMelding(okt.kobling === kjerneNavn(navn)
        ? 'La til ' + trygg(vare.navn) + ' som variant av ' + trygg(navn) + '. Trykk på den for å bruke den.'
        : 'Lagret ' + trygg(vare.navn) + ' i Mine varer.');
    },
    avbrutt: function () { visVarer(); }
  });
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

// Trykk på en vare for å se variantene, og knappene i panelet
kjEl.lister.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const h = knapp.dataset.handling;
  if (h === 'apne-vare') {
    if (typeof avsluttStrekkode === 'function') avsluttStrekkode();
    apenVare = apenVare === knapp.dataset.navn ? null : knapp.dataset.navn;
    visVarer();
    return;
  }
  if (h === 'velg-variant') velgVariant(apenVare, knapp.dataset.id);
  if (h === 'variant-skann') startVariantSkjema(apenVare, false);
  if (h === 'variant-skriv') startVariantSkjema(apenVare, true);
  if (h === 'fjern-vare') fjernVare(knapp.dataset.navn);
});

function fjernVare(navn) {
  const kjokken = hentKjokken();
  const plass = kjokken.findIndex(function (v) { return v.navn === navn; });
  if (plass < 0) return;
  if (typeof avsluttStrekkode === 'function') avsluttStrekkode();
  apenVare = null;
  sistFjernet = { vare: kjokken[plass], plass: plass };
  kjokken.splice(plass, 1); // splice fjerner ett element fra lista
  brukNyttKjokken(kjokken);
  visKjokkenMelding('Fjernet ' + trygg(sistFjernet.vare.navn) + '. <button type="button" class="angre-knapp" data-handling="angre">Angre</button>');
}

// Når alle skriptene er lastet: tegn på nytt (med varianter og næring)
document.addEventListener('DOMContentLoaded', function () {
  if (!document.getElementById('side-hva-har-jeg').hidden) visVarer();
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

// «Lagre i iCloud» øverst på siden gjør det samme som på Annet:
// lagrer alt (også kjøkkenet) med snarveien «Lagre oppskrifter».
// Selve lagringen ligger i annet.js.
kjEl.knappLagre.addEventListener('click', function () {
  lagreIIcloud(function (tekst) { visKjokkenMelding(trygg(tekst)); });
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
