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
  // «24 varer · 9 i kjøleskapet · 3 i fryseren» under overskriften
  // (kjøleskapet og fryseren, når det er noe der)
  const deler = [kjokken.length + (kjokken.length === 1 ? ' vare' : ' varer')];
  ['Kjøleskap', 'Fryser'].forEach(function (sted) {
    const antall = kjokken.filter(function (v) { return v.sted === sted; }).length;
    if (antall) deler.push(antall + ' i ' + STED_BESTEMT[sted]); // kjokken.js
  });
  document.getElementById('kjokken-undertittel').textContent = kjokken.length ? deler.join(' · ') : 'Ingen varer ennå';

  if (kjokken.length === 0) {
    kjEl.lister.innerHTML = '<p class="dempet">Kjøkkenet er tomt. Skriv inn det du har, for eksempel egg, løk og ris.</p>';
    return;
  }

  // Én seksjon per sted, med varene sortert alfabetisk.
  // Hver seksjon er en nedtrekksmeny (versjon 19): trykk på overskriften
  // for å åpne eller lukke den. Lukket viser den de første varene.
  // Hver vare er en rad. Trykk på raden for å se variantene.
  const apne = apneSteder();
  kjEl.lister.innerHTML = STEDER.map(function (sted, nr) {
    const varer = kjokken
      .filter(function (v) { return v.sted === sted; })
      .sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });
    if (varer.length === 0) return '';
    const apen = apne.includes(sted);
    const smak = varer.slice(0, 4).map(function (v) { return v.navn; }).join(', ') + (varer.length > 4 ? ' …' : '');

    return `
      <section class="vare-seksjon${apen ? ' apen' : ''}">
        <h2 class="seksjon-hode">
          <button type="button" class="seksjon-knapp" data-handling="seksjon" data-sted="${sted}" aria-expanded="${apen}" aria-controls="sted-liste-${nr}">
            <span class="seksjon-tekst">
              <span class="gruppe-tittel">${sted} · ${varer.length}</span>
              ${apen ? '' : `<span class="seksjon-smak">${trygg(smak)}</span>`}
            </span>
            <svg class="seksjon-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
          </button>
        </h2>
        <ul class="vare-rader" id="sted-liste-${nr}"${apen ? '' : ' hidden'}>
          ${apen ? varer.map(vareRadHtml).join('') : ''}
        </ul>
      </section>`;
  }).join('');

  // Tallene for «Standard (Matvaretabellen)» trenger tabellen
  if (apenVare && typeof matvarer !== 'undefined' && !matvarer && typeof hentMatvarer === 'function') {
    hentMatvarer().then(visVarer).catch(function () { /* uten nett: uten tall */ });
  }
}

// Hvilke steder er åpne? Huskes i localStorage («kjokkenApne»).
// Første gang er alle lukket, så lista blir kort.
function apneSteder() {
  try {
    const liste = JSON.parse(localStorage.getItem('kjokkenApne') || '[]');
    return Array.isArray(liste) ? liste.filter(function (s) { return STEDER.includes(s); }) : [];
  } catch (feil) {
    return [];
  }
}

function settStedApent(sted, apen) {
  const liste = apneSteder().filter(function (s) { return s !== sted; });
  if (apen) liste.push(sted);
  localStorage.setItem('kjokkenApne', JSON.stringify(liste));
}

// Trykk på «Kjøleskap · 14»: åpne eller lukk
function vekslSted(sted) {
  const apen = !apneSteder().includes(sted);
  settStedApent(sted, apen);
  // En åpen vare i et sted som lukkes, lukkes også
  if (!apen && apenVare && hentKjokken().some(function (v) { return v.navn === apenVare && v.sted === sted; })) {
    if (typeof avsluttStrekkode === 'function') avsluttStrekkode();
    apenVare = null;
  }
  visVarer();
  const knapp = kjEl.lister.querySelector('[data-handling="seksjon"][data-sted="' + sted + '"]');
  if (knapp) knapp.focus();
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
        <button type="button" class="knapp sekundaer variant-mine-knapp" data-handling="variant-mine" aria-expanded="false" aria-controls="variant-mine">${LISTE_IKON}Velg fra Mine varer</button>
        <button type="button" class="knapp sekundaer" data-handling="variant-skann">${SKANN_IKON}Skann</button>
        <button type="button" class="knapp sekundaer" data-handling="variant-skriv">${SKRIV_IKON}Skriv inn</button>
      </div>
      <div class="variant-mine" id="variant-mine" hidden>
        <label class="logg-bred"><span>Søk i Mine varer</span>
          <input id="variant-mine-sok" type="search" autocomplete="off" enterkeyhint="search" placeholder="Navn eller merke">
        </label>
        <ul class="naering-treff" id="variant-mine-treff"></ul>
      </div>
      <form class="variant-skjema logg-skjema" hidden></form>
      <label class="sted-rad flytt-rad"><span>Ligger i</span>
        ${stedValgHtml('data-flytt="' + trygg(v.navn) + '" aria-label="Flytt ' + trygg(v.navn) + ' til et annet sted"', v.sted)}
      </label>
      <button type="button" class="tekstknapp fjern-vare" data-handling="fjern-vare" data-navn="${trygg(v.navn)}">Fjern ${trygg(v.navn)} fra kjøkkenet</button>
    </div>`;
}

const SKANN_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 8V5h3M20 8V5h-3M4 16v3h3M20 16v3h-3M8 8v8M11 8v8M14 8v8M17 8v8"/></svg>';
const LISTE_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/></svg>';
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
  kjEl.lister.querySelector('.vare-rad-boks.apen .variant-mine').hidden = true;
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

// «Velg fra Mine varer» (versjon 18): treff fra Mine varer, de som
// passer navnet på kjøkkenvaren først. Varer som allerede er varianter
// av denne kjøkkenvaren, vises ikke.
function mineVarerTreff(kjokkenNavn, sok) {
  const kjerne = kjerneNavn(kjokkenNavn);
  const koblinger = hentVarekoblinger(); // kjokken.js
  const s = normaliser(sok);
  const treff = hentMineVarer().filter(function (v) { // openfoodfacts.js
    if (koblinger[v.id] === kjerne) return false;
    if (!s) return true;
    return normaliser(v.navn).includes(s) || (v.sok || []).some(function (x) { return normaliser(x).includes(s); });
  });
  // 0: navnet står som eget ord («Brød, grovt»), 1: inni et ord («Frøbrød»), 2: resten
  function plass(v) {
    if (navnPasser(kjokkenNavn, v.navn)) return 0; // openfoodfacts.js
    return normaliser(v.navn).includes(kjerne) ? 1 : 2;
  }
  treff.sort(function (a, b) {
    return plass(a) - plass(b) || a.navn.localeCompare(b.navn, 'nb');
  });
  return treff;
}

function visMineVarerTreff() {
  const liste = kjEl.lister.querySelector('#variant-mine-treff');
  if (!liste || !apenVare) return;
  const sok = kjEl.lister.querySelector('#variant-mine-sok').value;
  const koblinger = hentVarekoblinger();
  const treff = mineVarerTreff(apenVare, sok);
  if (!treff.length) {
    liste.innerHTML = `<li class="dempet liten">${hentMineVarer().length
      ? (sok.trim() ? 'Ingen treff i Mine varer.' : 'Alle varene i Mine varer er varianter av ' + trygg(apenVare) + ' fra før.')
      : 'Mine varer er tom. Bruk «Skann» eller «Skriv inn».'}</li>`;
    return;
  }
  liste.innerHTML = treff.slice(0, 30).map(function (v) {
    const annen = koblinger[v.id];
    const under = per100Tekst(v) + (annen ? ' · Variant av ' + annen : '');
    return `<li><button type="button" class="naering-treff-knapp" data-handling="velg-mine-vare" data-id="${trygg(v.id)}" title="${trygg(v.navn)}">
      <span class="treff-navn">${trygg(v.navn)}</span><span class="dempet">${trygg(under)}</span></button></li>`;
  }).join('') + (treff.length > 30 ? `<li class="dempet liten">${treff.length - 30} til. Skriv mer for å finne flere.</li>` : '');
}

// Trykk på en vare i treffene: den blir variant av kjøkkenvaren
function velgMineVare(id) {
  const vare = hentMineVarer().find(function (v) { return v.id === id; });
  if (!vare || !apenVare) return;
  const navn = apenVare;
  kobleVare(id, kjerneNavn(navn)); // kjokken.js (merker også «ikke lagret»)
  visVarer();
  visKjokkenMelding('La til ' + trygg(vare.navn) + ' som variant av ' + trygg(navn) + '. Trykk på den for å bruke den.');
}

function visStedValg() {
  kjEl.stedValg.value = valgtSted;
}

// Flytter en vare til et annet sted (nedtrekksmenyen i panelet)
function flyttVare(navn, sted) {
  const kjokken = hentKjokken();
  const vare = kjokken.find(function (v) { return v.navn === navn; });
  if (!vare || !STEDER.includes(sted) || vare.sted === sted) return;
  vare.sted = sted;
  settStedApent(sted, true); // følg varen dit den ble flyttet
  brukNyttKjokken(kjokken);
  visKjokkenMelding('Flyttet ' + trygg(navn) + ' til ' + STED_BESTEMT[sted] + '.');
  const rad = kjEl.lister.querySelector('.vare-rad-boks.apen .vare-rad');
  if (rad) { rad.scrollIntoView({ block: 'nearest' }); rad.focus(); }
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
    visKjokkenMelding('Du har allerede ' + trygg(navn) + ' i ' + (STED_BESTEMT[finnes.sted] || finnes.sted.toLowerCase()) + '.');
  } else {
    kjokken.push({ navn: navn, sted: valgtSted });
    settStedApent(valgtSted, true); // så du ser varen du la til
    brukNyttKjokken(kjokken);
    kjEl.melding.hidden = true;
  }
  kjEl.nyVare.value = '';
  kjEl.nyVare.focus(); // tastaturet blir stående, så du kan skrive neste vare
});

// Velg sted for nye varer (Kjøleskap, Fryser, Skap eller Krydder)
kjEl.stedValg.addEventListener('change', function () {
  valgtSted = kjEl.stedValg.value;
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
  if (h === 'seksjon') { vekslSted(knapp.dataset.sted); return; }
  if (h === 'velg-variant') velgVariant(apenVare, knapp.dataset.id);
  if (h === 'variant-mine') {
    const boks = kjEl.lister.querySelector('#variant-mine');
    if (typeof avsluttStrekkode === 'function') avsluttStrekkode();
    boks.hidden = !boks.hidden;
    knapp.setAttribute('aria-expanded', !boks.hidden);
    if (!boks.hidden) {
      visMineVarerTreff();
      boks.querySelector('#variant-mine-sok').focus();
    }
  }
  if (h === 'velg-mine-vare') velgMineVare(knapp.dataset.id);
  if (h === 'variant-skann') startVariantSkjema(apenVare, false);
  if (h === 'variant-skriv') startVariantSkjema(apenVare, true);
  if (h === 'fjern-vare') fjernVare(knapp.dataset.navn);
});

// Søket i «Velg fra Mine varer»
kjEl.lister.addEventListener('input', function (event) {
  if (event.target.id === 'variant-mine-sok') visMineVarerTreff();
});

// «Ligger i»: flytt varen
kjEl.lister.addEventListener('change', function (event) {
  if (event.target.dataset.flytt) flyttVare(event.target.dataset.flytt, event.target.value);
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
