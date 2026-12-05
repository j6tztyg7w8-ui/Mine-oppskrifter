// ==========================================================
// rett.js – utkast, ukjente varer, endre og slå sammen (versjon 15)
// ==========================================================
// Når du lager mat, sjekker du ikke alltid om varene ligger inne.
// Denne fila gjør at du kan fullføre senere:
//   - Utkast: «Lagre utkast» i «Lag et måltid». Ligger øverst i
//     matloggen til du trykker «Fortsett» og logger retten.
//   - Ukjente varer: legges i retten uten næring. Når de får næring
//     (Finn vare, Skann eller Skriv inn), regnes alt ut på nytt:
//     loggføringer, rester, Mine retter og utkast med samme vare.
//   - Endre rett: trykk på en logget rett (den har en pil).
//   - Del opp i enkeltvarer: én loggføring per ingrediens.
//   - Velg og slå sammen: flere loggføringer blir én rett.
// Ingrediensene ligger i loggføringen (feltet ingredienser, se
// validerIngredienser i matlogg.js). Selve «Lag et måltid» ligger i
// maltid.js.

'use strict';

// ----------------------------------------------------------
// UTKAST (localStorage 'utkast', og i oppskrifter.json)
//   [{ id, navn, maltid, ingredienser, lagret: '2026-12-05T12:10' }]
// ----------------------------------------------------------
const UTKAST_NOKKEL = 'utkast';

function validerUtkast(liste) {
  return (Array.isArray(liste) ? liste : []).filter(function (u) {
    return u && typeof u.id === 'string' && typeof u.navn === 'string' && Array.isArray(u.ingredienser);
  }).map(function (u) {
    return {
      id: u.id, navn: u.navn.trim(), maltid: MALTIDER.includes(u.maltid) ? u.maltid : 'Middag',
      ingredienser: validerIngredienser(u.ingredienser), // matlogg.js
      lagret: typeof u.lagret === 'string' ? u.lagret : ''
    };
  }).filter(function (u) { return u.ingredienser.length; });
}
function hentUtkast() { return lesListe(UTKAST_NOKKEL, validerUtkast); } // maltid.js
function lagreUtkast(liste) { skrivListe(UTKAST_NOKKEL, liste); }

// Fra iCloud-fila: det du har her vinner (samme id)
function slaaSammenUtkast(fraFila) {
  lagreUtkast(slaaSammenListe(hentUtkast(), validerUtkast(fraFila), function (u) { return u.id; })); // maltid.js
}

// «Lagre utkast» i «Lag et måltid»
function lagreSomUtkast() {
  const r = lagRett;
  if (!r || !r.ingredienser.length) return;
  const naa = new Date();
  const utkast = {
    id: r.utkastId || 'utkast-' + Date.now(), navn: rettNavn(r), maltid: r.maltid,
    ingredienser: JSON.parse(JSON.stringify(r.ingredienser)),
    lagret: lokalDato(naa) + 'T' + lokalTid(naa)
  };
  const liste = hentUtkast().filter(function (u) { return u.id !== utkast.id; });
  liste.unshift(utkast);
  lagreUtkast(liste);
  lagRett = null;
  lukkArk();
  visMatlogg();
  const mangler = utkast.ingredienser.filter(erUkjent).length;
  visLoggMelding('Lagret utkast: ' + utkast.navn + (mangler ? '. Fyll inn det som mangler, og trykk «Fortsett».' : '.'));
}

// «lagret 12:10», eller «lagret 4. des 12:10» en annen dag
function lagretTekst(u) {
  if (!u.lagret) return '';
  const dato = u.lagret.slice(0, 10);
  const tid = u.lagret.slice(11, 16);
  if (dato === lokalDato(new Date())) return 'Lagret ' + tid;
  const d = new Date(dato + 'T12:00');
  return 'Lagret ' + d.toLocaleDateString('nb-NO', { day: 'numeric', month: 'short' }) + ' ' + tid;
}

// Utkastene øverst i matloggen (over restene). De teller ikke i summen.
function visLoggUtkast() {
  const boks = document.getElementById('logg-utkast');
  if (!boks) return;
  boks.innerHTML = hentUtkast().map(function (u) {
    const mangler = u.ingredienser.filter(erUkjent).length;
    return `<section class="utkast-kort glass" data-utkast="${trygg(u.id)}" aria-label="Utkast: ${trygg(u.navn)}">
        <span class="listestrek" style="background:#8e8e93" aria-hidden="true"></span>
        <span class="maltid-navn">
          <span class="kort-etikett">Utkast · ${trygg(lagretTekst(u).toLowerCase())}</span>
          <strong>${trygg(u.navn)}</strong>
          ${mangler
            ? `<span class="mangler-naering">${mangler} ${mangler === 1 ? 'ingrediens mangler' : 'ingredienser mangler'} næring</span>`
            : `<span class="dempet">${u.ingredienser.length} ${u.ingredienser.length === 1 ? 'ingrediens' : 'ingredienser'}</span>`}
        </span>
        <button type="button" class="knapp utkast-fortsett" data-handling="fortsett-utkast" data-id="${trygg(u.id)}">Fortsett</button>
      </section>`;
  }).join('');
  if (boks.innerHTML) boks.insertAdjacentHTML('beforeend', '<p class="dempet liten utkast-hint">Sveip et utkast til siden, eller hold fingeren på det, for å slette det.</p>');
}

function fortsettUtkast(id) {
  const u = hentUtkast().find(function (x) { return x.id === id; });
  if (!u) return;
  apneLagMaltid({ utkastId: u.id, navn: u.navn, maltid: u.maltid, ingredienser: JSON.parse(JSON.stringify(u.ingredienser)) }); // maltid.js
}

function slettUtkast(id) {
  const liste = hentUtkast();
  const borte = liste.find(function (u) { return u.id === id; });
  if (!borte) return;
  taAngrePunkt(); // matlogg.js
  lagreUtkast(liste.filter(function (u) { return u !== borte; }));
  visMatlogg();
  visLoggMelding('Slettet utkastet ' + kortNavn(borte.navn) + '.', true);
}

// Sveip (mer enn 80 px til siden) eller hold fingeren (0,6 s) for å slette
(function () {
  const boks = document.getElementById('logg-utkast');
  if (!boks) return;
  let start = null;
  let holdTidtaker = null;

  function nullstill() {
    clearTimeout(holdTidtaker);
    if (start && start.kort) start.kort.style.transform = '';
    start = null;
  }

  boks.addEventListener('pointerdown', function (event) {
    const kort = event.target.closest('.utkast-kort');
    if (!kort || event.target.closest('button')) return;
    start = { x: event.clientX, y: event.clientY, kort: kort };
    holdTidtaker = setTimeout(function () {
      const id = kort.dataset.utkast;
      nullstill();
      if (navigator.vibrate) navigator.vibrate(30);
      slettUtkast(id);
    }, 600);
  });
  boks.addEventListener('pointermove', function (event) {
    if (!start) return;
    const dx = event.clientX - start.x;
    const dy = event.clientY - start.y;
    if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { nullstill(); return; } // ruller siden
    if (Math.abs(dx) > 8) clearTimeout(holdTidtaker);
    start.kort.style.transform = 'translateX(' + dx + 'px)';
    if (Math.abs(dx) > 80) {
      const id = start.kort.dataset.utkast;
      nullstill();
      slettUtkast(id);
    }
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) { boks.addEventListener(t, nullstill); });
  boks.addEventListener('contextmenu', function (event) {
    if (event.target.closest('.utkast-kort')) event.preventDefault(); // ingen meny ved langt trykk
  });
  // Med tastatur: Delete eller Backspace på «Fortsett»
  boks.addEventListener('keydown', function (event) {
    const knapp = event.target.closest('[data-handling=fortsett-utkast]');
    if (knapp && (event.key === 'Delete' || event.key === 'Backspace')) slettUtkast(knapp.dataset.id);
  });
})();

// ----------------------------------------------------------
// UKJENTE VARER FÅR NÆRING
// Alle ukjente ingredienser med samme navn får matvaren, og
// næringen regnes ut på nytt overalt.
// ----------------------------------------------------------
function fyllInnUkjent(navn, matvareId) {
  const lik = function (i) { return erUkjent(i) && i.navn.toLowerCase() === navn.toLowerCase(); };
  function fyll(ingredienser) {
    let endret = false;
    (ingredienser || []).forEach(function (i) { if (lik(i)) { i.matvareId = matvareId; endret = true; } });
    return endret;
  }

  // Loggføringene: næringen = summen av ingrediensene × andelen
  const logg = hentMatlogg();
  let loggEndret = false;
  logg.forEach(function (l) {
    if (!fyll(l.ingredienser)) return;
    settNaering(l, ganger(rettSum(l.ingredienser).naering, l.andel || 1));
    loggEndret = true;
  });
  if (loggEndret) lagreMatlogg(logg);

  const rester = hentRester();
  let resterEndret = false;
  rester.forEach(function (r) {
    if (!fyll(r.ingredienser)) return;
    r.hele = rundNaering(rettSum(r.ingredienser).naering);
    resterEndret = true;
  });
  if (resterEndret) lagreRester(rester);

  const retter = hentRetter();
  if (retter.some(function (r) { return fyll(r.ingredienser); })) {
    retter.forEach(function (r) { fyll(r.ingredienser); });
    lagreRetter(retter);
  }
  const utkast = hentUtkast();
  if (utkast.some(function (u) { return fyll(u.ingredienser); })) {
    utkast.forEach(function (u) { fyll(u.ingredienser); });
    lagreUtkast(utkast);
  }
  // Retten du har åpen
  if (lagRett) fyll(lagRett.ingredienser);
  visMatlogg();
}

// Setter næringstallene i en loggføring (avrundet som ellers i loggen).
// Fett og fettyper: ukjent lagres ikke (som 0), og gamle verdier tas bort.
function settNaering(l, n) {
  const r = rundTilLogg(n); // naering.js
  ['kcal', 'protein', 'karbo', 'fiber', 'fett'].concat(FETTYPER).forEach(function (t) {
    if (t in r) l[t] = r[t]; else delete l[t];
  });
}

// «Skann» og «Skriv inn» for en ukjent ingrediens: strekkode-skjemaet
// (openfoodfacts.js) i arket. Varen lagres i Mine varer.
function fyllInnMedSkjema(nr, utenKode) {
  const i = lagRett.ingredienser[nr];
  if (!i) return;
  visArk(arkTopp(i.navn, 'Fyll inn næringen', 'tilbake-rett') + '<form class="logg-skjema off-ark-skjema"></form>');
  startStrekkode(ark.querySelector('.off-ark-skjema'), {
    utenKode: utenKode,
    vare: utenKode ? Object.assign(tomVare(''), { navn: i.navn }) : null,
    lagreTekst: 'Bruk i retten',
    ferdig: function (vare) {
      fyllInnUkjent(i.navn, vare.id);
      if (lagRett) visLagMaltid();
    },
    avbrutt: function () { if (lagRett) visLagMaltid(); }
  });
}

// ----------------------------------------------------------
// ENDRE EN LOGGET RETT (mockup-13)
// Samme ark som «Lag et måltid», med «Hvor mye du spiste» og
// «Før: 459 kcal → Nå: …».
// ----------------------------------------------------------
// fra (valgfritt): { ingredienser, oppskrift, porsjoner } når en logget
// oppskrift gjøres om til en rett («Endre ingredienser»). Ingrediensene
// skrives først til loggen når du trykker «Lagre endringer».
function apneEndreRett(nr, fra) {
  const l = hentMatlogg()[nr];
  if (!l || (!l.ingredienser && !fra)) return;
  let kilde = null;
  // Kom retten fra en oppskrift? Da står det «fra oppskriften, 1 av 4 porsjoner».
  if (fra) kilde = { oppskrift: fra.oppskrift, porsjoner: fra.porsjoner };
  else if (l.oppskriftId) {
    const o = tilstand.oppskrifter.find(function (x) { return x.id === l.oppskriftId; });
    const p = o && l.enhet !== 'andel' ? porsjonerIFoering(l, o) : o ? o.porsjoner : null;
    if (o && p) kilde = { oppskrift: o, porsjoner: p };
  }
  apneLagMaltid({
    navn: l.hva, maltid: maltidFor(l), ingredienser: JSON.parse(JSON.stringify(fra ? fra.ingredienser : l.ingredienser)),
    endre: { nr: nr, l: l, andel: fra ? 1 : l.andel || 1, foer: l.kcal, fra: kilde }
  });
}

// Kortet i «Endre» for en logget oppskrift uten ingredienser (mockup 17)
function endreIngredienserHtml(l) {
  if (l.ingredienser && l.ingredienser.length) return '';
  const o = oppskriftFor(l); // fettyper.js: på oppskriftId, ellers på navnet
  if (!o && !l.oppskriftId) return '';
  const p = o ? porsjonerIFoering(l, o) : null;
  return `<section class="glass endre-ingr-kort" id="endre-ingr-kort">
      <h3>Brukte du noe annet enn oppskriften?</h3>
      <p class="dempet">Gjør loggføringen om til en rett med ingrediensene fra oppskriften${p ? ', regnet om til ' + trygg(String(rundAv(p))) + ' ' + (p === 1 ? 'porsjon' : 'porsjoner') : ''}. Så kan du bytte ris med bygg, endre gram eller legge til noe.</p>
      <button type="button" class="knapp" data-ark="endre-ingredienser">Endre ingredienser<svg class="knapp-pil" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button>
    </section>`;
}

// «Endre ingredienser ›»: oppskriften som ingredienser, og «Endre rett».
// Ingenting lagres før «Lagre endringer».
async function endreIngredienser() {
  const nr = endreNr; // maltid.js: føringen i «Endre»
  const l = hentMatlogg()[nr];
  if (!l) return;
  const o = oppskriftFor(l);
  const p = o ? porsjonerIFoering(l, o) : null;
  if (!o || !p) {
    const kort = document.getElementById('endre-ingr-kort');
    if (kort) kort.innerHTML = '<p class="melding">' + (o ? 'Fant ikke hvor mange porsjoner føringen er.' : 'Oppskriften finnes ikke lenger. Bruk «Del opp i enkeltvarer» eller endre mengden.') + '</p>';
    return;
  }
  try { await hentMatvarer(); } catch (feil) { return; } // naering.js
  // Står føringen i «Andel av hele oppskriften», er retten hele oppskriften
  const helOppskrift = l.enhet === 'andel';
  const ingredienser = oppskriftTilIngredienser(o, helOppskrift ? o.porsjoner : p);
  apneEndreRett(nr, { ingredienser: ingredienser, oppskrift: o, porsjoner: helOppskrift ? o.porsjoner : p, andel: helOppskrift ? l.mengde : 1 });
  if (helOppskrift && lagRett) { lagRett.endre.andel = l.mengde; visLagMaltid(); }
}

Object.assign(arkHandlinger, { 'endre-ingredienser': endreIngredienser }); // maltid.js

function lagreRettEndring() {
  const r = lagRett;
  const e = r.endre;
  const logg = hentMatlogg();
  const l = logg[e.nr];
  if (!l) return;
  // Varer som mangler næring blir med, så de kan fylles inn senere
  const ingredienser = r.ingredienser.filter(function (i) { return i.gram > 0 || i.fast || erUkjent(i); });
  if (!ingredienser.some(function (i) { return !erUkjent(i); })) return;
  taAngrePunkt();
  const gammelAndel = e.fra ? 1 : l.andel || 1;
  l.hva = rettNavn(r);
  l.maltid = r.maltid;
  l.ingredienser = JSON.parse(JSON.stringify(ingredienser));
  l.andel = Math.round(e.andel * 1000) / 1000;
  // Mengden: andelen, eller grammene i samme forhold som andelen
  if (l.enhet === 'andel') l.mengde = l.andel;
  else if (Math.abs(gammelAndel - e.andel) > 0.0005) {
    const ny = l.mengde * e.andel / gammelAndel;
    l.mengde = l.enhet === 'g' ? Math.round(ny) : Math.round(ny * 100) / 100; // «0,5 porsjon», ikke 1
  }
  settNaering(l, ganger(rettSum(ingredienser).naering, e.andel));
  lagreMatlogg(logg);
  lagRett = null;
  lukkArk();
  visMatlogg();
  visLoggMelding('Endret ' + kortNavn(l.hva) + ': ' + e.foer + ' → ' + l.kcal + ' kcal.', true);
}

// «Del opp i enkeltvarer»: én loggføring per ingrediens, med samme
// måltid og klokkeslett. Grammene ganges med andelen du spiste.
function delOppRett() {
  const r = lagRett;
  const e = r.endre;
  const logg = hentMatlogg();
  const l = logg[e.nr];
  if (!l) return;
  taAngrePunkt();
  const nye = r.ingredienser.filter(function (i) { return i.gram > 0 || i.fast; }).map(function (i) {
    const ny = { dato: l.dato, tid: l.tid, hva: i.navn, mengde: 0, enhet: 'g', kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0, maltid: r.maltid };
    if (i.matvareId) ny.matvareId = i.matvareId;
    if (i.fast) {
      // Kjent mengde («1 porsjon»), ikke gram
      ny.mengde = enDesimal((i.mengde || 1) * e.andel);
      ny.enhet = i.enhet || 'stk';
    } else {
      ny.mengde = Math.round(i.gram * e.andel);
    }
    settNaering(ny, ganger(ingrediensNaering(i), e.andel));
    // En ukjent vare beholder ingrediensen, så den kan fylles inn senere
    if (erUkjent(i)) { ny.ingredienser = [JSON.parse(JSON.stringify(i))]; ny.andel = l.andel || 1; }
    return ny;
  });
  logg.splice(e.nr, 1);
  lagreMatlogg(logg.concat(nye));
  lagRett = null;
  lukkArk();
  visMatlogg();
  visLoggMelding('Delte opp ' + kortNavn(l.hva) + ' i ' + nye.length + ' loggføringer.', true);
}

// ----------------------------------------------------------
// VELG OG SLÅ SAMMEN (mockup-11 og 12)
// «Velg» oppe til høyre gir loggføringene en avkrysningsboks.
// Med minst to valgt: «Slå sammen til én rett».
// ----------------------------------------------------------
let velgModus = false;
let valgteNr = [];

function settVelgModus(pa) {
  velgModus = pa;
  valgteNr = [];
  const knapp = document.getElementById('logg-velg');
  knapp.textContent = pa ? 'Ferdig' : 'Velg';
  knapp.setAttribute('aria-pressed', pa);
  document.getElementById('side-matlogg').classList.toggle('velger', pa);
  visMatlogg();
  visVelgLinje();
}

function visVelgLinje() {
  const linje = document.getElementById('logg-velg-linje');
  linje.hidden = !velgModus;
  if (!velgModus) return;
  const n = valgteNr.length;
  linje.innerHTML = `<span>${n ? n + ' valgt' : 'Velg det du vil slå sammen'}</span>
    <button type="button" class="knapp" data-handling="sla-sammen"${n >= 2 ? '' : ' disabled'}>Slå sammen til én rett</button>`;
}

function velgRad(nr) {
  const plass = valgteNr.indexOf(nr);
  if (plass >= 0) valgteNr.splice(plass, 1);
  else valgteNr.push(nr);
  // Bare raden og linja tegnes på nytt
  const knapp = document.querySelector('#logg-liste [data-handling=velg-rad][data-nr="' + nr + '"]');
  if (knapp) {
    knapp.setAttribute('aria-checked', plass < 0);
    knapp.closest('.logg-rad').classList.toggle('valgt', plass < 0);
  }
  visVelgLinje();
}

// En loggføring som ingrediens i en rett:
//  - en rett: ingrediensene, med grammene ganget med andelen
//  - en vare fra tabellen (finnes med samme navn): matvaren og grammene
//  - ellers: næringen per 100 g når grammene er kjent, eller fast næring
function loggTilIngredienser(l) {
  if (l.ingredienser && l.ingredienser.length) {
    const a = l.andel || 1;
    return l.ingredienser.map(function (i) {
      const kopi = JSON.parse(JSON.stringify(i));
      if (kopi.fast) {
        kopi.fast = ganger(kopi.fast, a);
        if (typeof kopi.mengde === 'number') kopi.mengde = enDesimal(kopi.mengde * a);
      } else {
        kopi.gram = Math.round(kopi.gram * a);
      }
      return kopi;
    });
  }
  const n = gangerNaering(l, 1); // naering.js: med fett og fettypene som er kjent
  const m = l.matvareId && matvarer ? matvareMedId(l.matvareId) : matvarer ? matvarer.find(function (v) { return v.navn === l.hva; }) : null;
  const gramPer = { g: 1, kg: 1000, ml: 1, dl: 100, l: 1000 };
  let gram = gramPer[l.enhet] ? l.mengde * gramPer[l.enhet] : null;
  if (gram === null && m && m.porsjoner && m.porsjoner[l.enhet]) gram = l.mengde * m.porsjoner[l.enhet];
  if (gram > 0) {
    // Næringen per 100 g fra det som ble logget (stemmer også om varen er endret siden)
    const per100 = ganger(n, 100 / gram);
    return [m ? { matvareId: m.id, navn: l.hva, gram: Math.round(gram) } : { matvareId: null, navn: l.hva, gram: Math.round(gram), per100: rundNaering(per100) }];
  }
  return [{ matvareId: null, navn: l.hva, gram: 0, fast: n, mengde: l.mengde, enhet: l.enhet }];
}

let sammen = null; // { nr: [...], navn, maltid, lagreRett }

async function apneSlaSammen() {
  if (valgteNr.length < 2) return;
  try { await hentMatvarer(); } catch (feil) { /* uten tabellen: varene får fast næring */ }
  const logg = hentMatlogg();
  const valgte = valgteNr.slice().sort(function (a, b) { return logg[a].tid.localeCompare(logg[b].tid); });
  // Måltidet til de fleste av de valgte
  const telling = {};
  valgte.forEach(function (nr) { const m = maltidFor(logg[nr]); telling[m] = (telling[m] || 0) + 1; });
  const maltid = Object.keys(telling).sort(function (a, b) { return telling[b] - telling[a]; })[0];
  sammen = { nr: valgte, navn: '', maltid: maltid, lagreRett: true };
  visSlaSammen();
}

function visSlaSammen() {
  const logg = hentMatlogg();
  const ting = sammen.nr.map(function (nr) { return logg[nr]; });
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0 };
  ting.forEach(function (l) { leggTilNaering(sum, l, 1); }); // naering.js
  const forslag = rettNavn({ navn: '', ingredienser: ting.map(function (l) { return { navn: l.hva }; }) });
  visArk(`
    ${arkTopp('Slå sammen til én rett', ting.length + ' ting fra loggen')}
    <label class="logg-bred"><span>Navn</span>
      <input name="sammen-navn" type="text" value="${trygg(sammen.navn)}" placeholder="${trygg(forslag)}" autocomplete="off"></label>
    ${maltidValgHtml(sammen.maltid)}
    <ul class="sammen-liste glass">
      ${ting.map(function (l) {
        return `<li><span class="rett-navn"><strong>${trygg(kortNavn(l.hva))}</strong><span class="dempet">${trygg(mengdeTekst(l))}</span></span><strong>${l.kcal} kcal</strong></li>`;
      }).join('')}
      <li class="sammen-sum"><strong>Til sammen</strong><strong>${Math.round(sum.kcal)} kcal · ${rundAv(sum.protein)} g protein</strong></li>
    </ul>
    <label class="avkryss"><input type="checkbox" name="sammen-lagre-rett"${sammen.lagreRett ? ' checked' : ''}>
      <span>Lagre som rett, så jeg kan lage den igjen</span></label>
    <p class="dempet liten">De ${ting.length} loggføringene blir én. Du kan alltid dele den opp igjen fra retten.</p>`,
    `<button type="button" class="knapp" data-ark="sla-sammen-lagre">Slå sammen · ${Math.round(sum.kcal)} kcal</button>`);
}

function slaSammen() {
  const logg = hentMatlogg();
  const ting = sammen.nr.map(function (nr) { return logg[nr]; });
  if (ting.length < 2) return;
  const navnFelt = ark.querySelector('[name=sammen-navn]');
  const forslag = rettNavn({ navn: '', ingredienser: ting.map(function (l) { return { navn: l.hva }; }) });
  const navn = (navnFelt && navnFelt.value.trim()) || forslag;
  const ingredienser = [];
  ting.forEach(function (l) { loggTilIngredienser(l).forEach(function (i) { ingredienser.push(i); }); });
  const sum = { kcal: 0, protein: 0, karbo: 0, fiber: 0 };
  ting.forEach(function (l) { leggTilNaering(sum, l, 1); }); // naering.js
  const tidligst = ting.map(function (l) { return l.tid; }).sort()[0];
  const ny = { dato: ting[0].dato, tid: tidligst, hva: navn, mengde: 1, enhet: 'andel', kcal: 0, protein: 0, karbo: 0, fiber: 0, fett: 0,
    maltid: sammen.maltid, andel: 1, ingredienser: ingredienser };
  settNaering(ny, sum);

  taAngrePunkt();
  const igjen = logg.filter(function (l, nr) { return !sammen.nr.includes(nr); });
  igjen.push(ny);
  lagreMatlogg(igjen);
  if (sammen.lagreRett) {
    const retter = hentRetter().filter(function (r) { return r.navn.toLowerCase() !== navn.toLowerCase(); });
    retter.unshift({ id: 'rett-' + Date.now(), navn: navn, maltid: sammen.maltid, ingredienser: JSON.parse(JSON.stringify(ingredienser)) });
    lagreRetter(retter);
  }
  sammen = null;
  lukkArk();
  settVelgModus(false);
  visLoggMelding('Slo sammen ' + ting.length + ' ting til ' + kortNavn(navn) + ' (' + ny.kcal + ' kcal).', true);
}

Object.assign(arkHandlinger, {
  'sla-sammen-lagre': slaSammen
});

ark.addEventListener('input', function (event) {
  if (!sammen) return;
  if (event.target.name === 'sammen-navn') sammen.navn = event.target.value;
});
ark.addEventListener('change', function (event) {
  if (sammen && event.target.name === 'sammen-lagre-rett') sammen.lagreRett = event.target.checked;
});
ark.addEventListener('close', function () { sammen = null; });

// Knappene på matlogg-siden som hører til her
document.getElementById('side-matlogg').addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling]');
  if (!knapp) return;
  const h = knapp.dataset.handling;
  if (h === 'fortsett-utkast') fortsettUtkast(knapp.dataset.id);
  if (h === 'velg-rad') velgRad(Number(knapp.dataset.nr));
  if (h === 'sla-sammen') apneSlaSammen();
});
document.getElementById('logg-velg').addEventListener('click', function () { settVelgModus(!velgModus); });

// Går du fra matloggen, slutter du å velge
window.addEventListener('hashchange', function () {
  if (velgModus && location.hash !== '#matlogg') settVelgModus(false);
});

visLoggUtkast();

// ==========================================================
// FRA OPPSKRIFT TIL INGREDIENSER (versjon 17)
// En logget oppskrift kan gjøres om til en rett, så du kan bytte
// ris med bygg, endre gram eller legge til noe i «Endre rett».
// ----------------------------------------------------------
// Ingrediensene i oppskriften for et antall porsjoner, i samme form
// som validerIngredienser (matlogg.js) godtar:
//   - funnet vare og vekt:  { matvareId, navn, gram }
//     (gram = vekten i oppskriften × porsjoner ÷ oppskriftens porsjoner)
//   - uten vare eller vekt: { matvareId: null, navn, gram: 0 } → «Mangler næring»
//   - uten mengde eller «ikke regn med» (salt, pepper …): hoppes over
// Har du valgt en erstatning («Bruk denne»), står erstatningen der,
// unntatt for navnene i utenBytter (se regnUtNaering i naering.js).
//
// Summen stemmer med føringen (avrundet til 0,1 g per vare). Eksempel,
// i konsollen med eksempeloppskriften «Chili sin carne med sorte bønner»:
//   const o = tilstand.oppskrifter[0];
//   Math.round(rettSum(oppskriftTilIngredienser(o, 1)).naering.kcal)  // 345
//   Math.round(regnUtNaering(o).perPorsjon.kcal)                     // 345
function oppskriftTilIngredienser(oppskrift, porsjoner, utenBytter) {
  const r = regnUtNaering(oppskrift, utenBytter); // naering.js
  const faktor = porsjoner / (oppskrift.porsjoner || 1);
  const ut = [];
  r.rader.forEach(function (rad) {
    if (rad.status === 'uten-mengde' || rad.status === 'ikke-med') return;
    const raa = rad.erstattetMed || rad.ingrediens.navn;
    const navn = raa.charAt(0).toUpperCase() + raa.slice(1);
    if (rad.status === 'ok') {
      ut.push({ matvareId: rad.matvare.id, navn: navn, gram: Math.round(rad.vekt.gram * faktor * 10) / 10 });
    } else {
      ut.push({ matvareId: null, navn: navn, gram: 0 });
    }
  });
  return ut;
}

// Hvor mange porsjoner av oppskriften en føring er («1 porsjon»,
// «2 skiver» av 12, eller en andel av hele oppskriften), eller null
function porsjonerIFoering(l, oppskrift) {
  if (l.enhet === 'andel' || (l.andel && !l.ingredienser)) return (l.andel || l.mengde) * (oppskrift.porsjoner || 1);
  const p = l.mengde * porsjonsandel(oppskrift, l.enhet); // matlogg.js
  return p > 0 ? p : null;
}

// ==========================================================
// «BYTT» EN INGREDIENS I «ENDRE RETT» (versjon 17, mockup 18)
// Forslag fra samme ingrediensgruppe (data/ingrediensgrupper.json og
// dine egne grupper, se kjokken.js): først det du har i kjøkkenet,
// så andre varer i gruppen fra Mine varer og Matvaretabellen.
// Velger du en, beholder raden grammene og får ny vare og nytt navn.
// ----------------------------------------------------------

// Gruppene ingrediensen står i (på navnet, eller varens navn)
function grupperFor(i) {
  const v = i.matvareId ? matvareMedId(i.matvareId) : null;
  return ingrediensregler.grupper.filter(function (g) { // kjokken.js
    return g.some(function (x) { return likNavn(x, i.navn) || (v && likNavn(x, v.navn)); });
  });
}

// Maks 5 forslag: [{ vare, har }]
function byttForslag(i) {
  const grupper = grupperFor(i);
  const medlemmer = [];
  grupper.forEach(function (g) { g.forEach(function (x) { if (!medlemmer.includes(x)) medlemmer.push(x); }); });
  const andre = medlemmer.filter(function (x) { return !likNavn(x, i.navn); });
  const ut = [];
  function legg(v, har) {
    if (!v || v.id === i.matvareId || ut.some(function (f) { return f.vare.id === v.id || f.vare.navn === v.navn; }) || ut.length >= 5) return;
    ut.push({ vare: v, har: har });
  }
  // 1. Fra kjøkkenet, i samme gruppe
  hentKjokken().forEach(function (k) {
    if (andre.some(function (x) { return likNavn(x, k.navn); })) legg(matvareForNavn(k.navn), true); // maltid.js
  });
  // 2. Andre varer i gruppen (Mine varer og Matvaretabellen)
  andre.forEach(function (x) { legg(finnMatvare(x, ''), false); }); // naering.js
  return { forslag: ut, gruppe: medlemmer.slice(0, 3).join(', ') };
}

function visByttPanel() {
  const nr = lagRett.bytt;
  const i = lagRett.ingredienser[nr];
  if (!i) { lagRett.bytt = null; return; }
  const b = byttForslag(i);
  const gram = Math.round(i.gram);
  ark.insertAdjacentHTML('beforeend', `
    <div class="bytt-hinne" data-ark="lukk-bytt"></div>
    <section class="bytt-panel" role="group" aria-labelledby="bytt-tittel">
      <div class="ark-topp">
        <div>
          <h2 id="bytt-tittel" tabindex="-1">Bytt ${trygg(forsteDel(i.navn).toLowerCase())} med …</h2>
          <p class="dempet ark-undertekst">Beholder ${gram} g${b.gruppe ? ' · samme gruppe: ' + trygg(b.gruppe) : ''}</p>
        </div>
        <button type="button" class="tekstknapp" data-ark="lukk-bytt">Lukk</button>
      </div>
      ${b.forslag.length ? `<ul class="bytt-liste">${b.forslag.map(function (f) {
        return `<li><button type="button" class="bytt-valg" data-ark="velg-bytt" data-id="${trygg(f.vare.id)}">
            <span class="bytt-valg-tekst"><strong>${trygg(f.vare.navn)}</strong>
              <span class="dempet">${f.har ? 'Fra kjøkkenet ditt' : f.vare.egen ? 'Mine varer' : 'Matvaretabellen'}</span></span>
            ${f.har ? '<span class="naering-merke">Har</span>' : ''}
            <span class="bytt-kcal">${Math.round((f.vare.kcal || 0) * i.gram / 100)} kcal</span>
          </button></li>`;
      }).join('')}</ul>` : '<p class="dempet">Fant ingen andre varer i samme ingrediensgruppe. Søk etter varen i stedet.</p>'}
      <button type="button" class="tekstknapp bytt-sok" data-ark="bytt-sok">Søk etter en annen vare</button>
    </section>`);
  document.getElementById('bytt-tittel').focus({ preventScroll: true });
}

// Ny vare på raden: samme gram, nytt navn, «Byttet fra …»
function byttIngrediens(nr, m) {
  const i = lagRett.ingredienser[nr];
  if (!i || !m) return;
  if (!i.byttetFra) i.byttetFra = i.navn; // det opprinnelige navnet, også etter flere bytter
  i.matvareId = m.id;
  i.navn = m.navn;
  delete i.per100;
  delete i.fast;
  if (i.byttetFra === i.navn) delete i.byttetFra; // byttet tilbake
  lagRett.bytt = null;
  lagRett.erstatt = null;
  lagRett.sok = '';
  visLagMaltid();
}

Object.assign(arkHandlinger, { // maltid.js
  'bytt': function (knapp) { lagRett.bytt = Number(knapp.dataset.nr); visLagMaltid(); },
  'lukk-bytt': function () { lagRett.bytt = null; visLagMaltid(); },
  'velg-bytt': function (knapp) { byttIngrediens(lagRett.bytt, matvareMedId(knapp.dataset.id)); },
  'bytt-sok': function () {
    // Det vanlige søket i «I retten», som «Finn vare»: grammene blir stående
    lagRett.erstatt = lagRett.bytt;
    lagRett.bytt = null;
    lagRett.sok = '';
    visLagMaltid();
    const felt = document.getElementById('rett-sok');
    felt.scrollIntoView({ block: 'center' });
    felt.focus({ preventScroll: true });
  }
});
