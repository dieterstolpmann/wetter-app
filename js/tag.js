// Detailseite eines Tages: Überblick, stündlich, 3-stündlich. Reine Darstellung (liefert HTML).
// Alle Daten werden vorsichtig gelesen: Fehlt etwas (z. B. in älteren gespeicherten Daten), erscheint "–".
import { beschreibung, windrichtung } from './codes.js';
import { esc, infoKnopf } from './ui.js';
import { himmelArt, himmelBild } from './himmel.js';
import { renderModelle } from './extras.js';
import { grad, wind as tempo, windZahl } from './einheiten.js';

const r = x => Math.round(x);
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);
const prozent = x => (ok(x) ? `${r(x)} %` : '–');
const mm = x => (ok(x) ? `${x >= 10 ? r(x) : x.toFixed(1)} mm` : '–');
const mittel = a => { const l = a.filter(ok); return l.length ? l.reduce((s, x) => s + x, 0) / l.length : null; };
const hoechst = a => { const l = a.filter(ok); return l.length ? Math.max(...l) : null; };
const summe = a => { const l = a.filter(ok); return l.length ? l.reduce((s, x) => s + x, 0) : null; };

const langDatum = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));
const kurzTag = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace('.', '');
const tagZahl = iso => iso.slice(8, 10) + '.';
const tagName = (iso, i) => (i === 0 ? 'Heute' : i === 1 ? 'Morgen'
  : new Intl.DateTimeFormat('de-DE', { weekday: 'long', timeZone: 'UTC' }).format(new Date(iso.slice(0, 10) + 'T00:00:00Z')));

// Spalte `name` der Stundenwerte von Stunde `von` bis `bis` (ohne bis) des Tages, der bei Index `s` beginnt.
const spalte = (h, name, s, von, bis) => (h[name] || []).slice(s + von, s + bis);
const wert = (h, name, s, std) => (h[name] ? h[name][s + std] : null);

// Wetter-Code für einen Zeitraum: bei Wolken-Codes (0–3) der häufigste, sonst der "schlimmste".
function zeitraumCode(h, s, von, bis) {
  const c = spalte(h, 'weather_code', s, von, bis).filter(ok);
  if (!c.length) return null;
  const m = Math.max(...c);
  if (m > 3) return m;
  const zahl = {};
  c.forEach(x => { zahl[x] = (zahl[x] || 0) + 1; });
  return Number(Object.entries(zahl).sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0]);
}
const symbol = (h, s, von, bis) => {
  const mitte = Math.min(23, Math.floor((von + bis) / 2));
  const code = zeitraumCode(h, s, von, bis);
  const tag = wert(h, 'is_day', s, mitte);
  return ok(code) ? beschreibung(code, tag === 0 ? 0 : 1) : { text: '', icon: '' };
};

function tagStart(d, i) {
  return d.hourly.time.indexOf(d.daily.time[i] + 'T00:00');
}

// ---------- Kopf und Tagesleiste ----------
export function kopfText(d, i) {
  return { name: tagName(d.daily.time[i], i), datum: langDatum(d.daily.time[i]) };
}

export function tageLeiste(d, aktiv) {
  return d.daily.time.map((z, i) =>
    `<button class="tl${i === aktiv ? ' an' : ''}" data-tag="${i}" aria-label="${esc(tagName(z, i))}">
       <span>${i === 0 ? 'Heute' : i === 1 ? 'Morgen' : kurzTag(z)}</span><small>${tagZahl(z)}</small></button>`).join('');
}

// ---------- Reiter 1: Überblick ----------
function diagramm(d, i, s) {
  const h = d.hourly;
  const temp = spalte(h, 'temperature_2m', s, 0, 24);
  if (temp.filter(ok).length < 24) return '';
  const regen = spalte(h, 'precipitation', s, 0, 24).map(x => (ok(x) ? x : 0));
  const W = 340, H = 130, links = 30, rechts = 10, oben = 18, unten = 22;
  const tmin = Math.floor(Math.min(...temp)) - 1, tmax = Math.ceil(Math.max(...temp)) + 1;
  const x = k => links + ((W - links - rechts) * k) / 23;
  const y = v => oben + (H - oben - unten) * (1 - (v - tmin) / (tmax - tmin));
  const linie = temp.map((v, k) => `${k ? 'L' : 'M'}${x(k).toFixed(1)} ${y(v).toFixed(1)}`).join('');
  const flaeche = `${linie}L${x(23).toFixed(1)} ${H - unten}L${x(0).toFixed(1)} ${H - unten}Z`;
  const regenMax = Math.max(2, ...regen);
  const balken = regen.map((v, k) => {
    if (v < 0.05) return '';
    const hoehe = Math.max(2, (v / regenMax) * (H - oben - unten) * 0.5);
    return `<rect x="${(x(k) - 3).toFixed(1)}" y="${(H - unten - hoehe).toFixed(1)}" width="6" height="${hoehe.toFixed(1)}" rx="1.5" fill="#6ec1ff" opacity=".8"/>`;
  }).join('');
  const kMax = temp.indexOf(Math.max(...temp)), kMin = temp.indexOf(Math.min(...temp));
  const marke = (k, text, oberhalb) =>
    `<circle cx="${x(k).toFixed(1)}" cy="${y(temp[k]).toFixed(1)}" r="3.5" fill="#ffd54a"/>
     <text x="${x(k).toFixed(1)}" y="${(y(temp[k]) + (oberhalb ? -8 : 15)).toFixed(1)}" text-anchor="middle" class="dg-wert">${text}</text>`;
  let jetzt = '';
  if (i === 0 && d.current?.time) {
    const std = Number(d.current.time.slice(11, 13));
    jetzt = `<line x1="${x(std).toFixed(1)}" x2="${x(std).toFixed(1)}" y1="${oben - 4}" y2="${H - unten}" stroke="#fff" stroke-dasharray="3 3" opacity=".6"/>`;
  }
  const xBeschriftung = [0, 6, 12, 18, 23].map(k => `<text x="${x(k).toFixed(1)}" y="${H - 6}" text-anchor="middle" class="dg-achse">${k === 23 ? '23' : String(k).padStart(2, '0')}</text>`).join('');
  const yLinien = [tmin, Math.round((tmin + tmax) / 2), tmax].map(v =>
    `<line x1="${links}" x2="${W - rechts}" y1="${y(v).toFixed(1)}" y2="${y(v).toFixed(1)}" stroke="#fff" opacity=".12"/>
     <text x="${links - 5}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end" class="dg-achse">${grad(v)}</text>`).join('');
  return `<svg class="diagramm" viewBox="0 0 ${W} ${H}" role="img" aria-label="Temperatur- und Regenverlauf des Tages">
    ${yLinien}${jetzt}
    <path d="${flaeche}" fill="#ffd54a" opacity=".13"/>${balken}
    <path d="${linie}" fill="none" stroke="#ffd54a" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
    ${marke(kMax, grad(temp[kMax]), true)}${kMin !== kMax ? marke(kMin, grad(temp[kMin]), false) : ''}
    ${xBeschriftung}</svg>`;
}

function ueberblick(d, i) {
  const t = d.daily, h = d.hourly, s = tagStart(d, i);
  const b = beschreibung(t.weather_code[i], 1);
  const tagWert = name => (t[name] ? t[name][i] : null);

  const abschnitte = [['Nacht', 0, 6], ['Morgen', 6, 12], ['Nachmittag', 12, 18], ['Abend', 18, 24]].map(([name, von, bis]) => {
    if (s < 0) return '';
    const sy = symbol(h, s, von, bis);
    const regen = hoechst(spalte(h, 'precipitation_probability', s, von, bis));
    return `<div class="abschnitt">
      <small>${name}</small><span class="ic">${sy.icon}</span>
      <b>${grad(mittel(spalte(h, 'temperature_2m', s, von, bis)))}</b>
      <span class="regen">${ok(regen) && regen >= 10 ? r(regen) + ' %' : '&nbsp;'}</span>
    </div>`;
  }).join('');

  const sonne = tagWert('sunshine_duration');
  const sonneText = ok(sonne) && sonne < 60 ? 'keine' : ok(sonne) ? `${Math.floor(sonne / 3600)} h ${String(Math.round((sonne % 3600) / 60)).padStart(2, '0')} min` : '–';
  const regenStd = tagWert('precipitation_hours');
  const wind = tagWert('wind_speed_10m_max');
  const feuchte = s >= 0 ? mittel(spalte(h, 'relative_humidity_2m', s, 0, 24)) : null;
  const druck = s >= 0 ? mittel(spalte(h, 'pressure_msl', s, 0, 24)) : null;
  const wolken = s >= 0 ? mittel(spalte(h, 'cloud_cover', s, 0, 24)) : null;
  const richtung = tagWert('wind_direction_10m_dominant');
  const werte = [
    ['☔', 'Regenwahrsch.', prozent(tagWert('precipitation_probability_max'))],
    ['💧', 'Niederschlag', `${mm(tagWert('precipitation_sum'))}${ok(regenStd) && regenStd > 0 ? ` · ${r(regenStd)} Std.` : ''}`],
    ['💨', 'Wind (max.)', `${tempo(wind)}${ok(richtung) ? ' ' + windrichtung(richtung) : ''}`],
    ['🌬️', 'Böen (max.)', tempo(tagWert('wind_gusts_10m_max'))],
    ['☀️', 'Sonnenschein', sonneText],
    ['🕶️', 'UV-Index (max.)', ok(tagWert('uv_index_max')) ? String(r(tagWert('uv_index_max'))) : '–'],
    ['🌅', 'Sonnenaufgang', t.sunrise[i].slice(11, 16)],
    ['🌇', 'Sonnenuntergang', t.sunset[i].slice(11, 16)],
    ['☁️', 'Bewölkung (Ø)', prozent(wolken)],
    ['💦', 'Luftfeuchte (Ø)', prozent(feuchte)],
    ['🧭', 'Luftdruck (Ø)', ok(druck) ? `${r(druck)} hPa` : '–'],
    ['🌡️', 'Gefühlt (Höchst/Tief)', `${grad(tagWert('apparent_temperature_max'))} / ${grad(tagWert('apparent_temperature_min'))}`],
  ];
  // Kurze Einzeiler rechts in der Kachel oben (mehr steht unter „Werte des Tages“)
  const rechts = [
    ['☔', prozent(tagWert('precipitation_probability_max')), 'Regenrisiko'],
    ['💧', mm(tagWert('precipitation_sum')), 'Menge'],
    ['💨', `${tempo(wind)}${ok(richtung) ? ' ' + windrichtung(richtung) : ''}`, 'Wind'],
    ['☀️', sonneText, 'Sonne'],
  ];
  return `
    <section class="karte tagkopf-karte mit-info himmel ${himmelArt(t.weather_code[i])}">
      ${himmelBild(t.weather_code[i], 1)}
      ${infoKnopf('infoTagkopf', 'Der ganze Tag', `
        <p>Diese Kachel zeigt den ganzen Tag von 0 bis 24 Uhr, nicht einen Zeitpunkt.</p>
        <p>Die große Zahl ist die höchste Temperatur des Tages, die kleine die tiefste desselben Kalendertags (meist Nacht oder früher Morgen, nicht die kommende Nacht).</p>
        <p>Symbol, Text und Hintergrund zeigen das bedeutsamste Wetter des Tages: Gab es zwischendurch Regen oder ein Gewitter, steht das hier, auch wenn sonst die Sonne schien.</p>
        <p>Rechts: höchste Regenwahrscheinlichkeit, Niederschlagsmenge, stärkster Wind und Sonnenscheindauer. Wann genau es regnet, zeigen „Verlauf“ und „Tagesabschnitte“ darunter.</p>`)}
      <div class="oben">
        <div class="jetzt">
          <div class="gross"><span class="ic">${b.icon}</span>
            <div class="tagtemp"><b>${grad(t.temperature_2m_max[i])}</b> <span>${grad(t.temperature_2m_min[i])}</span></div></div>
          <div class="tagwetter">${esc(b.text)}</div>
        </div>
        <dl class="neben">${rechts.map(([ic, wert, name]) => `<div><dt>${ic}</dt><dd>${esc(wert)}<small>${name}</small></dd></div>`).join('')}</dl>
      </div>
    </section>
    ${s >= 0 ? `<section class="karte mit-info"><h2>Verlauf</h2>${infoKnopf('infoVerlauf', 'Verlauf', `
      <p>Temperatur (Linie) und Niederschlag (Balken) über den Tag von 0 bis 24 Uhr.${i === 0 ? ' Die gestrichelte Linie zeigt die aktuelle Uhrzeit.' : ''}</p>
      <p>Weitere Werte und längere Zeiträume findest du unter „Diagramme“ in der Leiste unten.</p>`)}${diagramm(d, i, s)}<p class="hinweis legende">Linie: Temperatur · Balken: Niederschlag${i === 0 ? ' · gestrichelt: jetzt' : ''}</p></section>
    <section class="karte mit-info"><h2>Tagesabschnitte</h2>${infoKnopf('infoAbschnitte', 'Tagesabschnitte', `
      <p>Der Tag in vier Teilen: Nacht (0 bis 6 Uhr), Morgen (6 bis 12 Uhr), Nachmittag (12 bis 18 Uhr) und Abend (18 bis 24 Uhr).</p>
      <p>Je Abschnitt: das bedeutsamste Wetter, die durchschnittliche Temperatur und die höchste Regenwahrscheinlichkeit (erst ab 10 %).</p>`)}<div class="abschnitte">${abschnitte}</div></section>` : ''}
    <section class="karte mit-info"><h2>Werte des Tages</h2>${infoKnopf('infoWerte', 'Werte des Tages', `
      <p>Alle Werte gelten für den ganzen Tag von 0 bis 24 Uhr.</p>
      <p><b>Regenwahrscheinlichkeit:</b> die höchste des Tages. <b>Niederschlag:</b> die Menge für den ganzen Tag, dahinter, in wie vielen Stunden es regnet.</p>
      <p><b>Wind und Böen:</b> die stärksten Werte des Tages, der Wind mit der Richtung, aus der er meistens kommt.</p>
      <p><b>UV-Index:</b> der Höchstwert, meist um die Mittagszeit. Ab 3 Sonnenschutz, ab 6 hoch, ab 8 sehr hoch.</p>
      <p><b>Ø</b> heißt Durchschnitt über den Tag: Bewölkung, Luftfeuchte und Luftdruck (über 1013 hPa eher Hochdruck und ruhiges Wetter, darunter eher Tiefdruck).</p>
      <p><b>Gefühlt:</b> wie warm oder kalt es sich mit Wind, Luftfeuchte und Sonne anfühlt.</p>`)}
      <dl class="werte tageswerte">${werte.map(([ic, name, w]) => `<div><dt><span>${ic}</span>${name}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl>
    </section>
    ${renderModelle(d, i)}`;
}

// ---------- Reiter 2 und 3: Tabellen ----------
function zeile({ zeit, sy, temp, gefuehlt, regenProzent, regenMm, windWert, windRichtung, boeen, extra, vorbei }) {
  return `
    <div class="zeile-std${vorbei ? ' vorbei' : ''}">
      <span class="uhr">${zeit}</span>
      <span class="ic" title="${esc(sy.text)}">${sy.icon}</span>
      <span class="tt"><b>${grad(temp)}</b><small>${ok(gefuehlt) ? 'gef. ' + grad(gefuehlt) : ''}</small></span>
      <span class="rg"><b>${ok(regenProzent) && regenProzent >= 10 ? r(regenProzent) + ' %' : ''}</b><small>${ok(regenMm) && regenMm >= 0.1 ? mm(regenMm) : ''}</small></span>
      <span class="wd"><b>${tempo(windWert)} ${ok(windRichtung) ? windrichtung(windRichtung) : ''}</b><small>${ok(boeen) ? 'Böen ' + r(windZahl(boeen)) : ''}</small></span>
      ${extra ? `<span class="extra">${extra}</span>` : ''}
    </div>`;
}
const kopfleiste = '<div class="spalten"><span>Uhr</span><span></span><span>Temp.</span><span>Regen</span><span>Wind</span></div>';

function stuendlich(d, i) {
  const h = d.hourly, s = tagStart(d, i);
  if (s < 0) return '<p class="hinweis">Für diesen Tag liegen keine Stundendaten vor.</p>';
  const jetzt = i === 0 && d.current?.time ? Number(d.current.time.slice(11, 13)) : -1;
  let html = '';
  for (let k = 0; k < 24; k++) {
    html += zeile({
      zeit: String(k).padStart(2, '0'),
      sy: symbol(h, s, k, k + 1),
      temp: wert(h, 'temperature_2m', s, k),
      gefuehlt: wert(h, 'apparent_temperature', s, k),
      regenProzent: wert(h, 'precipitation_probability', s, k),
      regenMm: wert(h, 'precipitation', s, k),
      windWert: wert(h, 'wind_speed_10m', s, k),
      windRichtung: wert(h, 'wind_direction_10m', s, k),
      boeen: wert(h, 'wind_gusts_10m', s, k),
      vorbei: k < jetzt,
    });
  }
  return `<section class="karte tabelle">${kopfleiste}${html}</section>`;
}

function dreistuendlich(d, i) {
  const h = d.hourly, s = tagStart(d, i);
  if (s < 0) return '<p class="hinweis">Für diesen Tag liegen keine Stundendaten vor.</p>';
  const jetzt = i === 0 && d.current?.time ? Number(d.current.time.slice(11, 13)) : -1;
  let html = '';
  for (let k = 0; k < 24; k += 3) {
    const wolken = mittel(spalte(h, 'cloud_cover', s, k, k + 3));
    const feuchte = mittel(spalte(h, 'relative_humidity_2m', s, k, k + 3));
    const mitte = k + 1;
    html += zeile({
      zeit: `${String(k).padStart(2, '0')}–${String(k + 3).padStart(2, '0')}`,
      sy: symbol(h, s, k, k + 3),
      temp: mittel(spalte(h, 'temperature_2m', s, k, k + 3)),
      gefuehlt: mittel(spalte(h, 'apparent_temperature', s, k, k + 3)),
      regenProzent: hoechst(spalte(h, 'precipitation_probability', s, k, k + 3)),
      regenMm: summe(spalte(h, 'precipitation', s, k, k + 3)),
      windWert: mittel(spalte(h, 'wind_speed_10m', s, k, k + 3)),
      windRichtung: wert(h, 'wind_direction_10m', s, mitte),
      boeen: hoechst(spalte(h, 'wind_gusts_10m', s, k, k + 3)),
      extra: `☁️ Bewölkung ${prozent(wolken)} · 💦 Luftfeuchte ${prozent(feuchte)}`,
      vorbei: k + 3 <= jetzt,
    });
  }
  return `<section class="karte tabelle">${kopfleiste}${html}</section>`;
}

export function renderTagDetail(d, i, reiter) {
  if (reiter === 'stuendlich') return stuendlich(d, i);
  if (reiter === 'dreistuendlich') return dreistuendlich(d, i);
  return ueberblick(d, i);
}
