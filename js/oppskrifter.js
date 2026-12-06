// ==========================================================
// oppskrifter.js – henting og behandling av oppskrifter
// ==========================================================
// Denne fila handler bare om DATA: hente oppskrifter, søke i dem
// og regne om mengder. Den tegner ingenting på skjermen. Det gjør
// app.js. Når ting er delt slik, er det lettere å finne fram.

'use strict';

// ----------------------------------------------------------
// FELLES HJELPERE (versjon 21)
// Små funksjoner som brukes i mange filer. De ligger her fordi
// oppskrifter.js lastes først.
// ----------------------------------------------------------

// «kjøttdeig» → «Kjøttdeig»
function storForbokstav(tekst) {
  tekst = String(tekst || '');
  return tekst.charAt(0).toUpperCase() + tekst.slice(1);
}

// Leser et tall fra tekst. «1,5» virker også. Tomt eller ugyldig gir null.
function lesTall(tekst) {
  const t = String(tekst ?? '').replace(',', '.').trim();
  if (t === '') return null;
  const tall = Number(t);
  return isFinite(tall) ? tall : null;
}

// 12.345 → 12.3 (tall, ikke tekst, så fila har tall)
function enDesimal(x) {
  return Math.round(x * 10) / 10;
}

// Leser noe som er lagret som JSON i localStorage.
// tom: det du får når ingenting er lagret, eller lagringen er ødelagt.
// rydd: valgfri funksjon som sjekker og rydder det som ble lest.
function lesLagret(nokkel, tom, rydd) {
  try {
    const lagret = localStorage.getItem(nokkel);
    const verdi = lagret ? JSON.parse(lagret) : tom;
    return rydd ? rydd(verdi) : verdi;
  } catch (feil) {
    return rydd ? rydd(tom) : tom; // ødelagt lagring: start tomt
  }
}

// Til lesLagret: bare en liste godtas
function somListe(x) {
  return Array.isArray(x) ? x : [];
}

// Taggene vi tillater, i den rekkefølgen filterknappene skal vises.
// «const» betyr at variabelen ikke kan få en ny verdi senere.
const TAGGER = ['Vegetar', 'Kylling', 'Fisk', 'Kjøtt', 'Pasta', 'Suppe', 'Under 30 min', 'Dessert', 'Bakst'];

// Navnet oppskriftene lagres under i localStorage (nettleserens lille
// lagringsplass for denne nettsiden). Fra fase 2 skriver import hit.
const LAGRINGSNOKKEL = 'oppskrifter';

// Henter oppskriftene. Finnes det lagrede oppskrifter, brukes de.
// Hvis ikke, hentes eksempeldataene fra data-mappa.
// «async» betyr at funksjonen kan vente på noe (her: fila fra nettet)
// uten at resten av appen fryser.
// Svaret er et objekt: { oppskrifter: [...], erEksempler: true/false }.
async function hentOppskrifter() {
  let liste = [];
  let erEksempler = false;

  const lagret = localStorage.getItem(LAGRINGSNOKKEL);
  if (lagret) {
    // try/catch: hvis teksten ikke er gyldig JSON, krasjer ikke appen.
    // Vi skriver en advarsel og faller tilbake på eksempeldataene.
    try {
      liste = JSON.parse(lagret);
    } catch (feil) {
      console.warn('Klarte ikke å lese lagrede oppskrifter:', feil);
    }
  }

  if (!Array.isArray(liste) || liste.length === 0) {
    const svar = await fetch('data/eksempel-oppskrifter.json');
    liste = await svar.json();
    erEksempler = true;
  }

  // Sørger for at alle oppskrifter har en id, og at lister og tall
  // finnes, så resten av koden slipper å sjekke det hver gang.
  const oppskrifter = liste.map(function (oppskrift) {
    return {
      ...oppskrift, // «...» kopierer alle feltene fra originalen
      id: oppskrift.id || lagId(oppskrift.tittel),
      porsjoner: oppskrift.porsjoner || 1,
      ingredienser: oppskrift.ingredienser || [],
      steg: oppskrift.steg || [],
      tips: oppskrift.tips || [],
      tagger: oppskrift.tagger || []
    };
  });

  return { oppskrifter: oppskrifter, erEksempler: erEksempler };
}

// Lagrer hele lista i localStorage. JSON.stringify gjør lista om
// til tekst, fordi localStorage bare kan lagre tekst.
function lagreOppskrifter(liste) {
  localStorage.setItem(LAGRINGSNOKKEL, JSON.stringify(liste));
}

// Nå som tekst, f.eks. «2026-12-04T18:30:00.000Z». Brukes i «endret»
// og «slettet». Slik tekst kan sammenlignes direkte: den som er
// «størst» er nyest.
function naa() {
  return new Date().toISOString();
}

// Når ble oppskriften sist endret? Eldre oppskrifter har ikke «endret»,
// da brukes datoen den ble lagt til.
function sistEndret(oppskrift) {
  return oppskrift.endret || oppskrift.lagt_til || '';
}

// ----------------------------------------------------------
// SØPPELBØTTA
// En liste med { oppskrift, slettet }. Etter 30 dager forsvinner
// en oppskrift for godt.
// ----------------------------------------------------------
const SOPPEL_NOKKEL = 'soppelbotte';
const SOPPEL_DAGER = 30;

function hentSoppel() {
  return lesLagret(SOPPEL_NOKKEL, [], somListe);
}

function lagreSoppel(liste) {
  localStorage.setItem(SOPPEL_NOKKEL, JSON.stringify(liste));
}

// Fjerner det som har ligget i søppelbøtta i mer enn 30 dager.
function ryddSoppel(liste) {
  const grense = Date.now() - SOPPEL_DAGER * 24 * 60 * 60 * 1000; // 30 dager i millisekunder
  return liste.filter(function (s) {
    return Date.parse(s.slettet) > grense;
  });
}

// Hvor mange dager er det til oppskriften forsvinner?
function dagerIgjen(slettet) {
  const slutt = Date.parse(slettet) + SOPPEL_DAGER * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((slutt - Date.now()) / (24 * 60 * 60 * 1000)));
}

// ----------------------------------------------------------
// SYNKRONISERE
// Slår sammen det du har her med det som kommer inn (fila fra
// iCloud, eller en oppskrift du limer inn).
// For hver oppskrift (id) ser vi på alle versjonene vi kjenner:
// aktiv her, i søppelbøtta her, aktiv i fila, i søppelbøtta i fila.
// Den NYESTE vinner. Da kommer ikke en slettet oppskrift tilbake
// fra en gammel fil, og en ny redigering blir ikke overskrevet.
// ----------------------------------------------------------
function synkroniser(lokale, lokalSoppel, innkomne, innkommetSoppel) {
  // Map er en oppslagstabell: id → det vi vet om oppskriften
  const vinnere = new Map();

  function vurder(type, data, tid) {
    const id = type === 'aktiv' ? data.id : data.oppskrift.id;
    const naavaerende = vinnere.get(id);
    // Bare hvis denne er nyere enn den vi har, tar den over
    if (!naavaerende || tid > naavaerende.tid) {
      vinnere.set(id, { type: type, data: data, tid: tid });
    }
  }

  lokale.forEach(function (o) { vurder('aktiv', o, sistEndret(o)); });
  lokalSoppel.forEach(function (s) { vurder('soppel', s, s.slettet); });
  const foer = new Map(vinnere); // kopi: slik det var her før

  innkomne.forEach(function (o) { vurder('aktiv', o, sistEndret(o)); });
  innkommetSoppel.forEach(function (s) { vurder('soppel', s, s.slettet); });

  const resultat = { aktive: [], soppel: [], nye: 0, oppdatert: 0, slettet: 0, gjenopprettet: 0 };

  vinnere.forEach(function (vinner, id) {
    const tidligere = foer.get(id);
    if (vinner.type === 'aktiv') {
      resultat.aktive.push(vinner.data);
      if (!tidligere) resultat.nye++;
      else if (tidligere.type === 'soppel') resultat.gjenopprettet++;
      else if (tidligere.data !== vinner.data) resultat.oppdatert++;
    } else {
      resultat.soppel.push(vinner.data);
      if (tidligere && tidligere.type === 'aktiv') resultat.slettet++;
    }
  });

  resultat.soppel = ryddSoppel(resultat.soppel);
  return resultat;
}

// ----------------------------------------------------------
// LESE OG SJEKKE JSON (import, lim inn og #ny=)
// ----------------------------------------------------------

// Gjør tekst om til data. Gir en vennlig feilmelding i stedet for
// nettleserens tekniske melding hvis teksten ikke er gyldig JSON.
// Svaret er { data } eller { feil }.
function tolkJson(tekst) {
  // Har du kopiert fra en chat, kan teksten være pakket inn i ```json … ```.
  // Det fjerner vi først.
  const renset = String(tekst || '')
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '');

  if (renset === '') {
    return { feil: 'Feltet er tomt. Lim inn oppskriften fra skanneren.' };
  }
  try {
    return { data: JSON.parse(renset) };
  } catch (feil) {
    return { feil: 'Teksten er ikke gyldig JSON. Sjekk at du har kopiert alt, fra den første { til den siste }.' };
  }
}

// Sjekker én eller flere oppskrifter og rydder dem til riktig format.
// Svaret har tre lister:
//   oppskrifter – de som er gode nok til å legges til
//   feil        – det som gjør at en oppskrift ikke kan legges til
//   advarsler   – småting vi har rettet opp selv
function validerOppskrifter(data) {
  const resultat = { oppskrifter: [], feil: [], advarsler: [] };

  // Godtar én oppskrift { … }, en liste [ … ], eller { "oppskrifter": [ … ] }
  let liste = data;
  if (data && !Array.isArray(data) && Array.isArray(data.oppskrifter)) {
    liste = data.oppskrifter;
  }
  if (!Array.isArray(liste)) {
    liste = [liste];
  }
  if (liste.length === 0) {
    resultat.feil.push('Fant ingen oppskrifter.');
    return resultat;
  }

  liste.forEach(function (raa, nr) {
    const svar = validerEn(raa);
    // Er det flere oppskrifter, sier vi hvilken meldingen gjelder.
    let prefiks = '';
    if (liste.length > 1) {
      prefiks = (svar.oppskrift && svar.oppskrift.tittel ? '«' + svar.oppskrift.tittel + '»' : 'Oppskrift ' + (nr + 1)) + ': ';
    }
    svar.feil.forEach(function (f) { resultat.feil.push(prefiks + f); });
    svar.advarsler.forEach(function (a) { resultat.advarsler.push(prefiks + a); });
    if (svar.feil.length === 0) {
      resultat.oppskrifter.push(svar.oppskrift);
    }
  });

  return resultat;
}

// Sjekker én oppskrift. Brukes av validerOppskrifter.
function validerEn(raa) {
  const feil = [];
  const advarsler = [];

  if (!raa || typeof raa !== 'object' || Array.isArray(raa)) {
    return { oppskrift: null, feil: ['Dette ser ikke ut som en oppskrift.'], advarsler: advarsler };
  }

  // Tittel (må finnes)
  const tittel = typeof raa.tittel === 'string' ? raa.tittel.trim() : '';
  if (!tittel) feil.push('Mangler tittel.');

  // Porsjoner (settes til 4 hvis den mangler)
  let porsjoner = tilTall(raa.porsjoner);
  if (porsjoner === null || porsjoner <= 0) {
    porsjoner = 4;
    advarsler.push('Antall porsjoner manglet, så det er satt til 4.');
  }

  // Tid (valgfri)
  let tid = tilTall(raa.tid_min);
  if (tid !== null && tid <= 0) tid = null;

  // Ingredienser (må finnes)
  const ingredienser = [];
  if (!Array.isArray(raa.ingredienser) || raa.ingredienser.length === 0) {
    feil.push('Mangler ingredienser.');
  } else {
    raa.ingredienser.forEach(function (ing, nr) {
      // En ingrediens skrevet som ren tekst («salt») godtas også.
      if (typeof ing === 'string') {
        if (ing.trim()) ingredienser.push({ mengde: null, enhet: '', navn: ing.trim() });
        return;
      }
      let navn = ing && typeof ing.navn === 'string' ? ing.navn.trim() : '';
      if (!navn) {
        feil.push('Ingrediens nr. ' + (nr + 1) + ' mangler navn.');
        return;
      }
      let mengde = null;
      if (ing.mengde !== null && ing.mengde !== undefined && ing.mengde !== '') {
        mengde = tilTall(ing.mengde);
        if (mengde === null) {
          // «litt» er ikke et tall. Vi flytter det inn i navnet («litt smør»),
          // så ingenting forsvinner, men porsjonsvelgeren lar det være.
          advarsler.push('Mengden «' + ing.mengde + '» for ' + navn + ' er ikke et tall, så den er flyttet inn i navnet.');
          navn = String(ing.mengde).trim() + ' ' + navn;
        }
      }
      ingredienser.push({ mengde: mengde, enhet: typeof ing.enhet === 'string' ? ing.enhet.trim() : '', navn: navn });
    });
  }

  // Fremgangsmåte (må finnes). Tekst med linjeskift godtas også.
  let steg = [];
  if (typeof raa.steg === 'string') {
    steg = raa.steg.split('\n');
  } else if (Array.isArray(raa.steg)) {
    steg = raa.steg.filter(function (s) { return typeof s === 'string'; });
  }
  steg = steg.map(function (s) { return s.trim(); }).filter(Boolean);
  if (steg.length === 0) feil.push('Mangler fremgangsmåte.');

  // Tagger: bare de fra lista vår, uansett store eller små bokstaver
  const tagger = [];
  if (Array.isArray(raa.tagger)) {
    raa.tagger.forEach(function (tagg) {
      const funnet = TAGGER.find(function (t) { return t.toLowerCase() === String(tagg).trim().toLowerCase(); });
      if (funnet) {
        if (!tagger.includes(funnet)) tagger.push(funnet);
      } else {
        advarsler.push('Taggen «' + tagg + '» er ukjent og ble hoppet over.');
      }
    });
  }

  // Tips (valgfritt). Tekst med linjeskift godtas også.
  let tips = [];
  if (typeof raa.tips === 'string') {
    tips = raa.tips.split('\n');
  } else if (Array.isArray(raa.tips)) {
    tips = raa.tips.filter(function (t) { return typeof t === 'string'; });
  }
  tips = tips.map(function (t) { return t.trim(); }).filter(Boolean);

  // Porsjonsenhet (valgfri): «brød», «kake» … vises i stedet for «porsjoner»
  const porsjonsenhet = typeof raa.porsjonsenhet === 'string' ? raa.porsjonsenhet.trim().toLowerCase().slice(0, 30) : '';

  // Deles i (valgfri): { antall: 12, navn: 'skive' } = hver porsjon deles i 12 skiver
  let delesI = null;
  if (raa.deles_i && typeof raa.deles_i === 'object') {
    const antall = tilTall(raa.deles_i.antall);
    const navn = typeof raa.deles_i.navn === 'string' ? raa.deles_i.navn.trim().toLowerCase().slice(0, 30) : '';
    if (antall !== null && antall >= 2 && navn) {
      delesI = { antall: antall, navn: navn };
    } else if (antall !== null || navn) {
      advarsler.push('«deles_i» trenger både antall (minst 2) og navn, så det ble hoppet over.');
    }
  }

  // Ferdig vekt per porsjon i gram (valgfri), f.eks. 900 for ett brød
  const vekt = tilTall(raa.vekt_g);

  // Dato: må se ut som 2026-12-04, ellers brukes dagens dato
  const lagtTil = /^\d{4}-\d{2}-\d{2}$/.test(raa.lagt_til) ? raa.lagt_til : iDag();

  const oppskrift = {
    id: typeof raa.id === 'string' && raa.id.trim() ? lagId(raa.id) : lagId(tittel),
    tittel: tittel,
    porsjoner: porsjoner,
    tid_min: tid,
    ingredienser: ingredienser,
    steg: steg,
    tips: tips,
    tagger: tagger,
    kilde: typeof raa.kilde === 'string' ? raa.kilde.trim() : '',
    lagt_til: lagtTil
  };
  // De valgfrie feltene tas bare med når de finnes
  if (porsjonsenhet) oppskrift.porsjonsenhet = porsjonsenhet;
  if (delesI) oppskrift.deles_i = delesI;
  if (vekt !== null && vekt > 0) oppskrift.vekt_g = vekt;
  // «endret» tas vare på hvis det finnes (fila fra iCloud har det)
  if (typeof raa.endret === 'string' && !isNaN(Date.parse(raa.endret))) {
    oppskrift.endret = raa.endret;
  }
  // «bilde» er tidspunktet bildet ble valgt (bildet selv ligger i bilder.js)
  if (typeof raa.bilde === 'string' && !isNaN(Date.parse(raa.bilde))) {
    oppskrift.bilde = raa.bilde;
  }
  // «bilde_fokus» er punktet som skal være midt i rammen, [x, y] i prosent
  if (Array.isArray(raa.bilde_fokus) && raa.bilde_fokus.length === 2 &&
      raa.bilde_fokus.every(function (t) { return typeof t === 'number' && t >= 0 && t <= 100; })) {
    oppskrift.bilde_fokus = raa.bilde_fokus;
  }

  return { oppskrift: oppskrift, feil: feil, advarsler: advarsler };
}

// Gjør en verdi om til et tall. Godtar 1.5, «1,5», «1/2» og «½».
// Gir null hvis det ikke går.
function tilTall(verdi) {
  if (typeof verdi === 'number') return isFinite(verdi) ? verdi : null;
  if (typeof verdi === 'string' && verdi.trim() !== '') {
    const tekst = verdi.trim().replace('½', '1/2').replace('¼', '1/4').replace('¾', '3/4');
    // Brøk som «1/2»: del det første tallet på det andre
    const brok = tekst.match(/^(\d+)\s*\/\s*(\d+)$/);
    if (brok) return Number(brok[2]) === 0 ? null : Number(brok[1]) / Number(brok[2]);
    return lesTall(tekst);
  }
  return null;
}

// Dagens dato som «2026-12-04»
function iDag() {
  const d = new Date();
  // padStart(2, '0') gjør 7 om til «07»
  return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
}

// Lager en id fra tittelen, for eksempel
// «Mormors kjøttkaker» → «mormors-kjottkaker».
// Id-en brukes i adressen (#oppskrift/mormors-kjottkaker).
function lagId(tittel) {
  return String(tittel || 'oppskrift')
    .toLowerCase()
    .replace(/æ/g, 'ae')
    .replace(/ø/g, 'o')
    .replace(/å/g, 'a')
    .replace(/[^a-z0-9]+/g, '-') // alt som ikke er bokstav eller tall blir bindestrek
    .replace(/^-|-$/g, '');      // fjern bindestrek helt først og sist
}

// Finner oppskriftene som passer søketeksten og valgt tagg.
// Søket ser både i tittelen og i ingrediensnavnene.
// tagger er en liste med valgte filtre. Oppskriften må passe alle.
// «Mye protein» og «Mye fiber» er ikke vanlige tagger, men regnes ut
// fra næringsinnholdet (naeringMerker i naering.js).
function finnTreff(oppskrifter, sok, tagger) {
  const ord = sok.trim().toLowerCase();

  return oppskrifter.filter(function (oppskrift) {
    const passerTagger = tagger.every(function (tagg) {
      return NAERING_MERKER.includes(tagg) ? naeringMerker(oppskrift).includes(tagg) : oppskrift.tagger.includes(tagg);
    });
    if (!passerTagger) return false;
    if (ord === '') return true;

    const iTittel = oppskrift.tittel.toLowerCase().includes(ord);
    // «some» er sann hvis minst én ingrediens passer
    const iIngredienser = oppskrift.ingredienser.some(function (ingrediens) {
      return ingrediens.navn.toLowerCase().includes(ord);
    });
    return iTittel || iIngredienser;
  });
}

// Taggene som faktisk er brukt i minst én oppskrift, i fast rekkefølge.
// Da slipper vi filterknapper som alltid gir tom liste.
function brukteTagger(oppskrifter) {
  return TAGGER.filter(function (tagg) {
    return oppskrifter.some(function (oppskrift) {
      return oppskrift.tagger.includes(tagg);
    });
  });
}

// Regner om en mengde fra oppskriftens porsjoner til valgt antall,
// og gjør tallet pent: 1.5 → «1,5», 0.333 → «0,3», 2.0 → «2».
// Er mengden null (for eksempel «salt etter smak»), blir svaret tomt.
function regnOmMengde(ingrediens, fraPorsjoner, tilPorsjoner) {
  if (ingrediens.mengde === null || ingrediens.mengde === undefined) {
    return '';
  }
  const ny = ingrediens.mengde * tilPorsjoner / fraPorsjoner;
  // Store mengder (som gram) rundes til hele tall, små til én desimal.
  const avrundet = ny >= 10 ? Math.round(ny) : enDesimal(ny);
  const tekst = String(avrundet).replace('.', ',');
  return ingrediens.enhet ? tekst + ' ' + ingrediens.enhet : tekst;
}

// ----------------------------------------------------------
// PORSJONSENHET OG «DELES I»
// En oppskrift kan ha porsjonsenhet («brød») og deles_i
// ({ antall: 12, navn: 'skive' }). deles_i gjelder per porsjon:
// 1 brød deles i 12 skiver, 2 brød blir 24 skiver.
// ----------------------------------------------------------

// «skive» → «skiver» når det er flere. Ord som slutter på e, får r
// (skive, kake, bolle). Andre ord er like i flertall (brød, stk).
function flertall(ord, antall) {
  return antall === 1 || !/e$/.test(ord) ? ord : ord + 'r';
}

// 1.5 → «1,5»
function tallTekst(tall) {
  return String(Math.round(tall * 100) / 100).replace('.', ',');
}

// «4 pers», eller «1 brød» når oppskriften har porsjonsenhet.
// lang = true gir «4 porsjoner» i stedet for «4 pers».
function porsjonTekst(o, antall, lang) {
  if (o.porsjonsenhet) return tallTekst(antall) + ' ' + flertall(o.porsjonsenhet, antall);
  return tallTekst(antall) + (lang ? (antall === 1 ? ' porsjon' : ' porsjoner') : ' pers');
}

// «12 skiver» for antall porsjoner, eller '' uten deles_i
function delesITekst(o, antall) {
  if (!o.deles_i) return '';
  const n = o.deles_i.antall * antall;
  return tallTekst(n) + ' ' + flertall(o.deles_i.navn, n);
}

// Overskriften over porsjonsvelgeren: «Porsjoner» eller «Brød»
function porsjonEtikett(o) {
  if (!o.porsjonsenhet) return 'Porsjoner';
  return storForbokstav(flertall(o.porsjonsenhet, 2));
}

// Oppskriften som ren tekst, til «Del»-knappen. Bare oppskriften:
// tittel, porsjoner, ingredienser, fremgangsmåte, tips og kilde.
// Ingenting fra resten av appen (kjøkken, Oda, næring, bilder) blir med.
function delTekst(o, porsjoner) {
  const linjer = [o.tittel];
  const om = [porsjonTekst(o, porsjoner, true)];
  if (o.deles_i) om.push(delesITekst(o, porsjoner));
  if (o.tid_min) om.push(o.tid_min + ' min');
  linjer.push(om.join(' · '), '', 'INGREDIENSER');
  o.ingredienser.forEach(function (ing) {
    const mengde = regnOmMengde(ing, o.porsjoner, porsjoner);
    linjer.push('• ' + (mengde ? mengde + ' ' : '') + ing.navn);
  });
  if (o.steg.length) {
    linjer.push('', 'FREMGANGSMÅTE');
    o.steg.forEach(function (steg, nr) { linjer.push((nr + 1) + '. ' + steg); });
  }
  if (o.tips.length) {
    linjer.push('', 'TIPS');
    o.tips.forEach(function (tips) { linjer.push('• ' + tips); });
  }
  if (o.kilde) linjer.push('', 'Kilde: ' + o.kilde);
  return linjer.join('\n');
}

// Gjør «2026-12-04» om til «4. desember 2026».
function formaterDato(isoDato) {
  if (!isoDato) return '';
  const dato = new Date(isoDato + 'T12:00:00');
  if (isNaN(dato)) return isoDato;
  return dato.toLocaleDateString('nb-NO', { day: 'numeric', month: 'long', year: 'numeric' });
}
