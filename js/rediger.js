// ==========================================================
// rediger.js – redigere en oppskrift, eller skrive inn en ny
// ==========================================================
// Skjemaet tegnes på nytt hver gang du åpner det. Når du
// trykker «Lagre», leses alle feltene, oppskriften sjekkes med
// validerEn() fra oppskrifter.js, og lista lagres.
// Herfra kan du også flytte oppskriften til søppelbøtta.

'use strict';

const redigerSide = document.getElementById('side-rediger');

// Oppskriften som redigeres (null betyr at du lager en ny)
let redigeres = null;

// Bildet du har valgt i skjemaet, men ikke lagret ennå:
//   undefined = ikke endret, null = fjernet, tekst = nytt bilde
let nyttBilde;

// Ferdig utfylte felt til en ny oppskrift, f.eks. ingrediensene fra
// et skjermbilde. Settes av startUtkast().
let utkast = null;

// Åpner skjemaet for en ny oppskrift med noen felt fylt inn.
function startUtkast(felt) {
  utkast = felt;
  if (location.hash === '#ny-oppskrift') visRedigering(null);
  else location.hash = '#ny-oppskrift';
}

// Punktet som skal være midt i rammen, [x, y] i prosent. [50, 50] er midten.
let fokus = [50, 50];

// Små ikoner
const FJERN_IKON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

// ----------------------------------------------------------
// TEGNE SKJEMAET
// ----------------------------------------------------------
function visRedigering(id) {
  redigeres = id ? tilstand.oppskrifter.find(function (o) { return o.id === id; }) || null : null;
  nyttBilde = undefined;
  fokus = (redigeres && redigeres.bilde_fokus) ? redigeres.bilde_fokus.slice() : [50, 50];

  // Fant ikke oppskriften? (f.eks. slettet på en annen enhet)
  if (id && !redigeres) {
    redigerSide.innerHTML = `
      <h1>Fant ikke oppskriften</h1>
      <p class="dempet">Den kan være slettet. <a href="#oppskrifter" class="lenke">Tilbake til oppskriftene</a></p>`;
    return;
  }

  // En ny oppskrift starter med noen tomme rader å fylle i,
  // eller med det som kom fra «Sjekk skjermbilde» (utkast).
  const tom = {
    tittel: '', porsjoner: 4, tid_min: null, tagger: [], kilde: '',
    ingredienser: [{}, {}, {}], steg: ['', ''], tips: []
  };
  const o = redigeres || Object.assign(tom, utkast || {});
  utkast = null; // brukes bare én gang

  redigerSide.innerHTML = `
    <form id="rediger-skjema" class="rediger" novalidate>
      <h1>${redigeres ? 'Rediger oppskrift' : 'Ny oppskrift'}</h1>
      <p id="rediger-feil" class="melding feil" role="alert" hidden></p>

      <div class="felt">
        <span class="felt-navn">Bilde</span>
        <div id="rediger-bilde" class="rediger-bilde"></div>
        <!-- accept="image/*": iPhone spør om du vil ta bilde eller velge fra biblioteket -->
        <input id="bildevelger" type="file" accept="image/*" hidden>
      </div>

      <label class="felt">
        <span class="felt-navn">Tittel</span>
        <input name="tittel" type="text" value="${trygg(o.tittel)}" autocomplete="off" autocapitalize="sentences">
      </label>

      <div class="felt-rad">
        <label class="felt">
          <span class="felt-navn">Porsjoner</span>
          <input name="porsjoner" type="text" inputmode="numeric" value="${trygg(o.porsjoner)}">
        </label>
        <label class="felt">
          <span class="felt-navn">Tid (minutter)</span>
          <input name="tid_min" type="text" inputmode="numeric" value="${trygg(o.tid_min ?? '')}">
        </label>
      </div>

      <!-- Valgfritt: «1 brød» i stedet for «1 porsjon», og at hvert brød deles i 12 skiver -->
      <div class="felt-rad">
        <label class="felt">
          <span class="felt-navn">Porsjonsenhet</span>
          <input name="porsjonsenhet" type="text" placeholder="porsjoner" value="${trygg(o.porsjonsenhet || '')}" autocomplete="off" autocapitalize="off">
        </label>
        <label class="felt">
          <span class="felt-navn">Deles i</span>
          <input name="deles_antall" type="text" inputmode="numeric" placeholder="f.eks. 12" value="${trygg(o.deles_i ? o.deles_i.antall : '')}">
        </label>
        <label class="felt">
          <span class="felt-navn">Hva heter delen</span>
          <input name="deles_navn" type="text" placeholder="skive" value="${trygg(o.deles_i ? o.deles_i.navn : '')}" autocomplete="off" autocapitalize="off">
        </label>
      </div>
      <div class="felt-rad">
        <label class="felt">
          <span class="felt-navn">Ferdig vekt (g)</span>
          <input name="vekt_g" type="text" inputmode="numeric" placeholder="per porsjon" value="${trygg(o.vekt_g || '')}">
        </label>
      </div>
      <p class="dempet liten rediger-hint">Valgfritt. For eksempel 1 brød som veier 900 g og deles i 20 skiver. Da kan du logge skiver eller gram i matloggen. Uten vekt anslår appen den ut fra ingrediensene. Uten «Deles i» regnes en skive som 45 g.</p>

      <fieldset class="felt">
        <legend class="felt-navn">Tagger</legend>
        <div class="rediger-tagger">
          ${TAGGER.map(function (tagg) {
            return `<button type="button" class="filterknapp" data-handling="tagg" data-tagg="${trygg(tagg)}" aria-pressed="${o.tagger.includes(tagg)}">${trygg(tagg)}</button>`;
          }).join('')}
        </div>
      </fieldset>

      <fieldset class="felt">
        <legend class="felt-navn">Ingredienser</legend>
        <p class="dempet liten">Mengde kan være tom, for eksempel for «salt etter smak». Du kan skrive 1,5 eller 1/2.</p>
        <div id="rediger-ingredienser" class="rader">
          ${o.ingredienser.map(ingrediensRad).join('')}
        </div>
        <button type="button" class="legg-til-knapp" data-handling="ny-ingrediens">+ Ingrediens</button>
      </fieldset>

      <fieldset class="felt">
        <legend class="felt-navn">Fremgangsmåte</legend>
        <div id="rediger-steg" class="rader">
          ${o.steg.map(function (tekst) { return tekstRad(tekst, 'steg'); }).join('')}
        </div>
        <button type="button" class="legg-til-knapp" data-handling="nytt-steg">+ Steg</button>
      </fieldset>

      <fieldset class="felt">
        <legend class="felt-navn">${TIPS_IKON} Tips</legend>
        <p class="dempet liten">Ting som ikke er steg: «smaker bedre dagen etter», «kan fryses».</p>
        <div id="rediger-tips" class="rader">
          ${o.tips.map(function (tekst) { return tekstRad(tekst, 'tips'); }).join('')}
        </div>
        <button type="button" class="legg-til-knapp" data-handling="nytt-tips">+ Tips</button>
      </fieldset>

      <label class="felt">
        <span class="felt-navn">Kilde</span>
        <input name="kilde" type="text" value="${trygg(o.kilde)}" placeholder="F.eks. HelloFresh eller Mormor" autocomplete="off">
      </label>

      <!-- Knappene ligger fast nederst på skjermen mens du ruller -->
      <div class="rediger-knapper">
        <button type="button" class="knapp sekundaer" data-handling="avbryt">Avbryt</button>
        <button type="submit" class="knapp">Lagre</button>
      </div>

      ${redigeres && !tilstand.erEksempler ? '<button type="button" class="knapp fare" data-handling="slett">Flytt til søppelbøtta</button>' : ''}
    </form>`;

  nummererSteg();
  visBildeFelt();
  redigerSide.querySelectorAll('textarea').forEach(tilpassHoyde);
}

// Tegner bildefeltet: bildet (eller en tom flate) og knappene.
function visBildeFelt(tekst) {
  let data = null;
  if (typeof nyttBilde === 'string') data = nyttBilde;
  else if (nyttBilde === undefined && redigeres) {
    const lagret = bildeFor(redigeres); // bilder.js
    data = lagret ? lagret.data : null;
  }

  document.getElementById('rediger-bilde').innerHTML = `
    <div class="bilde-forhandsvisning${data ? ' kan-dras' : ''}">
      ${data ? `<img src="${data}" alt="" draggable="false" style="object-position: ${fokus[0]}% ${fokus[1]}%">` : `<span class="dempet liten">${trygg(tekst || 'Ingen bilde')}</span>`}
    </div>
    ${data ? '<p class="dempet liten">Dra i bildet for å velge hva som skal vises i rammen.</p>' : ''}
    <div class="bilde-knapper">
      <button type="button" class="liten-knapp" data-handling="velg-bilde">${data ? 'Bytt bilde' : 'Legg til bilde'}</button>
      ${data ? '<button type="button" class="liten-knapp" data-handling="fjern-bilde">Fjern</button>' : ''}
    </div>`;
}

// Én rad for en ingrediens: mengde, enhet, navn og en fjern-knapp.
// Mengden vises med komma (1,5), slik du ville skrevet den.
function ingrediensRad(ing) {
  const mengde = ing.mengde === null || ing.mengde === undefined ? '' : String(ing.mengde).replace('.', ',');
  return `
    <div class="ingrediens-rad">
      <input data-felt="mengde" type="text" inputmode="decimal" value="${trygg(mengde)}" placeholder="Mengde" aria-label="Mengde">
      <input data-felt="enhet" type="text" value="${trygg(ing.enhet || '')}" placeholder="Enhet" aria-label="Enhet" autocapitalize="off">
      <input data-felt="navn" type="text" value="${trygg(ing.navn || '')}" placeholder="Ingrediens" aria-label="Ingrediens" autocapitalize="off">
      <button type="button" class="fjern-rad" data-handling="fjern-rad" aria-label="Fjern ingrediensen">${FJERN_IKON}</button>
    </div>`;
}

// Én rad for et steg eller et tips: et tekstfelt og en fjern-knapp.
function tekstRad(tekst, type) {
  const merke = type === 'steg' ? '<span class="stegnummer"></span>' : `<span class="tips-merke">${TIPS_IKON}</span>`;
  const navn = type === 'steg' ? 'Steg' : 'Tips';
  return `
    <div class="tekst-rad" data-type="${type}">
      ${merke}
      <textarea data-felt="tekst" rows="2" aria-label="${navn}" autocapitalize="sentences">${trygg(tekst)}</textarea>
      <button type="button" class="fjern-rad" data-handling="fjern-rad" aria-label="Fjern ${navn.toLowerCase()}et">${FJERN_IKON}</button>
    </div>`;
}

// Setter riktige tall (1, 2, 3 …) foran stegene etter at du har lagt
// til eller fjernet et.
function nummererSteg() {
  redigerSide.querySelectorAll('#rediger-steg .stegnummer').forEach(function (merke, nr) {
    merke.textContent = nr + 1;
  });
}

// Gjør tekstfeltet akkurat høyt nok til teksten, så du slipper å rulle i det.
function tilpassHoyde(felt) {
  felt.style.height = 'auto';
  felt.style.height = felt.scrollHeight + 'px';
}

// Legger til en ny rad nederst og setter markøren i den.
// insertAdjacentHTML('beforeend', …) legger HTML-en til sist i elementet.
function leggTilRad(beholderId, html) {
  const beholder = document.getElementById(beholderId);
  beholder.insertAdjacentHTML('beforeend', html);
  nummererSteg();
  const felt = beholder.lastElementChild.querySelector('input, textarea');
  felt.focus();
}

// ----------------------------------------------------------
// LESE SKJEMAET
// Gjør feltene om til en «rå» oppskrift, som så sjekkes av
// validerEn() akkurat som en oppskrift fra skanneren.
// ----------------------------------------------------------
function lesSkjema(skjema) {
  const verdi = function (navn) { return skjema.elements[navn].value; };

  const ingredienser = [];
  skjema.querySelectorAll('.ingrediens-rad').forEach(function (rad) {
    const mengde = rad.querySelector('[data-felt="mengde"]').value.trim();
    const enhet = rad.querySelector('[data-felt="enhet"]').value.trim();
    const navn = rad.querySelector('[data-felt="navn"]').value.trim();
    if (!mengde && !enhet && !navn) return; // helt tomme rader hoppes over
    ingredienser.push({ mengde: mengde === '' ? null : mengde, enhet: enhet, navn: navn });
  });

  const tekster = function (type) {
    return Array.from(skjema.querySelectorAll('.tekst-rad[data-type="' + type + '"] textarea'))
      .map(function (felt) { return felt.value.trim(); })
      .filter(Boolean);
  };

  const tagger = Array.from(skjema.querySelectorAll('[data-handling="tagg"][aria-pressed="true"]'))
    .map(function (knapp) { return knapp.dataset.tagg; });

  return {
    id: redigeres ? redigeres.id : '',
    tittel: verdi('tittel'),
    porsjoner: verdi('porsjoner'),
    tid_min: verdi('tid_min'),
    ingredienser: ingredienser,
    steg: tekster('steg'),
    tips: tekster('tips'),
    tagger: tagger,
    kilde: verdi('kilde'),
    lagt_til: redigeres ? redigeres.lagt_til : iDag(),
    porsjonsenhet: verdi('porsjonsenhet'),
    vekt_g: verdi('vekt_g'),
    // Tomt hvis begge feltene er tomme. Er bare det ene fylt ut, sier sjekken fra.
    deles_i: verdi('deles_antall').trim() || verdi('deles_navn').trim() ? { antall: verdi('deles_antall'), navn: verdi('deles_navn') } : null
  };
}

// Lager en id som ikke er brukt fra før: «pannekaker», «pannekaker-2» …
// Sjekker også søppelbøtta, så en ny oppskrift ikke kolliderer med en slettet.
function ledigId(tittel) {
  const opptatt = tilstand.oppskrifter.map(function (o) { return o.id; })
    .concat(hentSoppel().map(function (s) { return s.oppskrift.id; }));
  const grunn = lagId(tittel);
  let id = grunn;
  let nr = 2;
  while (opptatt.includes(id)) {
    id = grunn + '-' + nr;
    nr++;
  }
  return id;
}

// ----------------------------------------------------------
// HANDLINGER
// ----------------------------------------------------------

// Lagre. «async» fordi bildet lagres i databasen først.
redigerSide.addEventListener('submit', async function (event) {
  event.preventDefault();
  const skjema = event.target;
  const lagreKnapp = skjema.querySelector('button[type="submit"]');
  const raa = lesSkjema(skjema);
  if (!redigeres && raa.tittel.trim()) raa.id = ledigId(raa.tittel);

  const svar = validerEn(raa);
  // Bare halve «Deles i» utfylt? Si fra i stedet for å hoppe over det.
  if (raa.deles_i && svar.oppskrift && !svar.oppskrift.deles_i) {
    svar.feil.push('Fyll ut både «Deles i» (minst 2) og «Hva heter delen», eller la begge stå tomme.');
  }
  const feilboks = document.getElementById('rediger-feil');
  if (svar.feil.length > 0) {
    feilboks.textContent = 'Kan ikke lagre ennå:\n' + svar.feil.join('\n');
    feilboks.hidden = false;
    feilboks.scrollIntoView({ block: 'center' });
    return;
  }

  const oppskrift = svar.oppskrift;
  oppskrift.endret = naa(); // tidsstempel, så nyeste versjon vinner ved henting

  // Bildet. Stempelet i oppskriften sier hvilket bilde som hører til.
  lagreKnapp.disabled = true; // hindrer at du lagrer to ganger
  try {
    if (nyttBilde === undefined) {
      if (redigeres && redigeres.bilde) oppskrift.bilde = redigeres.bilde; // som før
    } else if (nyttBilde === null) {
      await slettBilde(oppskrift.id);
    } else {
      oppskrift.bilde = naa();
      await lagreBilde(oppskrift.id, nyttBilde, oppskrift.bilde);
    }
    if (oppskrift.bilde) oppskrift.bilde_fokus = fokus.slice();
  } catch (feil) {
    lagreKnapp.disabled = false;
    feilboks.textContent = 'Klarte ikke å lagre bildet. Det kan være fullt på enheten. (' + feil.message + ')';
    feilboks.hidden = false;
    feilboks.scrollIntoView({ block: 'center' });
    return;
  }

  // Ser du eksempeloppskriftene? Da forsvinner de, akkurat som når du
  // limer inn en oppskrift. Bare den du lagrer nå blir med.
  const liste = tilstand.erEksempler ? [] : tilstand.oppskrifter.slice();
  const plass = liste.findIndex(function (o) { return o.id === oppskrift.id; });
  if (plass >= 0) {
    liste[plass] = oppskrift;
  } else {
    liste.unshift(oppskrift); // nye oppskrifter øverst i lista
  }

  brukNyListe(liste); // app.js: lagrer, merker ulagret og tegner på nytt
  location.hash = '#oppskrift/' + encodeURIComponent(oppskrift.id);
});

// Alle knappene i skjemaet, styrt av data-handling
redigerSide.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;

  switch (knapp.dataset.handling) {
    case 'tagg':
      knapp.setAttribute('aria-pressed', knapp.getAttribute('aria-pressed') !== 'true');
      break;
    case 'ny-ingrediens':
      leggTilRad('rediger-ingredienser', ingrediensRad({}));
      break;
    case 'nytt-steg':
      leggTilRad('rediger-steg', tekstRad('', 'steg'));
      break;
    case 'nytt-tips':
      leggTilRad('rediger-tips', tekstRad('', 'tips'));
      break;
    case 'fjern-rad':
      knapp.parentElement.remove();
      nummererSteg();
      break;
    case 'avbryt':
      location.hash = redigeres ? '#oppskrift/' + encodeURIComponent(redigeres.id) : '#oppskrifter';
      break;
    case 'slett':
      flyttTilSoppel(redigeres);
      break;
    case 'velg-bilde':
      document.getElementById('bildevelger').click(); // åpner kamera/bilder
      break;
    case 'fjern-bilde':
      nyttBilde = null;
      visBildeFelt();
      break;
  }
});

// Når du har valgt et bilde: gjør det mindre og vis det i skjemaet.
// Det lagres først når du trykker «Lagre».
redigerSide.addEventListener('change', async function (event) {
  if (event.target.id !== 'bildevelger') return;
  const fil = event.target.files[0];
  if (!fil) return;
  visBildeFelt('Gjør bildet klart …');
  try {
    nyttBilde = await bildeFraFil(fil); // bilder.js
    fokus = [50, 50]; // nytt bilde: start i midten
    visBildeFelt();
  } catch (feil) {
    visBildeFelt('Klarte ikke å lese bildet. Prøv et annet.');
  }
  event.target.value = ''; // så samme bilde kan velges igjen
});

// ----------------------------------------------------------
// DRA I BILDET for å velge utsnittet
// «pointer»-hendelser virker både med finger, mus og pen.
// Bildet er større enn rammen i én retning (object-fit: cover).
// Vi regner ut hvor mange piksler som er skjult, og gjør dra-avstanden
// om til prosent: å dra like langt som det skjulte er 100 %.
// ----------------------------------------------------------
let dra = null; // { x, y, start, skjultX, skjultY } mens du drar

redigerSide.addEventListener('pointerdown', function (event) {
  const ramme = event.target.closest('.bilde-forhandsvisning.kan-dras');
  if (!ramme) return;
  const img = ramme.querySelector('img');
  const skala = Math.max(ramme.clientWidth / img.naturalWidth, ramme.clientHeight / img.naturalHeight);
  dra = {
    x: event.clientX,
    y: event.clientY,
    start: fokus.slice(),
    skjultX: img.naturalWidth * skala - ramme.clientWidth,
    skjultY: img.naturalHeight * skala - ramme.clientHeight,
    img: img
  };
  ramme.setPointerCapture(event.pointerId); // fortsetter å følge fingeren utenfor rammen
});

redigerSide.addEventListener('pointermove', function (event) {
  if (!dra) return;
  const begrens = function (t) { return Math.round(Math.min(100, Math.max(0, t))); };
  // Drar du mot høyre, vises mer av venstre side: prosenten går ned.
  if (dra.skjultX > 0) fokus[0] = begrens(dra.start[0] - (event.clientX - dra.x) / dra.skjultX * 100);
  if (dra.skjultY > 0) fokus[1] = begrens(dra.start[1] - (event.clientY - dra.y) / dra.skjultY * 100);
  dra.img.style.objectPosition = fokus[0] + '% ' + fokus[1] + '%';
});

['pointerup', 'pointercancel'].forEach(function (type) {
  redigerSide.addEventListener(type, function () { dra = null; });
});

// Tekstfeltene vokser mens du skriver
redigerSide.addEventListener('input', function (event) {
  if (event.target.tagName === 'TEXTAREA') tilpassHoyde(event.target);
});

// ----------------------------------------------------------
// SLETTE: flytter oppskriften til søppelbøtta
// confirm() viser et enkelt ja/nei-spørsmål fra nettleseren.
// ----------------------------------------------------------
function flyttTilSoppel(oppskrift) {
  if (!confirm('Flytte «' + oppskrift.tittel + '» til søppelbøtta? Du kan legge den tilbake i 30 dager.')) return;

  const soppel = hentSoppel();
  soppel.push({ oppskrift: oppskrift, slettet: naa() });
  lagreSoppel(soppel);

  const liste = tilstand.oppskrifter.filter(function (o) { return o.id !== oppskrift.id; });
  brukNyListe(liste); // app.js
  location.hash = '#oppskrifter';
}
