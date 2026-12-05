// ==========================================================
// matlogg.js – matloggen (fase 9), under Annet › Personlig
// ==========================================================
// Du logger det du spiser: en oppskrift (i porsjoner) eller en
// matvare fra Matvaretabellen (i gram, dl, stk, beger …).
// Hver loggføring lagres med ferdig utregnet næring:
//   { dato: '2026-12-04', tid: '12:30', hva: 'Chili sin carne',
//     mengde: 1, enhet: 'porsjon', kcal: 520, protein: 22, karbo: 68, fiber: 14, fett: 12 }
// Fra versjon 16 også (valgfritt): fettypene (mettet, enumettet,
// flerumettet, trans, omega3, omega6, bare de som er kjent),
// matvareId eller oppskriftId (så appen kan regne om senere) og
// fettyperEtterfylt: true (fettypene er fylt inn i ettertid, fettyper.js).
// Da endrer ikke loggen seg selv om du senere endrer oppskriften.
//
// Loggen er personlig, så den ligger i en egen fil, matlogg.json,
// som lagres med snarveien «Lagre matlogg» (se SNARVEIER.md).

'use strict';

const MATLOGG_NOKKEL = 'matlogg';
const MATLOGG_FILNAVN = 'matlogg.json';
const NAERINGSTALL = ['kcal', 'protein', 'karbo', 'fiber', 'fett'];
// Fett kom med senere. Eldre loggføringer uten fett har ukjent fett:
// de telles ikke med i fettet (ikke som 0 g), og vises i teksten under
// «Fett fordelt på typer». Fettypene (FETTYPER, naering.js) er valgfrie.
const MAA_HA = ['kcal', 'protein', 'karbo', 'fiber'];

// Måltidene (versjon 13). En loggføring kan ha feltet «maltid».
// Gamle loggføringer uten det plasseres etter klokkeslettet når de
// vises (maltidFor), men endres ikke i lagringen.
const MALTIDER = ['Frokost', 'Lunsj', 'Middag', 'Mellommåltid'];
const MALTID_FARGER = { Frokost: '#e0a526', Lunsj: '#2F6B3F', Middag: '#2563eb', 'Mellommåltid': '#7c3aed' };

// Før 10:30 frokost, før 15:00 lunsj, før 20:00 middag, ellers mellommåltid
function maltidFraTid(tid) {
  if (tid < '10:30') return 'Frokost';
  if (tid < '15:00') return 'Lunsj';
  if (tid < '20:00') return 'Middag';
  return 'Mellommåltid';
}

// Måltidet en loggføring hører til
function maltidFor(l) {
  return MALTIDER.includes(l.maltid) ? l.maltid : maltidFraTid(l.tid);
}

// 0.5 → «½», 0.25 → «¼», 1 → «Alt», 0.35 → «35 %»
const BROKER = [[1 / 4, '¼'], [1 / 3, '⅓'], [1 / 2, '½'], [2 / 3, '⅔'], [3 / 4, '¾']];
function brokTekst(andel) {
  if (Math.abs(andel - 1) < 0.005) return 'Alt';
  const b = BROKER.find(function (x) { return Math.abs(x[0] - andel) < 0.005; });
  return b ? b[1] : Math.round(andel * 100) + ' %';
}

// ----------------------------------------------------------
// DATA
// ----------------------------------------------------------
function hentMatlogg() {
  try {
    return validerMatlogg(JSON.parse(localStorage.getItem(MATLOGG_NOKKEL) || '[]'));
  } catch (feil) {
    return [];
  }
}

function lagreMatlogg(logg) {
  // Sortert på dato og klokkeslett, så fila er lett å lese
  logg.sort(function (a, b) { return (a.dato + a.tid).localeCompare(b.dato + b.tid); });
  localStorage.setItem(MATLOGG_NOKKEL, JSON.stringify(logg));
  localStorage.setItem('matloggUlagret', 'ja');
}

// Bare loggføringer som har alle feltene, med riktig type
function validerMatlogg(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (l) {
    return l && /^\d{4}-\d{2}-\d{2}$/.test(l.dato) && /^\d{2}:\d{2}$/.test(l.tid) &&
      typeof l.hva === 'string' && l.hva.trim() && typeof l.mengde === 'number' && typeof l.enhet === 'string' &&
      MAA_HA.every(function (n) { return typeof l[n] === 'number' && isFinite(l[n]); });
  }).map(function (l) {
    const ut = { dato: l.dato, tid: l.tid, hva: l.hva.trim(), mengde: l.mengde, enhet: l.enhet,
      kcal: l.kcal, protein: l.protein, karbo: l.karbo, fiber: l.fiber };
    // fett tas med når det finnes (gamle loggføringer har det ikke)
    if (typeof l.fett === 'number' && isFinite(l.fett)) ut.fett = l.fett;
    // Valgfritt fra versjon 16: fettypene (bare de som er kjent), hvor
    // føringen kom fra, og om fettypene er fylt inn i ettertid
    FETTYPER.forEach(function (t) { if (kjentTall(l[t]) && l[t] >= 0) ut[t] = l[t]; }); // naering.js
    if (typeof l.matvareId === 'string' && l.matvareId) ut.matvareId = l.matvareId;
    if (typeof l.oppskriftId === 'string' && l.oppskriftId) ut.oppskriftId = l.oppskriftId;
    if (l.fettyperEtterfylt === true) ut.fettyperEtterfylt = true;
    // Valgfrie felt fra versjon 13: måltid og andel av en rett (0–1)
    if (MALTIDER.includes(l.maltid)) ut.maltid = l.maltid;
    if (typeof l.andel === 'number' && l.andel > 0 && l.andel <= 1) ut.andel = l.andel;
    // Valgfritt fra versjon 15: ingrediensene i en rett (så den kan endres og deles opp)
    if (Array.isArray(l.ingredienser) && l.ingredienser.length) ut.ingredienser = validerIngredienser(l.ingredienser);
    return ut;
  });
}

// Ingrediensene i en rett (loggføringer, rester, Mine retter og utkast):
//   { matvareId, navn, gram }
// og valgfritt, når varen ikke har en id i Matvaretabellen/Mine varer:
//   per100: næringen per 100 g (for eksempel en vare du har skrevet inn)
//   fast:   næringen for hele mengden når grammene ikke er kjent,
//           med mengde og enhet («1 porsjon»)
// Har den ingen av delene, er den ukjent: «Mangler næring».
function validerIngredienser(liste) {
  function naering(n) {
    const ut = {};
    NAERINGSTALL.forEach(function (t) { ut[t] = n && typeof n[t] === 'number' && isFinite(n[t]) ? n[t] : 0; });
    // Fettypene bare når de er kjent (versjon 16)
    FETTYPER.forEach(function (t) { if (n && kjentTall(n[t]) && n[t] >= 0) ut[t] = n[t]; }); // naering.js
    return ut;
  }
  return (Array.isArray(liste) ? liste : []).filter(function (i) {
    return i && typeof i.navn === 'string' && i.navn.trim() && typeof i.gram === 'number' && isFinite(i.gram) && i.gram >= 0;
  }).map(function (i) {
    const ut = { matvareId: typeof i.matvareId === 'string' && i.matvareId ? i.matvareId : null, navn: i.navn.trim(), gram: i.gram };
    if (i.per100 && typeof i.per100 === 'object') ut.per100 = naering(i.per100);
    if (i.fast && typeof i.fast === 'object') {
      ut.fast = naering(i.fast);
      if (typeof i.mengde === 'number') ut.mengde = i.mengde;
      if (typeof i.enhet === 'string') ut.enhet = i.enhet;
    }
    return ut;
  });
}

// Mangler ingrediensen næring?
function erUkjent(i) {
  return !i.matvareId && !i.per100 && !i.fast;
}

// En loggføring som tekst, for å finne like (når filer slås sammen)
function loggNokkel(l) {
  return [l.dato, l.tid, l.hva, l.mengde, l.enhet, l.kcal].join('|');
}

// Lokal dato og klokkeslett (ikke UTC): «2026-12-04» og «12:30»
function lokalDato(d) {
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}
function lokalTid(d) {
  return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
}

// 12.345 → 12.3 (tall, ikke tekst, så fila har tall)
function enDesimal(x) {
  return Math.round(x * 10) / 10;
}

// Summen for én dag. Fett og fettyper: bare det som er kjent
// (leggTilNaering i naering.js). Mangler alle fett, er fett ukjent.
function dagensSum(logg, dato) {
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0 };
  logg.forEach(function (l) {
    if (l.dato === dato) leggTilNaering(sum, l, 1);
  });
  return sum;
}

// ----------------------------------------------------------
// REGNE UT EN LOGGFØRING
// valgt er enten { type: 'oppskrift', oppskrift } eller { type: 'matvare', matvare }
// ----------------------------------------------------------

// Enhetene du kan velge for det valgte
function enheterFor(valgt) {
  if (valgt.type === 'oppskrift') {
    // Skiver først (fra deles_i, eller à 45 g for bakst), så porsjonsenheten
    // («brød»), og gram når vi vet hva porsjonen veier (naering.js).
    const o = valgt.oppskrift;
    const porsjon = o.porsjonsenhet || 'porsjon';
    const sk = skiveInfo(o);
    const liste = sk && sk.navn !== porsjon ? [sk.navn, porsjon] : [porsjon];
    if (porsjonsvekt(o)) liste.push('g');
    return liste;
  }
  return ['g'].concat(Object.keys(valgt.matvare.porsjoner || {}));
}

// Hvor mye av én porsjon er 1 enhet? (1 porsjon = 1, 1 skive = 1/12 …)
function porsjonsandel(o, enhet) {
  const v = porsjonsvekt(o); // naering.js
  if (enhet === 'g') return v ? 1 / v.gram : 0;
  const sk = skiveInfo(o);
  if (sk && enhet === sk.navn && enhet !== (o.porsjonsenhet || 'porsjon')) return skiveAndel(sk, v);
  return 1;
}

// Gram for mengde + enhet av en matvare
function gramForMatvare(matvare, mengde, enhet) {
  if (enhet === 'g') return mengde;
  const per = (matvare.porsjoner || {})[enhet];
  return per ? mengde * per : null;
}

// Lager loggføringen med utregnet næring, eller null
function lagLoggforing(valgt, mengde, enhet, dato, tid) {
  let n;
  let hva;
  if (valgt.type === 'oppskrift') {
    // «2 skiver» av et brød som deles i 12 = 2/12 porsjon.
    // «90 g» av et brød på 900 g = 1/10 porsjon.
    // utenBytter: byttene du tok bort krysset for («Byttene dine blir med»)
    const porsjoner = mengde * porsjonsandel(valgt.oppskrift, enhet);
    n = gangerNaering(regnUtNaering(valgt.oppskrift, valgt.utenBytter).perPorsjon, porsjoner); // naering.js
    hva = valgt.oppskrift.tittel;
    n.oppskriftId = valgt.oppskrift.id;
    // Versjon 17: oppskriften logges som en rett med ingrediensene, så
    // den kan endres senere («Endre rett», rett.js)
    if (typeof oppskriftTilIngredienser === 'function' && porsjoner > 0) {
      n.ingredienser = oppskriftTilIngredienser(valgt.oppskrift, porsjoner, valgt.utenBytter);
    }
  } else {
    const gram = gramForMatvare(valgt.matvare, mengde, enhet);
    if (gram === null) return null;
    n = gangerNaering(valgt.matvare, gram / 100); // naering.js (med fettypene)
    hva = valgt.matvare.navn;
    n.matvareId = valgt.matvare.id;
  }
  // Næringen avrundet, med fettypene som er kjent (naering.js)
  const l = Object.assign({ dato: dato, tid: tid, hva: hva, mengde: mengde, enhet: enhet }, rundTilLogg(n));
  if (n.oppskriftId) l.oppskriftId = n.oppskriftId;
  if (n.matvareId) l.matvareId = n.matvareId;
  if (n.ingredienser && n.ingredienser.length) { l.andel = 1; l.ingredienser = n.ingredienser; }
  return l;
}

// ----------------------------------------------------------
// SIDEN «MATLOGG»
// ----------------------------------------------------------
const loggEl = {
  side: document.getElementById('side-matlogg'),
  dato: document.getElementById('logg-dato'),
  forrige: document.getElementById('logg-forrige'),
  neste: document.getElementById('logg-neste'),
  sum: document.getElementById('logg-sum'),
  liste: document.getElementById('logg-liste'),
  sok: document.getElementById('logg-sok'),
  treff: document.getElementById('logg-treff'),
  skjema: document.getElementById('logg-skjema'),
  igjen: document.getElementById('logg-igjen'),
  uke: document.getElementById('logg-uke'),
  rester: document.getElementById('logg-rester'),
  ny: document.getElementById('logg-ny'),
  nyTittel: document.getElementById('logg-ny-tittel'),
  melding: document.getElementById('logg-melding'),
  filvelger: document.getElementById('logg-filvelger'),
  antall: document.getElementById('matlogg-antall') // teksten på Annet-siden
};

let loggDato = lokalDato(new Date()); // dagen som vises
let loggValgt = null;                 // det du holder på å logge
let angrePunkt = null;                // { logg, rester } fra før siste endring, for «Angre»
let loggMaltid = null;                // måltidet fra +-knappen (null = etter klokkeslett)
let loggTidtaker = null;

function visMatlogg() {
  const logg = hentMatlogg();
  const iDag = lokalDato(new Date());
  const dag = new Date(loggDato + 'T12:00');
  const navn = dag.toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
  loggEl.dato.textContent = loggDato === iDag ? 'I dag, ' + navn : navn.charAt(0).toUpperCase() + navn.slice(1);
  loggEl.neste.disabled = loggDato >= iDag;

  visLoggUke(logg, iDag);
  visLoggSum(logg, iDag);

  if (typeof visLoggUtkast === 'function') visLoggUtkast(); // rett.js
  visLoggRester();

  // Fire måltidskort. Gamle loggføringer uten måltid havner etter klokkeslett.
  const dagens = logg.map(function (l, nr) { return { l: l, nr: nr }; }).filter(function (x) { return x.l.dato === loggDato; });
  loggEl.liste.innerHTML = MALTIDER.map(function (m) {
    const rader = dagens.filter(function (x) { return maltidFor(x.l) === m; });
    const kcal = rader.reduce(function (sum, x) { return sum + x.l.kcal; }, 0);
    return `<section class="maltid-kort glass" aria-label="${m}">
        <div class="maltid-topp">
          <span class="listestrek" style="background:${MALTID_FARGER[m]}" aria-hidden="true"></span>
          <span class="maltid-navn"><strong>${m}</strong>
            <span class="dempet">${rader.length ? kcal + ' kcal · ' + rader.length + (rader.length === 1 ? ' ting' : ' ting') : 'Ingenting logget'}</span></span>
          <button type="button" class="pluss-knapp" data-handling="pluss" data-maltid="${m}" aria-label="Logg til ${m.toLowerCase()}">+</button>
        </div>
        ${rader.length ? `<ul class="logg-liste">${rader.map(function (x) {
          return loggRadHtml(x.l, x.nr);
        }).join('')}</ul>` : ''}
      </section>`;
  }).join('');

  visLoggIgjen(logg);
  visLoggSkjema();
  visMatloggAntall();
  if (typeof visFettyperRad === 'function') visFettyperRad(logg); // fettyper.js
}

// Dagsummen øverst, med Fett-ruten som folder ut fettypene (naering.js)
function visLoggSum(logg, iDag) {
  const dagens = logg.filter(function (l) { return l.dato === loggDato; });
  const mangler = dagens.filter(manglerFettyper).map(function (l) {
    return { navn: l.hva, tillegg: loggKilde(l) === 'selv' ? 'tastet inn selv' : '' };
  });
  // Eksemplet: helst en som er tastet inn selv (den kan ikke fylles inn)
  mangler.sort(function (a, b) { return (b.tillegg ? 1 : 0) - (a.tillegg ? 1 : 0); });
  loggEl.sum.innerHTML = naeringTallHtml(dagensSum(logg, loggDato), {
    kcalTekst: loggDato === iDag ? 'kcal i dag' : 'kcal',
    fett: { id: 'logg-fett', mangler: mangler, antall: dagens.length, hva: 'føringer',
      utenFett: dagens.filter(function (l) { return !kjentTall(l.fett); }).length }
  });
}

// Én loggføring. En rett (med ingredienser) har en pil og åpner «Endre rett».
// Med «Velg» (se rett.js) får alle en avkrysningsboks i stedet.
function loggRadHtml(l, nr) {
  const erRett = Boolean(l.ingredienser && l.ingredienser.length);
  // En oppskrift logget som rett (versjon 17) vises som før, men med pil
  const fraOppskrift = erRett && Boolean(l.oppskriftId);
  const ukjente = erRett ? l.ingredienser.filter(erUkjent).length : 0;
  const velger = typeof velgModus !== 'undefined' && velgModus; // rett.js
  const valgt = velger && valgteNr.includes(nr);
  const meta = erRett && !fraOppskrift
    ? ['Rett', brokTekst(l.andel || 1).toLowerCase(), l.ingredienser.length + (l.ingredienser.length === 1 ? ' ingrediens' : ' ingredienser'), l.tid]
    : [mengdeTekst(l), rundAv(l.protein) + ' g protein', l.tid];
  return `<li class="logg-rad${valgt ? ' valgt' : ''}">
      <button type="button" class="logg-rad-knapp" data-handling="${velger ? 'velg-rad' : 'endre'}" data-nr="${nr}"
        ${velger ? `role="checkbox" aria-checked="${valgt}"` : ''} aria-label="${velger ? 'Velg' : 'Endre'} ${trygg(l.hva)}">
        ${velger ? '<span class="avkryssing" aria-hidden="true"></span>' : ''}
        <span class="logg-hva">
          <strong>${trygg(l.hva)}</strong>
          <span class="dempet">${meta.map(function (m) { return '<span>' + trygg(m) + '</span>'; }).join(' · ')}</span>
          ${ukjente ? `<span class="mangler-naering">${ukjente} ${ukjente === 1 ? 'ingrediens mangler' : 'ingredienser mangler'} næring</span>` : ''}
        </span>
        <span class="logg-kcal">${l.kcal} kcal</span>
        ${erRett && !velger ? '<svg class="vare-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' : ''}
      </button>
      ${velger ? '' : `<button type="button" class="ikonknapp" data-handling="slett" data-nr="${nr}" aria-label="Slett ${trygg(l.hva)}">${ODA_KRYSS}</button>`}
    </li>`;
}

// Rester-kortene øverst: nyeste først
function visLoggRester() {
  const rester = typeof hentRester === 'function' ? hentRester() : []; // maltid.js
  rester.sort(function (a, b) { return b.laget.localeCompare(a.laget); });
  loggEl.rester.innerHTML = rester.map(function (r) {
    const dager = dagerSiden(r.laget);
    return `<section class="rest-kort glass" aria-label="Rester: ${trygg(r.navn)}">
        <div class="maltid-topp">
          <span class="listestrek" style="background:#d9822b" aria-hidden="true"></span>
          <span class="maltid-navn">
            <span class="kort-etikett rest-etikett">Rester</span>
            <strong>${trygg(r.navn)}</strong>
            <span class="dempet">${trygg(restIgjenTekst(r))} · ca. ${Math.round(r.hele.kcal * r.andelIgjen)} kcal · ${trygg(fraDagTekst(r.laget))}</span>
            ${dager > 4 ? `<span class="rest-gammel">Laget for ${dager} dager siden</span>` : ''}
          </span>
        </div>
        <div class="rest-knapper">
          <button type="button" class="knapp rest-spis" data-handling="spis-rest" data-id="${trygg(r.id)}">Spis av restene</button>
          <button type="button" class="knapp sekundaer" data-handling="kast-rest" data-id="${trygg(r.id)}">Kastet</button>
        </div>
      </section>`;
  }).join('');
}

// «Halvparten igjen», «¼ igjen», «35 % igjen»
function restIgjenTekst(r) {
  const b = brokTekst(r.andelIgjen);
  if (b === 'Alt') return 'Hele retten igjen';
  if (b === '½') return 'Halvparten igjen';
  return b + ' igjen';
}

// Hele dager fra datoen til i dag
function dagerSiden(dato) {
  const fra = new Date(dato + 'T12:00');
  const til = new Date(lokalDato(new Date()) + 'T12:00');
  return Math.round((til - fra) / 86400000);
}

// «fra i dag», «fra i går», «fra mandag», «fra 28. november»
function fraDagTekst(dato) {
  const dager = dagerSiden(dato);
  if (dager <= 0) return 'fra i dag';
  if (dager === 1) return 'fra i går';
  const d = new Date(dato + 'T12:00');
  if (dager < 7) return 'fra ' + d.toLocaleDateString('nb-NO', { weekday: 'long' });
  return 'fra ' + d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long' });
}

// Ukestripa: mandag til søndag i uka til dagen som vises.
// Prikk og kcal for dager med logg. Trykk på en dag for å vise den.
const UKEDAGER = ['Man', 'Tir', 'Ons', 'Tor', 'Fre', 'Lør', 'Søn'];

function visLoggUke(logg, iDag) {
  const mandag = new Date(loggDato + 'T12:00');
  mandag.setDate(mandag.getDate() - (mandag.getDay() + 6) % 7); // getDay(): søndag = 0
  loggEl.uke.innerHTML = UKEDAGER.map(function (navn, i) {
    const d = new Date(mandag);
    d.setDate(mandag.getDate() + i);
    const dato = lokalDato(d);
    const harLogg = logg.some(function (l) { return l.dato === dato; });
    const kcal = harLogg ? Math.round(dagensSum(logg, dato).kcal) : null;
    const lang = d.toLocaleDateString('nb-NO', { weekday: 'long', day: 'numeric', month: 'long' });
    return `<button type="button" class="logg-ukedag${harLogg ? ' har-logg' : ''}" data-handling="dag" data-dato="${dato}"
        aria-pressed="${dato === loggDato}" aria-label="${lang}${harLogg ? ', ' + kcal + ' kcal' : ''}"${dato > iDag ? ' disabled' : ''}>
        <span>${navn}</span><span class="logg-prikk" aria-hidden="true"></span><strong>${harLogg ? kcal : '–'}</strong>
      </button>`;
  }).join('');
}

// «1 porsjon», «1,5 dl», «150 g», «2 skiver», «½ av retten»
function mengdeTekst(l) {
  if (l.enhet === 'andel') {
    const b = brokTekst(l.mengde);
    return b === 'Alt' ? 'Hele retten' : b + ' av retten';
  }
  return String(l.mengde).replace('.', ',') + ' ' + flertall(l.enhet, l.mengde); // oppskrifter.js
}

// «Logg igjen»: det du har logget sist, med ett trykk. Fungerer som
// favoritter: det du spiser ofte, ligger alltid her.
function visLoggIgjen(logg) {
  const sett = [];
  const nylig = [];
  for (let i = logg.length - 1; i >= 0 && nylig.length < 8; i--) {
    const l = logg[i];
    const nokkel = l.hva + '|' + l.mengde + '|' + l.enhet;
    if (!sett.includes(nokkel)) { sett.push(nokkel); nylig.push(i); }
  }
  loggEl.igjen.innerHTML = nylig.length ? `
    <h3 class="logg-undertittel">Logg igjen</h3>
    <div class="logg-igjen-knapper">
      ${nylig.map(function (i) {
        const l = logg[i];
        const bak = ' · ' + mengdeTekst(l);
        return `<button type="button" class="filterknapp brikke-kutt" data-handling="igjen" data-nr="${i}"${brikkeAttr('Logg igjen: ' + l.hva + bak)}>${brikkeInnhold(kortNavn(l.hva), bak)}</button>`;
      }).join('')}
    </div>` : '';
}

// «Skyr, naturell, Tine» → «Skyr, naturell»
function kortNavn(navn) {
  return navn.split(',').slice(0, 2).join(',');
}

// Søket: oppskrifter først, så matvarer
function visLoggTreff() {
  const tekst = loggEl.sok.value.trim();
  if (!tekst) { loggEl.treff.innerHTML = ''; return; }
  const ord = tekst.toLowerCase();
  const oppskrifter = tilstand.oppskrifter.filter(function (o) { return o.tittel.toLowerCase().includes(ord); }).slice(0, 4);
  const knapper = oppskrifter.map(function (o) {
    return `<li><button type="button" class="naering-treff-knapp" data-handling="velg-oppskrift" data-id="${trygg(o.id)}">
      <span>${trygg(o.tittel)}</span><span class="dempet">Oppskrift</span></button></li>`;
  });
  if (!matvarer) {
    // Næringstabellen er ikke lastet ennå: last den og søk på nytt
    hentMatvarer().then(visLoggTreff).catch(function () {});
  } else {
    // Først varianten du har valgt i Kjøkkenet mitt for varer som passer
    // med søket («kylling» → kyllingfilet: Prior), så Mine varer, så
    // Matvaretabellen (egneForst i naering.js)
    const valg = hentNaeringValg();
    const valgte = [];
    hentKjokken().forEach(function (k) {
      const kjerne = kjerneNavn(k.navn);
      const v = valg.koblinger[kjerne] ? matvareMedId(valg.koblinger[kjerne]) : null;
      if (v && (kjerne.includes(ord) || ord.includes(kjerne)) && !valgte.some(function (x) { return x.v === v; })) valgte.push({ v: v, kjerne: kjerne });
    });
    valgte.forEach(function (x) {
      knapper.push(`<li><button type="button" class="naering-treff-knapp" data-handling="velg-matvare" data-id="${trygg(x.v.id)}">
        <span>${trygg(x.v.navn)}</span><span class="dempet">Ditt valg for ${trygg(x.kjerne)} · ${rundAv(x.v.kcal)} kcal/100 g</span></button></li>`);
    });
    egneForst(friSok(tekst, 16)).filter(function (v) {
      return !valgte.some(function (x) { return x.v === v; });
    }).slice(0, 8 - valgte.length).forEach(function (v) {
      knapper.push(`<li><button type="button" class="naering-treff-knapp" data-handling="velg-matvare" data-id="${trygg(v.id)}">
        <span>${trygg(v.navn)}</span><span class="dempet">${v.egen ? 'Min vare · ' : ''}${rundAv(v.kcal)} kcal/100 g</span></button></li>`);
    });
  }
  loggEl.treff.innerHTML = knapper.length ? knapper.join('') : '<li class="dempet">Ingen treff. Prøv et kortere ord.</li>';
}

// Knappene Frokost / Lunsj / Middag / Mellommåltid i skjemaene.
// Standard: måltidet fra +-knappen, ellers etter klokkeslettet.
function maltidValgHtml(valgt) {
  return `<div class="segment maltid-valg" role="group" aria-label="Måltid">
      ${MALTIDER.map(function (m) {
        // «Mellom­måltid» kan deles på to linjer på smale skjermer (&shy;)
        return `<button type="button" data-handling="velg-maltid" data-maltid="${m}" aria-pressed="${m === valgt}">${m.replace('Mellom', 'Mellom&shy;')}</button>`;
      }).join('')}
    </div>`;
}

function standardMaltid() {
  return loggMaltid || maltidFraTid(lokalTid(new Date()));
}

// Måltidet som er valgt i et skjema (eller i arket)
function valgtMaltidI(boks) {
  const knapp = boks.querySelector('.maltid-valg [aria-pressed="true"]');
  return knapp ? knapp.dataset.maltid : standardMaltid();
}

// Skjemaet for det du har valgt: mengde, enhet, klokkeslett
function visLoggSkjema() {
  if (!loggValgt) { loggEl.skjema.hidden = true; loggEl.skjema.innerHTML = ''; return; }
  if (loggValgt.type === 'egen') { visEgetSkjema(); return; }
  if (loggValgt.type === 'strekkode') { visStrekkodeSkjema(); return; } // openfoodfacts.js
  const enheter = enheterFor(loggValgt);
  // Standard: 1 av første mål (1 beger, 1 stk), eller 100 g.
  // For en oppskrift: den første enheten (1 skive, eller 1 porsjon).
  const enhet = loggValgt.type === 'oppskrift' || enheter.length === 1 ? enheter[0] : enheter[1];
  const mengde = enhet === 'g' ? 100 : 1;
  const navn = loggValgt.type === 'oppskrift' ? loggValgt.oppskrift.tittel : loggValgt.matvare.navn;
  loggEl.skjema.hidden = false;
  loggEl.skjema.innerHTML = `
    <p class="logg-valgt"><strong>${trygg(navn)}</strong></p>
    ${maltidValgHtml(standardMaltid())}
    <div class="logg-felt">
      <label><span>Mengde</span><input name="mengde" type="number" inputmode="decimal" min="0" step="any" value="${mengde}" required></label>
      <label><span>Enhet</span><select name="enhet">${enheter.map(function (e) {
        let per = '';
        if (loggValgt.type === 'matvare' && e !== 'g') per = ' (' + rundAv(loggValgt.matvare.porsjoner[e]) + ' g)';
        if (loggValgt.type === 'oppskrift' && e !== 'g') {
          const v = porsjonsvekt(loggValgt.oppskrift);
          if (v) per = ' (ca. ' + Math.round(v.gram * porsjonsandel(loggValgt.oppskrift, e)) + ' g)';
        }
        return `<option value="${trygg(e)}"${e === enhet ? ' selected' : ''}>${trygg(flertall(e, 2))}${per}</option>`;
      }).join('')}</select></label>
      <label><span>Klokka</span><input name="tid" type="time" value="${lokalTid(new Date())}" required></label>
    </div>
    <p class="dempet liten" id="logg-forhandsvis"></p>
    ${loggValgt.type === 'oppskrift' ? bytterHtml(loggValgt.oppskrift) : ''}
    ${loggValgt.type === 'oppskrift' ? '<button type="button" class="tekstknapp" data-handling="andel-oppskrift">Andel av hele oppskriften …</button>' : ''}
    <div class="logg-skjema-knapper">
      <button type="submit" class="knapp">Logg</button>
      <button type="button" class="knapp sekundaer" data-handling="avbryt">Avbryt</button>
    </div>`;
  visLoggForhandsvisning();
}

// «Byttene dine blir med» (versjon 17, mockup 19): erstatningene du har
// valgt på oppskriften («Bruk denne», kjokken.js), med avkrysning.
// Tar du bort krysset, logges originalingrediensen for den raden.
function bytterHtml(o) {
  const bytter = regnUtNaering(o).rader.filter(function (r) { return r.erstattetMed; }); // naering.js
  if (!bytter.length) return '';
  return `<div class="bytter-boks">
      <h3 class="kort-etikett">Byttene dine blir med</h3>
      ${bytter.map(function (r) {
        const ny = r.erstattetMed.charAt(0).toUpperCase() + r.erstattetMed.slice(1);
        return `<label class="avkryss bytte-rad"><input type="checkbox" name="bytte" value="${trygg(normaliser(r.ingrediens.navn))}" checked>
          <span><span class="dempet">${trygg(r.ingrediens.navn.charAt(0).toUpperCase() + r.ingrediens.navn.slice(1))}</span> → <strong>${trygg(ny)}</strong></span></label>`;
      }).join('')}
      <p class="dempet liten">Retten logges med ingrediensene, så du kan endre den senere.</p>
      <p class="bytter-sum" id="logg-bytter-sum"></p>
    </div>`;
}

// Byttene du har tatt bort krysset for (navnene, som i erstatningene)
function utenBytterI(skjema) {
  return Array.prototype.map.call(skjema.querySelectorAll('[name=bytte]:not(:checked)'), function (b) { return b.value; });
}

// «Skriv inn selv»: for det som ikke finnes i tabellen (f.eks. skyr
// naturell). Du skriver tallene fra pakken for hele mengden.
function visEgetSkjema() {
  loggEl.skjema.hidden = false;
  loggEl.skjema.innerHTML = `
    ${maltidValgHtml(standardMaltid())}
    <label class="logg-bred"><span>Hva</span><input name="hva" type="text" placeholder="f.eks. Skyr naturell" required></label>
    <div class="logg-felt">
      <label><span>Mengde</span><input name="mengde" type="number" inputmode="decimal" min="0" step="any" value="1" required></label>
      <label><span>Enhet</span><input name="enhet" type="text" value="stk" required></label>
      <label><span>Klokka</span><input name="tid" type="time" value="${lokalTid(new Date())}" required></label>
    </div>
    <p class="dempet liten">Næring for hele mengden (se på pakken):</p>
    <div class="logg-felt logg-felt-fire">
      <label><span>kcal</span><input name="kcal" type="number" inputmode="decimal" min="0" step="any" required></label>
      <label><span>Protein g</span><input name="protein" type="number" inputmode="decimal" min="0" step="any" value="0"></label>
      <label><span>Karbo g</span><input name="karbo" type="number" inputmode="decimal" min="0" step="any" value="0"></label>
      <label><span>Fiber g</span><input name="fiber" type="number" inputmode="decimal" min="0" step="any" value="0"></label>
      <label><span>Fett g</span><input name="fett" type="number" inputmode="decimal" min="0" step="any" placeholder="–"></label>
    </div>
    <div class="logg-skjema-knapper">
      <button type="submit" class="knapp">Logg</button>
      <button type="button" class="knapp sekundaer" data-handling="avbryt">Avbryt</button>
    </div>`;
  loggEl.skjema.querySelector('[name=hva]').focus();
}

// «= 102 kcal · 17 g protein …» mens du endrer mengden
function visLoggForhandsvisning() {
  const felt = document.getElementById('logg-forhandsvis');
  if (!felt || !loggValgt) return;
  if (loggValgt.type === 'oppskrift') loggValgt.utenBytter = utenBytterI(loggEl.skjema);
  const l = lesLoggSkjema();
  // «Etter oppskriften: 612 kcal» og «Med byttene: 608 kcal»
  const bytterSum = document.getElementById('logg-bytter-sum');
  if (bytterSum) {
    const ren = l && lagLoggforing(Object.assign({}, loggValgt, { utenBytter: true }), l.mengde, l.enhet, l.dato, l.tid);
    bytterSum.innerHTML = l && ren ? '<span>Etter oppskriften: ' + ren.kcal + ' kcal</span><strong>Med byttene: ' + l.kcal + ' kcal</strong>' : '';
  }
  felt.textContent = l ? '= ' + l.kcal + ' kcal · ' + rundAv(l.protein) + ' g protein · ' + rundAv(l.karbo) + ' g karbohydrater · ' + rundAv(l.fiber) + ' g fiber' +
    (kjentTall(l.fett) ? ' · ' + rundAv(l.fett) + ' g fett' : '') : '';
}

function lesLoggSkjema() {
  const s = loggEl.skjema;
  function tall(navn) { return Number(String(s.querySelector('[name=' + navn + ']').value).replace(',', '.')); }
  const mengde = tall('mengde');
  if (!(mengde > 0)) return null;
  if (loggValgt.type === 'egen') {
    const hva = s.querySelector('[name=hva]').value.trim();
    if (!hva || !(tall('kcal') >= 0)) return null;
    const egen = {
      dato: loggDato, tid: s.querySelector('[name=tid]').value || lokalTid(new Date()), hva: hva, mengde: mengde,
      enhet: s.querySelector('[name=enhet]').value.trim() || 'stk',
      kcal: Math.round(tall('kcal')), protein: enDesimal(tall('protein') || 0), karbo: enDesimal(tall('karbo') || 0), fiber: enDesimal(tall('fiber') || 0),
      maltid: valgtMaltidI(s)
    };
    // Tomt fett-felt = ukjent fett (lagres ikke som 0)
    const fettTekst = s.querySelector('[name=fett]').value.trim();
    if (fettTekst !== '' && tall('fett') >= 0) egen.fett = enDesimal(tall('fett'));
    return egen;
  }
  if (loggValgt.type === 'oppskrift') loggValgt.utenBytter = utenBytterI(s);
  const l = lagLoggforing(loggValgt, mengde, s.querySelector('[name=enhet]').value, loggDato, s.querySelector('[name=tid]').value || lokalTid(new Date()));
  if (l) l.maltid = valgtMaltidI(s);
  return l;
}

function visLoggMelding(tekst, medAngre) {
  loggEl.melding.innerHTML = trygg(tekst) + (medAngre ? ' <button type="button" class="angre-knapp" data-handling="angre">Angre</button>' : '');
  loggEl.melding.hidden = false;
  clearTimeout(loggTidtaker);
  loggTidtaker = setTimeout(function () { loggEl.melding.hidden = true; }, 6000);
}

// Teksten under «Matlogg» på Annet-siden
function visMatloggAntall() {
  const sum = dagensSum(hentMatlogg(), lokalDato(new Date()));
  loggEl.antall.textContent = sum.kcal ? 'I dag: ' + Math.round(sum.kcal) + ' kcal' : 'Hva du spiser, med næring per dag';
}

// Husker loggen og restene slik de er nå, så «Angre» kan hente dem tilbake
function taAngrePunkt() {
  angrePunkt = { logg: hentMatlogg(), rester: typeof hentRester === 'function' ? hentRester() : null,
    utkast: typeof hentUtkast === 'function' ? hentUtkast() : null }; // maltid.js og rett.js
}

function leggTilILogg(l) {
  taAngrePunkt();
  const logg = hentMatlogg();
  logg.push(l);
  lagreMatlogg(logg);
  lukkLoggNy();
  visMatlogg();
  visLoggMelding('La til ' + kortNavn(l.hva) + ' under ' + maltidFor(l).toLowerCase() + ' (' + l.kcal + ' kcal).', true);
}

// «Logg en vare» og + på et måltid åpner søket
function apneLoggNy(maltid) {
  loggMaltid = maltid || null;
  loggEl.nyTittel.textContent = maltid ? 'Logg til ' + maltid.toLowerCase() : 'Logg en vare';
  loggEl.ny.hidden = false;
  loggValgt = null;
  visLoggSkjema();
  loggEl.ny.scrollIntoView({ block: 'start', behavior: 'smooth' });
  loggEl.sok.focus({ preventScroll: true });
}

function lukkLoggNy() {
  loggEl.ny.hidden = true;
  loggEl.sok.value = '';
  loggEl.treff.innerHTML = '';
  loggValgt = null;
  loggMaltid = null;
}

// ----------------------------------------------------------
// HANDLINGER
// ----------------------------------------------------------
loggEl.forrige.addEventListener('click', function () {
  const d = new Date(loggDato + 'T12:00');
  d.setDate(d.getDate() - 1);
  loggDato = lokalDato(d);
  visMatlogg();
});
loggEl.neste.addEventListener('click', function () {
  const d = new Date(loggDato + 'T12:00');
  d.setDate(d.getDate() + 1);
  loggDato = lokalDato(d);
  visMatlogg();
});

loggEl.sok.addEventListener('input', visLoggTreff);

loggEl.side.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const h = knapp.dataset.handling;

  if (h === 'dag') {
    loggDato = knapp.dataset.dato; // en dag i ukestripa
    visMatlogg();
    return;
  }
  if (h === 'velg-maltid') {
    // Bare bytt hvilken knapp som er valgt, så det du har skrevet blir stående.
    // «manuell» betyr at klokkeslettet ikke lenger skal bytte måltid.
    knapp.parentElement.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b === knapp); });
    knapp.parentElement.dataset.manuell = 'ja';
    return;
  }
  if (h === 'pluss') apneLoggNy(knapp.dataset.maltid);
  if (h === 'logg-vare') apneLoggNy(null);
  if (h === 'lukk-ny') lukkLoggNy();
  if (h === 'lag-maltid' && typeof apneLagMaltid === 'function') apneLagMaltid(); // maltid.js
  if (h === 'andel-oppskrift' && loggValgt && loggValgt.type === 'oppskrift') {
    apneOppskriftAndel(loggValgt.oppskrift, valgtMaltidI(loggEl.skjema), utenBytterI(loggEl.skjema)); // maltid.js
  }
  if (h === 'spis-rest' && typeof apneSpisRest === 'function') apneSpisRest(knapp.dataset.id); // maltid.js
  if (h === 'endre' && typeof apneEndreLogg === 'function') apneEndreLogg(Number(knapp.dataset.nr)); // maltid.js
  if (h === 'kast-rest') {
    taAngrePunkt();
    const rester = hentRester();
    const borte = rester.find(function (r) { return r.id === knapp.dataset.id; });
    lagreRester(rester.filter(function (r) { return r !== borte; }));
    visMatlogg();
    if (borte) visLoggMelding('Kastet restene: ' + kortNavn(borte.navn) + '.', true);
  }
  if (h === 'velg-oppskrift' || h === 'velg-matvare') {
    loggValgt = h === 'velg-oppskrift'
      ? { type: 'oppskrift', oppskrift: tilstand.oppskrifter.find(function (o) { return o.id === knapp.dataset.id; }) }
      : { type: 'matvare', matvare: matvareMedId(knapp.dataset.id) };
    loggEl.sok.value = '';
    loggEl.treff.innerHTML = '';
    visLoggSkjema();
    loggEl.skjema.scrollIntoView({ block: 'nearest' });
  }
  if (h === 'egen') {
    // «+ Skriv inn selv» (versjon 18): skjemaet per 100 g, uten strekkode.
    // Varen lagres i Mine varer, så du finner den i søket neste gang.
    loggValgt = { type: 'strekkode' };
    startStrekkode(loggEl.skjema, { // openfoodfacts.js
      utenKode: true, ferdig: strekkodeTilLogg,
      bunnHtml: '<button type="button" class="tekstknapp bare-en-gang" data-handling="bare-en-gang">Bare logg én gang</button>' +
        '<p class="dempet liten">For noe du ikke vil lagre: skriv tallene for hele mengden.</p>'
    });
  }
  if (h === 'bare-en-gang') {
    // Det gamle skjemaet: logges én gang, lagres ikke i Mine varer
    avsluttStrekkode(); // openfoodfacts.js
    loggValgt = { type: 'egen' };
    visLoggSkjema();
  }
  if (h === 'strekkode') {
    // Skjemaet og oppslaget ligger i openfoodfacts.js
    loggValgt = { type: 'strekkode' };
    startStrekkode(loggEl.skjema, { ferdig: strekkodeTilLogg });
  }
  if (h === 'avbryt') {
    if (loggValgt && loggValgt.type === 'strekkode') avsluttStrekkode(); // openfoodfacts.js
    loggValgt = null;
    visLoggSkjema();
  }
  if (h === 'igjen') {
    // Samme vare og mengde, nå (på dagen som vises), i måltidet som er valgt
    const l = Object.assign({}, hentMatlogg()[Number(knapp.dataset.nr)], { dato: loggDato, tid: lokalTid(new Date()), maltid: standardMaltid() });
    leggTilILogg(l);
  }
  if (h === 'slett') {
    taAngrePunkt();
    const logg = hentMatlogg();
    const borte = logg.splice(Number(knapp.dataset.nr), 1)[0];
    lagreMatlogg(logg);
    visMatlogg();
    visLoggMelding('Slettet ' + kortNavn(borte.hva) + '.', true);
  }
  if (h === 'angre' && angrePunkt) {
    lagreMatlogg(angrePunkt.logg);
    if (angrePunkt.rester) lagreRester(angrePunkt.rester);
    if (angrePunkt.utkast) lagreUtkast(angrePunkt.utkast);
    angrePunkt = null;
    loggEl.melding.hidden = true;
    visMatlogg();
  }
});

loggEl.skjema.addEventListener('input', visLoggForhandsvisning);

// Endrer du klokkeslettet, følger måltidet med (før 10:30 frokost osv.),
// så lenge du ikke har trykket på et måltid selv eller kom fra +-knappen.
loggEl.skjema.addEventListener('change', function (event) {
  const valg = loggEl.skjema.querySelector('.maltid-valg');
  if (event.target.name !== 'tid' || !valg || valg.dataset.manuell || loggMaltid || !event.target.value) return;
  const m = maltidFraTid(event.target.value);
  valg.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.maltid === m); });
});
loggEl.skjema.addEventListener('change', visLoggForhandsvisning);

// Varen fra strekkode-skjemaet er lagret: velg mengde og logg
function strekkodeTilLogg(matvare) {
  loggValgt = { type: 'matvare', matvare: matvare };
  visLoggSkjema();
  visLoggMelding('Lagret ' + matvare.navn + ' i Mine varer. Velg mengde og trykk Logg.');
}

loggEl.skjema.addEventListener('submit', function (event) {
  event.preventDefault();
  // Strekkode-skjemaet har sin egen «send» (openfoodfacts.js)
  if (loggValgt && loggValgt.type === 'strekkode') { sendStrekkodeSkjema(); return; }
  const l = lesLoggSkjema();
  if (!l) return;
  loggValgt = null;
  leggTilILogg(l);
});

// ----------------------------------------------------------
// ICLOUD: matlogg.json
// «Lagre matlogg i iCloud» kopierer loggen til utklippstavla og åpner
// snarveien «Lagre matlogg» (snarveier.js). «Hent matlogg» slår
// sammen fila med loggen her (ingenting slettes, like loggføringer
// telles én gang).
// ----------------------------------------------------------
document.getElementById('knapp-lagre-matlogg').addEventListener('click', async function () {
  try {
    await lagreViaSnarvei(JSON.stringify(hentMatlogg(), null, 2), 'Lagre matlogg');
    localStorage.removeItem('matloggUlagret');
    visLoggMelding('Kopiert. Snarveien «Lagre matlogg» lagrer nå ' + MATLOGG_FILNAVN + ' i iCloud.');
  } catch (feil) {
    visLoggMelding('Fikk ikke kopiert til utklippstavla: ' + feil.message);
  }
});

const knappLimInnMatlogg = document.getElementById('knapp-lim-inn-matlogg');

document.getElementById('knapp-hent-matlogg').addEventListener('click', function () {
  hentMedSnarvei(MATLOGG_FILNAVN); // snarveier.js
  knappLimInnMatlogg.hidden = false;
  visLoggMelding('Snarveien kopierer fila og sender deg tilbake hit. Trykk så «Lim inn fila fra iCloud».');
});

// «Velg fila i Filer» i stedet for snarveien
document.getElementById('knapp-velg-matlogg-fil').addEventListener('click', function () {
  loggEl.filvelger.value = '';
  loggEl.filvelger.click();
});

// Slår sammen en matlogg (som tekst) med loggen her.
// Svaret er true hvis teksten var en matlogg.
function slaaInnMatlogg(tekst) {
  let liste;
  try {
    liste = JSON.parse(tekst);
  } catch (feil) {
    visLoggMelding('Dette er ikke en matlogg (klarte ikke å lese den).');
    return false;
  }
  if (!Array.isArray(liste)) {
    visLoggMelding('Dette er ikke en matlogg. Det må være matlogg.json.');
    return false;
  }
  const fraFila = validerMatlogg(liste);
  const logg = hentMatlogg();
  const finnes = logg.map(loggNokkel);
  const nye = fraFila.filter(function (l) { return !finnes.includes(loggNokkel(l)); });
  taAngrePunkt();
  lagreMatlogg(logg.concat(nye));
  visMatlogg();
  visLoggMelding(nye.length ? 'Hentet ' + nye.length + (nye.length === 1 ? ' ny loggføring.' : ' nye loggføringer.') : 'Ingen nye loggføringer i fila.', nye.length > 0);
  return true;
}

loggEl.filvelger.addEventListener('change', async function () {
  const fil = loggEl.filvelger.files[0];
  if (!fil) return;
  slaaInnMatlogg(await fil.text());
});

// Fila fra snarveien «Hent matlogg» ligger på utklippstavlen
knappLimInnMatlogg.addEventListener('click', async function () {
  let tekst;
  try {
    tekst = await lesUtklipp(); // snarveier.js
  } catch (feil) {
    visLoggMelding('Fikk ikke lest utklippstavlen. ' + feil.message);
    return;
  }
  if (slaaInnMatlogg(tekst)) knappLimInnMatlogg.hidden = true;
});

visMatloggAntall();
