// ==========================================================
// annet.js – siden «Annet»
// ==========================================================
// Her ligger alt som har med iCloud-fila, innliming og
// utseende (lys/mørk) å gjøre. Fila bruker funksjoner fra
// oppskrifter.js (tolkJson, validerOppskrifter, synkroniser,
// søppelbøtta), kjokken.js (hentKjokken, validerKjokken, reglene),
// hva-har-jeg.js (brukNyttKjokken), soppelbotte.js
// (visSoppelAntall) og app.js (tilstand, brukNyListe, trygg).

'use strict';

const annetEl = {
  antallInfo: document.getElementById('antall-info'),
  ulagretVarsel: document.getElementById('ulagret-varsel'),
  melding: document.getElementById('annet-melding'),
  filvelger: document.getElementById('filvelger'),
  knappImporter: document.getElementById('knapp-importer'),
  knappLimInnFil: document.getElementById('knapp-lim-inn-fil'),
  knappLimInn: document.getElementById('knapp-lim-inn'),
  knappBackup: document.getElementById('knapp-backup'),
  temaValg: document.getElementById('tema-valg'),
  menyAnnet: document.querySelector('.meny a[data-side="annet"]'),

  dialogLimInn: document.getElementById('dialog-lim-inn'),
  limInnTekst: document.getElementById('lim-inn-tekst'),
  limInnFeil: document.getElementById('lim-inn-feil'),
  knappFortsett: document.getElementById('knapp-lim-inn-fortsett'),

  dialogForhandsvis: document.getElementById('dialog-forhandsvis'),
  forhandsvisTittel: document.getElementById('forhandsvis-tittel'),
  forhandsvisInnhold: document.getElementById('forhandsvis-innhold'),
  knappLeggTil: document.getElementById('knapp-legg-til')
};

// Det som vises i forhåndsvisningen og venter på at du trykker på knappen.
let ventende = null;

// Navnet på fila i iCloud
const FILNAVN = 'oppskrifter.json';

// ----------------------------------------------------------
// SIDEN
// ----------------------------------------------------------

// Oppdaterer tekstene på siden. Kalles hver gang siden vises.
function visAnnet() {
  const antall = tilstand.oppskrifter.length;
  const varer = hentKjokken().length;
  if (tilstand.erEksempler) {
    annetEl.antallInfo.textContent = 'Du ser ' + antall + ' eksempeloppskrifter. De forsvinner når du legger til dine egne. Kjøkkenet har ' + varer + ' varer.';
  } else {
    annetEl.antallInfo.textContent = 'Du har ' + antall + (antall === 1 ? ' oppskrift' : ' oppskrifter') + ' og ' + varer + ' varer i kjøkkenet.';
  }
  visUlagret();
  visTemaValg();
  visSoppelAntall(); // soppelbotte.js
  visMineVarerAntall(); // mine-varer.js
}

// Viser en melding under iCloud-knappene. type kan være 'ok' eller 'feil'.
function visMelding(tekst, type) {
  annetEl.melding.textContent = tekst;
  annetEl.melding.classList.toggle('feil', type === 'feil');
  annetEl.melding.hidden = false;
}

// ----------------------------------------------------------
// ULAGREDE ENDRINGER
// Appen husker i localStorage om noe er endret siden sist du
// lagret i iCloud. Da får «Annet» i menyen en prikk, og siden
// viser en påminnelse.
// ----------------------------------------------------------
function merkUlagret() {
  localStorage.setItem('ulagret', 'ja');
  visUlagret();
}

function merkLagret() {
  localStorage.removeItem('ulagret');
  visUlagret();
}

function visUlagret() {
  const ulagret = localStorage.getItem('ulagret') === 'ja';
  annetEl.ulagretVarsel.hidden = !ulagret;
  annetEl.menyAnnet.classList.toggle('har-varsel', ulagret);
}

// ----------------------------------------------------------
// LAGRE I iCLOUD
// Lager innholdet i oppskrifter.json med alt du har, kopierer det
// til utklippstavla og åpner snarveien «Lagre oppskrifter»
// (snarveier.js). Ingen delingsmeny.
// visTekst er en funksjon som viser resultatet der du trykket.
// ----------------------------------------------------------
async function lagreIIcloud(visTekst) {
  const innhold = {
    app: 'oppskriftsbok',
    versjon: 9,
    lagret: new Date().toISOString(),
    // Eksempeloppskriftene er ikke dine, så de lagres ikke
    oppskrifter: tilstand.erEksempler ? [] : tilstand.oppskrifter,
    kjokken: hentKjokken(),
    soppelbotte: hentSoppel(),
    regler: hentMineRegler(),
    bilder: bilderTilFila(),
    oda: { liste: hentOda(), lenke: hentOdaLenke() }, // oda.js
    naering: hentNaeringValg(), // naering.js: matvarer og vekter du har rettet
    mineVarer: hentMineVarer(), // openfoodfacts.js: varer du har lagt inn selv (fra versjon 6)
    // Fra versjon 9: varer du har slettet, så de ikke kommer tilbake (openfoodfacts.js)
    slettedeVarer: hentSlettedeVarer(),
    // maltid.js (fra versjon 7): rester, retter du har lagret og kjelene dine
    rester: hentRester(),
    mineRetter: hentRetter(),
    kjeler: hentKjeler(),
    // Fra versjon 8: varianter (kjokken.js)
    varekoblinger: hentVarekoblinger(),
    // Fra versjon 8: utkast i matloggen (rett.js)
    utkast: hentUtkast(),
    // Fra versjon 8: erstatninger du har valgt per oppskrift (kjokken.js)
    erstatninger: hentErstatninger()
  };
  // null, 2 gir pent innrykk, så fila er lett å lese
  try {
    await lagreViaSnarvei(JSON.stringify(innhold, null, 2), 'Lagre oppskrifter');
    merkLagret();
    visTekst('Kopiert. Snarveien «Lagre oppskrifter» lagrer nå ' + FILNAVN + ' i iCloud.');
  } catch (feil) {
    visTekst('Fikk ikke kopiert til utklippstavla: ' + feil.message);
  }
}

// Alle bildene som hører til oppskriftene (også i søppelbøtta),
// som { id: bildedata }. Eksempeloppskriftene har ingen bilder.
function bilderTilFila() {
  const bilder = {};
  const alle = (tilstand.erEksempler ? [] : tilstand.oppskrifter)
    .concat(hentSoppel().map(function (s) { return s.oppskrift; }));
  alle.forEach(function (o) {
    const bilde = bildeFor(o); // bilder.js
    if (bilde) bilder[o.id] = bilde.data;
  });
  return bilder;
}

annetEl.knappBackup.addEventListener('click', function () {
  lagreIIcloud(function (tekst) { visMelding(tekst, 'ok'); });
});

// ----------------------------------------------------------
// FELLES: fra tekst til forhåndsvisning
// Brukes av «Hent fra iCloud», innliming og #ny=.
// Svaret er en feilmelding (tekst), eller null hvis alt gikk bra.
// ----------------------------------------------------------
function behandleTekst(tekst, fraFil) {
  const tolket = tolkJson(tekst);
  if (tolket.feil) return tolket.feil;
  const data = tolket.data;

  // Bare kjøkkenet (en gammel kjokken.json)? Da endres bare kjøkkenet,
  // og oppskriftene dine blir ikke rørt.
  if (data && !Array.isArray(data) && Array.isArray(data.kjokken) && !Array.isArray(data.oppskrifter)) {
    const kjokken = validerKjokken(data.kjokken);
    ventende = { kunKjokken: kjokken };
    annetEl.forhandsvisTittel.textContent = 'Hente kjøkkenet?';
    annetEl.knappLeggTil.textContent = 'Hent';
    annetEl.forhandsvisInnhold.innerHTML = '<p>Kjøkkenet: ' + kjokken.length + ' varer. De erstatter de ' +
      hentKjokken().length + ' varene du har nå. Oppskriftene endres ikke.</p>';
    annetEl.dialogForhandsvis.showModal();
    annetEl.forhandsvisTittel.focus(); // tittelen, ikke «Avbryt»
    return null;
  }

  // Er dette hele fila fra iCloud (med kjøkken)?
  const erHeleFila = data && !Array.isArray(data) && Array.isArray(data.kjokken);

  // Fila kan ha null oppskrifter (bare kjøkken). Da hopper vi over sjekken.
  let resultat = { oppskrifter: [], feil: [], advarsler: [] };
  const tomListe = erHeleFila && Array.isArray(data.oppskrifter) && data.oppskrifter.length === 0;
  if (!tomListe) {
    resultat = validerOppskrifter(data);
  }

  if (resultat.oppskrifter.length === 0 && !erHeleFila) {
    return 'Fant ingen oppskrifter som kunne legges til.\n' + resultat.feil.join('\n');
  }

  // En oppskrift du limer inn er den nyeste versjonen, så den skal vinne
  // over en eldre versjon du har (eller har i søppelbøtta).
  if (!erHeleFila) {
    // Har du et bilde til oppskriften fra før, beholder den bildet.
    const lokale = tilstand.oppskrifter.concat(hentSoppel().map(function (s) { return s.oppskrift; }));
    resultat.oppskrifter.forEach(function (o) {
      o.endret = naa();
      const gammel = lokale.find(function (l) { return l.id === o.id && l.bilde; });
      if (gammel) o.bilde = gammel.bilde;
      else delete o.bilde;
    });
  }

  const fra = {
    oppskrifter: resultat.oppskrifter,
    kjokken: erHeleFila ? validerKjokken(data.kjokken) : null,
    soppel: erHeleFila ? validerSoppel(data.soppelbotte) : [],
    // Eldre filer (versjon 1) har ikke regler. Da beholder vi dine.
    regler: erHeleFila && data.regler ? ryddRegler(data.regler) : null,
    // Bildene (fra versjon 3): bare det som faktisk ser ut som bilder
    bilder: erHeleFila && data.bilder && typeof data.bilder === 'object' ? data.bilder : {},
    // Oda-lista og lenken (fra versjon 4)
    oda: erHeleFila && data.oda && typeof data.oda === 'object'
      ? { liste: validerOda(data.oda.liste), lenke: typeof data.oda.lenke === 'string' && /^https:\/\//.test(data.oda.lenke) ? data.oda.lenke : '' }
      : null,
    // Rettingene dine for næringsinnhold (fra versjon 5)
    naering: erHeleFila && data.naering && typeof data.naering === 'object'
      ? validerNaeringValg(data.naering)
      : null,
    // Mine varer (fra versjon 6)
    mineVarer: erHeleFila && Array.isArray(data.mineVarer) ? validerMineVarer(data.mineVarer) : null,
    // Slettede varer (fra versjon 9)
    slettedeVarer: erHeleFila ? validerSlettedeVarer(data.slettedeVarer) : {},
    // Rester, mine retter og kjeler (fra versjon 7, maltid.js)
    rester: erHeleFila && Array.isArray(data.rester) ? validerRester(data.rester) : null,
    mineRetter: erHeleFila && Array.isArray(data.mineRetter) ? validerRetter(data.mineRetter) : null,
    kjeler: erHeleFila && Array.isArray(data.kjeler) ? validerKjeler(data.kjeler) : null,
    // Varianter (fra versjon 8, kjokken.js)
    varekoblinger: erHeleFila && data.varekoblinger && typeof data.varekoblinger === 'object' ? validerVarekoblinger(data.varekoblinger) : null,
    utkast: erHeleFila && Array.isArray(data.utkast) ? validerUtkast(data.utkast) : null,
    erstatninger: erHeleFila && data.erstatninger && typeof data.erstatninger === 'object' ? validerErstatninger(data.erstatninger) : null
  };

  // Oppskrifter med feil hoppes over. Vi viser hvorfor sammen med advarslene.
  const merknader = resultat.feil.map(function (f) { return 'Hoppet over – ' + f; }).concat(resultat.advarsler);
  visForhandsvisning(fra, merknader, fraFil);
  return null;
}

// Rydder søppelbøtta fra fila: hver oppskrift sjekkes, og datoen må være gyldig.
function validerSoppel(liste) {
  const ryddet = [];
  (Array.isArray(liste) ? liste : []).forEach(function (s) {
    if (!s || typeof s.slettet !== 'string' || isNaN(Date.parse(s.slettet))) return;
    const svar = validerEn(s.oppskrift);
    if (svar.feil.length === 0) ryddet.push({ oppskrift: svar.oppskrift, slettet: s.slettet });
  });
  return ryddSoppel(ryddet);
}

// Er det du har her helt likt det som er i fila? Da trenger du ikke
// lagre i iCloud igjen, og prikken i menyen kan forsvinne.
// Vi sammenligner hver oppskrift (id + tidspunkt) i resultatet med fila.
function fileneErLike(svar, fra) {
  const iFila = new Map();
  fra.oppskrifter.forEach(function (o) { iFila.set(o.id, 'aktiv ' + sistEndret(o)); });
  fra.soppel.forEach(function (s) { iFila.set(s.oppskrift.id, 'soppel ' + s.slettet); });

  const antall = svar.aktive.length + svar.soppel.length;
  return antall === iFila.size &&
    svar.aktive.every(function (o) { return iFila.get(o.id) === 'aktiv ' + sistEndret(o); }) &&
    svar.soppel.every(function (s) { return iFila.get(s.oppskrift.id) === 'soppel ' + s.slettet; });
}

// Viser hva som vil skje, og venter på at du trykker på knappen.
// fra = { oppskrifter, kjokken, soppel, regler } fra fila eller innlimingen.
function visForhandsvisning(fra, merknader, fraFil) {
  // Synkroniserer allerede nå, så vi kan vise nøyaktig hva som endres.
  // Eksempeloppskriftene teller ikke.
  const lokale = tilstand.erEksempler ? [] : tilstand.oppskrifter;
  const svar = synkroniser(lokale, hentSoppel(), fra.oppskrifter, fra.soppel);
  ventende = { fra: fra, svar: svar, fraFil: fraFil };

  const erHeleFila = fra.kjokken !== null;
  const oppskrifter = fra.oppskrifter;
  let html = '';

  if (erHeleFila) {
    annetEl.forhandsvisTittel.textContent = 'Hente fra iCloud?';
    annetEl.knappLeggTil.textContent = 'Hent';

    const deler = [];
    if (svar.nye) deler.push(svar.nye + ' nye');
    if (svar.oppdatert) deler.push(svar.oppdatert + ' oppdatert');
    if (svar.gjenopprettet) deler.push(svar.gjenopprettet + ' lagt tilbake fra søppelbøtta');
    if (svar.slettet) deler.push(svar.slettet + ' flyttet til søppelbøtta');
    html += deler.length
      ? `<p>Oppskrifter: ${trygg(deler.join(', '))}.</p>`
      : '<p>Oppskriftene er like som her. Ingen endringer.</p>';
    html += `<p>Kjøkkenet: ${fra.kjokken.length} varer. De erstatter de ${hentKjokken().length} varene du har nå.</p>`;
    const antallBilder = Object.values(fra.bilder).filter(erBildeData).length;
    if (antallBilder) html += `<p>Bilder: ${antallBilder}.</p>`;
    if (fra.oda) html += `<p>Oda-lista: ${fra.oda.liste.length} varer. De erstatter de ${hentOda().length} du har nå.</p>`;
    if (fra.naering) {
      const antall = Object.keys(fra.naering.koblinger).length + Object.keys(fra.naering.vekter).length;
      if (antall) html += `<p>Næringsinnhold: ${antall} ${antall === 1 ? 'retting' : 'rettinger'} av matvarer og vekter.</p>`;
    }
    if (fra.mineVarer && fra.mineVarer.length) {
      html += `<p>Mine varer: ${fra.mineVarer.length}. Nye legges til. Finnes varen begge steder, vinner den som er endret sist. Varer du har slettet, kommer ikke tilbake.</p>`;
    }
    const maltidDeler = [];
    if (fra.rester && fra.rester.length) maltidDeler.push(fra.rester.length + (fra.rester.length === 1 ? ' rest' : ' rester'));
    if (fra.mineRetter && fra.mineRetter.length) maltidDeler.push(fra.mineRetter.length + (fra.mineRetter.length === 1 ? ' rett' : ' retter'));
    if (fra.kjeler && fra.kjeler.length) maltidDeler.push(fra.kjeler.length + (fra.kjeler.length === 1 ? ' kjele' : ' kjeler'));
    if (fra.utkast && fra.utkast.length) maltidDeler.push(fra.utkast.length + ' utkast');
    if (fra.varekoblinger && Object.keys(fra.varekoblinger).length) {
      const n = Object.keys(fra.varekoblinger).length;
      html += `<p>Varianter: ${n} ${n === 1 ? 'vare koblet' : 'varer koblet'} til kjøkkenet. Nye legges til, dine beholdes.</p>`;
    }
    if (fra.erstatninger && Object.keys(fra.erstatninger).length) {
      const n = Object.keys(fra.erstatninger).length;
      html += `<p>Erstatninger: valgt i ${n} ${n === 1 ? 'oppskrift' : 'oppskrifter'}. Nye legges til, dine beholdes.</p>`;
    }
    if (maltidDeler.length) {
      html += `<p>Matloggen: ${maltidDeler.join(', ')}. Nye legges til, de du har her beholdes.</p>`;
    }
    if (fra.regler) {
      html += `<p>Ingrediensgrupper: ${fra.regler.grupper.length} grupper og ${fra.regler.basisvarer.length} basisvarer. De erstatter dine.</p>`;
    }
    html += '<p class="dempet liten">Har samme oppskrift blitt endret både her og i fila, vinner den som ble endret sist.</p>';
  } else if (oppskrifter.length === 1) {
    const o = oppskrifter[0];
    annetEl.forhandsvisTittel.textContent = 'Legge til oppskriften?';
    annetEl.knappLeggTil.textContent = 'Legg til';
    const info = [];
    if (o.tid_min) info.push(o.tid_min + ' min');
    info.push(porsjonTekst(o, o.porsjoner));
    info.push(o.ingredienser.length + ' ingredienser');
    info.push(o.steg.length + ' steg');
    if (o.tips.length) info.push(o.tips.length + ' tips');
    let merke = '';
    if (svar.oppdatert) merke = '<span class="merke">Finnes fra før og blir erstattet</span>';
    if (svar.gjenopprettet) merke = '<span class="merke">Lå i søppelbøtta og blir lagt tilbake</span>';
    html += `
      <div class="forhandsvis-kort">
        <strong>${trygg(o.tittel)}</strong>
        <span class="dempet">${trygg(info.join(' · '))}</span>
        ${o.kilde ? `<span class="dempet">Kilde: ${trygg(o.kilde)}</span>` : ''}
        ${merke}
      </div>`;
  } else {
    annetEl.forhandsvisTittel.textContent = 'Legge til ' + oppskrifter.length + ' oppskrifter?';
    annetEl.knappLeggTil.textContent = 'Legg til';
    let oppsummering = svar.nye + ' nye';
    const finnes = svar.oppdatert + svar.gjenopprettet;
    if (finnes) oppsummering += ' og ' + finnes + ' som finnes fra før og blir oppdatert';
    html += `<p>${trygg(oppsummering)}.</p>`;
  }

  // Titlene (maks 8, så vinduet ikke blir altfor langt)
  if (oppskrifter.length > 1) {
    const viste = oppskrifter.slice(0, 8).map(function (o) { return '<li>' + trygg(o.tittel) + '</li>'; }).join('');
    const resten = oppskrifter.length > 8 ? '<li class="dempet">… og ' + (oppskrifter.length - 8) + ' til</li>' : '';
    html += `<ul class="tittelliste">${viste}${resten}</ul>`;
  }

  if (tilstand.erEksempler && oppskrifter.length > 0) {
    html += '<p class="dempet liten">Eksempeloppskriftene fjernes når du legger til dine egne.</p>';
  }

  if (merknader.length > 0) {
    html += `
      <details class="merknader">
        <summary>Merknader (${merknader.length})</summary>
        <ul>${merknader.map(function (m) { return '<li>' + trygg(m) + '</li>'; }).join('')}</ul>
      </details>`;
  }

  annetEl.forhandsvisInnhold.innerHTML = html;
  annetEl.dialogForhandsvis.showModal(); // åpner vinduet
  annetEl.forhandsvisTittel.focus(); // tittelen, ikke «Avbryt»
}

// Lagrer bildene fra fila for oppskriftene som vant synkroniseringen.
// Har oppskriften allerede riktig bilde (samme stempel), hoppes den over.
// Sier oppskriften at den har et bilde som verken finnes her eller i
// fila, fjernes merket, så appen ikke leter etter et bilde som mangler.
async function hentBilderFraFila(svar, bilder) {
  const alle = svar.aktive.concat(svar.soppel.map(function (s) { return s.oppskrift; }));
  for (const o of alle) {
    if (!o.bilde || bildeFor(o)) continue;
    if (erBildeData(bilder[o.id])) {
      try {
        await lagreBilde(o.id, bilder[o.id], o.bilde);
        continue;
      } catch (feil) {
        console.warn('Klarte ikke å lagre bildet til', o.id, feil);
      }
    }
    delete o.bilde;
  }
}

// «Legg til» / «Hent» i forhåndsvisningen
annetEl.knappLeggTil.addEventListener('click', async function () {
  if (!ventende) return;
  if (ventende.kunKjokken) {
    brukNyttKjokken(ventende.kunKjokken, true); // hva-har-jeg.js
    ventende = null;
    annetEl.dialogForhandsvis.close();
    visMelding('Ferdig: kjøkkenet er hentet.', 'ok');
    visAnnet();
    return;
  }
  const { fra, svar, fraFil } = ventende; // henter ut feltene fra objektet
  ventende = null; // hindrer at to trykk legger til to ganger
  const erHeleFila = fra.kjokken !== null;

  // Bildene lagres først, så de vises når lista tegnes
  annetEl.knappLeggTil.disabled = true;
  await hentBilderFraFila(svar, fra.bilder);
  annetEl.knappLeggTil.disabled = false;

  // Er alt her nå akkurat som i fila? Da er iCloud à jour.
  // (Eldre filer uten ingrediensgrupper er ikke à jour.)
  const likFila = fraFil && erHeleFila && fra.regler !== null && fileneErLike(svar, fra);

  // Ser du eksemplene, og fila har ingen oppskrifter? Da beholder vi eksemplene.
  if (!(tilstand.erEksempler && svar.aktive.length === 0)) {
    brukNyListe(svar.aktive, true); // app.js: lagrer og tegner
  }
  lagreSoppel(svar.soppel);
  if (fra.regler) lagreMineRegler(fra.regler); // kjokken.js
  if (erHeleFila) brukNyttKjokken(fra.kjokken, true); // hva-har-jeg.js
  if (fra.oda) {
    lagreOda(fra.oda.liste); // oda.js
    if (fra.oda.lenke) localStorage.setItem(ODA_LENKE_NOKKEL, fra.oda.lenke);
  }
  if (fra.naering) {
    // Slås sammen med dine, så en retting du ikke har lagret ennå blir med
    localStorage.setItem(NAERING_NOKKEL, JSON.stringify(slaaSammenNaeringValg(hentNaeringValg(), fra.naering)));
    merkeHuske = new Map(); // naering.js: tallene kan ha endret seg
  }
  if (fra.mineVarer) slaaSammenMineVarer(fra.mineVarer, fra.slettedeVarer); // openfoodfacts.js
  if (fra.varekoblinger) slaaSammenVarekoblinger(fra.varekoblinger); // kjokken.js
  if (fra.erstatninger) slaaSammenErstatninger(fra.erstatninger); // kjokken.js
  slaaSammenMaltidData(fra); // maltid.js: rester, mine retter og kjeler
  if (fra.utkast) slaaSammenUtkast(fra.utkast); // rett.js
  ryddBilder(); // bilder.js: sletter bilder til oppskrifter som er borte

  // Prikken i menyen: borte hvis alt er likt fila, ellers på
  if (likFila) {
    merkLagret();
  } else if (svar.nye || svar.oppdatert || svar.gjenopprettet || svar.slettet || !erHeleFila) {
    merkUlagret();
  }

  const deler = [];
  if (svar.nye) deler.push(svar.nye + (svar.nye === 1 ? ' oppskrift' : ' oppskrifter') + ' lagt til');
  if (svar.oppdatert) deler.push(svar.oppdatert + ' oppdatert');
  if (svar.gjenopprettet) deler.push(svar.gjenopprettet + ' lagt tilbake');
  if (svar.slettet) deler.push(svar.slettet + ' flyttet til søppelbøtta');
  if (erHeleFila) deler.push('kjøkkenet hentet (' + fra.kjokken.length + ' varer)');
  if (fra.regler) deler.push('ingrediensgruppene hentet');

  annetEl.dialogForhandsvis.close();
  visMelding('Ferdig: ' + (deler.length ? deler.join(', ') : 'ingen endringer') + '.', 'ok');
  visAnnet();

  // Én oppskrift limt inn? Åpne den med en gang.
  if (!erHeleFila && fra.oppskrifter.length === 1) {
    gaaTil('#oppskrift/' + encodeURIComponent(fra.oppskrifter[0].id));
  }
  ventende = null;
});

// Alle knapper med data-lukk lukker vinduet de ligger i.
document.querySelectorAll('[data-lukk]').forEach(function (knapp) {
  knapp.addEventListener('click', function () {
    knapp.closest('dialog').close();
  });
});

// ----------------------------------------------------------
// HENT FRA iCLOUD (fil fra Filer)
// ----------------------------------------------------------
annetEl.knappImporter.addEventListener('click', function () {
  // Snarveien legger fila på utklippstavla (snarveier.js)
  hentMedSnarvei(FILNAVN);
  annetEl.knappLimInnFil.hidden = false;
  visMelding('Snarveien kopierer fila og sender deg tilbake hit. Trykk så «Lim inn fila fra iCloud».', 'ok');
});

// «Velg fila i Filer» i stedet for snarveien
document.getElementById('knapp-velg-fil').addEventListener('click', function () {
  annetEl.filvelger.value = ''; // så samme fil kan velges to ganger på rad
  annetEl.filvelger.click();    // åpner Filer
});

// «change» skjer når du har valgt en fil
annetEl.filvelger.addEventListener('change', async function () {
  const fil = annetEl.filvelger.files[0];
  if (!fil) return;
  const tekst = await fil.text(); // leser innholdet i fila som tekst
  const feil = behandleTekst(tekst, true);
  if (feil) visMelding('Kunne ikke lese «' + fil.name + '». ' + feil, 'feil');
});

// Fila fra snarveien «Hent oppskrifter» ligger på utklippstavlen
annetEl.knappLimInnFil.addEventListener('click', async function () {
  let tekst;
  try {
    tekst = await lesUtklipp(); // snarveier.js
  } catch (feil) {
    visMelding('Fikk ikke lest utklippstavlen. ' + feil.message, 'feil');
    return;
  }
  const feil = behandleTekst(tekst, true);
  if (feil) {
    visMelding('Fant ikke ' + FILNAVN + ' på utklippstavlen. Kjørte snarveien ferdig? ' + feil, 'feil');
    return;
  }
  annetEl.knappLimInnFil.hidden = true;
});

// ----------------------------------------------------------
// LIM INN OPPSKRIFT ELLER VARE (tekst fra skanneren eller Claude)
// ----------------------------------------------------------
annetEl.knappLimInn.addEventListener('click', function () {
  annetEl.limInnTekst.value = '';
  annetEl.limInnFeil.hidden = true;
  annetEl.dialogLimInn.showModal();
  annetEl.limInnTekst.focus();
});

// Versjon 18: dialogen ser selv om teksten er en vare eller en oppskrift.
// En vare har per_100g (samme form som skanneren sender med #vare=).
const INGEN_TREFF = 'Fant ingen oppskrift eller vare i teksten.';

// Finner JSON-en i teksten. Står det noe rundt den (f.eks. en setning
// fra Claude), prøver vi fra den første { til den siste }.
function tolkInnlimt(tekst) {
  const tolket = tolkJson(tekst); // oppskrifter.js
  if (!tolket.feil) return tolket;
  const t = String(tekst || '');
  const start = t.indexOf('{');
  const slutt = t.lastIndexOf('}');
  if (start >= 0 && slutt > start) {
    const igjen = tolkJson(t.slice(start, slutt + 1));
    if (!igjen.feil) return igjen;
  }
  return tolket;
}

function erVareJson(data) {
  return Boolean(data && !Array.isArray(data) && data.per_100g && typeof data.per_100g === 'object');
}

annetEl.knappFortsett.addEventListener('click', function () {
  const tekst = annetEl.limInnTekst.value;
  const tolket = tolkInnlimt(tekst);
  let feil;
  if (!tekst.trim()) {
    feil = 'Feltet er tomt. Lim inn oppskriften eller varen.';
  } else if (tolket.feil) {
    feil = INGEN_TREFF;
  } else if (erVareJson(tolket.data)) {
    const vare = skannerTilVare(tolket.data); // openfoodfacts.js
    if (vare) {
      annetEl.dialogLimInn.close();
      // Til matloggen med en gang (ikke vente på hashchange), så skjemaet blir stående
      history.replaceState(null, '', location.pathname + location.search + '#matlogg');
      visSideFraAdresse(); // app.js
      apneVareSkjema(vare, 'Fra teksten du limte inn. Sjekk tallene før du lagrer.'); // openfoodfacts.js
      setTimeout(function () {
        if (document.activeElement === loggEl.sok) loggEl.sok.blur();
        const navn = loggEl.skjema.querySelector('[name=navn]');
        (navn || loggEl.skjema).scrollIntoView({ block: 'center' });
      }, 50);
      return;
    }
    feil = INGEN_TREFF;
  } else {
    feil = behandleTekst(JSON.stringify(tolket.data), false);
    // «Fant ingen oppskrifter …» blir til den felles meldingen (med detaljene under)
    if (feil && feil.startsWith('Fant ingen oppskrifter')) feil = INGEN_TREFF + feil.slice(feil.indexOf('\n'));
  }
  if (feil) {
    // Vinduet blir stående, så du kan rette teksten
    annetEl.limInnFeil.textContent = feil;
    annetEl.limInnFeil.hidden = false;
  } else {
    annetEl.dialogLimInn.close();
  }
});

// ----------------------------------------------------------
// #ny= FRA SKANNEREN
// Kalles fra app.js. tekst er den URL-kodede oppskriften.
// ----------------------------------------------------------
function taImotNyOppskrift(kodetTekst) {
  let tekst;
  try {
    tekst = decodeURIComponent(kodetTekst);
  } catch (feil) {
    tekst = '';
  }
  const feil = behandleTekst(tekst, false);
  if (feil) {
    // Vis feilen på Annet-siden, så du ser hva som gikk galt
    gaaTil('#annet');
    visMelding('Oppskriften fra skanneren kunne ikke leses. ' + feil, 'feil');
  }
}

// ----------------------------------------------------------
// UTSEENDE: Automatisk / Lys / Mørk
// brukTema() ligger øverst i index.html.
// ----------------------------------------------------------
function visTemaValg() {
  const valg = localStorage.getItem('tema') || 'auto';
  annetEl.temaValg.querySelectorAll('button').forEach(function (knapp) {
    knapp.setAttribute('aria-pressed', knapp.dataset.tema === valg);
  });
}

annetEl.temaValg.addEventListener('click', function (event) {
  const knapp = event.target.closest('button');
  if (!knapp) return;
  if (knapp.dataset.tema === 'auto') {
    localStorage.removeItem('tema');
  } else {
    localStorage.setItem('tema', knapp.dataset.tema);
  }
  brukTema();
  visTemaValg();
});

// Bytter telefonen mellom lys og mørk (f.eks. automatisk om kvelden),
// følger appen etter når «Automatisk» er valgt.
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', brukTema);

// Vis prikken i menyen med en gang appen starter
visUlagret();
