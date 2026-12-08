// ==========================================================
// mine-varer.js – lista over Mine varer (versjon 22)
// ==========================================================
// Annet › Personlig › Mine varer. Her ser du alle varene du har
// lagt inn selv: med strekkode, fra skanneren, limt inn eller
// skrevet inn. Trykk på en vare for å endre eller slette den.
//
// - «Endre» bruker samme skjema som ellers (per 100 g, openfoodfacts.js).
// - «Slett» fjerner varen fra søket. Det du allerede har logget,
//   beholder tallene sine: retter og rester som bruker varen, får
//   tallene skrevet inn (per 100 g) i stedet for en kobling til varen.
//   «Angre» henter alt tilbake.
// - Etter «Lagre endringene» spør appen om tidligere loggføringer av
//   varen skal regnes om med de nye tallene (bare hvis du svarer ja).

'use strict';

const mvSide = document.getElementById('side-mine-varer');
let mvApen = null;      // id-en til varen som er åpnet (skjemaet vises)
let mvAngre = null;     // alt slik det var før siste sletting
let mvTidtaker = null;

function visMineVarerSide() {
  mvApen = null;
  mvSide.innerHTML = `
    <a href="#annet" class="tilbake-lenke">${TILBAKE_PIL}Annet</a>
    <h1>Mine varer</h1>
    <p class="dempet">Varer du har lagt inn selv. Trykk på en vare for å endre tallene eller slette den.</p>
    <div class="naering-sok">
      <input id="mv-sok" type="search" placeholder="Søk i Mine varer" aria-label="Søk i Mine varer" autocomplete="off" enterkeyhint="search">
    </div>
    <div id="mv-melding" class="angre" role="status" hidden></div>
    <div id="mv-sporsmal" class="mv-sporsmal glass" hidden></div>
    <ul id="mv-liste" class="naering-treff mv-liste"></ul>`;
  tegnMineVarer();
}

// Teksten under «Mine varer» på Annet-siden
function visMineVarerAntall() {
  const n = hentMineVarer().length;
  document.getElementById('mine-varer-antall').textContent = n
    ? n + (n === 1 ? ' vare' : ' varer') + ' du har lagt inn selv'
    : 'Varer du legger inn selv havner her';
}

function mvUnderTekst(v) {
  const deler = [rundAv(v.kcal) + ' kcal/100 g']; // naering.js
  if (v.kilde && v.kilde !== 'Egen') deler.push(v.kilde);
  if (v.strekkode) deler.push('Strekkode ' + v.strekkode);
  return deler.join(' · ');
}

function tegnMineVarer() {
  const liste = document.getElementById('mv-liste');
  if (!liste) return;
  const sok = normaliser(document.getElementById('mv-sok').value.trim()); // kjokken.js
  const alle = hentMineVarer();
  const varer = alle.filter(function (v) {
    return !sok || normaliser(v.navn).includes(sok) || (v.strekkode || '').includes(sok);
  }).sort(function (a, b) { return a.navn.localeCompare(b.navn, 'nb'); });

  if (!alle.length) {
    liste.innerHTML = '<li class="dempet">Ingen varer ennå. Legg inn en vare fra matloggen («+ Strekkode» eller «+ Skriv inn selv»), eller lim inn en vare under Annet.</li>';
    return;
  }
  if (!varer.length) {
    liste.innerHTML = '<li class="dempet">Ingen treff. Prøv et kortere ord.</li>';
    return;
  }
  liste.innerHTML = varer.map(function (v) {
    const apen = v.id === mvApen;
    return `<li class="mv-vare${apen ? ' apen' : ''}">
        <button type="button" class="naering-treff-knapp" data-mv="apne" data-id="${trygg(v.id)}" aria-expanded="${apen}">
          <span>${trygg(v.navn)}</span><span class="dempet">${trygg(mvUnderTekst(v))}</span>
        </button>
        ${apen ? '<form class="logg-skjema mv-skjema" novalidate></form>' : ''}
      </li>`;
  }).join('');

  // Skjemaet for den åpne varen
  const skjema = liste.querySelector('.mv-skjema');
  const vare = mvApen && alle.find(function (v) { return v.id === mvApen; });
  if (skjema && vare) {
    startStrekkode(skjema, { // openfoodfacts.js
      vare: JSON.parse(JSON.stringify(vare)), // en kopi: endringene lagres først når du trykker Lagre
      utenKode: true,
      tittel: 'Endre ' + vare.navn,
      lagreTekst: 'Lagre endringene',
      bunnHtml: `<button type="button" class="knapp fare mv-slett" data-mv="slett" data-id="${trygg(vare.id)}">Slett varen</button>`,
      ferdig: function (m) {
        mvApen = null;
        tegnMineVarer();
        visMvMelding('Lagret ' + kortNavn(m.navn) + '.'); // matlogg.js
        etterEndretVare(vare, m); // spør om loggføringene skal regnes om
      },
      avbrutt: function () {
        mvApen = null;
        tegnMineVarer();
      }
    });
  }
}

function visMvMelding(tekst, medAngre) {
  const m = document.getElementById('mv-melding');
  if (!m) return;
  m.innerHTML = `<span>${trygg(tekst)}</span>` + (medAngre ? '<button type="button" class="angre-knapp" data-mv="angre">Angre</button>' : '');
  m.hidden = false;
  clearTimeout(mvTidtaker);
  mvTidtaker = setTimeout(function () { m.hidden = true; }, medAngre ? 8000 : 4000);
}

// ----------------------------------------------------------
// REGNE OM LOGGFØRINGER (valgfritt, etter «Lagre endringene»)
// Loggføringer lagrer tallene sine, så de endres ikke av seg selv.
// Har du rettet tallene på en vare, spør appen om føringene av den
// varen skal regnes om. Bare når du svarer ja, og med «Angre».
// Føringer der enheten ikke lenger finnes (f.eks. «1 beger» når du
// har fjernet begeret), hoppes over.
// ----------------------------------------------------------
const MV_TALL = NAERINGSTALL.concat(FETTYPER); // matlogg.js og naering.js

function tallErEndret(a, b) {
  return MV_TALL.some(function (t) { return (a[t] === undefined ? null : a[t]) !== (b[t] === undefined ? null : b[t]); }) ||
    JSON.stringify(a.porsjoner || {}) !== JSON.stringify(b.porsjoner || {});
}

// Føringene av varen som kan regnes om (ikke retter med ingredienser)
function foringerAvVare(logg, vare) {
  return logg.filter(function (l) {
    return l.matvareId === vare.id && !l.ingredienser && gramForMatvare(vare, l.mengde, l.enhet) !== null; // matlogg.js
  });
}

function etterEndretVare(gammel, ny) {
  const boks = document.getElementById('mv-sporsmal');
  if (!boks) return;
  boks.hidden = true;
  if (!tallErEndret(gammel, ny)) return;
  const n = foringerAvVare(hentMatlogg(), ny).length;
  if (!n) return;
  boks.dataset.id = ny.id;
  boks.innerHTML = `
    <p>Oppdatere ${n} tidligere ${n === 1 ? 'loggføring' : 'loggføringer'} av ${trygg(kortNavn(ny.navn))} med de nye tallene?</p>
    <div class="mv-sporsmal-knapper">
      <button type="button" class="knapp sekundaer" data-mv="ikke-regn-om">Nei</button>
      <button type="button" class="knapp" data-mv="regn-om">Oppdater</button>
    </div>`;
  boks.hidden = false;
  boks.scrollIntoView({ block: 'center', behavior: 'smooth' });
}

function regnOmForinger(id) {
  const boks = document.getElementById('mv-sporsmal');
  boks.hidden = true;
  const vare = matvareMedId(id) || hentMineVarer().find(function (v) { return v.id === id; }); // naering.js
  if (!vare) return;
  const logg = hentMatlogg();
  const foringer = foringerAvVare(logg, vare);
  if (!foringer.length) return;
  mvAngre = { logg: localStorage.getItem(MATLOGG_NOKKEL), antall: foringer.length };
  foringer.forEach(function (l) {
    const n = rundTilLogg(gangerNaering(vare, gramForMatvare(vare, l.mengde, l.enhet) / 100)); // naering.js
    // Gamle tall ut (også fettypene, så ukjent blir ukjent), nye inn
    MV_TALL.forEach(function (t) { delete l[t]; });
    delete l.fettyperEtterfylt;
    Object.assign(l, n);
  });
  lagreMatlogg(logg); // matlogg.js
  visMvMelding('Oppdaterte ' + foringer.length + (foringer.length === 1 ? ' loggføring.' : ' loggføringer.'), true);
}

// ----------------------------------------------------------
// SLETTE
// ----------------------------------------------------------

// Næringen per 100 g til en vare (de tallene ingrediensene trenger)
function per100For(v) {
  return rundNaering(gangerNaering(v, 1)); // maltid.js og naering.js
}

// Ingredienser som bruker varen, får tallene skrevet inn i stedet.
// Gir hvor mange som ble endret.
function losneIngredienser(ingredienser, vare) {
  let n = 0;
  (ingredienser || []).forEach(function (i) {
    if (i.matvareId !== vare.id) return;
    i.matvareId = null;
    i.per100 = per100For(vare);
    n++;
  });
  return n;
}

function slettMinVare(id) {
  const alle = hentMineVarer();
  const vare = alle.find(function (v) { return v.id === id; });
  if (!vare) return;
  avsluttStrekkode(); // openfoodfacts.js

  const logg = hentMatlogg();
  const rester = hentRester();
  const retter = hentRetter();
  const utkast = hentUtkast();
  const koblinger = hentVarekoblinger();
  const valg = hentNaeringValg();
  mvAngre = {
    vare: vare,
    raa: {
      [MINE_VARER_NOKKEL]: localStorage.getItem(MINE_VARER_NOKKEL),
      matlogg: localStorage.getItem(MATLOGG_NOKKEL),
      rester: JSON.stringify(rester), retter: JSON.stringify(retter), utkast: JSON.stringify(utkast),
      koblinger: JSON.stringify(koblinger), valg: JSON.stringify(valg)
    }
  };

  // Loggføringer, rester, retter og utkast beholder tallene
  let endretLogg = 0;
  logg.forEach(function (l) { endretLogg += losneIngredienser(l.ingredienser, vare); });
  if (endretLogg) lagreMatlogg(logg); // matlogg.js
  let endretRester = 0;
  rester.forEach(function (r) { endretRester += losneIngredienser(r.ingredienser, vare); });
  if (endretRester) lagreRester(rester); // maltid.js
  let endretRetter = 0;
  retter.forEach(function (r) { endretRetter += losneIngredienser(r.ingredienser, vare); });
  if (endretRetter) lagreRetter(retter); // maltid.js
  let endretUtkast = 0;
  utkast.forEach(function (u) { endretUtkast += losneIngredienser(u.ingredienser, vare); });
  if (endretUtkast) lagreUtkast(utkast); // rett.js

  // Koblingen til kjøkkenet og valget i næringsutregningen
  if (koblinger[id]) kobleVare(id, ''); // kjokken.js
  let endretValg = false;
  Object.keys(valg.koblinger).forEach(function (k) {
    if (valg.koblinger[k] === id) { delete valg.koblinger[k]; endretValg = true; }
  });
  if (endretValg) lagreNaeringValg(valg); // naering.js

  fjernMinVare(id); // openfoodfacts.js
  mvApen = null;
  tegnMineVarer();
  visMineVarerAntall();
  visMvMelding('Slettet ' + kortNavn(vare.navn) + '.', true);
}

function angreSlettVare() {
  const a = mvAngre;
  if (!a) return;
  mvAngre = null;
  if (a.logg !== undefined) {
    // Angre omregningen av loggføringene
    if (a.logg !== null) localStorage.setItem(MATLOGG_NOKKEL, a.logg);
    localStorage.setItem('matloggUlagret', 'ja');
    visMvMelding('Loggføringene har de gamle tallene igjen.');
    return;
  }
  avsluttStrekkode();
  localStorage.setItem(MINE_VARER_NOKKEL, a.raa[MINE_VARER_NOKKEL] || '[]');
  if (a.raa.matlogg !== null) localStorage.setItem(MATLOGG_NOKKEL, a.raa.matlogg);
  lagreRester(JSON.parse(a.raa.rester));
  lagreRetter(JSON.parse(a.raa.retter));
  lagreUtkast(JSON.parse(a.raa.utkast));
  lagreVarekoblinger(JSON.parse(a.raa.koblinger));
  lagreNaeringValg(JSON.parse(a.raa.valg));
  glemSlettetVare(a.vare.id); // openfoodfacts.js
  lagreMinVare(hentMineVarer().find(function (v) { return v.id === a.vare.id; }) || a.vare); // søket finner den igjen
  tegnMineVarer();
  visMineVarerAntall();
  visMvMelding('Hentet tilbake ' + kortNavn(a.vare.navn) + '.');
}

// ----------------------------------------------------------
// KNAPPENE
// ----------------------------------------------------------
mvSide.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-mv]');
  if (!knapp) return;
  const h = knapp.dataset.mv;
  if (h === 'apne') {
    const id = knapp.dataset.id;
    document.getElementById('mv-sporsmal').hidden = true;
    if (strekkodeOkt) avsluttStrekkode();
    mvApen = mvApen === id ? null : id;
    tegnMineVarer();
    const ny = mvSide.querySelector('.mv-vare.apen');
    if (ny) ny.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }
  if (h === 'slett') slettMinVare(knapp.dataset.id);
  if (h === 'angre') angreSlettVare();
  if (h === 'regn-om') regnOmForinger(document.getElementById('mv-sporsmal').dataset.id);
  if (h === 'ikke-regn-om') document.getElementById('mv-sporsmal').hidden = true;
});

mvSide.addEventListener('input', function (event) {
  if (event.target.id !== 'mv-sok') return;
  if (strekkodeOkt && mvApen) avsluttStrekkode();
  mvApen = null;
  tegnMineVarer();
});
