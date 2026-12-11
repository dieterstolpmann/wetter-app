// Darstellung: jeder Abschnitt der Wetterseite ist eine eigene Funktion, die HTML liefert.
// Neue Abschnitte (Radar, Warnungen, ...) werden in app.js einfach in die Liste ABSCHNITTE eingetragen.
import { beschreibung, windrichtung } from './codes.js';
import { tageAnzeige, einstellung } from './store.js';
import { grad, wind } from './einheiten.js';
import { himmelArt, himmelBild, sonnenStand, mondStil } from './himmel.js';
import { mondAmHimmel, mondEreignisse } from './mond.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const r = x => Math.round(x);
const uhrzeit = iso => iso.slice(11, 16);
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);

export const wochentag = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace('.', '');
const datum = iso => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));

// ---------- Info-Knopf: kleines „i“ oben rechts in einer Kachel, öffnet einen Hilfetext ----------
export const infoKnopf = (id, titel, html) =>
  `<button class="info-knopf" popovertarget="${id}" aria-label="Erklärung: ${titel}">i</button>
    <div id="${id}" class="info-popup" popover><b class="info-titel">${titel}</b>${html}</div>`;

const INFO_AKTUELL = `
  <p>Das Wetter am gewählten Ort. Über der Temperatur steht, für welche Zeit die Werte gelten.</p>
  <p><b>Stundenleiste:</b> Seitlich wischen zeigt oben das Wetter der Stunde, die links an der Markierung steht (bis 48 Stunden voraus).</p>
  <p><b>Gefühlt:</b> wie warm oder kalt es sich mit Wind, Luftfeuchte und Sonne anfühlt. <b>↑ ↓</b>: höchste und tiefste Temperatur des Tages.</p>
  <p><b>Rechts:</b> Regenrisiko und Regenmenge in dieser Stunde, der mittlere Wind mit der Richtung, aus der er kommt, und die stärksten Böen.</p>
  <p><b>Unten:</b> Luftfeuchte, Luftdruck (über 1013 hPa eher Hochdruck und ruhiges Wetter, darunter eher Tiefdruck), UV-Index des Tages (ab 3 Sonnenschutz, ab 6 hoch) sowie Sonnenauf- und -untergang.</p>
  <p>Der Hintergrund passt sich dem Wetter und der Tageszeit an. Sonne und Mond stehen ungefähr dort, wo sie zur gewählten Stunde am Himmel sind (links Osten, rechts Westen, oben hoch am Himmel). Der Mond zeigt seine Phase, von der schmalen Sichel bis zum Vollmond; steht er unter dem Horizont, ist er nicht zu sehen.</p>`;

// ---------- Aktuelles Wetter mit Stundenleiste (48 Stunden) ----------
// Beim Wischen durch die Stunden zeigt der Himmel oben die Stunde, die links an der Markierung steht.
let daten = null; // zuletzt gezeichnete Vorhersage

const ersteStunde = d => Math.max(0, d.hourly.time.findIndex(z => z >= d.current.time.slice(0, 13) + ':00'));

// Alles, was oben und in den vier Feldern steht, für die Stunde i (die erste Stunde = jetzt gemessene Werte)
function ansicht(d, i) {
  const h = d.hourly, t = d.daily, istJetzt = i === ersteStunde(d);
  const w = istJetzt ? d.current : Object.fromEntries(Object.keys(h).map(k => [k, h[k][i]]));
  const zeit = h.time[i];
  const tag = Math.max(0, t.time.indexOf(zeit.slice(0, 10)));
  const b = beschreibung(w.weather_code, w.is_day);
  const rechts = [
    ['☔', 'Regenrisiko', `${h.precipitation_probability[i] ?? '–'} %`],
    ['💧', 'Menge je Stunde', `${(h.precipitation[i] ?? 0).toFixed(1).replace('.', ',')} mm`],
    ['💨', `Wind ${windrichtung(w.wind_direction_10m)}`, wind(w.wind_speed_10m)],
    ['🌬️', 'Böen', wind(w.wind_gusts_10m)],
  ];
  const unten = [
    ['💦', 'Luftfeuchte', `${r(w.relative_humidity_2m)} %`],
    ['🧭', 'Luftdruck', `${r(w.pressure_msl)} hPa`],
    ['🕶️', 'UV-Index (Tag)', `${r(t.uv_index_max[tag])}`],
    ['🌅', 'Sonne', `${uhrzeit(t.sunrise[tag])} – ${uhrzeit(t.sunset[tag])}`],
  ];
  // Sonnenstand zur gewählten Zeit (Zeiten ohne Zeitzone, darum alle gleich als UTC gelesen)
  const ms = iso => Date.parse(iso + 'Z');
  const auf = ms(t.sunrise[tag]), unter = ms(t.sunset[tag]);
  const wann = ms(istJetzt ? d.current.time : zeit);
  const sonne = w.is_day && unter > auf ? sonnenStand((wann - auf) / (unter - auf)) : null;
  // Mond nachts: echter Stand und Phase für Ort und Zeit (Ortszeit minus Zeitzonen-Versatz = Weltzeit)
  const mond = !w.is_day && d.latitude != null ? mondAmHimmel(wann - (d.utc_offset_seconds || 0) * 1000, d.latitude, d.longitude) : null;
  return {
    code: w.weather_code, istTag: w.is_day, sonne, mond,
    klasse: `himmel ${himmelArt(w.weather_code)}${w.is_day ? '' : ' nacht'}`,
    jetzt: `
        <div class="wann">${istJetzt ? 'Jetzt' : `${wochentag(zeit)}, ${zeit.slice(11, 13)} Uhr`}</div>
        <div class="gross"><span class="ic">${b.icon}</span><span class="temp">${grad(w.temperature_2m)}</span></div>
        <div class="text">${esc(b.text)}</div>
        <div class="klein">Gefühlt ${grad(w.apparent_temperature)}</div>
        <div class="klein">↑ ${grad(t.temperature_2m_max[tag])} · ↓ ${grad(t.temperature_2m_min[tag])}</div>`,
    neben: rechts.map(([ic, name, wert]) => `<div><dt>${ic}</dt><dd>${esc(wert)}<small>${name}</small></dd></div>`).join(''),
    werte: unten.map(([ic, name, wert]) => `<div><dt><span>${ic}</span>${name}</dt><dd>${esc(wert)}</dd></div>`).join(''),
  };
}

// Feine einfarbige Symbole (Linien in Textfarbe): Sonne/Mond über dem Horizont mit Pfeil nach oben (auf) oder unten (unter)
const SYM = inhalt => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${inhalt}</svg>`;
const PFEIL_AUF = '<path d="M12 11V3M9.5 5.5L12 3l2.5 2.5"/>', PFEIL_AB = '<path d="M12 3v8M9.5 8.5L12 11l2.5-2.5"/>';
const SONNE = '<path d="M7 21a5 5 0 0 1 10 0M3 21h18M17 16l1.8-1.8M7 16l-1.8-1.8M18.9 19.6l2.4-.6M5.1 19.6L2.7 19"/>', MOND = '<path d="M3 21h18M12.5 14a3.2 3.2 0 0 0 4.8 4.8 5 5 0 1 1-4.8-4.8z"/>';
const SYMBOL = { sonneAuf: SYM(SONNE + PFEIL_AUF), sonneUnter: SYM(SONNE + PFEIL_AB), mondAuf: SYM(MOND + PFEIL_AUF), mondUnter: SYM(MOND + PFEIL_AB) };
const SYMBOL_TEXT = { sonneAuf: 'Sonnenaufgang', sonneUnter: 'Sonnenuntergang', mondAuf: 'Mondaufgang', mondUnter: 'Monduntergang' };

function stundenLeiste(d) {
  if (!einstellung('stunden')) return '';
  const h = d.hourly, start = ersteStunde(d);
  // Sonnen- und Mondzeiten als schmale Marke hinter der Stunde, in der sie liegen (nicht antippbar, kein „.std“)
  const marken = {};
  if (einstellung('sonnenMarken')) {
    const ereig = []; // { iso: Ortszeit 'JJJJ-MM-TTTHH:MM', art }
    d.daily.time.forEach((_, k) => {
      if (d.daily.sunrise[k]) ereig.push({ iso: d.daily.sunrise[k], art: 'sonneAuf' });
      if (d.daily.sunset[k]) ereig.push({ iso: d.daily.sunset[k], art: 'sonneUnter' });
    });
    if (d.latitude != null) {
      const versatz = (d.utc_offset_seconds || 0) * 1000, von = Date.parse(h.time[start] + 'Z') - versatz;
      for (const e of mondEreignisse(von, von + 50 * 36e5, d.latitude, d.longitude)) {
        ereig.push({ iso: new Date(e.ms + versatz).toISOString().slice(0, 16), art: e.auf ? 'mondAuf' : 'mondUnter' });
      }
    }
    ereig.sort((a, b) => (a.iso < b.iso ? -1 : 1)).forEach(e => {
      const k = e.iso.slice(0, 13);
      const text = SYMBOL_TEXT[e.art];
      marken[k] = (marken[k] || '') + `<span class="ev" title="${text} ${uhrzeit(e.iso)}" aria-label="${text} ${uhrzeit(e.iso)}"><span class="zeit">${uhrzeit(e.iso)}</span>${SYMBOL[e.art]}</span>`;
    });
    for (const k in marken) marken[k] = `<span class="sonnenmarke">${marken[k]}</span>`;
  }
  let html = '';
  for (let i = start; i < Math.min(start + 48, h.time.length); i++) {
    const zeit = h.time[i];
    const stunde = zeit.slice(11, 13);
    const beschr = beschreibung(h.weather_code[i], h.is_day[i]);
    const regen = h.precipitation_probability[i];
    html += `
      <button class="std${i === start ? ' an' : ''}${stunde === '00' ? ' tagwechsel' : ''}" data-i="${i}">
        <span class="zeit">${i === start ? 'Jetzt' : stunde === '00' ? `<b>${wochentag(zeit)}</b>` : stunde + ' Uhr'}</span>
        <span class="ic" title="${esc(beschr.text)}">${beschr.icon}</span>
        <span class="t">${grad(i === start ? d.current.temperature_2m : h.temperature_2m[i])}</span>
        <span class="rr">${regen >= 10 ? regen + ' %' : ''}</span>
      </button>${marken[zeit.slice(0, 13)] || ''}`;
  }
  return `<div class="stunden" aria-label="Stundenverlauf">${html}</div>`;
}

export function renderAktuell(d) {
  daten = d;
  const a = ansicht(d, ersteStunde(d));
  return `
  <section class="karte aktuell mit-info ${a.klasse}" data-bild="${a.code}-${a.istTag}" aria-label="Aktuelles Wetter">
    ${himmelBild(a.code, a.istTag, a.sonne, a.mond)}
    ${infoKnopf('infoAktuell', 'Aktuelles Wetter', INFO_AKTUELL)}
    <div class="oben">
      <div class="jetzt">${a.jetzt}</div>
      <dl class="neben">${a.neben}</dl>
    </div>
    ${stundenLeiste(d)}
    <dl class="werte">${a.werte}</dl>
  </section>`;
}

// Neuer Himmel blendet über den alten (CSS-Animation „himmel-ein“), danach fliegt der alte raus.
// Beim schnellen Wischen bleiben höchstens zwei Bilder übereinander.
function wechsleBild(oben, html) {
  const alt = [...oben.querySelectorAll('.himmelbild')];
  alt.slice(0, -1).forEach(b => b.remove());
  alt.at(-1).insertAdjacentHTML('afterend', html);
  const neu = alt.at(-1).nextElementSibling;
  neu.classList.add('ein');
  const fertig = () => { neu.classList.remove('ein'); if (alt.at(-1).isConnected) alt.at(-1).remove(); };
  neu.addEventListener('animationend', fertig, { once: true });
  setTimeout(fertig, 1200); // falls keine Animation läuft (z. B. „Bewegung reduzieren“)
}

function zeigeStunde(leiste) {
  const alle = [...leiste.querySelectorAll('.std')];
  const abstand = k => Math.abs(k.offsetLeft - alle[0].offsetLeft - leiste.scrollLeft);
  const wahl = alle.reduce((beste, k) => (abstand(k) < abstand(beste) ? k : beste));
  if (wahl.classList.contains('an')) return;
  alle.forEach(k => k.classList.toggle('an', k === wahl));
  const oben = leiste.closest('.aktuell');
  const a = ansicht(daten, Number(wahl.dataset.i));
  // Das Bild nur neu zeichnen, wenn sich Wetter oder Tag/Nacht ändern; sonst wandert nur die Sonne
  if (oben.dataset.bild !== `${a.code}-${a.istTag}`) {
    oben.dataset.bild = `${a.code}-${a.istTag}`;
    oben.className = `karte aktuell mit-info ${a.klasse}`;
    wechsleBild(oben, himmelBild(a.code, a.istTag, a.sonne, a.mond));
  } else {
    const letztes = sel => [...oben.querySelectorAll(`.himmelbild ${sel}`)].at(-1);
    const s = letztes('.sonne'), m = letztes('.mond');
    if (s && a.sonne) s.style.transform = `translate(${a.sonne.x.toFixed(1)}px,${a.sonne.y.toFixed(1)}px)`;
    if (m && a.mond) m.style.cssText = mondStil(a.mond);
  }
  oben.querySelector('.jetzt').innerHTML = a.jetzt;
  oben.querySelector('.neben').innerHTML = a.neben;
  oben.querySelector('.werte').innerHTML = a.werte;
}

document.addEventListener('scroll', e => {
  if (e.target.classList?.contains('stunden') && e.target.closest('.aktuell')) zeigeStunde(e.target);
}, { capture: true, passive: true });
document.addEventListener('click', e => {
  const k = e.target.closest('.aktuell .std');
  if (!k) return;
  const leiste = k.parentElement;
  leiste.scrollTo({ left: k.offsetLeft - leiste.firstElementChild.offsetLeft, behavior: 'smooth' });
});

// ---------- Tagesvorhersage (3 / 7 / 14 Tage) ----------
export function renderTage(d) {
  const t = d.daily;
  const n = tageAnzeige();
  // Mit Modellvergleich: Balken zeigt zusätzlich die Bandbreite der Modelle (heller Hintergrund).
  const mod = einstellung('modelle') && d.modelle ? d.modelle : null;
  const umfang = i => {
    let lo = t.temperature_2m_min[i], hi = t.temperature_2m_max[i];
    if (mod) for (const k of ['icon', 'ecmwf', 'gfs']) {
      const m = mod[k];
      if (!m) continue;
      if (ok(m.tmin[i])) lo = Math.min(lo, m.tmin[i]);
      if (ok(m.tmax[i])) hi = Math.max(hi, m.tmax[i]);
    }
    return [lo, hi];
  };
  // Gemeinsame Skala für alle Balken: mindestens die nächsten 7 Tage (so bleibt sie beim Umschalten zwischen
  // 3 und 7 Tagen gleich), bei 16 Tagen alle. Auf ganze Grad gerundet, die Ränder stehen in der Überschrift.
  const alle = Array.from({ length: Math.min(Math.max(n, 7), t.time.length) }, (_, i) => umfang(i));
  const tiefste = Math.floor(Math.min(...alle.map(x => x[0])));
  const hoechste = Math.ceil(Math.max(...alle.map(x => x[1])));
  const spanne = Math.max(1, hoechste - tiefste);
  const pos = (lo, hi) => { // Balken auf der Skala: links in %, Breite in % (mindestens 6 %, nie über den Rand)
    const breite = Math.max(6, ((hi - lo) / spanne) * 100);
    return `left:${Math.min(((lo - tiefste) / spanne) * 100, 100 - breite).toFixed(0)}%;width:${breite.toFixed(0)}%`;
  };
  // Dünne Skalenstriche im Balkenfeld: 0 °C etwas deutlicher, dazu alle 10-Grad-Stufen (immer in °C gerechnet)
  let striche = '';
  for (let g = Math.ceil(tiefste / 10) * 10; g <= hoechste; g += 10) {
    striche += `<s class="${g === 0 ? 'null' : ''}" style="left:${(((g - tiefste) / spanne) * 100).toFixed(1)}%"></s>`;
  }
  let zeilen = '';
  for (let i = 0; i < n && i < t.time.length; i++) {
    const beschr = beschreibung(t.weather_code[i], 1);
    const hell = mod ? `<i class="spanne" style="${pos(alle[i][0], alle[i][1])}"></i>` : '';
    const name = i === 0 ? 'Heute' : i === 1 ? 'Morgen' : wochentag(t.time[i]);
    const regen = t.precipitation_probability_max[i];
    // Zeigt das Symbol Regen/Schnee/Gewitter, stehen die Werte auch unter den Schwellen (10 % / 0,1 mm), damit Symbol und Zahlen zusammenpassen
    const nass = (c => (c >= 51 && c <= 67) || (c >= 71 && c <= 77) || (c >= 80 && c <= 86) || c >= 95)(t.weather_code[i]);
    zeilen += `
      <div class="tag${i >= 14 ? ' sehrunsicher' : i >= 7 ? ' unsicher' : ''}" data-tag="${i}" role="button" tabindex="0" aria-label="Details für ${name}">
        <span class="wt"><b>${name}</b><small>${datum(t.time[i])}</small></span>
        <span class="ic" title="${esc(beschr.text)}">${beschr.icon}</span>
        <span class="rr"><b>${regen != null && (regen >= 10 || nass) ? regen + ' %' : ''}</b><small>${t.precipitation_sum[i] != null && (t.precipitation_sum[i] >= 0.1 || nass) ? t.precipitation_sum[i].toFixed(1) + ' mm' : ''}</small></span>
        <span class="tmin">${grad(t.temperature_2m_min[i])}</span>
        <span class="bar">${striche}${hell}<i style="${pos(t.temperature_2m_min[i], t.temperature_2m_max[i])}"></i></span>
        <span class="tmax">${grad(t.temperature_2m_max[i])}</span>
      </div>`;
  }
  const knopf = x => `<button data-tage="${x}" class="${x === n ? 'an' : ''}">${x} Tage</button>`;
  return `
  <section class="karte" aria-label="Vorhersage">
    <div class="tage-kopf">
      <div class="kopfzeile">
        <div class="titel-mit-info"><h2>Vorhersage</h2>${infoKnopf('infoVorhersage', 'Vorhersage', infoVorhersage(mod))}</div>
        <div class="umschalter" role="group" aria-label="Anzahl Tage">${knopf(3)}${knopf(7)}${knopf(16)}</div>
      </div>
      <div class="tage-spalten" aria-hidden="true"><span>Tag</span><span>Wetter</span><span><b>Regen</b><small>% · mm</small></span><span class="r">Tief</span><span class="skala"><em>${grad(tiefste)}</em>Temperatur<em>${grad(hoechste)}</em></span><span>Hoch</span></div>
    </div>
    <div class="tage">${zeilen}</div>
  </section>`;
}

const infoVorhersage = mod => `
  <p>Tippe auf einen Tag, dann siehst du ihn ausführlich: Überblick, stündlich und 3-stündlich.</p>
  <p><b>Wetter:</b> das bedeutsamste Wetter des Tages. Gab es zwischendurch Regen oder ein Gewitter, steht das hier, auch wenn sonst die Sonne schien.</p>
  <p><b>Regen:</b> oben die höchste Regenwahrscheinlichkeit des Tages (erst ab 10 %), unten die erwartete Menge für den ganzen Tag (ab 0,1 mm; zeigt das Symbol Regen oder Schnee, stehen die Werte auch darunter). 1 mm heißt: 1 Liter Wasser auf einem Quadratmeter.</p>
  <p><b>Tief und Hoch:</b> tiefste und höchste Temperatur des Kalendertags (0 bis 24 Uhr). Das Tief liegt meist in der Nacht oder am frühen Morgen.</p>
  <p><b>Balken:</b> Alle Tage liegen auf einer gemeinsamen Temperatur-Skala. Links und rechts in der Überschrift stehen der kälteste und der wärmste Wert der ganzen Liste. Weiter rechts heißt wärmer, ein langer Balken heißt: großer Unterschied zwischen Tag und Nacht.</p>
  ${mod ? '<p><b>Heller Balken dahinter:</b> zeigt, wie weit drei große Wettermodelle auseinanderliegen. Ist er viel breiter als der Balken selbst, ist die Vorhersage für diesen Tag unsicher.</p>' : ''}
  <p><b>3, 7 oder 16 Tage:</b> Ab dem 8. Tag werden Vorhersagen deutlich unsicherer und sind blasser dargestellt. Die letzten beiden Tage zeigen nur noch eine grobe Richtung.</p>`;
