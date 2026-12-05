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

// Næring { kcal, protein, karbo, fiber, fett } med tall (mangler = 0)
function rensNaering(n) {
  const ut = {};
  NAERINGSTALL.forEach(function (t) { ut[t] = n && erTall(n[t]) ? n[t] : 0; }); // matlogg.js
  return ut;
}

// ---------- Rester ----------
function validerRester(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (r) {
    return r && typeof r.id === 'string' && typeof r.navn === 'string' && r.navn.trim() &&
      /^\d{4}-\d{2}-\d{2}$/.test(r.laget) && erTall(r.andelIgjen) && r.andelIgjen > 0 && r.andelIgjen <= 1 &&
      r.hele && erTall(r.hele.kcal);
  }).map(function (r) {
    return { id: r.id, navn: r.navn.trim(), laget: r.laget, andelIgjen: r.andelIgjen,
      hele: rensNaering(r.hele), gramHele: erTall(r.gramHele) && r.gramHele > 0 ? r.gramHele : null };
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
      ingredienser: r.ingredienser.filter(function (i) {
        return i && typeof i.matvareId === 'string' && typeof i.navn === 'string' && erTall(i.gram) && i.gram > 0;
      }).map(function (i) { return { matvareId: i.matvareId, navn: i.navn, gram: i.gram }; })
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
  ark.innerHTML = `<div class="ark-innhold">${innhold}</div>${bunn ? `<div class="ark-bunn">${bunn}</div>` : ''}`;
  if (!ark.open) ark.showModal();
  ark.querySelector('.ark-innhold').scrollTop = rulling;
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
        <h2 id="ark-tittel">${trygg(tittel)}</h2>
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
    <p class="dempet liten" id="endre-forhandsvis"></p>`,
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
  if (typeof l.fett === 'number') ut.fett = enDesimal(l.fett * faktor);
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
let lagRett = null; // { maltid, navn, ingredienser: [{ matvareId, navn, gram }], sok }

async function apneLagMaltid() {
  lagRett = { maltid: standardMaltid(), navn: '', ingredienser: [], sok: '' }; // matlogg.js
  visArk(arkTopp('Nytt måltid') + '<p class="dempet">Laster matvarene …</p>');
  try {
    await hentMatvarer(); // naering.js
  } catch (feil) {
    visArk(arkTopp('Nytt måltid') + '<p class="melding feil">Fikk ikke lastet Matvaretabellen. Har du nett?</p>');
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

// Næringen for én ingrediens i retten
function ingrediensNaering(i) {
  const v = matvareMedId(i.matvareId);
  const n = {};
  NAERINGSTALL.forEach(function (t) { n[t] = v ? (v[t] || 0) * i.gram / 100 : 0; });
  return n;
}

// Summen for hele retten, og vekten (summen av grammene)
function rettSum(ingredienser) {
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0 };
  let gram = 0;
  ingredienser.forEach(function (i) {
    const n = ingrediensNaering(i);
    NAERINGSTALL.forEach(function (t) { sum[t] += n[t]; });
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
  const retter = hentRetter();
  const kjokken = hentKjokken(); // kjokken.js
  const iRetten = r.ingredienser.map(function (i) { return i.matvareId; });
  const sum = rettSum(r.ingredienser);

  const kjokkenKnapper = kjokken.map(function (vare) {
    const m = matvareForNavn(vare.navn);
    const navn = vare.navn.charAt(0).toUpperCase() + vare.navn.slice(1);
    if (!m) {
      return `<button type="button" class="vare-brikke ukjent" data-ark="sok-vare" data-navn="${trygg(vare.navn)}" title="Fant ikke varen i tabellen. Trykk for å søke.">${trygg(navn)}?</button>`;
    }
    const med = iRetten.includes(m.id);
    return `<button type="button" class="vare-brikke" data-ark="kjokken-vare" data-navn="${trygg(vare.navn)}" aria-pressed="${med}">${med ? '✓ ' : '+ '}${trygg(navn)}</button>`;
  }).join('');

  visArk(`
    ${arkTopp('Nytt måltid')}
    ${maltidValgHtml(r.maltid)}
    <label class="logg-bred"><span>Navn (valgfritt)</span>
      <input name="rett-navn" type="text" value="${trygg(r.navn)}" placeholder="${trygg(rettNavn(Object.assign({}, r, { navn: '' })))}" autocomplete="off"></label>
    ${retter.length ? `<div class="ark-del">
      <h3 class="kort-etikett">Mine retter</h3>
      <div class="vare-brikker">${retter.map(function (rett) {
        return `<button type="button" class="vare-brikke" data-ark="bruk-rett" data-id="${trygg(rett.id)}">${trygg(rett.navn)}</button>`;
      }).join('')}</div></div>` : ''}
    <div class="ark-del">
      <h3 class="kort-etikett">Fra kjøkkenet mitt</h3>
      ${kjokken.length ? `<div class="vare-brikker">${kjokkenKnapper}</div>` : '<p class="dempet liten">Kjøkkenet er tomt. Legg inn varer under «Hva har jeg?», eller søk under.</p>'}
    </div>
    <div class="ark-del">
      <h3 class="kort-etikett">I retten</h3>
      ${r.ingredienser.length ? `<ul class="rett-liste">${r.ingredienser.map(function (i, nr) {
        return `<li class="rett-rad">
            <span class="rett-navn"><strong>${trygg(kortNavn(i.navn))}</strong><span class="dempet" data-kcal="${nr}">${Math.round(ingrediensNaering(i).kcal)} kcal</span></span>
            <button type="button" class="tall-knapp" data-ark="minus" data-nr="${nr}" aria-label="10 g mindre ${trygg(i.navn)}">−</button>
            <label class="gram-felt"><input type="number" inputmode="decimal" min="0" step="any" value="${Math.round(i.gram)}" data-gram="${nr}" aria-label="Gram ${trygg(i.navn)}"><span>g</span></label>
            <button type="button" class="tall-knapp" data-ark="pluss" data-nr="${nr}" aria-label="10 g mer ${trygg(i.navn)}">+</button>
            <button type="button" class="ikonknapp" data-ark="fjern" data-nr="${nr}" aria-label="Ta ut ${trygg(i.navn)}">${ODA_KRYSS}</button>
          </li>`;
      }).join('')}</ul>` : '<p class="dempet liten">Ingenting ennå. Trykk på en vare over, eller søk.</p>'}
    </div>
    <div class="ark-del">
      <div class="naering-sok"><input id="rett-sok" type="search" value="${trygg(r.sok)}" placeholder="Søk etter flere ingredienser" aria-label="Søk etter flere ingredienser" autocomplete="off" enterkeyhint="search"></div>
      <ul id="rett-treff" class="naering-treff"></ul>
    </div>`,
    `<p class="ark-sum"><strong>Hele retten</strong> <span id="rett-sum">${r.ingredienser.length ? sumTekst(sum.naering) : '–'}</span></p>
     <button type="button" class="knapp" data-ark="neste-hvor-mye"${r.ingredienser.length ? '' : ' disabled'}>Neste: Hvor mye spiste du?</button>`,
    true);
  visRettTreff();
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
      document.getElementById('rett-sum').textContent = sumTekst(rettSum(lagRett.ingredienser).naering);
    }
  }
}

// Måltidsknappene i arket (se ark-lytteren over)
function arkMaltidEndret(maltid) {
  if (lagRett) lagRett.maltid = maltid;
  if (typeof hvorMye !== 'undefined' && hvorMye) hvorMye.maltid = maltid;
}

function leggIRetten(matvare, navn) {
  if (!matvare) return;
  if (lagRett.ingredienser.some(function (i) { return i.matvareId === matvare.id; })) return;
  lagRett.ingredienser.push({ matvareId: matvare.id, navn: matvare.navn, gram: startGram(matvare, navn) });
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
    lagRett.ingredienser = rett.ingredienser.filter(function (i) { return matvareMedId(i.matvareId); })
      .map(function (i) { return Object.assign({}, i); });
    visLagMaltid();
  },
  'legg-til': function (knapp) {
    leggIRetten(matvareMedId(knapp.dataset.id));
    lagRett.sok = '';
    visLagMaltid();
  },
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
    const ingredienser = r.ingredienser.filter(function (i) { return i.gram > 0; });
    if (!ingredienser.length || typeof apneHvorMye !== 'function') return;
    const sum = rettSum(ingredienser);
    apneHvorMye({
      kilde: 'rett', navn: rettNavn(r), maltid: r.maltid, hele: sum.naering, gramSum: sum.gram,
      rett: { navn: rettNavn(r), maltid: r.maltid, ingredienser: ingredienser }
    });
  }
});

// Lukkes arket, er vi ferdige med retten
ark.addEventListener('close', function () {
  lagRett = null;
});
