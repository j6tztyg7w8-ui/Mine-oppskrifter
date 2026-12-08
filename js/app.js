// ==========================================================
// app.js – det du ser og trykker på
// ==========================================================
// Denne fila tegner lista og oppskriften, bytter side når du
// trykker i menyen, og holder skjermen våken.
// Funksjonene for data (hentOppskrifter, finnTreff osv.) ligger
// i oppskrifter.js.

'use strict';

// ----------------------------------------------------------
// TILSTAND
// Alt appen må huske mens den er åpen, samlet i ett objekt.
// Når noe endres, oppdaterer vi tilstanden og tegner på nytt.
// ----------------------------------------------------------
const tilstand = {
  oppskrifter: [],      // alle oppskriftene
  erEksempler: false,   // true hvis vi viser eksempeldataene
  sok: '',              // teksten i søkefeltet
  tagger: [],           // valgte filterknapper (tom = «Alle»). Alle må passe.
  valgt: null,          // oppskriften som er åpen (eller null)
  porsjoner: 0,         // valgt antall porsjoner for den åpne oppskriften
  fane: 'ingredienser', // telefon: «ingredienser» eller «steg»
  vaken: false,         // skal skjermen holdes våken?
  listeRulling: 0,      // telefon: hvor langt ned i lista du var
  forrigeSide: 'oppskrifter', // hvor tilbake-pila på en oppskrift går
  menySide: '',         // fanen i menyen som er valgt nå (versjon 22)
  adresse: ''           // adressen (#...) til siden som vises nå
};

// Snarveier til elementer i index.html vi bruker ofte.
// getElementById finner elementet med den id-en.
const el = {
  sok: document.getElementById('sok'),
  filtre: document.getElementById('filtre'),
  liste: document.getElementById('oppskriftsliste'),
  ingenTreff: document.getElementById('ingen-treff'),
  oppskrift: document.getElementById('oppskrift')
};

// Er skjermen så bred at vi bruker iPad-oppsettet?
// Samme grense som i CSS-en (768 px).
const iPadBredde = window.matchMedia('(min-width: 768px)');

// ----------------------------------------------------------
// HJELPEFUNKSJON: trygg tekst
// Vi lager HTML av tekst fra oppskriftene. Hvis en tittel
// inneholder tegn som < eller &, kunne nettleseren tro det var
// HTML-kode. trygg() gjør slike tegn om til ufarlige koder.
// Dette blir viktig når du importerer oppskrifter i fase 2.
// ----------------------------------------------------------
function trygg(tekst) {
  return String(tekst ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Brikker med lange navn (versjon 18): navnet kuttes med «…», mens
// det foran («+ », «✓ ») og mengden bak («· 100 g») alltid synes.
// Hele teksten ligger i aria-label og title (brikkeAttr).
function brikkeInnhold(navn, bak, foran) {
  return (foran ? `<span class="brikke-fast">${trygg(foran)}</span>` : '') +
    `<span class="brikke-navn">${trygg(navn)}</span>` +
    (bak ? `<span class="brikke-fast">${trygg(bak)}</span>` : '');
}
function brikkeAttr(tekst) {
  return ` aria-label="${trygg(tekst)}" title="${trygg(tekst)}"`;
}

// Ikonet med kniv og gaffel, brukt som bilde i lista og på oppskriften.
const BESTIKK_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 3v18M4 3v5a3 3 0 0 0 6 0V3M17 21V3c-2 0-3.5 2.5-3.5 7H17"/></svg>';

// Lyspære-ikonet for tips
const TIPS_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.4 1 1.1 1 1.8V16h5v-.3c0-.7.4-1.4 1-1.8A6 6 0 0 0 12 3z"/></svg>';

// ----------------------------------------------------------
// LISTA
// ----------------------------------------------------------

// Tegner filterknappene: «Alle» + taggene som er i bruk + «Mye protein»
// og «Mye fiber» (regnes ut fra næringsinnholdet, naering.js).
// Du kan velge flere. Da vises oppskrifter som passer ALLE valgte.
function visFiltre() {
  const tagger = ['Alle', ...brukteTagger(tilstand.oppskrifter), ...NAERING_MERKER];

  el.filtre.innerHTML = tagger.map(function (tagg) {
    // aria-pressed forteller skjermlesere (og CSS-en) hvilken som er valgt
    const valgt = tagg === 'Alle' ? tilstand.tagger.length === 0 : tilstand.tagger.includes(tagg);
    return `<button type="button" class="filterknapp" data-tagg="${trygg(tagg)}" aria-pressed="${valgt}">${trygg(tagg)}</button>`;
  }).join('');
}

// Fargen på streken til venstre i lista (Liquid Glass, versjon 12).
// Den første taggen som står her, bestemmer fargen.
const TAGG_FARGER = { Vegetar: '#2F6B3F', Kylling: '#d9822b', Fisk: '#2563eb', 'Kjøtt': '#b23b2b', Bakst: '#8a5a2b' };
const LISTEPIL = '<svg class="listepil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

function taggFarge(oppskrift) {
  const tagg = oppskrift.tagger.find(function (t) { return TAGG_FARGER[t]; });
  return tagg ? TAGG_FARGER[tagg] : '#6b7280';
}

// Tegner oppskriftslista ut fra søk og filter.
function visListe() {
  const treff = finnTreff(tilstand.oppskrifter, tilstand.sok, tilstand.tagger);
  const valgtId = tilstand.valgt ? tilstand.valgt.id : null;
  visKanLages();

  // map() lager én HTML-bit per oppskrift, join('') setter dem sammen.
  // Kilden (HelloFresh osv.) vises bevisst ikke her, bare nederst på oppskriften.
  el.liste.innerHTML = treff.map(function (oppskrift) {
    const aktiv = oppskrift.id === valgtId ? ' aria-current="true"' : '';
    return `
      <li>
        <a class="listerad" href="#oppskrift/${encodeURIComponent(oppskrift.id)}"${aktiv}>
          <span class="listestrek" style="background:${taggFarge(oppskrift)}" aria-hidden="true"></span>
          ${miniatyr(oppskrift)}
          <span class="listetekst">
            <span class="listetittel">${trygg(oppskrift.tittel)}</span>
            <span class="listemeta">${trygg(metaTekst(oppskrift))}</span>
          </span>
          ${LISTEPIL}
        </a>
      </li>`;
  }).join('');

  // «hidden» skjuler elementet. Meldingen vises bare når lista er tom.
  el.ingenTreff.hidden = treff.length > 0;
}

// «6 oppskrifter · 2 kan lages nå» under overskriften, og kortet
// «Kan lages nå» øverst med oppskriften du har mest til.
// Bare visning: regnes ut med beregnForslag (kjokken.js), samme som
// «Hva kan jeg lage?».
function visKanLages() {
  const undertittel = document.getElementById('oppskrifter-undertittel');
  const kort = document.getElementById('kan-lages');
  let forslag = [];
  try { forslag = beregnForslag(tilstand.oppskrifter, hentKjokken()); } catch (feil) { /* regler ikke lastet ennå */ }
  const klare = forslag.filter(function (f) { return f.mangler.length === 0; }).length;
  const antall = tilstand.oppskrifter.length;
  undertittel.textContent = antall + (antall === 1 ? ' oppskrift' : ' oppskrifter') + (klare ? ' · ' + klare + ' kan lages nå' : '');

  // Kortet vises bare når du ikke søker eller filtrerer
  const f = forslag[0];
  if (!f || tilstand.sok || tilstand.tagger.length) { kort.hidden = true; kort.innerHTML = ''; return; }
  const o = f.oppskrift;
  // Opptil fire ingredienser: alt som mangler, fylt opp med det du har,
  // i samme rekkefølge som i oppskriften
  const aktuelle = o.ingredienser.filter(function (ing) { return !erBasisvare(ing.navn); });
  const vis = aktuelle.filter(function (ing) { return f.mangler.includes(ing.navn); }).slice(0, 4);
  aktuelle.forEach(function (ing) { if (vis.length < 4 && !vis.includes(ing)) vis.push(ing); });
  vis.sort(function (a, b) { return aktuelle.indexOf(a) - aktuelle.indexOf(b); });
  kort.hidden = false;
  kort.innerHTML = `
    <div class="kan-lages-topp">
      <span class="kort-etikett">${f.mangler.length ? 'Nærmest' : 'Kan lages nå'} · ${f.har} av ${f.antall}</span>
      ${o.tid_min ? `<span class="dempet liten">${o.tid_min} min</span>` : ''}
    </div>
    <h2 class="kan-lages-tittel">${trygg(o.tittel)}</h2>
    <ul class="kan-lages-liste">
      ${vis.map(function (ing) {
        const mangler = f.mangler.includes(ing.navn);
        return `<li><span class="ingrediensnavn">${trygg(ing.navn)}</span>
          <span class="kan-lages-mengde">${trygg(regnOmMengde(ing, o.porsjoner, o.porsjoner))}</span>
          <span class="${mangler ? 'mangler-tekst' : 'har-tekst'}">${mangler ? 'Mangler' : 'Har'}</span></li>`;
      }).join('')}
    </ul>
    <a class="knapp kan-lages-knapp" href="#oppskrift/${encodeURIComponent(o.id)}">Åpne oppskrift</a>`;
}

// Det lille bildet i lista: oppskriftens bilde, eller bestikk-ikonet.
// loading="lazy" henter bildet først når det er i nærheten av skjermen.
function miniatyr(oppskrift) {
  const bilde = bildeFor(oppskrift); // bilder.js
  return bilde
    ? `<span class="miniatyr"><img src="${bilde.liten}" alt="" loading="lazy" style="${fokusStil(oppskrift)}"></span>`
    : `<span class="miniatyr">${BESTIKK_IKON}</span>`;
}

// «35 min · 4 pers»
function metaTekst(oppskrift) {
  const deler = [];
  if (oppskrift.tid_min) deler.push(oppskrift.tid_min + ' min');
  deler.push(porsjonTekst(oppskrift, oppskrift.porsjoner)); // oppskrifter.js
  return deler.join(' · ');
}

// ----------------------------------------------------------
// OPPSKRIFTEN
// ----------------------------------------------------------

// Tegner hele oppskriftssiden for den valgte oppskriften.
function visOppskrift() {
  const o = tilstand.valgt;

  if (!o) {
    // Ingen valgt. Vises bare på iPad (på telefon er kolonnen skjult).
    el.oppskrift.innerHTML = `
      <div class="ingen-valgt">
        <span class="miniatyr stor">${BESTIKK_IKON}</span>
        <p class="dempet">Velg en oppskrift i lista.</p>
      </div>`;
    return;
  }

  const undertekst = [o.tid_min ? o.tid_min + ' min' : '', ...o.tagger].filter(Boolean).join(' · ');

  // data-handling på knappene sier hva som skal skje når du trykker.
  // Se lyttingen på el.oppskrift lenger ned.
  const bilde = bildeFor(o); // bilder.js

  el.oppskrift.innerHTML = `
    <div class="oppskrift-bilde${bilde ? ' har-bilde' : ''}">
      <a href="#oppskrifter" class="tilbake" aria-label="Tilbake">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>
      </a>
      <div class="topp-knapper">
        <button type="button" class="vaken-knapp" data-handling="vaken" aria-pressed="false">
          <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5"/></svg>
          <span class="vaken-tekst">Hold våken</span>
        </button>
        <button type="button" class="rediger-knapp" data-handling="del" aria-label="Del oppskriften">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7 8l5-5 5 5"/><path d="M5 12v8h14v-8"/></svg>
          <span>Del</span>
        </button>
        <a href="#rediger/${encodeURIComponent(o.id)}" class="rediger-knapp" aria-label="Rediger oppskriften">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z"/></svg>
          <span>Rediger</span>
        </a>
      </div>
      ${bilde ? `<button type="button" class="hovedbilde-knapp" data-handling="vis-bilde" aria-label="Vis hele bildet">
                   <img class="hovedbilde" src="${bilde.data}" alt="" style="${fokusStil(o)}">
                 </button>` : BESTIKK_IKON}
    </div>

    <div class="oppskrift-innhold">
      <header class="oppskrift-topp">
        <div class="oppskrift-overskrift">
          <h2>${trygg(o.tittel)}</h2>
          <p class="dempet">${trygg(undertekst)}</p>
        </div>

        <div class="oppskrift-verktoy">
          <div class="porsjoner">
            <span class="porsjoner-etikett">${trygg(porsjonEtikett(o))}</span>
            <div class="porsjonsvelger">
              <button type="button" data-handling="faerre" aria-label="Færre porsjoner">−</button>
              <span id="porsjonstall" aria-live="polite"></span>
              <button type="button" data-handling="flere" aria-label="Flere porsjoner">+</button>
            </div>
          </div>
        </div>
      </header>

      <!-- Fanene brukes bare på telefon. På iPad vises begge delene side om side. -->
      <div class="faner" role="group" aria-label="Vis">
        <button type="button" data-handling="fane" data-fane="ingredienser">Ingredienser</button>
        <button type="button" data-handling="fane" data-fane="steg">Fremgangsmåte</button>
      </div>

      <div class="oppskrift-deler">
        <section class="del del-ingredienser">
          <h3>Ingredienser</h3>
          <ul id="ingrediensliste" class="ingrediensliste"></ul>
          <!-- «Kan erstattes med det du har». Fylles av visErstatninger -->
          <div id="erstatninger"></div>
          <!-- Fylles av naering.js når matvarene er lastet -->
          <div id="naering-kort"></div>
        </section>

        <section class="del del-steg">
          <h3>Fremgangsmåte</h3>
          <ol class="stegliste">
            ${o.steg.map(function (steg, nr) {
              return `<li><span class="stegnummer">${nr + 1}</span><span>${trygg(steg)}</span></li>`;
            }).join('')}
          </ol>

          ${o.tips.length ? `
          <div class="tips">
            <h4>${TIPS_IKON} Tips</h4>
            <ul>
              ${o.tips.map(function (tips) { return '<li>' + trygg(tips) + '</li>'; }).join('')}
            </ul>
          </div>` : ''}
        </section>
      </div>

      <details class="om-oppskriften">
        <summary>Om oppskriften</summary>
        <dl>
          ${o.kilde ? `<div><dt>Kilde</dt><dd>${trygg(o.kilde)}</dd></div>` : ''}
          ${o.lagt_til ? `<div><dt>Lagt til</dt><dd>${trygg(formaterDato(o.lagt_til))}</dd></div>` : ''}
          <div><dt>Oppskriften er til</dt><dd>${trygg(porsjonTekst(o, o.porsjoner, true))}</dd></div>
          ${o.deles_i ? `<div><dt>Deles i</dt><dd>${trygg(delesITekst(o, 1))}${o.porsjonsenhet ? ' per ' + trygg(o.porsjonsenhet) : ' per porsjon'}</dd></div>` : ''}
        </dl>
      </details>
    </div>

    <!-- Vises når noe fra denne oppskriften ligger i Oda-lista -->
    <a href="#til-oda" id="oda-rad" class="oda-rad" hidden>
      <span id="oda-rad-tekst"></span><span>Se lista</span>
    </a>`;

  visIngredienser();
  visFane();
  visVakenKnapp();
  visNaeringKort(o); // naering.js
}

// Tegner bare ingredienslista og porsjonstallet. Kalles når du endrer
// porsjoner, så resten av siden (og «Om oppskriften») blir stående.
function visIngredienser() {
  const o = tilstand.valgt;
  document.getElementById('porsjonstall').textContent = porsjonTekst(o, tilstand.porsjoner);

  const kjokken = hentKjokken(); // kjokken.js

  // Ingredienser som kan erstattes med noe du har (boksen under lista)
  const erstattes = [];

  document.getElementById('ingrediensliste').innerHTML = o.ingredienser.map(function (ingrediens, nr) {
    const mengde = regnOmMengde(ingrediens, o.porsjoner, tilstand.porsjoner);
    // «Har» vises på det du har i kjøkkenet (ikke på basisvarer som salt)
    const basis = erBasisvare(ingrediens.navn);
    const har = !basis && harVare(kjokken, ingrediens.navn);
    const iLista = erIOda(o.id, ingrediens.navn); // oda.js
    // Erstatning du har valgt («Bruk denne»), eller en appen foreslår
    const valgt = !har && !basis ? valgtErstatning(o.id, ingrediens.navn) : ''; // kjokken.js
    const forslag = !har && !basis && !(valgt && harVare(kjokken, valgt)) ? finnErstatningMedGrunn(kjokken, ingrediens.navn) : null;
    let merke = '';
    if (har) {
      merke = '<span class="har">Har</span>';
    } else if (valgt && harVare(kjokken, valgt)) {
      merke = `<span class="har">Har (${trygg(valgt)})</span>`;
      erstattes.push({ nr: nr, ingrediens: ingrediens, vare: valgt, grunn: (finnErstatningMedGrunn(kjokken, ingrediens.navn) || {}).grunn, valgt: true });
    } else if (forslag && !iLista) {
      // Oransje sirkel: lenke ned til boksen med erstatningen
      merke = `<button type="button" class="erstatt-merke" data-handling="til-erstatning" data-nr="${nr}"
                 aria-label="${trygg(ingrediens.navn)} kan erstattes med ${trygg(forslag.vare)}. Gå til forslaget.">≈</button>`;
      erstattes.push({ nr: nr, ingrediens: ingrediens, vare: forslag.vare, grunn: forslag.grunn, valgt: false });
    } else if (!basis) {
      // Det du mangler får en «+ Oda»-knapp. Trykk igjen for å ta den ut.
      merke = `<button type="button" class="oda-knapp" data-handling="oda" data-nr="${nr}" aria-pressed="${iLista}"
                 aria-label="${iLista ? 'Ta ' + trygg(ingrediens.navn) + ' ut av Oda-lista' : 'Legg ' + trygg(ingrediens.navn) + ' i Oda-lista'}">${iLista ? '✓ Oda' : '+ Oda'}</button>`;
    }
    return `<li>
        <span class="ingrediensnavn">${trygg(ingrediens.navn)}</span>
        <span class="mengde">${trygg(mengde)}</span>
        ${merke}
      </li>`;
  }).join('');

  visErstatninger(erstattes, kjokken);

  // Raden nederst: hvor mange varer fra denne oppskriften er i lista?
  const antall = hentOda().filter(function (v) { return v.oppskriftId === o.id; }).length;
  document.getElementById('oda-rad').hidden = antall === 0;
  document.getElementById('oda-rad-tekst').textContent = antall + (antall === 1 ? ' vare' : ' varer') + ' i Oda-lista';
}

// ----------------------------------------------------------
// KAN ERSTATTES MED DET DU HAR (versjon 15)
// For hver ingrediens du ikke har, men kan erstatte:
//   «Kjøttdeig av storfe → Kjøttdeig (fra kjøleskapet)»
// «Bruk denne» husker erstatningen for oppskriften (kjokken.js), og
// næringen regnes med kjøkkenvaren. «Kjøp likevel» legger varen i Oda.
// ----------------------------------------------------------
const ERSTATT_IKON = '<span class="erstatt-merke liten" aria-hidden="true">≈</span>';

function visErstatninger(erstattes, kjokken) {
  const boks = document.getElementById('erstatninger');
  if (!boks) return;
  if (!erstattes.length) { boks.innerHTML = ''; return; }
  boks.innerHTML = `<section class="erstatt-boks" aria-labelledby="erstatt-tittel">
      <h4 id="erstatt-tittel" class="erstatt-tittel">${ERSTATT_IKON}Kan erstattes med det du har</h4>
      ${erstattes.map(function (e) {
        const vare = kjokken.find(function (v) { return v.navn === e.vare; });
        const sted = vare && STED_BESTEMT[vare.sted] ? 'fra ' + STED_BESTEMT[vare.sted] : ''; // kjokken.js
        const forklaring = e.grunn === 'gruppe'
          ? 'Samme gruppe i ingrediensgruppene.'
          : 'Samme vare uten type' + (kjerneNavn(e.vare).length < kjerneNavn(e.ingrediens.navn).length
            ? ': du har ' + e.vare + '. Det funker rett fram.'
            : '.');
        return `<div class="erstatt-rad" id="erstatt-${e.nr}" tabindex="-1">
            <p class="erstatt-navn"><strong>${trygg(storForbokstav(e.ingrediens.navn))} → ${trygg(storForbokstav(e.vare))}</strong>${sted ? ` <span class="dempet">(${sted})</span>` : ''}</p>
            <p class="dempet liten">${trygg(forklaring)}</p>
            <div class="erstatt-knapper">
              <button type="button" class="knapp liten-pille${e.valgt ? '' : ' sekundaer'}" data-handling="bruk-erstatning" data-nr="${e.nr}" aria-pressed="${e.valgt}">
                ${e.valgt ? 'Bruker ' + trygg(e.vare) : 'Bruk denne'}</button>
              <button type="button" class="knapp sekundaer liten-pille" data-handling="kjop-likevel" data-nr="${e.nr}">Kjøp likevel (+ Oda)</button>
            </div>
          </div>`;
      }).join('')}
    </section>`;
}

// ----------------------------------------------------------
// DEL OPPSKRIFTEN
// Sender oppskriften som tekst til delingsmenyen (Meldinger, Notater,
// e-post …), med porsjonene du har valgt. Bare oppskriften blir
// med, ikke resten av appen. Uten delingsmeny kopieres teksten.
// ----------------------------------------------------------
async function delOppskrift() {
  const o = tilstand.valgt;
  const tekst = delTekst(o, tilstand.porsjoner); // oppskrifter.js
  if (navigator.share) {
    try {
      await navigator.share({ title: o.tittel, text: tekst });
    } catch (feil) {
      // AbortError = du lukket delingsmenyen. Det er helt greit.
      if (feil.name !== 'AbortError') visKortMelding('Fikk ikke delt oppskriften.');
    }
    return;
  }
  try {
    await kopier(tekst); // oda.js
    visKortMelding('Oppskriften er kopiert. Lim den inn der du vil dele den.');
  } catch (feil) {
    visKortMelding('Fikk ikke kopiert oppskriften.');
  }
}

// En liten melding nederst på skjermen i 4 sekunder
let kortMeldingTidtaker = null;
function visKortMelding(tekst) {
  let boks = document.getElementById('kort-melding');
  if (!boks) {
    boks = document.createElement('div');
    boks.id = 'kort-melding';
    boks.className = 'kort-melding';
    boks.setAttribute('role', 'status');
    document.body.appendChild(boks);
  }
  boks.textContent = tekst;
  boks.hidden = false;
  clearTimeout(kortMeldingTidtaker);
  kortMeldingTidtaker = setTimeout(function () { boks.hidden = true; }, 4000);
}

// Markerer valgt fane. CSS-en bruker data-fane på kolonnen
// til å vise riktig del på telefon.
function visFane() {
  el.oppskrift.dataset.fane = tilstand.fane;
  el.oppskrift.querySelectorAll('.faner button').forEach(function (knapp) {
    knapp.setAttribute('aria-pressed', knapp.dataset.fane === tilstand.fane);
  });
}

// ----------------------------------------------------------
// HOLD SKJERMEN VÅKEN
// navigator.wakeLock ber telefonen om å ikke slå av skjermen.
// Låsen slippes automatisk når du bytter app eller låser
// telefonen, så vi må be om den på nytt når appen vises igjen.
// ----------------------------------------------------------
let skjermlaas = null; // låsen vi har fått, eller null

const vakenStottes = 'wakeLock' in navigator;

async function beOmSkjermlaas() {
  try {
    skjermlaas = await navigator.wakeLock.request('screen');
    // Når telefonen slipper låsen (f.eks. du bytter app), glemmer vi den.
    skjermlaas.addEventListener('release', function () {
      skjermlaas = null;
    });
  } catch (feil) {
    // Kan skje hvis batterisparing er på. Vi slår av bryteren igjen.
    console.warn('Fikk ikke holde skjermen våken:', feil);
    tilstand.vaken = false;
    visVakenKnapp();
  }
}

async function byttVaken() {
  tilstand.vaken = !tilstand.vaken;
  if (tilstand.vaken) {
    await beOmSkjermlaas();
  } else if (skjermlaas) {
    await skjermlaas.release();
    skjermlaas = null;
  }
  visVakenKnapp();
}

// visibilitychange skjer når appen skjules eller vises igjen.
document.addEventListener('visibilitychange', function () {
  if (tilstand.vaken && document.visibilityState === 'visible' && !skjermlaas) {
    beOmSkjermlaas();
  }
});

function visVakenKnapp() {
  const knapp = el.oppskrift.querySelector('.vaken-knapp');
  if (!knapp) return;
  const tekst = knapp.querySelector('.vaken-tekst');

  if (!vakenStottes) {
    // Kan ikke holde skjermen våken her: da skjuler vi knappen
    knapp.hidden = true;
    return;
  }
  knapp.setAttribute('aria-pressed', tilstand.vaken);
  knapp.setAttribute('aria-label', tilstand.vaken ? 'Skjermen holdes våken. Trykk for å slå av.' : 'Hold skjermen våken');
  tekst.textContent = tilstand.vaken ? 'Holdes våken' : 'Hold våken';
}

// ----------------------------------------------------------
// NAVIGERING
// Hvilken side som vises, styres av adressen etter #:
//   #oppskrifter               lista
//   #oppskrift/chili-sin-carne en oppskrift
//   #hva-har-jeg, #til-oda, #annet
// Sidebytter legger IKKE noe i historikken (se gaaTil), så sveip fra
// venstre kant blar ikke tilbake gjennom sidene du har vært på.
// ----------------------------------------------------------

// Bytter side uten å lage en ny oppføring i historikken.
// location.replace bytter adressen (og utløser hashchange som før),
// men erstatter oppføringen du står på i stedet for å legge til en ny.
function gaaTil(hash) {
  if (location.hash === hash) return; // samme side: ingenting skjer, som med en lenke
  location.replace(hash);
}

// Alle interne lenker (<a href="#...">) går gjennom gaaTil
document.addEventListener('click', function (event) {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey) return;
  const lenke = event.target.closest('a[href^="#"]');
  if (!lenke) return;
  event.preventDefault();
  // En fane i menyen: tilbake dit du var i den fanen (versjon 22)
  if (lenke.closest('.meny') && lenke.dataset.side) {
    trykkPaaFane(lenke.dataset.side, lenke.getAttribute('href'));
    return;
  }
  gaaTil(lenke.getAttribute('href'));
});

// ----------------------------------------------------------
// FANENE HUSKER HVOR DU VAR (versjon 22)
// Hver fane i menyen husker siste side (f.eks. Annet › Matlogg)
// og hvor langt ned du hadde rullet. Bytter du fane og kommer
// tilbake, er du der du var. Trykker du på fanen du allerede er i,
// går du til toppen av fanen (som i andre iPhone-apper).
// Appen husker også siste side når den lukkes, så du kommer
// tilbake dit hvis du åpner den igjen innen 6 timer.
// ----------------------------------------------------------
const FANE_NOKKEL = 'faneMinne';
const FANE_GYLDIG_MS = 6 * 60 * 60 * 1000;
// menySide → { hash, vindu: rulling på siden, bokser: [[element, rulling]] }
const faneMinne = {};

// Sider som ikke huskes: skjemaet for redigering tegnes på nytt
// uten det du ikke har lagret, så da er det bedre å starte på fanen.
function huskesIkke(hash) {
  return /^#(rediger\/|ny-oppskrift|ny=|vare=)/.test(hash);
}

// Tar vare på hvor du er i fanen du forlater. Alt som kan rulle
// inne i siden er med (på iPad ruller kolonnene hver for seg).
function huskFane() {
  const fane = tilstand.menySide;
  const hash = tilstand.adresse;
  if (!fane || !hash) return;
  if (huskesIkke(hash)) { delete faneMinne[fane]; return; }
  const bokser = [];
  const synlig = document.querySelector('.side:not([hidden])');
  if (synlig) {
    [synlig].concat(Array.from(synlig.querySelectorAll('*'))).forEach(function (e) {
      if (e.scrollTop > 0) bokser.push([e, e.scrollTop]);
    });
  }
  faneMinne[fane] = { hash: hash, vindu: window.scrollY, bokser: bokser };
}

// Ruller tilbake dit du var. Noen sider tegnes litt etter, så vi
// prøver igjen i neste bilde og like etter.
function gjenopprettFane(minne) {
  function bruk() {
    window.scrollTo(0, minne.vindu);
    minne.bokser.forEach(function (b) { if (b[0].isConnected) b[0].scrollTop = b[1]; });
  }
  bruk();
  requestAnimationFrame(bruk);
  setTimeout(bruk, 120);
}

function trykkPaaFane(fane, rot) {
  if (fane === tilstand.menySide) {
    // Samme fane: til toppen av fanen
    delete faneMinne[fane];
    if (location.hash !== rot) gaaTil(rot);
    else window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  const minne = faneMinne[fane];
  gaaTil(minne ? minne.hash : rot);
}

// Lagres når appen legges bort, så den kan åpnes samme sted igjen
function lagreFaneMinne() {
  if (!appKlar) return;
  const faner = {};
  Object.keys(faneMinne).forEach(function (f) { faner[f] = faneMinne[f].hash; });
  const hash = huskesIkke(location.hash) ? '' : location.hash;
  try {
    localStorage.setItem(FANE_NOKKEL, JSON.stringify({ tid: Date.now(), hash: hash, vindu: window.scrollY, faner: faner }));
  } catch (feil) { /* fullt lager: ikke så farlig */ }
}
document.addEventListener('visibilitychange', function () {
  if (document.visibilityState === 'hidden') lagreFaneMinne();
});
window.addEventListener('pagehide', lagreFaneMinne);

// Ved oppstart uten # i adressen: tilbake til siste side, hvis det
// er under 6 timer siden. Gir rullingen som skal brukes, eller null.
function hentFaneMinneVedStart() {
  if (location.hash) return null;
  const lagret = lesLagret(FANE_NOKKEL, null, function (x) { return x && typeof x === 'object' && !Array.isArray(x) ? x : null; });
  if (!lagret || typeof lagret.tid !== 'number' || Date.now() - lagret.tid > FANE_GYLDIG_MS) return null;
  Object.keys(lagret.faner || {}).forEach(function (f) {
    const h = lagret.faner[f];
    if (typeof h === 'string' && h.startsWith('#') && !huskesIkke(h)) faneMinne[f] = { hash: h, vindu: 0, bokser: [] };
  });
  if (typeof lagret.hash !== 'string' || !lagret.hash.startsWith('#') || huskesIkke(lagret.hash)) return null;
  history.replaceState(null, '', location.pathname + location.search + lagret.hash);
  return typeof lagret.vindu === 'number' ? lagret.vindu : 0;
}

function visSideFraAdresse() {
  if (!appKlar) return; // start() tegner siden når alt er lastet
  const raa = location.hash.slice(1); // fjerner «#»
  const forrigeFane = tilstand.menySide;
  huskFane(); // hvor du var på siden du går fra

  // #ny=<oppskrift> kommer fra oppskriftsskanneren.
  // Vi fjerner den fra adressen med history.replaceState (så den ikke
  // dukker opp igjen hvis du laster siden på nytt), og viser oppskriften.
  if (raa.startsWith('ny=')) {
    history.replaceState(null, '', location.pathname + location.search + '#oppskrifter');
    taImotNyOppskrift(raa.slice('ny='.length)); // ligger i annet.js
    visSideFraAdresse();
    return;
  }

  // #vare=<vare> kommer også fra skanneren (Næringsdeklarasjon).
  // Matloggen åpnes med skjemaet for Mine varer ferdig utfylt.
  if (raa.startsWith('vare=')) {
    history.replaceState(null, '', location.pathname + location.search + '#matlogg');
    visSideFraAdresse();
    taImotVare(raa.slice('vare='.length)); // openfoodfacts.js
    return;
  }

  // decodeURIComponent gjør %C3%B8 om til «ø». try/catch i tilfelle
  // adressen er ødelagt.
  let adresse = raa;
  try {
    adresse = decodeURIComponent(raa);
  } catch (feil) {
    adresse = '';
  }
  let side = adresse || 'oppskrifter';
  let nyValgt = null;

  if (side.startsWith('oppskrift/')) {
    const id = side.slice('oppskrift/'.length);
    nyValgt = tilstand.oppskrifter.find(function (o) { return o.id === id; }) || null;
    side = 'oppskrifter';
  }

  // #rediger/<id> redigerer en oppskrift, #ny-oppskrift lager en ny.
  // Begge bruker samme side og skjema (rediger.js).
  let redigerId = null;
  if (side.startsWith('rediger/')) {
    redigerId = side.slice('rediger/'.length);
    side = 'rediger';
  } else if (side === 'ny-oppskrift') {
    side = 'rediger';
  }

  // #naering/<id> viser utregningen av næringsinnholdet (naering.js)
  let naeringId = null;
  if (side.startsWith('naering/')) {
    naeringId = side.slice('naering/'.length);
    side = 'naering';
  }

  // Vis riktig seksjon og skjul de andre
  document.querySelectorAll('.side').forEach(function (seksjon) {
    seksjon.hidden = seksjon.id !== 'side-' + side;
  });
  // Ukjent adresse? Vis lista.
  if (!document.getElementById('side-' + side)) {
    document.getElementById('side-oppskrifter').hidden = false;
    side = 'oppskrifter';
  }

  // Marker aktiv lenke i menyen. Undersidene hører til en menylenke:
  // søppelbøtta og gruppene ligger under «Annet», redigering under «Oppskrifter».
  const UNDERSIDER = { soppelbotte: 'annet', grupper: 'annet', matlogg: 'annet', fettyper: 'annet', 'mine-varer': 'annet', rediger: 'oppskrifter', skjermbilde: 'hva-har-jeg', naering: 'oppskrifter' };
  const menySide = UNDERSIDER[side] || side;
  tilstand.menySide = menySide;
  tilstand.adresse = location.hash || '#oppskrifter';
  document.querySelectorAll('.meny a').forEach(function (lenke) {
    if (lenke.dataset.side === menySide) {
      lenke.setAttribute('aria-current', 'page');
    } else {
      lenke.removeAttribute('aria-current');
    }
  });

  const forrige = tilstand.valgt;
  const telefon = !iPadBredde.matches;

  // Klassen på <body> lar CSS-en skjule lista og menyen på telefon
  // mens en oppskrift er åpen.
  document.body.classList.toggle('viser-oppskrift', nyValgt !== null);
  // Mens du redigerer, skjules fanelinja på telefon (mer plass til skjemaet)
  document.body.classList.toggle('redigerer', side === 'rediger' || side === 'naering');

  if (nyValgt) {
    // Telefon: husk hvor langt ned i lista du var før oppskriften åpnes.
    if (telefon && !forrige && tilstand.forrigeSide === 'oppskrifter') {
      tilstand.listeRulling = window.scrollY;
    }
    tilstand.valgt = nyValgt;
  } else if (telefon) {
    // Telefon: går du fra en oppskrift, lukkes den.
    tilstand.valgt = null;
  }
  // iPad uten valgt oppskrift i adressen: den forrige blir stående.

  if (tilstand.valgt !== forrige) {
    if (tilstand.valgt) {
      tilstand.porsjoner = tilstand.valgt.porsjoner;
      tilstand.fane = 'ingredienser';
    }
    visOppskrift();
    visListe(); // oppdaterer markeringen av valgt oppskrift
    el.oppskrift.scrollTop = 0;  } else if (nyValgt) {
    // Samme oppskrift (f.eks. tilbake fra næringssiden): tallene kan ha endret seg
    visNaeringKort(tilstand.valgt); // naering.js
  }

  // Telefon: øverst på oppskriften, eller tilbake dit du var i lista.
  if (telefon && side === 'oppskrifter') {
    window.scrollTo(0, tilstand.valgt ? 0 : tilstand.listeRulling);
  }

  if (side === 'oppskrifter' && !nyValgt) {
    visKanLages(); // kjøkkenet kan ha endret seg
  }
  if (side === 'annet') {
    visAnnet(); // ligger i annet.js
  }
  if (side === 'hva-har-jeg') {
    visKjokken(); // ligger i hva-har-jeg.js
  }
  if (side === 'rediger') {
    visRedigering(redigerId); // rediger.js (null betyr ny oppskrift)
    window.scrollTo(0, 0);
  }
  if (side === 'soppelbotte') {
    visSoppel(); // soppelbotte.js
  }
  if (side === 'grupper') {
    visGrupper(); // grupper.js
  }
  if (side === 'til-oda') {
    visOda(); // oda.js
  }
  if (side === 'skjermbilde') {
    visSkjermbilde(); // skjermbilde.js
  }
  if (side === 'matlogg') {
    visMatlogg(); // matlogg.js
  }
  if (side === 'mine-varer') {
    visMineVarerSide(); // mine-varer.js
    window.scrollTo(0, 0);
  }
  if (side === 'fettyper') {
    visFettyperSide(); // fettyper.js
    window.scrollTo(0, 0);
  }
  if (side === 'naering') {
    visNaeringSide(naeringId); // naering.js
    window.scrollTo(0, 0);
  }

  // Husk siste side som ikke er en oppskrift, så tilbake-pila på en
  // oppskrift tar deg dit du kom fra (lista eller «Hva har jeg?»).
  // Redigeringssiden huskes ikke: etter lagring skal pila ikke gå dit.
  if (!nyValgt && side !== 'rediger' && side !== 'naering') {
    tilstand.forrigeSide = side;
  }
  const tilbake = el.oppskrift.querySelector('.tilbake');
  if (tilbake) {
    tilbake.href = '#' + (tilstand.forrigeSide || 'oppskrifter');
  }

  // Ny fane, og du har vært her før: rull dit du var
  const minne = faneMinne[menySide];
  if (menySide !== forrigeFane && minne && minne.hash === tilstand.adresse) {
    gjenopprettFane(minne);
  }
}

// ----------------------------------------------------------
// NYE OPPSKRIFTER
// Kalles fra annet.js når oppskrifter er hentet eller limt inn.
// Lagrer lista og tegner alt på nytt. fraIcloud = true betyr at
// lista nettopp kom fra iCloud, så den trenger ikke lagres dit igjen.
// ----------------------------------------------------------
function brukNyListe(nyListe, fraIcloud) {
  tilstand.oppskrifter = nyListe;
  tilstand.erEksempler = false;
  lagreOppskrifter(nyListe);
  if (!fraIcloud) merkUlagret(); // annet.js

  // Finnes den åpne oppskriften fortsatt? Bruk den nye versjonen.
  if (tilstand.valgt) {
    const id = tilstand.valgt.id;
    tilstand.valgt = nyListe.find(function (o) { return o.id === id; }) || null;
  }
  // Valgt filter som ikke lenger finnes? Gå tilbake til «Alle».
  tilstand.tagger = tilstand.tagger.filter(function (tagg) {
    return NAERING_MERKER.includes(tagg) || brukteTagger(nyListe).includes(tagg);
  });

  visFiltre();
  visListe();
  visOppskrift();
}

// ----------------------------------------------------------
// LYTTERE: hva som skjer når du skriver og trykker
// ----------------------------------------------------------

// «input» skjer for hver bokstav du skriver.
el.sok.addEventListener('input', function () {
  tilstand.sok = el.sok.value;
  visListe();
});

// Én lytter for alle filterknappene. event.target er det du trykket på,
// closest() finner knappen selv om du traff teksten inni den.
el.filtre.addEventListener('click', function (event) {
  const knapp = event.target.closest('button');
  if (!knapp) return;
  const tagg = knapp.dataset.tagg;
  if (tagg === 'Alle') {
    tilstand.tagger = [];
  } else if (tilstand.tagger.includes(tagg)) {
    tilstand.tagger = tilstand.tagger.filter(function (t) { return t !== tagg; }); // av
  } else {
    tilstand.tagger = tilstand.tagger.concat(tagg); // på
  }
  visFiltre();
  visListe();
  // «Mye protein»/«Mye fiber» trenger næringstabellen. Er den ikke
  // lastet ennå, tegnes lista på nytt når den er klar.
  if (tilstand.tagger.some(function (t) { return NAERING_MERKER.includes(t); }) && !matvarer) {
    hentMatvarer().then(visListe).catch(function () {});
  }
});

// Én lytter for alle knappene på oppskriften, styrt av data-handling.
// ----------------------------------------------------------
// HELE BILDET
// Trykk på bildet øverst: det vises i sin helhet over alt annet.
// Trykk hvor som helst for å lukke.
// ----------------------------------------------------------
const bildevisning = document.getElementById('bildevisning');

function visHeleBildet(data) {
  bildevisning.querySelector('img').src = data;
  bildevisning.showModal();
}

bildevisning.addEventListener('click', function () {
  bildevisning.close();
});

el.oppskrift.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;

  switch (knapp.dataset.handling) {
    case 'del':
      delOppskrift();
      break;
    case 'oda': {
      // Legger i eller tar ut av Oda-lista, med mengden for porsjonene du har valgt
      const o = tilstand.valgt;
      const ing = o.ingredienser[Number(knapp.dataset.nr)];
      if (erIOda(o.id, ing.navn)) fjernFraOda(o.id, ing.navn);
      else leggIOda(o, ing, tilstand.porsjoner);
      visIngredienser();
      break;
    }
    case 'til-erstatning': {
      // Den oransje sirkelen: rull ned til forslaget
      const rad = document.getElementById('erstatt-' + knapp.dataset.nr);
      if (rad) {
        rad.scrollIntoView({ block: 'center', behavior: 'smooth' });
        rad.focus({ preventScroll: true });
      }
      break;
    }
    case 'bruk-erstatning': {
      // «Bruk denne» (trykk igjen for å angre valget)
      const o = tilstand.valgt;
      const ing = o.ingredienser[Number(knapp.dataset.nr)];
      const valgt = valgtErstatning(o.id, ing.navn);
      const forslag = finnErstatningMedGrunn(hentKjokken(), ing.navn);
      settErstatning(o.id, ing.navn, valgt ? '' : forslag && forslag.vare);
      visIngredienser();
      visNaeringKort(o); // naering.js: næringen med kjøkkenvaren
      break;
    }
    case 'kjop-likevel': {
      const o = tilstand.valgt;
      const ing = o.ingredienser[Number(knapp.dataset.nr)];
      settErstatning(o.id, ing.navn, ''); // ikke lenger erstattet
      if (!erIOda(o.id, ing.navn)) leggIOda(o, ing, tilstand.porsjoner); // oda.js
      visIngredienser();
      visNaeringKort(o);
      visKortMelding(storForbokstav(ing.navn) + ' er lagt i Til Oda.');
      break;
    }
    case 'vis-bilde':
      visHeleBildet(bildeFor(tilstand.valgt).data);
      break;
    case 'faerre':
      tilstand.porsjoner = Math.max(1, tilstand.porsjoner - 1);
      oppdaterOdaPorsjoner(tilstand.valgt, tilstand.porsjoner); // oda.js
      visIngredienser();
      break;
    case 'flere':
      tilstand.porsjoner = Math.min(50, tilstand.porsjoner + 1);
      oppdaterOdaPorsjoner(tilstand.valgt, tilstand.porsjoner);
      visIngredienser();
      break;
    case 'fane':
      tilstand.fane = knapp.dataset.fane;
      visFane();
      break;
    case 'vaken':
      byttVaken();
      break;
  }
});

// hashchange skjer når adressen etter # endres (lenke eller tilbake).
window.addEventListener('hashchange', visSideFraAdresse);

// Bytter du mellom stående og liggende iPad, eller endrer størrelse,
// tegner vi siden på nytt så riktig oppsett brukes.
iPadBredde.addEventListener('change', visSideFraAdresse);

// ----------------------------------------------------------
// OPPSTART
// ----------------------------------------------------------
// Skriptene har «defer»: de kjøres etter hverandre når siden er lest.
// start() venter til ALLE er kjørt (DOMContentLoaded) før noe tegnes.
// Ellers kunne første side tegnes før de siste filene (f.eks. annet.js)
// var lastet på tregt nett, og da manglet funksjonene der.
// (app.js har selv «defer», så den kjøres alltid før DOMContentLoaded.
// readyState er da allerede «interactive», så den kan ikke brukes.)
let appKlar = false;
const alleSkriptLastet = new Promise(function (ok) {
  document.addEventListener('DOMContentLoaded', ok, { once: true });
});

async function start() {
  await alleSkriptLastet;
  try {
    const svar = await hentOppskrifter();
    tilstand.oppskrifter = svar.oppskrifter;
    tilstand.erEksempler = svar.erEksempler;
    await hentIngrediensregler(); // kjokken.js
    await hentAlleBilder();       // bilder.js
    lagreSoppel(ryddSoppel(hentSoppel())); // fjerner det som er eldre enn 30 dager
    if (!tilstand.erEksempler) ryddBilder(); // og bildene som hørte til dem
  } catch (feil) {
    console.error(feil);
    el.ingenTreff.textContent = 'Klarte ikke å hente oppskriftene. Sjekk nettet og prøv igjen.';
    el.ingenTreff.hidden = false;
    return;
  }
  appKlar = true;
  const rulling = hentFaneMinneVedStart(); // siste side, hvis appen ble lukket nylig
  visFiltre();
  visListe();
  visOppskrift();
  visSideFraAdresse();
  if (rulling) gjenopprettFane({ vindu: rulling, bokser: [] });
}

start();
