// ==========================================================
// maltid.js – rester, mine retter og kjeler (matloggen, versjon 13)
// ==========================================================
// Tre små lister i localStorage. Alle blir med i oppskrifter.json når
// du lagrer i iCloud (annet.js), og slås sammen når du henter.
//
// Rester ('rester'): det som er igjen av en rett du har laget.
//   { id, navn, laget: '2026-12-04', andelIgjen: 0.5,
//     hele: { kcal, protein, karbo, fiber, fett }, gramHele: 440 eller null }
//   «hele» er næringen for hele retten slik den ble laget.
//   andelIgjen er hvor stor del av hele retten som er igjen.
//
// Mine retter ('mineRetter'): retter du har satt sammen og lagret.
//   { id, navn, maltid, ingredienser: [{ matvareId, navn, gram }] }
//
// Kjeler ('kjeler'): vekten av tomme kjeler, for å veie maten.
//   [{ navn: 'Stor kjele', gram: 1240 }]

'use strict';

const RESTER_NOKKEL = 'rester';
const RETTER_NOKKEL = 'mineRetter';
const KJELER_NOKKEL = 'kjeler';

function lesListe(nokkel, valider) {
  try {
    return valider(JSON.parse(localStorage.getItem(nokkel) || '[]'));
  } catch (feil) {
    return []; // ødelagt lagring: start med tom liste
  }
}

function skrivListe(nokkel, liste) {
  localStorage.setItem(nokkel, JSON.stringify(liste));
  if (typeof merkUlagret === 'function') merkUlagret(); // annet.js: «ikke lagret i iCloud»
}

function erTall(x) {
  return typeof x === 'number' && isFinite(x);
}

// Næring { kcal, protein, karbo, fiber, fett, (fettyper) }.
// kcal, protein, karbo, fiber: mangler = 0. Fett og fettyper bare når de er kjent.
function rensNaering(n) {
  return gangerNaering(n || {}, 1); // naering.js
}

// ---------- Rester ----------
function validerRester(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (r) {
    return r && typeof r.id === 'string' && typeof r.navn === 'string' && r.navn.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.laget) && erTall(r.andelIgjen) && r.andelIgjen > 0 && r.andelIgjen <= 1 &&
      r.hele && erTall(r.hele.kcal);
  }).map(function (r) {
    const ut = { id: r.id, navn: r.navn.trim(), laget: r.laget, andelIgjen: r.andelIgjen,
      hele: rensNaering(r.hele), gramHele: erTall(r.gramHele) && r.gramHele > 0 ? r.gramHele : null };
    // Fra versjon 15: ingrediensene, så ukjente varer kan fylles inn senere
    if (Array.isArray(r.ingredienser) && r.ingredienser.length) ut.ingredienser = validerIngredienser(r.ingredienser); // matlogg.js
    return ut;
  });
}
function hentRester() { return lesListe(RESTER_NOKKEL, validerRester); }
function lagreRester(liste) { skrivListe(RESTER_NOKKEL, liste); }

// ---------- Mine retter ----------
function validerRetter(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (r) {
    return r && typeof r.id === 'string' && typeof r.navn === 'string' && r.navn.trim() && Array.isArray(r.ingredienser);
  }).map(function (r) {
    return {
      id: r.id, navn: r.navn.trim(), maltid: MALTIDER.includes(r.maltid) ? r.maltid : 'Middag',
      ingredienser: validerIngredienser(r.ingredienser) // matlogg.js
    };
  }).filter(function (r) { return r.ingredienser.length; });
}
function hentRetter() { return lesListe(RETTER_NOKKEL, validerRetter); }
function lagreRetter(liste) { skrivListe(RETTER_NOKKEL, liste); }

// ---------- Kjeler ----------
function validerKjeler(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (k) {
    return k && typeof k.navn === 'string' && k.navn.trim() && erTall(k.gram) && k.gram > 0;
  }).map(function (k) { return { navn: k.navn.trim(), gram: Math.round(k.gram) }; });
}
function hentKjeler() { return lesListe(KJELER_NOKKEL, validerKjeler); }
function lagreKjeler(liste) { skrivListe(KJELER_NOKKEL, liste); }

// ---------- Fra iCloud-fila ----------
// Slår sammen lista fra fila med den her. Har begge den samme
// (samme id, eller samme navn for kjeler), vinner den du har her.
function slaaSammenListe(her, fraFila, nokkelFor) {
  const finnes = her.map(nokkelFor);
  return her.concat(fraFila.filter(function (x) { return !finnes.includes(nokkelFor(x)); }));
}

function slaaSammenMaltidData(fra) {
  if (fra.rester) lagreRester(slaaSammenListe(hentRester(), fra.rester, function (r) { return r.id; }));
  if (fra.mineRetter) lagreRetter(slaaSammenListe(hentRetter(), fra.mineRetter, function (r) { return r.id; }));
  if (fra.kjeler) lagreKjeler(slaaSammenListe(hentKjeler(), fra.kjeler, function (k) { return k.navn.toLowerCase(); }));
  if (typeof visKjelerAntall === 'function') visKjelerAntall();
}

// ==========================================================
// ARKET NEDERFRA
// Ett <dialog> (#ark i index.html) som får nytt innhold for hvert
// steg: endre en loggføring, «Lag et måltid», «Hvor mye spiste du?»,
// «Vei kjelen». På iPhone glir det opp nederfra, på iPad står det i midten.
// ----------------------------------------------------------
const ark = document.getElementById('ark');

// innhold: HTML for det som ruller. bunn: HTML som står fast nederst.
// beholdRulling: tegn på nytt uten å hoppe til toppen (samme steg).
function visArk(innhold, bunn, beholdRulling) {
  const gammel = ark.querySelector('.ark-innhold');
  const rulling = beholdRulling && gammel ? gammel.scrollTop : 0;
  const nyApnet = !ark.open;
  ark.innerHTML = `<div class="ark-innhold">${innhold}</div>${bunn ? `<div class="ark-bunn">${bunn}</div>` : ''}`;
  if (nyApnet) ark.showModal();
  ark.querySelector('.ark-innhold').scrollTop = rulling;
  // Fokus på tittelen (ikke på «Avbryt»), så det ikke kommer en ramme
  // rundt knappen bare fordi arket åpnes, og skjermleseren leser tittelen.
  // Står du i et felt som fortsatt finnes, får du bli der.
  const tittel = document.getElementById('ark-tittel');
  if (tittel && (nyApnet || !ark.contains(document.activeElement) || document.activeElement === ark)) tittel.focus({ preventScroll: true });
}

function lukkArk() {
  if (ark.open) ark.close();
  ark.innerHTML = '';
}

// Trykk utenfor arket (på den mørke hinnen) lukker det
ark.addEventListener('click', function (event) {
  if (event.target === ark) lukkArk();
});

// Overskrift med «Avbryt» til venstre eller «‹» (tilbake) til høyre
function arkTopp(tittel, undertekst, tilbake) {
  return `<div class="ark-topp">
      <div>
        <h2 id="ark-tittel" tabindex="-1">${trygg(tittel)}</h2>
        ${undertekst ? `<p class="dempet ark-undertekst">${trygg(undertekst)}</p>` : ''}
      </div>
      ${tilbake
        ? `<button type="button" class="ikonknapp ark-tilbake" data-ark="${tilbake}" aria-label="Tilbake"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button>`
        : '<button type="button" class="tekstknapp" data-ark="lukk">Avbryt</button>'}
    </div>`;
}

// Leser et tall fra et felt («1,5» virker også)
function feltTall(felt) {
  const t = String(felt ? felt.value : '').replace(',', '.').trim();
  return t === '' ? null : Number(t);
}

// ----------------------------------------------------------
// ENDRE EN LOGGFØRING (trykk på den i matloggen)
// Bytt måltid, mengde eller klokkeslett. Næringen regnes om i samme
// forhold som mengden (dobbel mengde = dobbel næring).
// ----------------------------------------------------------
let endreNr = null;

function apneEndreLogg(nr) {
  const l = hentMatlogg()[nr];
  if (!l) return;
  // En rett (med ingredienser) åpner «Endre rett» (rett.js)
  if (l.ingredienser && l.ingredienser.length && typeof apneEndreRett === 'function') { apneEndreRett(nr); return; }
  endreNr = nr;
  const erAndel = l.enhet === 'andel';
  visArk(`
    ${arkTopp('Endre', l.hva)}
    ${maltidValgHtml(maltidFor(l))}
    <div class="logg-felt">
      <label><span>${erAndel ? 'Prosent av retten' : 'Mengde'}</span>
        <input name="mengde" type="number" inputmode="decimal" min="0" step="any" value="${erAndel ? Math.round(l.mengde * 100) : String(l.mengde)}"></label>
      <label><span>Enhet</span><input type="text" value="${erAndel ? '%' : trygg(l.enhet)}" disabled></label>
      <label><span>Klokka</span><input name="tid" type="time" value="${trygg(l.tid)}"></label>
    </div>
    <p class="dempet liten" id="endre-forhandsvis"></p>
    ${typeof endreIngredienserHtml === 'function' ? endreIngredienserHtml(l) : ''}`,
    '<button type="button" class="knapp" data-ark="lagre-endring">Lagre</button>');
  visEndreForhandsvisning();
}

// Loggføringen slik den blir med det som står i feltene, eller null
function endretLogg() {
  const l = hentMatlogg()[endreNr];
  const inn = feltTall(ark.querySelector('[name=mengde]'));
  if (!l || !(inn > 0)) return null;
  const ny = l.enhet === 'andel' ? Math.min(inn, 100) / 100 : inn;
  const faktor = ny / l.mengde;
  const ut = Object.assign({}, l, {
    mengde: ny, tid: ark.querySelector('[name=tid]').value || l.tid, maltid: valgtMaltidI(ark),
    kcal: Math.round(l.kcal * faktor), protein: enDesimal(l.protein * faktor), karbo: enDesimal(l.karbo * faktor), fiber: enDesimal(l.fiber * faktor)
  });
  // Fett og fettypene følger mengden (bare de som er kjent)
  ['fett'].concat(FETTYPER).forEach(function (t) { if (kjentTall(l[t])) ut[t] = rundTilLogg(gangerNaering(l, faktor))[t]; }); // naering.js
  if (typeof l.andel === 'number') ut.andel = Math.min(1, l.andel * faktor);
  return ut;
}

function visEndreForhandsvisning() {
  const felt = document.getElementById('endre-forhandsvis');
  if (!felt) return;
  const l = endretLogg();
  felt.textContent = l ? '= ' + l.kcal + ' kcal · ' + rundAv(l.protein) + ' g protein · ' + rundAv(l.karbo) + ' g karbohydrater · ' + rundAv(l.fiber) + ' g fiber' : '';
}

function lagreEndring() {
  const l = endretLogg();
  if (!l) return;
  taAngrePunkt(); // matlogg.js
  const logg = hentMatlogg();
  logg[endreNr] = l;
  lagreMatlogg(logg);
  lukkArk();
  visMatlogg();
  visLoggMelding('Endret ' + kortNavn(l.hva) + '.', true);
}

// ----------------------------------------------------------
// KNAPPENE I ARKET
// data-ark sier hva som skal skje. Delene lenger ned (Lag et måltid,
// Hvor mye spiste du?, Vei kjelen) legger til sine egne i arkHandlinger.
// ----------------------------------------------------------
const arkHandlinger = {
  'lukk': lukkArk,
  'lagre-endring': lagreEndring
};

ark.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-ark], [data-handling="velg-maltid"]');
  if (!knapp) return;
  if (knapp.dataset.handling === 'velg-maltid') {
    knapp.parentElement.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === knapp); });
    if (typeof arkMaltidEndret === 'function') arkMaltidEndret(knapp.dataset.maltid);
    return;
  }
  const handling = arkHandlinger[knapp.dataset.ark];
  if (handling) handling(knapp);
});

ark.addEventListener('input', function (event) {
  visEndreForhandsvisning();
  if (typeof lagMaltidInput === 'function') lagMaltidInput(event);
});

// ==========================================================
// «LAG ET MÅLTID»
// For det du slenger sammen av det du har i kjøleskapet.
// Du legger varer i retten (fra kjøkkenet, fra «Mine retter» eller
// fra søket) og justerer grammene. Så «Neste: Hvor mye spiste du?».
// ----------------------------------------------------------
// lagRett: { maltid, navn, ingredienser: [{ matvareId, navn, gram }], sok,
//   utkastId: når du fortsetter et utkast (rett.js),
//   erstatt: nummeret på en ukjent ingrediens du søker etter («Finn vare»),
//   endre: { nr, andel, foer } når du endrer en logget rett (rett.js) }
let lagRett = null;

async function apneLagMaltid(fra) {
  lagRett = Object.assign({ maltid: standardMaltid(), navn: '', ingredienser: [], sok: '', erstatt: null }, fra || {}); // matlogg.js
  const tittel = lagRett.endre ? 'Endre rett' : 'Lag et måltid';
  visArk(arkTopp(tittel) + '<p class="dempet">Laster matvarene …</p>');
  try {
    await hentMatvarer(); // naering.js
  } catch (feil) {
    visArk(arkTopp(tittel) + '<p class="melding feil">Fikk ikke lastet Matvaretabellen. Har du nett?</p>');
    return;
  }
  if (lagRett) visLagMaltid();
}

// Matvaren for en vare fra kjøkkenet: samme kobling som næringsutregningen
// for oppskrifter bruker (naering.js), med valgene du har gjort der.
// null = ikke funnet, eller «ikke regn med».
function matvareForNavn(navn) {
  const valg = hentNaeringValg();
  const kjerne = kjerneNavn(navn); // kjokken.js
  if (kjerne in valg.koblinger) return valg.koblinger[kjerne] ? matvareMedId(valg.koblinger[kjerne]) : null;
  return finnMatvare(navn, '');
}

// Startvekt: én porsjon når tabellen har den (1 stk), ellers 100 g
function startGram(matvare, navn) {
  const valg = hentNaeringValg();
  const egen = navn ? valg.vekter[kjerneNavn(navn) + '|stk'] : null;
  const p = matvare.porsjoner || {};
  return Math.round(egen || p.stk || p.porsjon || 100);
}

// Næringen for én ingrediens i retten:
//  - fra matvaren (Matvaretabellen eller Mine varer) per 100 g
//  - eller fra per100 (en vare uten id), eller fast (hele mengden)
//  - ukjent (mangler næring): 0, og telles som «+ 1 ukjent»
//  Fettypene følger med når kilden har dem (naering.js: gangerNaering).
function ingrediensNaering(i) {
  const v = i.matvareId ? matvareMedId(i.matvareId) : null;
  const kilde = v || i.per100;
  if (kilde) return gangerNaering(kilde, i.gram / 100);
  if (i.fast) return gangerNaering(i.fast, 1);
  return { kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0 };
}

// «445 kcal + 1 ukjent»
function ukjentTekst(ingredienser) {
  const n = ingredienser.filter(erUkjent).length; // matlogg.js
  return n ? ' + ' + n + ' ukjent' : '';
}

// Summen for hele retten, og vekten (summen av grammene)
function rettSum(ingredienser) {
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0 };
  let gram = 0;
  ingredienser.forEach(function (i) {
    leggTilNaering(sum, ingrediensNaering(i), 1); // naering.js
    gram += i.gram;
  });
  return { naering: sum, gram: gram };
}

// «Egg, rå» → «Egg»
function forsteDel(navn) {
  return String(navn).split(',')[0].trim();
}

// Navn når du ikke har skrevet et: de to første ingrediensene, «Egg og ris»
function rettNavn(r) {
  if (r.navn.trim()) return r.navn.trim();
  const deler = r.ingredienser.slice(0, 2).map(function (i, nr) {
    const d = forsteDel(i.navn);
    return nr === 0 ? d.charAt(0).toUpperCase() + d.slice(1) : d.toLowerCase();
  });
  return deler.join(' og ') || 'Eget måltid';
}

function sumTekst(n) {
  return Math.round(n.kcal) + ' kcal · ' + rundAv(n.protein) + ' g protein · ' + rundAv(n.fiber) + ' g fiber';
}

function visLagMaltid() {
  const r = lagRett;
  const endre = r.endre;
  const retter = hentRetter();
  const kjokken = hentKjokken(); // kjokken.js
  const iRetten = r.ingredienser.map(function (i) { return i.matvareId; });
  const sum = rettSum(r.ingredienser);

  const kjokkenKnapper = kjokken.map(function (vare) {
    const m = matvareForNavn(vare.navn);
    const navn = vare.navn.charAt(0).toUpperCase() + vare.navn.slice(1);
    if (!m) {
      return `<button type="button" class="vare-brikke ukjent brikke-kutt" data-ark="sok-vare" data-navn="${trygg(vare.navn)}" aria-label="${trygg(navn)}: fant ikke varen i tabellen. Trykk for å søke." title="${trygg(navn)}: fant ikke varen i tabellen. Trykk for å søke.">${brikkeInnhold(navn, '?')}</button>`;
    }
    const med = iRetten.includes(m.id);
    return `<button type="button" class="vare-brikke brikke-kutt" data-ark="kjokken-vare" data-navn="${trygg(vare.navn)}" aria-pressed="${med}"${brikkeAttr(navn)}>${brikkeInnhold(navn, '', med ? '✓ ' : '+ ')}</button>`;
  }).join('');

  const rader = r.ingredienser.map(function (i, nr) {
    const ukjent = erUkjent(i); // matlogg.js
    const mengde = i.fast
      ? `<span class="rett-fast">${trygg(i.mengde !== undefined ? rundAv(i.mengde) + ' ' + (i.enhet || '') : '')}</span>`
      : `<button type="button" class="tall-knapp" data-ark="minus" data-nr="${nr}" aria-label="10 g mindre ${trygg(i.navn)}">−</button>
            <label class="gram-felt"><input type="number" inputmode="decimal" min="0" step="any" value="${Math.round(i.gram)}" data-gram="${nr}" aria-label="Gram ${trygg(i.navn)}"><span>g</span></label>
            <button type="button" class="tall-knapp" data-ark="pluss" data-nr="${nr}" aria-label="10 g mer ${trygg(i.navn)}">+</button>`;
    return `<li class="rett-rad${ukjent ? ' ukjent-rad' : ''}">
            <span class="rett-navn"><strong>${trygg(kortNavn(i.navn))}</strong>${ukjent
              ? ''
              : `<span class="rett-under"><span class="dempet" data-kcal="${nr}">${Math.round(ingrediensNaering(i).kcal)} kcal</span>${endre && i.matvareId
                ? `<button type="button" class="bytt-knapp" data-ark="bytt" data-nr="${nr}" aria-label="Bytt ${trygg(i.navn)}">Bytt</button>` : ''}</span>`}
              ${i.byttetFra ? `<span class="byttet-fra">Byttet fra ${trygg(kortNavn(i.byttetFra))}</span>` : ''}</span>
            ${mengde}
            <button type="button" class="ikonknapp" data-ark="fjern" data-nr="${nr}" aria-label="Ta ut ${trygg(i.navn)}">${ODA_KRYSS}</button>
            ${ukjent ? `<span class="mangler-naering ukjent-tekst">Mangler næring – fyll inn ${endre ? 'nå eller ' : ''}senere</span>
            <div class="ukjent-knapper">
              <button type="button" class="vare-brikke" data-ark="finn-vare" data-nr="${nr}">Finn vare</button>
              <button type="button" class="vare-brikke" data-ark="skann-ukjent" data-nr="${nr}">Skann</button>
              <button type="button" class="vare-brikke" data-ark="skriv-ukjent" data-nr="${nr}">Skriv inn</button>
            </div>` : ''}
          </li>`;
  }).join('');

  const erstatter = r.erstatt !== null && r.ingredienser[r.erstatt];
  const sokDel = endre && !r.visSok && !erstatter
    ? '<button type="button" class="tekstknapp" data-ark="vis-sok">+ Legg til ingrediens</button>'
    : `<div class="rett-sok-rad">
        ${erstatter ? `<p class="dempet liten">Velg en vare for «${trygg(erstatter.navn)}». Grammene blir stående.</p>` : ''}
        <div class="legg-til-rad">
          <input id="rett-sok" type="search" value="${trygg(r.sok)}" placeholder="${erstatter ? 'Søk etter varen' : 'Søk, eller skriv navnet'}" aria-label="Søk etter ingrediens" autocomplete="off" enterkeyhint="search">
          ${erstatter ? '<button type="button" class="knapp sekundaer" data-ark="avbryt-finn">Avbryt</button>' : '<button type="button" class="knapp" data-ark="legg-til-navn">Legg til</button>'}
        </div>
        ${erstatter ? '' : '<p class="dempet liten">Finnes ikke varen, legges den til uten næring. Du fyller inn senere.</p>'}
        <ul id="rett-treff" class="naering-treff"></ul>
      </div>`;

  const andelDel = endre ? `
    <div class="ark-del">
      <h3 class="kort-etikett">Hvor mye du spiste</h3>
      <div class="andel-knapper">
        ${ANDELER.map(function (x) {
          return `<button type="button" class="andel-knapp" data-ark="endre-andel" data-andel="${x[0]}" aria-pressed="${Math.abs(endre.andel - x[0]) < 0.001}">${kakeSvg(x[0])}<span>${x[1]}</span></button>`;
        }).join('')}
      </div>
      <label class="glider">
        <span class="glider-topp"><span>Eller dra</span><strong id="endre-andel-tekst">${prosent(endre.andel)} av retten</strong></span>
        <input name="endre-andel" type="range" min="5" max="100" step="5" value="${Math.round(endre.andel * 100)}" aria-label="Andel i prosent">
      </label>
    </div>` : '';

  const topp = endre
    ? arkTopp('Endre rett', maltidFor(endre.l) + ' · logget ' + endre.l.tid + ' · ' +
      (endre.fra && endre.l.enhet !== 'andel' ? mengdeTekst(endre.l) : 'spiste ' + brokTekst(endre.andel).toLowerCase()))
    : arkTopp('Lag et måltid');

  visArk(`
    ${topp}
    ${maltidValgHtml(r.maltid)}
    <label class="logg-bred"><span>Navn${endre ? '' : ' (valgfritt)'}</span>
      <input name="rett-navn" type="text" value="${trygg(r.navn)}" placeholder="${trygg(rettNavn(Object.assign({}, r, { navn: '' })))}" autocomplete="off"></label>
    ${!endre && retter.length ? `<div class="ark-del">
      <h3 class="kort-etikett">Mine retter</h3>
      <div class="vare-brikker">${retter.map(function (rett) {
        return `<button type="button" class="vare-brikke brikke-kutt" data-ark="bruk-rett" data-id="${trygg(rett.id)}"${brikkeAttr(rett.navn)}>${brikkeInnhold(rett.navn)}</button>`;
      }).join('')}</div></div>` : ''}
    ${endre ? '' : `<div class="ark-del">
      <h3 class="kort-etikett">Fra kjøkkenet mitt</h3>
      ${kjokken.length ? `<div class="vare-brikker">${kjokkenKnapper}</div>` : '<p class="dempet liten">Kjøkkenet er tomt. Legg inn varer under «Hva har jeg?», eller søk under.</p>'}
    </div>`}
    <div class="ark-del i-retten glass">
      <h3 class="kort-etikett">I retten${endre && endre.fra ? ' · fra oppskriften, ' + trygg(rundAv(endre.fra.porsjoner)) + ' av ' + (endre.fra.oppskrift.porsjoner || 1) + ' porsjoner' : ''}</h3>
      ${r.ingredienser.length ? `<ul class="rett-liste">${rader}</ul>` : '<p class="dempet liten">Ingenting ennå. Trykk på en vare over, eller søk.</p>'}
      ${sokDel}
    </div>
    ${andelDel}
    ${endre ? '<button type="button" class="tekstknapp" data-ark="del-opp">Del opp i enkeltvarer</button>' : ''}`,
    endre
      ? `<p class="ark-sum"><span>Før: ${endre.foer} kcal</span> <strong id="rett-sum">Nå: ${Math.round(sum.naering.kcal * endre.andel)} kcal${ukjentTekst(r.ingredienser)}</strong></p>
         <button type="button" class="knapp" data-ark="lagre-rett-endring"${r.ingredienser.length ? '' : ' disabled'}>Lagre endringer</button>`
      : `<p class="ark-sum"><strong>Hele retten</strong> <span id="rett-sum">${r.ingredienser.length ? sumTekst(sum.naering) + ukjentTekst(r.ingredienser) : '–'}</span></p>
         <div class="ark-bunn-knapper">
           <button type="button" class="knapp sekundaer" data-ark="lagre-utkast"${r.ingredienser.length ? '' : ' disabled'}>Lagre utkast</button>
           <button type="button" class="knapp" data-ark="neste-hvor-mye"${r.ingredienser.length ? '' : ' disabled'}>Neste</button>
         </div>`,
    true);
  visRettTreff();
  if (r.bytt !== undefined && r.bytt !== null && typeof visByttPanel === 'function') visByttPanel(); // rett.js
}

// Summen nederst, uten å tegne alt på nytt
function visRettSum() {
  const r = lagRett;
  const sum = rettSum(r.ingredienser).naering;
  const felt = document.getElementById('rett-sum');
  if (!felt) return;
  felt.textContent = r.endre
    ? 'Nå: ' + Math.round(sum.kcal * r.endre.andel) + ' kcal' + ukjentTekst(r.ingredienser)
    : sumTekst(sum) + ukjentTekst(r.ingredienser);
}

// Treffene i søket (bare lista tegnes på nytt, så tastaturet blir)
function visRettTreff() {
  const ul = document.getElementById('rett-treff');
  if (!ul || !lagRett) return;
  const tekst = lagRett.sok.trim();
  if (!tekst) { ul.innerHTML = ''; return; }
  const treff = egneForst(friSok(tekst, 16)).slice(0, 8); // naering.js
  ul.innerHTML = treff.length ? treff.map(function (v) {
    return `<li><button type="button" class="naering-treff-knapp" data-ark="legg-til" data-id="${trygg(v.id)}">
      <span>${trygg(v.navn)}</span><span class="dempet">${v.egen ? 'Min vare · ' : ''}${rundAv(v.kcal)} kcal/100 g</span></button></li>`;
  }).join('') : '<li class="dempet">Ingen treff. Prøv et kortere ord.</li>';
}

// Skriving i arket: navn, gram og søk (uten å tegne alt på nytt)
function lagMaltidInput(event) {
  if (!lagRett) return;
  const t = event.target;
  if (t.name === 'rett-navn') lagRett.navn = t.value;
  if (t.id === 'rett-sok') { lagRett.sok = t.value; visRettTreff(); }
  if (t.dataset.gram !== undefined) {
    const g = feltTall(t);
    const i = lagRett.ingredienser[Number(t.dataset.gram)];
    if (i && g >= 0) {
      i.gram = g;
      const kcal = ark.querySelector('[data-kcal="' + t.dataset.gram + '"]');
      if (kcal) kcal.textContent = Math.round(ingrediensNaering(i).kcal) + ' kcal';
      visRettSum();
    }
  }
  if (t.name === 'endre-andel' && lagRett.endre) {
    lagRett.endre.andel = Number(t.value) / 100;
    document.getElementById('endre-andel-tekst').textContent = prosent(lagRett.endre.andel) + ' av retten';
    ark.querySelectorAll('[data-ark=endre-andel]').forEach(function (b) { b.setAttribute('aria-pressed', Math.abs(lagRett.endre.andel - Number(b.dataset.andel)) < 0.001); });
    visRettSum();
  }
}

// Retur i søkefeltet: én treff → legg den til, ellers legg til navnet
ark.addEventListener('keydown', function (event) {
  if (event.key !== 'Enter' || event.target.id !== 'rett-sok' || !lagRett) return;
  event.preventDefault();
  const treff = ark.querySelectorAll('#rett-treff [data-ark=legg-til]');
  if (treff.length === 1) treff[0].click();
  else if (lagRett.erstatt === null && lagRett.sok.trim()) arkHandlinger['legg-til-navn']();
});

// Måltidsknappene i arket (se ark-lytteren over)
function arkMaltidEndret(maltid) {
  if (lagRett) lagRett.maltid = maltid;
  if (typeof hvorMye !== 'undefined' && hvorMye) hvorMye.maltid = maltid;
  if (typeof sammen !== 'undefined' && sammen) sammen.maltid = maltid; // rett.js: «Slå sammen»
}

function leggIRetten(matvare, navn) {
  if (!matvare) return;
  if (lagRett.ingredienser.some(function (i) { return i.matvareId === matvare.id; })) return;
  lagRett.ingredienser.push({ matvareId: matvare.id, navn: matvare.navn, gram: startGram(matvare, navn) });
}

// En vare som ikke finnes: legges til uten næring (100 g)
function leggTilUkjent(navn) {
  navn = navn.trim();
  if (!navn) return;
  navn = navn.charAt(0).toUpperCase() + navn.slice(1);
  if (lagRett.ingredienser.some(function (i) { return erUkjent(i) && i.navn.toLowerCase() === navn.toLowerCase(); })) return;
  lagRett.ingredienser.push({ matvareId: null, navn: navn, gram: 100 });
}

Object.assign(arkHandlinger, {
  'kjokken-vare': function (knapp) {
    const m = matvareForNavn(knapp.dataset.navn);
    if (!m) return;
    const finnes = lagRett.ingredienser.findIndex(function (i) { return i.matvareId === m.id; });
    if (finnes >= 0) lagRett.ingredienser.splice(finnes, 1); // trykk igjen tar den ut
    else leggIRetten(m, knapp.dataset.navn);
    visLagMaltid();
  },
  'sok-vare': function (knapp) {
    // Varen fra kjøkkenet står ikke i tabellen: søk etter den
    lagRett.sok = knapp.dataset.navn;
    visLagMaltid();
    const felt = document.getElementById('rett-sok');
    felt.scrollIntoView({ block: 'center' });
  },
  'bruk-rett': function (knapp) {
    const rett = hentRetter().find(function (x) { return x.id === knapp.dataset.id; });
    if (!rett) return;
    lagRett.navn = rett.navn;
    lagRett.maltid = rett.maltid;
    // Varer som ikke finnes lenger (eller aldri fantes) blir ukjente, så de kan fylles inn
    lagRett.ingredienser = rett.ingredienser.map(function (i) {
      const kopi = JSON.parse(JSON.stringify(i));
      if (kopi.matvareId && !matvareMedId(kopi.matvareId)) kopi.matvareId = null;
      return kopi;
    });
    visLagMaltid();
  },
  'legg-til': function (knapp) {
    const m = matvareMedId(knapp.dataset.id);
    if (lagRett.erstatt !== null && lagRett.ingredienser[lagRett.erstatt] && !erUkjent(lagRett.ingredienser[lagRett.erstatt])) {
      // «Søk etter en annen vare» fra «Bytt» (rett.js): samme gram, ny vare
      byttIngrediens(lagRett.erstatt, m);
      return;
    }
    if (lagRett.erstatt !== null && lagRett.ingredienser[lagRett.erstatt]) {
      // «Finn vare» for en ukjent ingrediens: den får næring, overalt (rett.js)
      const navn = lagRett.ingredienser[lagRett.erstatt].navn;
      lagRett.ingredienser[lagRett.erstatt].matvareId = m.id;
      lagRett.erstatt = null;
      fyllInnUkjent(navn, m.id);
    } else {
      leggIRetten(m);
    }
    lagRett.sok = '';
    visLagMaltid();
  },
  'legg-til-navn': function () {
    leggTilUkjent(lagRett.sok);
    lagRett.sok = '';
    visLagMaltid();
  },
  'vis-sok': function () {
    lagRett.visSok = true;
    visLagMaltid();
    document.getElementById('rett-sok').focus();
  },
  'finn-vare': function (knapp) {
    lagRett.erstatt = Number(knapp.dataset.nr);
    lagRett.sok = lagRett.ingredienser[lagRett.erstatt].navn;
    visLagMaltid();
    const felt = document.getElementById('rett-sok');
    felt.scrollIntoView({ block: 'center' });
    felt.focus({ preventScroll: true });
  },
  'avbryt-finn': function () {
    lagRett.erstatt = null;
    lagRett.sok = '';
    visLagMaltid();
  },
  'skann-ukjent': function (knapp) { fyllInnMedSkjema(Number(knapp.dataset.nr), false); }, // rett.js
  'skriv-ukjent': function (knapp) { fyllInnMedSkjema(Number(knapp.dataset.nr), true); },
  'tilbake-rett': function () { avsluttStrekkode(); visLagMaltid(); },
  'endre-andel': function (knapp) {
    lagRett.endre.andel = Number(knapp.dataset.andel);
    visLagMaltid();
  },
  'lagre-utkast': function () { lagreSomUtkast(); },     // rett.js
  'lagre-rett-endring': function () { lagreRettEndring(); }, // rett.js
  'del-opp': function () { delOppRett(); },               // rett.js
  'minus': function (knapp) {
    const i = lagRett.ingredienser[Number(knapp.dataset.nr)];
    i.gram = Math.max(0, Math.round(i.gram) - 10);
    visLagMaltid();
  },
  'pluss': function (knapp) {
    const i = lagRett.ingredienser[Number(knapp.dataset.nr)];
    i.gram = Math.round(i.gram) + 10;
    visLagMaltid();
  },
  'fjern': function (knapp) {
    lagRett.ingredienser.splice(Number(knapp.dataset.nr), 1);
    visLagMaltid();
  },
  'neste-hvor-mye': function () {
    const r = lagRett;
    const ingredienser = r.ingredienser.filter(function (i) { return i.gram > 0 || i.fast; });
    if (!ingredienser.length || typeof apneHvorMye !== 'function') return;
    const sum = rettSum(ingredienser);
    apneHvorMye({
      kilde: 'rett', navn: rettNavn(r), maltid: r.maltid, hele: sum.naering, gramSum: sum.gram,
      rett: { navn: rettNavn(r), maltid: r.maltid, ingredienser: ingredienser, utkastId: r.utkastId || null }
    });
  }
});

// Lukkes arket, er vi ferdige med retten
ark.addEventListener('close', function () {
  lagRett = null;
});

// ==========================================================
// «HVOR MYE SPISTE DU?»
// Samme ark for en rett fra «Lag et måltid», en hel oppskrift
// («Andel av hele oppskriften») og rester («Spis av restene»).
//   kilde: 'rett' | 'oppskrift' | 'rest'
//   hele:  næringen for 100 % (hele retten, eller det som er igjen av resten)
//   gramSum: vekten av 100 % slik appen kjenner den, eller null
// Du velger en andel (Alt, ¾, ½, ¼ eller glidebryteren) eller gram.
// ----------------------------------------------------------
let hvorMye = null;

const ANDELER = [[1, 'Alt'], [0.75, '¾'], [0.5, '½'], [0.25, '¼']];

function apneHvorMye(valg) {
  hvorMye = Object.assign({ modus: 'andel', andel: 1, gramHele: valg.gramSum ? Math.round(valg.gramSum) : null,
    gramSpist: null, lagreRester: true, lagreRett: false }, valg);
  if (hvorMye.gramHele) hvorMye.gramSpist = hvorMye.gramHele;
  visHvorMye();
}

// Andelen du spiste av 100 % (0–1), eller null hvis grammene mangler
function hvorMyeAndel() {
  const h = hvorMye;
  if (h.modus === 'andel') return h.andel;
  if (!(h.gramHele > 0) || !(h.gramSpist > 0)) return null;
  return Math.min(1, h.gramSpist / h.gramHele);
}

// Næringen ganget med a. Fett og fettyper bare når de er kjent.
function ganger(n, a) {
  return gangerNaering(n, a); // naering.js
}

// Én desimal, så fila blir ryddig (kcal: heltall, fettypene to desimaler)
function rundNaering(n) {
  return rundTilLogg(n); // naering.js
}

function prosent(a) {
  return Math.round(a * 100) + ' %';
}

// Et lite kakediagram for en andel
function kakeSvg(a) {
  const vinkel = a * 2 * Math.PI;
  const x = 12 + 10 * Math.sin(vinkel);
  const y = 12 - 10 * Math.cos(vinkel);
  const bit = a >= 0.999 ? '<circle class="kake-bit" cx="12" cy="12" r="10"/>'
    : `<path class="kake-bit" d="M12 12 L12 2 A10 10 0 ${a > 0.5 ? 1 : 0} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z"/>`;
  return `<svg class="kake" viewBox="0 0 24 24" aria-hidden="true"><circle class="kake-bunn" cx="12" cy="12" r="10"/>${bit}</svg>`;
}

function hvorMyeTittel() {
  const h = hvorMye;
  if (h.kilde === 'rest') return { tittel: 'Hvor mye av restene tar du?', under: 'Rester: ' + h.navn + ' · ' + Math.round(h.hele.kcal) + ' kcal igjen' };
  const hva = h.kilde === 'oppskrift' ? 'hele oppskriften' : 'hele retten';
  return { tittel: 'Hvor mye spiste du?', under: h.navn + ' · ' + hva + ' ' + Math.round(h.hele.kcal) + ' kcal' };
}

function visHvorMye() {
  const h = hvorMye;
  const t = hvorMyeTittel();
  const av = h.kilde === 'rest' ? 'av restene' : h.kilde === 'oppskrift' ? 'av oppskriften' : 'av retten';
  const andelDel = `
    <div class="andel-knapper">
      ${ANDELER.map(function (x) {
        return `<button type="button" class="andel-knapp" data-ark="andel" data-andel="${x[0]}" aria-pressed="${Math.abs(h.andel - x[0]) < 0.001}">
            ${kakeSvg(x[0])}<span>${x[1]}</span></button>`;
      }).join('')}
    </div>
    <label class="glider">
      <span class="glider-topp"><span>Eller dra</span><strong id="hm-andel-tekst">${prosent(h.andel)} ${av}</strong></span>
      <input name="andel-glider" type="range" min="5" max="100" step="5" value="${Math.round(h.andel * 100)}" aria-label="Andel i prosent">
    </label>`;
  const gramDel = `
    <div class="gram-rad">
      <span class="gram-etikett"><strong>Jeg spiste</strong><span class="dempet liten" id="hm-gram-tekst"></span></span>
      <button type="button" class="tall-knapp" data-ark="gram-minus" aria-label="10 g mindre">−</button>
      <label class="gram-felt stor"><input name="gram-spist" type="number" inputmode="decimal" min="0" step="any" value="${h.gramSpist === null ? '' : Math.round(h.gramSpist)}" aria-label="Gram du spiste"><span>g</span></label>
      <button type="button" class="tall-knapp" data-ark="gram-pluss" aria-label="10 g mer">+</button>
    </div>
    <div class="gram-rad gram-hele">
      <span class="gram-etikett"><strong>${h.kilde === 'rest' ? 'Restene veier' : 'Hele retten veier'}</strong>
        <span class="dempet liten">${h.gramSum ? 'Summen av ingrediensene: ' + Math.round(h.gramSum) + ' g' : 'Skriv inn, eller vei kjelen'}</span></span>
      <label class="gram-felt"><input name="gram-hele" type="number" inputmode="decimal" min="0" step="any" value="${h.gramHele === null ? '' : Math.round(h.gramHele)}" aria-label="Gram for hele"><span>g</span></label>
    </div>
    <button type="button" class="tekstknapp" data-ark="vei-kjelen">Vei kjelen</button>`;

  visArk(`
    ${arkTopp(t.tittel, t.under, h.kilde === 'rett' ? 'tilbake-lag' : null)}
    ${maltidValgHtml(h.maltid)}
    <div class="segment" role="group" aria-label="Andel eller gram">
      <button type="button" data-ark="modus" data-modus="andel" aria-pressed="${h.modus === 'andel'}">Andel</button>
      <button type="button" data-ark="modus" data-modus="gram" aria-pressed="${h.modus === 'gram'}">Gram</button>
    </div>
    ${h.modus === 'andel' ? andelDel : gramDel}
    <div id="hm-tall"></div>
    <div id="hm-valg"></div>`,
    '<button type="button" class="knapp" id="hm-logg" data-ark="logg-hvor-mye"></button>');
  oppdaterHvorMye();
}

// Tegner bare tallene, avkrysningene og knappen på nytt
// (så glidebryteren og feltene ikke mister fingeren eller tastaturet)
function oppdaterHvorMye() {
  const h = hvorMye;
  const a = hvorMyeAndel();
  const n = ganger(h.hele, a || 0);
  document.getElementById('hm-tall').innerHTML = naeringTallHtml(n); // naering.js
  ark.querySelectorAll('[data-ark=andel]').forEach(function (b) { b.setAttribute('aria-pressed', Math.abs(h.andel - Number(b.dataset.andel)) < 0.001); });
  const andelTekst = document.getElementById('hm-andel-tekst');
  if (andelTekst) andelTekst.textContent = prosent(h.andel) + ' ' + (h.kilde === 'rest' ? 'av restene' : h.kilde === 'oppskrift' ? 'av oppskriften' : 'av retten');
  const gramTekst = document.getElementById('hm-gram-tekst');
  if (gramTekst) gramTekst.textContent = a !== null ? '= ' + prosent(a) + ' av ' + Math.round(h.gramHele) + ' g' : '';

  const igjen = a === null ? 0 : 1 - a;
  let valg = '';
  if (igjen > 0.004) {
    valg += h.kilde === 'rest'
      ? `<label class="avkryss rest-valg"><input type="checkbox" name="lagre-rester"${h.lagreRester ? ' checked' : ''}>
          <span><strong>Behold ${prosent(igjen)} som rester</strong><span class="dempet liten">Ligger fortsatt øverst i matloggen til du tar resten eller trykker «Kastet».</span></span></label>`
      : `<label class="avkryss rest-valg"><input type="checkbox" name="lagre-rester"${h.lagreRester ? ' checked' : ''}>
          <span><strong>Lagre resten som rester (${prosent(igjen)})</strong><span class="dempet liten">Dukker opp øverst i matloggen, klar til å logges med ett trykk.</span></span></label>`;
  }
  if (h.kilde === 'rett') {
    valg += `<label class="avkryss"><input type="checkbox" name="lagre-rett"${h.lagreRett ? ' checked' : ''}>
        <span>Lagre som rett, så jeg kan lage den igjen</span></label>`;
  }
  if (h.kilde === 'rest' && h.restGammel) {
    valg = `<p class="rest-gammel">Laget for ${h.restGammel} dager siden.</p>` + valg;
  }
  document.getElementById('hm-valg').innerHTML = valg;

  const knapp = document.getElementById('hm-logg');
  knapp.disabled = a === null;
  knapp.textContent = a === null ? 'Skriv inn grammene' : (h.kilde === 'rest' ? 'Logg rester' : 'Logg ' + h.maltid.toLowerCase()) + ' · ' + Math.round(n.kcal) + ' kcal';
}

// Skriving og dra i arket
ark.addEventListener('input', function (event) {
  if (!hvorMye || !document.getElementById('hm-logg')) return;
  const t = event.target;
  if (t.name === 'andel-glider') hvorMye.andel = Number(t.value) / 100;
  if (t.name === 'gram-spist') hvorMye.gramSpist = feltTall(t);
  if (t.name === 'gram-hele') hvorMye.gramHele = feltTall(t);
  if (t.name === 'lagre-rester') hvorMye.lagreRester = t.checked;
  if (t.name === 'lagre-rett') hvorMye.lagreRett = t.checked;
  if (t.type !== 'checkbox') oppdaterHvorMye();
});
ark.addEventListener('change', function (event) {
  if (!hvorMye) return;
  if (event.target.name === 'lagre-rester') hvorMye.lagreRester = event.target.checked;
  if (event.target.name === 'lagre-rett') hvorMye.lagreRett = event.target.checked;
});

// Lagrer loggføringen (og rester og rett), og går tilbake til dagen
function loggHvorMye() {
  const h = hvorMye;
  const a = hvorMyeAndel();
  if (a === null) return;
  const n = ganger(h.hele, a);
  // Andelen av hele retten slik den ble laget (for rester: av det som var igjen × det du tok)
  const avHele = h.kilde === 'rest' ? a * h.rest.andelIgjen : a;
  const l = {
    dato: loggDato, tid: lokalTid(new Date()), hva: h.kilde === 'rest' ? 'Rester: ' + h.navn : h.navn,
    mengde: h.modus === 'andel' ? Math.round(avHele * 1000) / 1000 : Math.round(h.gramSpist),
    enhet: h.modus === 'andel' ? 'andel' : 'g'
  };
  Object.assign(l, rundTilLogg(n), { maltid: h.maltid, andel: Math.round(avHele * 1000) / 1000 }); // naering.js: med fettypene
  if (h.kilde === 'oppskrift' && h.oppskrift) l.oppskriftId = h.oppskrift.id;
  // Ingrediensene følger med, så retten kan endres og deles opp senere
  // En oppskrift (versjon 17): hele oppskriften som ingredienser, andelen er det du spiste
  const ingredienser = h.kilde === 'rett' ? h.rett.ingredienser : h.kilde === 'rest' ? h.rest.ingredienser
    : h.kilde === 'oppskrift' && typeof oppskriftTilIngredienser === 'function' ? oppskriftTilIngredienser(h.oppskrift, h.oppskrift.porsjoner || 1, h.utenBytter) : null;
  if (ingredienser && ingredienser.length) l.ingredienser = JSON.parse(JSON.stringify(ingredienser));

  taAngrePunkt(); // matlogg.js
  let rester = hentRester();
  const igjen = 1 - a;
  if (h.kilde === 'rest') {
    rester = rester.filter(function (r) { return r.id !== h.rest.id; });
    if (h.lagreRester && igjen > 0.004) {
      const ny = Object.assign({}, h.rest, { andelIgjen: h.rest.andelIgjen * igjen });
      // Har du veid det som var igjen, vet vi nå hva hele retten veide
      if (h.gramHele > 0) ny.gramHele = Math.round(h.gramHele / h.rest.andelIgjen);
      rester.push(ny);
    }
  } else if (h.lagreRester && igjen > 0.004) {
    const rest = { id: 'rest-' + Date.now(), navn: h.navn, laget: loggDato, andelIgjen: igjen,
      hele: rundNaering(h.hele), gramHele: h.gramHele > 0 ? Math.round(h.gramHele) : null };
    if (ingredienser && ingredienser.length) rest.ingredienser = JSON.parse(JSON.stringify(ingredienser));
    rester.push(rest);
  }
  lagreRester(rester);

  if (h.kilde === 'rett' && h.lagreRett) {
    const retter = hentRetter().filter(function (r) { return r.navn.toLowerCase() !== h.rett.navn.toLowerCase(); });
    retter.unshift({ id: 'rett-' + Date.now(), navn: h.rett.navn, maltid: h.maltid, ingredienser: h.rett.ingredienser });
    lagreRetter(retter);
  }

  // Et utkast som nå er logget, er ferdig (rett.js)
  if (h.kilde === 'rett' && h.rett.utkastId) lagreUtkast(hentUtkast().filter(function (u) { return u.id !== h.rett.utkastId; }));

  const logg = hentMatlogg();
  logg.push(l);
  lagreMatlogg(logg);
  hvorMye = null;
  lukkArk();
  lukkLoggNy(); // matlogg.js
  visMatlogg();
  visLoggMelding('La til ' + kortNavn(l.hva) + ' under ' + l.maltid.toLowerCase() + ' (' + l.kcal + ' kcal).', true);
}

Object.assign(arkHandlinger, {
  'tilbake-lag': function () { hvorMye = null; visLagMaltid(); },
  'modus': function (knapp) {
    hvorMye.modus = knapp.dataset.modus;
    visHvorMye();
  },
  'andel': function (knapp) {
    hvorMye.andel = Number(knapp.dataset.andel);
    visHvorMye();
  },
  'gram-minus': function () {
    hvorMye.gramSpist = Math.max(0, Math.round(hvorMye.gramSpist || 0) - 10);
    ark.querySelector('[name=gram-spist]').value = hvorMye.gramSpist;
    oppdaterHvorMye();
  },
  'gram-pluss': function () {
    hvorMye.gramSpist = Math.round(hvorMye.gramSpist || 0) + 10;
    ark.querySelector('[name=gram-spist]').value = hvorMye.gramSpist;
    oppdaterHvorMye();
  },
  'logg-hvor-mye': loggHvorMye
});

ark.addEventListener('close', function () {
  hvorMye = null;
});

// «Andel av hele oppskriften» fra skjemaet for en oppskrift (matlogg.js).
// Andelen gjelder alle porsjonene til sammen, altså hele kjelen.
function apneOppskriftAndel(oppskrift, maltid, utenBytter) {
  const porsjoner = oppskrift.porsjoner || 1;
  const v = porsjonsvekt(oppskrift); // naering.js
  apneHvorMye({
    kilde: 'oppskrift', navn: oppskrift.tittel, maltid: maltid, oppskrift: oppskrift, utenBytter: utenBytter || [],
    hele: ganger(regnUtNaering(oppskrift, utenBytter).perPorsjon, porsjoner),
    gramSum: v ? v.gram * porsjoner : null
  });
}

// ==========================================================
// SPIS AV RESTENE
// Samme ark som «Hvor mye spiste du?», men 100 % er det som er igjen.
// Loggføringen heter «Rester: navn». «Behold X % som rester» av gjør
// at resten forsvinner etter loggingen.
// ----------------------------------------------------------
function apneSpisRest(id) {
  const rest = hentRester().find(function (r) { return r.id === id; });
  if (!rest) return;
  const dager = dagerSiden(rest.laget); // matlogg.js
  apneHvorMye({
    kilde: 'rest', navn: rest.navn, maltid: standardMaltid(), rest: rest,
    hele: ganger(rest.hele, rest.andelIgjen),
    gramSum: rest.gramHele ? rest.gramHele * rest.andelIgjen : null,
    restGammel: dager > 4 ? dager : 0
  });
}

// ==========================================================
// VEI KJELEN
// Fra «Hvor mye spiste du?» › Gram › «Vei kjelen». To valg:
//  - «Summen av ingrediensene» (standard): enkelt, men ris og pasta
//    trekker vann og saus koker inn, så det blir ikke helt riktig.
//  - «Vei kjelen med maten»: velg en lagret kjele (vekten når den er
//    tom), skriv hva vekta viser, så regner appen ut hva maten veier.
// «Bruk 480 g» setter «Hele retten veier» og går tilbake.
// Kjelene kan også endres under Annet › Personlig › Kjeler.
// ----------------------------------------------------------
let kjeleAdmin = null; // { skjema } når arket er åpnet fra Annet

// Tilstanden for kjele-delen: fra «Hvor mye» eller fra Annet
function kjeleTilstand() {
  return hvorMye && hvorMye.veiing ? hvorMye.veiing : kjeleAdmin;
}

function tegnKjeler() {
  if (hvorMye && hvorMye.veiing) visVeiKjelen();
  else if (kjeleAdmin) visKjeler();
}

// Hva «summen» heter for retten, oppskriften eller restene
function sumNavn(h) {
  if (h.kilde === 'oppskrift') return { tittel: 'Vekten i oppskriften', kort: 'vekten i oppskriften',
    forklaring: 'Regnet ut fra vekten per porsjon. Ris og pasta trekker vann og saus koker inn, så kjelen kan veie noe annet.' };
  if (h.kilde === 'rest') return { tittel: 'Vekten fra før', kort: 'vekten fra før',
    forklaring: 'Det restene veide sist, regnet ut fra hele retten.' };
  return { tittel: 'Summen av ingrediensene', kort: 'summen av ingrediensene',
    forklaring: 'Enkelt, men ikke helt nøyaktig: ris og pasta trekker vann, og saus koker inn. Retten kan derfor veie mer eller mindre enn summen.' };
}

function apneVeiKjelen() {
  const h = hvorMye;
  if (!h.veiing) {
    const kjeler = hentKjeler();
    h.veiing = { valg: h.gramSum ? 'sum' : 'vei', kjele: kjeler.length ? kjeler[0].navn : null, vekta: null, skjema: null };
  }
  visVeiKjelen();
}

// Skjemaet for en ny kjele eller en du endrer (nr: -1 = ny)
function kjeleSkjemaHtml(skjema) {
  const k = skjema.nr >= 0 ? hentKjeler()[skjema.nr] : null;
  return `<div class="kjele-skjema">
      <div class="logg-felt kjele-felt">
        <label><span>Navn</span><input name="kjele-navn" type="text" autocomplete="off" placeholder="For eksempel Stor kjele" value="${k ? trygg(k.navn) : ''}"></label>
        <label><span>Tom vekt (g)</span><input name="kjele-gram" type="number" inputmode="decimal" min="0" step="any" value="${k ? k.gram : ''}"></label>
      </div>
      ${skjema.feil ? `<p class="melding feil">${trygg(skjema.feil)}</p>` : ''}
      <div class="kjele-knapper">
        <button type="button" class="knapp" data-ark="lagre-kjele">${k ? 'Lagre' : 'Legg til kjele'}</button>
        <button type="button" class="knapp sekundaer" data-ark="avbryt-kjele">Avbryt</button>
        ${k ? '<button type="button" class="knapp fare" data-ark="slett-kjele">Slett kjelen</button>' : ''}
      </div>
    </div>`;
}

function visVeiKjelen() {
  const h = hvorMye;
  const v = h.veiing;
  const kjeler = hentKjeler();
  const sn = sumNavn(h);
  const valgt = kjeler.findIndex(function (k) { return k.navn === v.kjele; });

  const valgKort = `
    <div class="vei-valg" role="group" aria-label="Hvordan vil du finne vekten?">
      <button type="button" class="vei-kort" data-ark="vei-valg" data-valg="sum" aria-pressed="${v.valg === 'sum'}"${h.gramSum ? '' : ' disabled'}>
        <span class="vei-rund" aria-hidden="true"></span>
        <span class="vei-tekst"><span class="vei-tittel"><strong>${sn.tittel}</strong><strong>${h.gramSum ? Math.round(h.gramSum) + ' g' : 'Ukjent'}</strong></span>
          <span class="dempet liten">${h.gramSum ? sn.forklaring : 'Vi vet ikke hva denne veier. Vei kjelen i stedet.'}</span></span>
      </button>
      <button type="button" class="vei-kort" data-ark="vei-valg" data-valg="vei" aria-pressed="${v.valg === 'vei'}">
        <span class="vei-rund" aria-hidden="true"></span>
        <span class="vei-tekst"><span class="vei-tittel"><strong>Vei kjelen med maten</strong></span>
          <span class="dempet liten">Mest nøyaktig. Sett kjelen med maten på vekta, så trekker appen fra vekten av den tomme kjelen.</span></span>
      </button>
    </div>`;

  let veiDel = '';
  if (v.valg === 'vei') {
    const kjeleDel = v.skjema ? kjeleSkjemaHtml(v.skjema) : `
      <div class="vare-brikker">
        ${kjeler.map(function (k, i) {
          return `<button type="button" class="vare-brikke brikke-kutt" data-ark="velg-kjele" data-nr="${i}" aria-pressed="${i === valgt}"${brikkeAttr(k.navn + ' · ' + k.gram + ' g')}>${brikkeInnhold(k.navn, ' · ' + k.gram + ' g')}</button>`;
        }).join('')}
        <button type="button" class="vare-brikke ukjent" data-ark="ny-kjele">+ Ny kjele</button>
      </div>
      ${valgt >= 0 ? `<button type="button" class="tekstknapp" data-ark="endre-kjele" data-nr="${valgt}">Endre eller slett «${trygg(kjeler[valgt].navn)}»</button>` : ''}`;
    veiDel = `
      <h3 class="ark-deltittel">Hvilken kjele?</h3>
      ${kjeleDel}
      <div class="gram-rad">
        <span class="gram-etikett"><strong>Vekta viser</strong><span class="dempet liten">Kjelen med maten i</span></span>
        <button type="button" class="tall-knapp" data-ark="vekta-minus" aria-label="10 g mindre">−</button>
        <label class="gram-felt stor"><input name="vekta" type="number" inputmode="decimal" min="0" step="any" value="${v.vekta === null ? '' : Math.round(v.vekta)}" aria-label="Hva vekta viser i gram"><span>g</span></label>
        <button type="button" class="tall-knapp" data-ark="vekta-pluss" aria-label="10 g mer">+</button>
      </div>`;
  }

  visArk(`
    ${arkTopp('Hva veier hele retten?', h.kilde === 'rest' ? 'Rester: ' + h.navn : h.navn, 'tilbake-hvor-mye')}
    ${valgKort}
    ${veiDel}
    <div id="vk-resultat"></div>`,
    '<button type="button" class="knapp" id="vk-bruk" data-ark="bruk-vekt"></button>', true);
  oppdaterVeiKjelen();
}

// Netto vekt i gram, eller null hvis noe mangler
function veiNetto() {
  const h = hvorMye;
  const v = h.veiing;
  if (v.valg === 'sum') return h.gramSum ? Math.round(h.gramSum) : null;
  const k = hentKjeler().find(function (x) { return x.navn === v.kjele; });
  if (!k || !(v.vekta > 0)) return null;
  const netto = Math.round(v.vekta - k.gram);
  return netto > 0 ? netto : null;
}

function oppdaterVeiKjelen() {
  const h = hvorMye;
  const v = h.veiing;
  const netto = veiNetto();
  let html = '';
  if (v.valg === 'vei' && !v.skjema) {
    const k = hentKjeler().find(function (x) { return x.navn === v.kjele; });
    if (!k) html = '<p class="dempet">Velg en kjele, eller legg til en ny.</p>';
    else if (!(v.vekta > 0)) html = '<p class="dempet">Skriv inn hva vekta viser.</p>';
    else if (netto === null) html = `<p class="melding feil">Vekta viser mindre enn ${trygg(k.navn)} veier tom (${k.gram} g).</p>`;
    else {
      let forskjell = '';
      if (h.gramSum) {
        const d = netto - Math.round(h.gramSum);
        const sn = sumNavn(h);
        forskjell = Math.abs(d) < 1
          ? `Det samme som ${sn.kort}.`
          : `${Math.abs(d)} g ${d > 0 ? 'mer' : 'mindre'} enn ${sn.kort} (${Math.round(h.gramSum)} g).`;
      }
      html = `<div class="vei-resultat">
          <div class="vei-linje"><span>Kjele og mat</span><span>${Math.round(v.vekta)} g</span></div>
          <div class="vei-linje"><span>− ${trygg(k.navn)}</span><span>${k.gram} g</span></div>
          <div class="vei-linje vei-netto"><span>Maten veier</span><strong>${netto} g</strong></div>
          ${forskjell ? `<p class="dempet liten">${forskjell}</p>` : ''}
        </div>`;
    }
  }
  document.getElementById('vk-resultat').innerHTML = html;
  const knapp = document.getElementById('vk-bruk');
  knapp.hidden = !!v.skjema;
  knapp.disabled = netto === null;
  knapp.textContent = netto === null ? 'Bruk vekten' : 'Bruk ' + netto + ' g';
}

// Setter «Hele retten veier» og går tilbake til «Hvor mye spiste du?»
function brukVekt() {
  const h = hvorMye;
  const netto = veiNetto();
  if (netto === null) return;
  // Sto «Jeg spiste» på alt (eller tomt), følger den med
  if (h.gramSpist === null || (h.gramHele && Math.round(h.gramSpist) >= Math.round(h.gramHele)) || h.gramSpist > netto) h.gramSpist = netto;
  h.gramHele = netto;
  h.modus = 'gram';
  visHvorMye();
}

// ----------------------------------------------------------
// KJELENE (fra Annet › Personlig › Kjeler)
// ----------------------------------------------------------
function apneKjeler() {
  kjeleAdmin = { skjema: null };
  visKjeler();
}

function visKjeler() {
  const kjeler = hentKjeler();
  const liste = kjeler.length
    ? `<ul class="kjele-liste">${kjeler.map(function (k, i) {
        return `<li><button type="button" class="kjele-rad" data-ark="endre-kjele" data-nr="${i}">
            <span><strong>${trygg(k.navn)}</strong><span class="dempet liten">${k.gram} g når den er tom</span></span><span class="tekstknapp" aria-hidden="true">Endre</span></button></li>`;
      }).join('')}</ul>`
    : '<p class="dempet">Ingen kjeler ennå. Vei en tom kjele, og legg den til her.</p>';
  visArk(`
    ${arkTopp('Kjeler', 'Vekten av de tomme kjelene dine, så du kan veie maten')}
    ${kjeleAdmin.skjema ? kjeleSkjemaHtml(kjeleAdmin.skjema) : liste + '<button type="button" class="knapp sekundaer" data-ark="ny-kjele">+ Ny kjele</button>'}`, null, true);
}

// Teksten på raden under Annet › Personlig
function visKjelerAntall() {
  const felt = document.getElementById('kjeler-antall');
  if (!felt) return;
  const kjeler = hentKjeler();
  felt.textContent = kjeler.length
    ? kjeler.length + (kjeler.length === 1 ? ' kjele: ' : ' kjeler: ') + kjeler.map(function (k) { return k.navn; }).join(', ')
    : 'Vekten av tomme kjeler, for å veie maten';
}

function lagreKjeleFraSkjema() {
  const t = kjeleTilstand();
  const navn = (ark.querySelector('[name=kjele-navn]').value || '').trim();
  const gram = feltTall(ark.querySelector('[name=kjele-gram]'));
  const kjeler = hentKjeler();
  const nr = t.skjema.nr;
  const feil = !navn ? 'Gi kjelen et navn.'
    : !(gram > 0) ? 'Skriv inn hva kjelen veier når den er tom.'
    : kjeler.some(function (k, i) { return i !== nr && k.navn.toLowerCase() === navn.toLowerCase(); }) ? 'Du har allerede en kjele som heter «' + navn + '».'
    : '';
  if (feil) {
    // Behold det du har skrevet
    t.skjema.feil = feil;
    tegnKjeler();
    ark.querySelector('[name=kjele-navn]').value = navn;
    ark.querySelector('[name=kjele-gram]').value = gram === null ? '' : gram;
    return;
  }
  const ny = { navn: navn, gram: Math.round(gram) };
  if (nr >= 0) kjeler[nr] = ny; else kjeler.push(ny);
  lagreKjeler(kjeler);
  if (hvorMye && hvorMye.veiing) hvorMye.veiing.kjele = navn;
  t.skjema = null;
  visKjelerAntall();
  tegnKjeler();
}

function slettKjele() {
  const t = kjeleTilstand();
  const kjeler = hentKjeler();
  const k = kjeler[t.skjema.nr];
  if (!k || !confirm('Slette «' + k.navn + '»?')) return;
  kjeler.splice(t.skjema.nr, 1);
  lagreKjeler(kjeler);
  if (hvorMye && hvorMye.veiing && hvorMye.veiing.kjele === k.navn) hvorMye.veiing.kjele = kjeler.length ? kjeler[0].navn : null;
  t.skjema = null;
  visKjelerAntall();
  tegnKjeler();
}

function endreVekta(endring) {
  const v = hvorMye.veiing;
  v.vekta = Math.max(0, Math.round(v.vekta || 0) + endring);
  ark.querySelector('[name=vekta]').value = v.vekta;
  oppdaterVeiKjelen();
}

Object.assign(arkHandlinger, {
  'vei-kjelen': apneVeiKjelen,
  'tilbake-hvor-mye': function () { visHvorMye(); },
  'vei-valg': function (knapp) { hvorMye.veiing.valg = knapp.dataset.valg; visVeiKjelen(); },
  'velg-kjele': function (knapp) { hvorMye.veiing.kjele = hentKjeler()[Number(knapp.dataset.nr)].navn; visVeiKjelen(); },
  'ny-kjele': function () { kjeleTilstand().skjema = { nr: -1 }; tegnKjeler(); },
  'endre-kjele': function (knapp) { kjeleTilstand().skjema = { nr: Number(knapp.dataset.nr) }; tegnKjeler(); },
  'avbryt-kjele': function () { kjeleTilstand().skjema = null; tegnKjeler(); },
  'lagre-kjele': lagreKjeleFraSkjema,
  'slett-kjele': slettKjele,
  'vekta-minus': function () { endreVekta(-10); },
  'vekta-pluss': function () { endreVekta(10); },
  'bruk-vekt': brukVekt
});

ark.addEventListener('input', function (event) {
  if (event.target.name === 'vekta' && hvorMye && hvorMye.veiing) {
    hvorMye.veiing.vekta = feltTall(event.target);
    oppdaterVeiKjelen();
  }
});

ark.addEventListener('close', function () {
  kjeleAdmin = null;
});

document.getElementById('kjeler-knapp').addEventListener('click', apneKjeler);
visKjelerAntall();
