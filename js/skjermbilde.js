// ==========================================================
// skjermbilde.js – «Sjekk skjermbilde»
// ==========================================================
// Du velger et skjermbilde av en ingrediensliste (fra Instagram,
// en nettside …). Tesseract.js leser teksten i bildet, her på
// enheten, uten KI og uten at bildet sendes noe sted. Hver linje
// sammenlignes med kjøkkenet ditt: Har, Kan funke eller Mangler.
//
// Tesseract er stort (ca. 10 MB med norsk og engelsk språkdata).
// Derfor lastes det ned først når du bruker siden, og nettleseren
// tar vare på det til neste gang.

'use strict';

// Faste versjoner, så appen ikke endrer seg uten at vi vet det
const TESSERACT_JS = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/tesseract.min.js';
const TESSERACT_WORKER = 'https://cdn.jsdelivr.net/npm/tesseract.js@7.0.0/dist/worker.min.js';

const skjermEl = {
  side: document.getElementById('side-skjermbilde'),
  start: document.getElementById('skjerm-start'),
  velger: document.getElementById('skjerm-velger'),
  arbeider: document.getElementById('skjerm-arbeider'),
  forhandsvisning: document.getElementById('skjerm-bilde'),
  framdrift: document.getElementById('skjerm-framdrift'),
  stolpe: document.getElementById('skjerm-stolpe'),
  ferdig: document.getElementById('skjerm-ferdig'),
  tall: document.getElementById('skjerm-tall'),
  linjer: document.getElementById('skjerm-linjer'),
  melding: document.getElementById('skjerm-melding'),
  knappOda: document.getElementById('knapp-skjerm-oda'),
  knappOppskrift: document.getElementById('knapp-skjerm-oppskrift'),
  knappNytt: document.getElementById('knapp-skjerm-nytt'),
  knappLimInn: document.getElementById('knapp-skjerm-lim-inn')
};

// Linjene som er lest: [{ tekst }]. Status regnes ut på nytt hver gang.
let skjermLinjer = [];

// Enhetene vi kjenner igjen etter tallet: «2 dl melk», «1 boks tomater»
const ENHETER = ['g', 'gram', 'kg', 'hg', 'mg', 'ml', 'cl', 'dl', 'l', 'liter', 'ss', 'ts', 'krm', 'stk', 'boks', 'bokser',
  'fedd', 'pakke', 'pakker', 'pk', 'pose', 'poser', 'beger', 'glass', 'klype', 'neve', 'never', 'bunt', 'skive', 'skiver',
  'terning', 'terninger', 'kopp', 'kopper', 'cup', 'cups', 'tbsp', 'tsp', 'oz', 'lb', 'båt', 'båter', 'stilk', 'stilker', 'plate', 'plater'];

// ----------------------------------------------------------
// TOLKE EN LINJE
// «2 ½ dl lettmelk, kald» → { mengde: 2.5, enhet: 'dl', navn: 'lettmelk', ekstra: 'kald' }
// ----------------------------------------------------------
function tolkLinje(tekst) {
  let rest = tekst.trim();
  let mengde = null;
  let enhet = '';

  // Tall først: «2», «1,5», «1/2», «½», «2 ½» eller «2-3» (da brukes det største)
  const tall = rest.match(/^(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?(?:\s*[½¼¾])?|[½¼¾])(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?\s*/);
  if (tall) {
    let forste = tall[1].replace(/\s+/g, '');
    const blandet = forste.match(/^(\d+)([½¼¾])$/); // «2½» = 2 + ½
    mengde = blandet ? Number(blandet[1]) + tilTall(blandet[2]) : tilTall(forste);
    if (tall[2]) mengde = tilTall(tall[2]); // «2-3 fedd»: kjøp nok til 3
    rest = rest.slice(tall[0].length);
  }

  // Så enheten, hvis neste ord er en kjent enhet (også «dl.»)
  const ord = rest.match(/^([a-zæøå]+)\.?\s+/i);
  if (ord && ENHETER.includes(ord[1].toLowerCase())) {
    enhet = ord[1].toLowerCase();
    rest = rest.slice(ord[0].length);
  }

  // Står mengden til slutt? («Gul løk, finhakket 1», «Helmelk 3 dl»,
  // slik Matprat og appen vår viser det)
  if (mengde === null) {
    const bak = rest.match(/\s(\d+\s*\/\s*\d+|\d+(?:[.,]\d+)?|[½¼¾])(?:\s*[-–]\s*(\d+(?:[.,]\d+)?))?(?:\s*([a-zæøå]+)\.?)?\s*$/i);
    if (bak && (!bak[3] || ENHETER.includes(bak[3].toLowerCase()))) {
      mengde = tilTall(bak[2] || bak[1].replace(/\s+/g, ''));
      enhet = bak[3] ? bak[3].toLowerCase() : '';
      rest = rest.slice(0, bak.index);
    }
  }

  // Det etter komma eller i parentes er tilleggsinfo, ikke en del av navnet
  const deler = rest.split(/[,(]/);
  const navn = normaliser(deler[0]);
  const ekstra = rest.slice(deler[0].length).replace(/^[,\s]+/, '').trim();
  return { mengde: mengde, enhet: enhet, navn: navn, ekstra: ekstra };
}

// Rydder teksten fra Tesseract: fjerner punkttegn og avkrysningsbokser
// foran, tomme linjer, overskrifter og linjer uten bokstaver.
// Vanlige ord der Tesseract leser «ø» som «g» eller «e»
const OE_RETTINGER = [
  [/fr[gq]\b/g, 'frø'], [/\bl[ge]k\b/g, 'løk'], [/hvitl[ge]k/g, 'hvitløk'], [/b[ge]nne/g, 'bønne'],
  [/\br[ge]d\b/g, 'rød'], [/\bt[ge]rr/g, 'tørr'], [/\bsm[ge]r\b/g, 'smør'], [/r[ge]mme/g, 'rømme'], [/fl[ge]te/g, 'fløte']
];

// Punkttegn foran en linje. Tesseract leser «•» som alt mulig:
// «e», «eo», ««», «*», eller et tall («6 400 g» der 6 egentlig er •).
const PUNKT = /^(?:[^0-9a-zæøåA-ZÆØÅ½¼¾\s]+\s*|[eoø©®]{1,2}\s+(?=[\dTIl|½¼¾])|\d\s+(?=\d{2,}\s*[a-zæøå]))/i;

function ryddTekst(tekst) {
  const linjer = tekst.split('\n')
    .map(function (linje) {
      linje = linje.trim();
      const punkt = PUNKT.test(linje);
      linje = linje
        .replace(PUNKT, '')
        .replace(/^[^0-9a-zæøåA-ZÆØÅ½¼¾]+/, '')
        // «1» lest som «T», «I» eller «l»: «Tts salt» → «1 ts salt»
        .replace(/^[TIl|]\s?(?=(ts|ss|dl|kg|g|stk)\b)/, '1 ')
        // «0, 5» → «0,5»
        .replace(/(\d)([,.])\s+(\d)/g, '$1$2$3')
        // Knapper som står ved siden av ingrediensen («+ Oda», «Legg til»)
        .replace(/\s*[+]?\s*(oda|legg til|handle)\s*$/i, '')
        // Tesseract leser ofte «dl» som «di», «d!» eller «då»
        .replace(/(\d)\s*(?:di|då|dI|d1|d!|d)(?=\s|$)/g, '$1 dl')
        // Mellomrom mellom tall og enhet: «3dl» → «3 dl»
        .replace(/(\d)(dl|cl|ml|kg|g|ss|ts|stk)\b/gi, '$1 $2')
        .replace(/\s+/g, ' ').trim();
      OE_RETTINGER.forEach(function (r) { linje = linje.replace(r[0], r[1]); });
      return { tekst: linje, punkt: punkt };
    })
    .filter(function (l) {
      const linje = l.tekst;
      if ((linje.match(/[a-zæøå]/gi) || []).length < 2) return false;
      // Rot: må ha minst ett ord med tre bokstaver
      if (!/[a-zæøå]{3}/i.test(linje)) return false;
      // Statuslinja øverst på iPhone («13:54 … 5G»)
      if (/^\d{1,2}[:.]\d{2}\b/.test(linje)) return false;
      // Overskrifter og knapper fra oppskriftssider
      if (/^(ingredienser|ingredients|du trenger|dette trenger du|fremgangsm[aå]te|slik gjør du|instruksjoner|tips|næringsinnhold)(\s|:|$)/i.test(linje)) return false;
      if (/porsjoner|\d\s*pers\b|hold skjermen|skjermen våken/i.test(linje)) return false;
      return true;
    });

  // Er lista en punktliste? Da er en linje UTEN punkt fortsettelsen
  // av linja over («100 g sammalt hvete eller sammalt» + «rug»).
  const medPunkt = linjer.filter(function (l) { return l.punkt; }).length;
  const ut = [];
  linjer.forEach(function (l) {
    if (medPunkt >= 2 && medPunkt >= linjer.length / 2 && !l.punkt && ut.length) {
      ut[ut.length - 1] += ' ' + l.tekst;
    } else {
      ut.push(l.tekst);
    }
  });
  return ut;
}

// Små bilder forstørres til dobbel størrelse før de leses.
// (Vi prøvde å gjøre bildet grått og skarpere også, men da leste
// Tesseract «ø» som «e» eller «g». Fargene får være.)
async function forberedBilde(fil) {
  const adresse = URL.createObjectURL(fil);
  try {
    const img = await lastBilde(adresse); // bilder.js
    if (img.naturalWidth >= 700) return fil;
    const lerret = document.createElement('canvas');
    lerret.width = img.naturalWidth * 2;
    lerret.height = img.naturalHeight * 2;
    lerret.getContext('2d').drawImage(img, 0, 0, lerret.width, lerret.height);
    return lerret;
  } catch (feil) {
    return fil; // klarer vi ikke å forberede, leser vi originalen
  } finally {
    URL.revokeObjectURL(adresse);
  }
}

// Har, Kan funke eller Mangler, med kjøkkenet og reglene fra kjokken.js
function linjeStatus(tekst, kjokken) {
  const navn = tolkLinje(tekst).navn;
  if (!navn) return { status: 'mangler', merknad: '' };
  if (erBasisvare(navn)) return { status: 'har', merknad: 'Basisvare' };
  if (harVare(kjokken, navn)) return { status: 'har', merknad: '' };
  const erstatning = finnErstatning(kjokken, navn);
  if (erstatning) return { status: 'kan', merknad: 'Du har ' + erstatning };
  return { status: 'mangler', merknad: '' };
}

const STATUS_TEKST = { har: 'Har', kan: 'Kan funke', mangler: 'Mangler' };

// ----------------------------------------------------------
// VISE SIDEN
// Tre tilstander: start (velg bilde), arbeider (leser) og ferdig.
// ----------------------------------------------------------
function visSkjermbilde() {
  const tilstandNaa = skjermLinjer.length ? 'ferdig' : (skjermEl.arbeider.hidden ? 'start' : 'arbeider');
  skjermEl.start.hidden = tilstandNaa !== 'start';
  skjermEl.ferdig.hidden = tilstandNaa !== 'ferdig';
  if (tilstandNaa === 'ferdig') visSkjermLinjer();
}

function visSkjermLinjer() {
  const kjokken = hentKjokken();
  const resultat = skjermLinjer.map(function (l) { return linjeStatus(l.tekst, kjokken); });
  const antall = function (s) { return resultat.filter(function (r) { return r.status === s; }).length; };

  skjermEl.tall.innerHTML = ['har', 'kan', 'mangler'].map(function (s) {
    return `<div class="skjerm-tall ${s}"><strong>${antall(s)}</strong><span>${STATUS_TEKST[s]}</span></div>`;
  }).join('');

  skjermEl.linjer.innerHTML = skjermLinjer.map(function (l, nr) {
    const r = resultat[nr];
    return `
      <li class="skjerm-linje">
        <div class="skjerm-linje-tekst">
          <input type="text" value="${trygg(l.tekst)}" data-nr="${nr}" aria-label="Linje ${nr + 1} fra skjermbildet" autocomplete="off" autocapitalize="off">
          ${r.merknad ? `<span class="merknad">${trygg(r.merknad)}</span>` : ''}
        </div>
        <span class="status-merke ${r.status}">${STATUS_TEKST[r.status]}</span>
        <button type="button" class="ikonknapp" data-handling="fjern-linje" data-nr="${nr}" aria-label="Fjern linjen">${KRYSS_IKON}</button>
      </li>`;
  }).join('');

  const mangler = antall('mangler');
  skjermEl.knappOda.disabled = mangler === 0;
  skjermEl.knappOda.textContent = mangler ? 'Legg ' + mangler + ' manglende i Til Oda' : 'Ingenting mangler';
}

function visSkjermMelding(html) {
  skjermEl.melding.innerHTML = html;
  skjermEl.melding.hidden = false;
}

// ----------------------------------------------------------
// LESE BILDET MED TESSERACT
// ----------------------------------------------------------

// Laster tesseract.min.js én gang, ved å legge til en <script>-tagg.
let tesseractLofte = null;
function lastTesseract() {
  if (!tesseractLofte) {
    tesseractLofte = new Promise(function (ok, feil) {
      const skript = document.createElement('script');
      skript.src = TESSERACT_JS;
      skript.onload = ok;
      skript.onerror = function () {
        tesseractLofte = null; // prøv igjen neste gang
        feil(new Error('Fikk ikke lastet ned tekstleseren. Sjekk nettet.'));
      };
      document.head.appendChild(skript);
    });
  }
  return tesseractLofte;
}

function visFramdrift(tekst, andel) {
  skjermEl.framdrift.textContent = tekst;
  skjermEl.stolpe.style.width = Math.round((andel || 0) * 100) + '%';
}

async function lesSkjermbilde(fil) {
  skjermLinjer = [];
  skjermEl.melding.hidden = true;
  skjermEl.start.hidden = true;
  skjermEl.ferdig.hidden = true;
  skjermEl.arbeider.hidden = false;
  const adresse = URL.createObjectURL(fil);
  skjermEl.forhandsvisning.src = adresse;
  visFramdrift('Laster tekstleseren … (første gang tar det litt tid)', 0);

  let arbeider = null;
  try {
    await lastTesseract();
    // Tesseract jobber i en egen «worker», så appen ikke fryser imens.
    // ['nor', 'eng'] = les både norsk og engelsk tekst.
    arbeider = await Tesseract.createWorker(['nor', 'eng'], 1, {
      workerPath: TESSERACT_WORKER,
      logger: function (m) {
        if (m.status === 'recognizing text') visFramdrift('Leser teksten … ' + Math.round(m.progress * 100) + ' %', m.progress);
        else if (/load|download/i.test(m.status)) visFramdrift('Laster tekstleseren …', m.progress);
      }
    });
    const svar = await arbeider.recognize(await forberedBilde(fil));
    skjermLinjer = ryddTekst(svar.data.text).map(function (t) { return { tekst: t }; });
    skjermEl.arbeider.hidden = true;
    if (skjermLinjer.length === 0) {
      skjermEl.start.hidden = false;
      visSkjermMelding('Fant ingen tekst i bildet. Prøv et skarpere skjermbilde, beskåret til bare ingredienslista.');
    } else {
      visSkjermbilde();
    }
  } catch (feil) {
    skjermEl.arbeider.hidden = true;
    skjermEl.start.hidden = false;
    visSkjermMelding(trygg(feil.message || 'Noe gikk galt da bildet skulle leses.'));
  } finally {
    if (arbeider) arbeider.terminate(); // frigjør minnet
    URL.revokeObjectURL(adresse);
  }
}

// ----------------------------------------------------------
// HANDLINGER
// ----------------------------------------------------------
skjermEl.velger.addEventListener('change', function () {
  const fil = skjermEl.velger.files[0];
  if (fil) lesSkjermbilde(fil);
  skjermEl.velger.value = '';
});

// Retter du en linje, regnes statusen ut på nytt når du er ferdig
skjermEl.linjer.addEventListener('change', function (event) {
  const nr = Number(event.target.dataset.nr);
  const tekst = event.target.value.trim();
  if (tekst) skjermLinjer[nr].tekst = tekst;
  else skjermLinjer.splice(nr, 1); // tom linje = fjern den
  visSkjermLinjer();
});

skjermEl.linjer.addEventListener('click', function (event) {
  const knapp = event.target.closest('[data-handling="fjern-linje"]');
  if (!knapp) return;
  skjermLinjer.splice(Number(knapp.dataset.nr), 1);
  visSkjermbilde();
});

document.getElementById('knapp-skjerm-ny-linje').addEventListener('click', function () {
  skjermLinjer.push({ tekst: '' });
  visSkjermLinjer();
  skjermEl.linjer.lastElementChild.querySelector('input').focus();
});

// Gjør linjene om til ingredienser (som i en oppskrift)
function skjermIngredienser() {
  return skjermLinjer.map(function (l) {
    const t = tolkLinje(l.tekst);
    return { mengde: t.mengde, enhet: t.enhet, navn: t.ekstra ? t.navn + ', ' + t.ekstra : t.navn };
  }).filter(function (ing) { return ing.navn; });
}

// «Legg N manglende i Til Oda». De samles under «Fra skjermbilde».
skjermEl.knappOda.addEventListener('click', function () {
  const kjokken = hentKjokken();
  const kilde = { id: 'skjermbilde', tittel: 'Fra skjermbilde', porsjoner: 1 };
  let antall = 0;
  skjermLinjer.forEach(function (l) {
    if (linjeStatus(l.tekst, kjokken).status !== 'mangler') return;
    const t = tolkLinje(l.tekst);
    if (!t.navn) return;
    leggIOda(kilde, { mengde: t.mengde, enhet: t.enhet, navn: t.navn }, 1); // oda.js
    antall++;
  });
  visSkjermMelding(antall + (antall === 1 ? ' vare' : ' varer') + ' lagt i Til Oda. <a href="#til-oda" class="angre-knapp">Se lista</a>');
});

// «Lagre som oppskrift»: åpner skjemaet med ingrediensene fylt inn
skjermEl.knappOppskrift.addEventListener('click', function () {
  startUtkast({ ingredienser: skjermIngredienser() }); // rediger.js
});

skjermEl.knappNytt.addEventListener('click', function () {
  skjermLinjer = [];
  skjermEl.melding.hidden = true;
  visSkjermbilde();
  window.scrollTo(0, 0);
});

// ----------------------------------------------------------
// LIME INN ET KOPIERT BILDE
// navigator.clipboard.read() leser utklippstavla. iPhone viser da
// en liten «Lim inn»-boble som du trykker på (det er for personvernet:
// en nettside får ikke lese utklippstavla uten at du sier ja).
// ----------------------------------------------------------
skjermEl.knappLimInn.addEventListener('click', async function () {
  if (!navigator.clipboard || !navigator.clipboard.read) {
    visSkjermMelding('Denne nettleseren kan ikke lime inn bilder. Bruk «Velg skjermbilde» i stedet.');
    return;
  }
  try {
    const innhold = await navigator.clipboard.read();
    for (const del of innhold) {
      const type = del.types.find(function (t) { return t.startsWith('image/'); });
      if (type) {
        lesSkjermbilde(await del.getType(type));
        return;
      }
    }
    visSkjermMelding('Fant ikke noe bilde på utklippstavla. Kopier et bilde først.');
  } catch (feil) {
    // Du trykket utenfor «Lim inn»-boblen, eller nettleseren sa nei
    visSkjermMelding('Fikk ikke lime inn. Trykk på knappen igjen, og trykk «Lim inn» i boblen som dukker opp.');
  }
});

// Med tastatur (iPad): ⌘V på siden limer inn bildet direkte.
document.addEventListener('paste', function (event) {
  if (skjermEl.side.hidden || skjermEl.start.hidden) return;
  const fil = Array.from(event.clipboardData ? event.clipboardData.files : []).find(function (f) { return f.type.startsWith('image/'); });
  if (fil) {
    event.preventDefault();
    lesSkjermbilde(fil);
  }
});
