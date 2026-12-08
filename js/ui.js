// Darstellung: jeder Abschnitt der Wetterseite ist eine eigene Funktion, die HTML liefert.
// Neue Abschnitte (Radar, Warnungen, ...) werden in app.js einfach in die Liste ABSCHNITTE eingetragen.
import { beschreibung, windrichtung } from './codes.js';
import { tageAnzeige, einstellung } from './store.js';
import { grad, wind } from './einheiten.js';

export const esc = s => String(s).replace(/[&<>"']/g, c => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const r = x => Math.round(x);
const uhrzeit = iso => iso.slice(11, 16);
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);

export const wochentag = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace('.', '');
const datum = iso => new Intl.DateTimeFormat('de-DE', { day: '2-digit', month: '2-digit', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z'));

// ---------- Aktuelles Wetter ----------
// Welcher gezeichnete Himmel passt zum Wetter-Code? (Aussehen: style.css, ".himmel")
const himmel = code => code >= 95 ? 'gewitter'
  : (code >= 71 && code <= 77) || code === 85 || code === 86 ? 'schnee'
  : code >= 51 ? 'regen'
  : code >= 45 ? 'nebel'
  : code === 3 ? 'bedeckt'
  : code === 2 ? 'wolkig' : 'klar';

export function renderAktuell(d) {
  const c = d.current, t = d.daily;
  const b = beschreibung(c.weather_code, c.is_day);
  const rechts = [
    ['☔', 'Regenrisiko', `${t.precipitation_probability_max[0] ?? '–'} %`],
    ['💧', 'Menge heute', `${(t.precipitation_sum[0] ?? 0).toFixed(1).replace('.', ',')} mm`],
    ['💨', `Wind ${windrichtung(c.wind_direction_10m)}`, wind(c.wind_speed_10m)],
    ['🌬️', 'Böen', wind(c.wind_gusts_10m)],
  ];
  const unten = [
    ['💦', 'Luftfeuchte', `${r(c.relative_humidity_2m)} %`],
    ['🧭', 'Luftdruck', `${r(c.pressure_msl)} hPa`],
    ['🕶️', 'UV-Index', `${r(t.uv_index_max[0])}`],
    ['🌅', 'Sonne', `${uhrzeit(t.sunrise[0])} – ${uhrzeit(t.sunset[0])}`],
  ];
  return `
  <section class="karte aktuell" aria-label="Aktuelles Wetter">
    <div class="himmel ${himmel(c.weather_code)}${c.is_day ? '' : ' nacht'}">
      <div class="jetzt">
        <div class="gross"><span class="ic">${b.icon}</span><span class="temp">${grad(c.temperature_2m)}</span></div>
        <div class="text">${esc(b.text)}</div>
        <div class="klein">Gefühlt ${grad(c.apparent_temperature)}</div>
        <div class="klein">↑ ${grad(t.temperature_2m_max[0])} · ↓ ${grad(t.temperature_2m_min[0])}</div>
      </div>
      <dl class="neben">
        ${rechts.map(([ic, name, wert]) => `<div><dt>${ic}</dt><dd>${esc(wert)}<small>${name}</small></dd></div>`).join('')}
      </dl>
    </div>
    <dl class="werte">
      ${unten.map(([ic, name, wert]) => `<div><dt>${ic} ${name}</dt><dd>${esc(wert)}</dd></div>`).join('')}
    </dl>
  </section>`;
}

// ---------- Stundenverlauf (48 Stunden) ----------
export function renderStunden(d) {
  if (!einstellung('stunden')) return '';
  const h = d.hourly;
  const jetzt = d.current.time.slice(0, 13) + ':00';
  const start = Math.max(0, h.time.findIndex(z => z >= jetzt));
  let html = '';
  for (let i = start; i < Math.min(start + 48, h.time.length); i++) {
    const zeit = h.time[i];
    const stunde = zeit.slice(11, 13);
    const beschr = beschreibung(h.weather_code[i], h.is_day[i]);
    const regen = h.precipitation_probability[i];
    const mm = h.precipitation[i];
    html += `
      <div class="std${stunde === '00' ? ' tagwechsel' : ''}">
        <span class="zeit">${i === start ? 'Jetzt' : stunde + ' Uhr'}</span>
        <span class="tagname">${stunde === '00' ? wochentag(zeit) : ''}</span>
        <span class="ic" title="${esc(beschr.text)}">${beschr.icon}</span>
        <span class="t">${grad(h.temperature_2m[i])}</span>
        <span class="rr">${regen >= 10 ? regen + ' %' : ''}</span>
        <span class="mm">${mm >= 0.1 ? mm.toFixed(1) + ' mm' : ''}</span>
      </div>`;
  }
  return `
  <section class="karte" aria-label="Stundenverlauf">
    <h2>Nächste 48 Stunden</h2>
    <div class="stunden">${html}</div>
  </section>`;
}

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
  const alle = Array.from({ length: Math.min(n, t.time.length) }, (_, i) => umfang(i));
  const tiefste = Math.min(...alle.map(x => x[0]));
  const hoechste = Math.max(...alle.map(x => x[1]));
  const spanne = Math.max(1, hoechste - tiefste);
  let zeilen = '';
  for (let i = 0; i < n && i < t.time.length; i++) {
    const beschr = beschreibung(t.weather_code[i], 1);
    const links = ((t.temperature_2m_min[i] - tiefste) / spanne) * 100;
    const breite = Math.max(6, ((t.temperature_2m_max[i] - t.temperature_2m_min[i]) / spanne) * 100);
    const hell = mod ? `<i class="spanne" style="left:${(((alle[i][0] - tiefste) / spanne) * 100).toFixed(0)}%;width:${Math.max(6, ((alle[i][1] - alle[i][0]) / spanne) * 100).toFixed(0)}%"></i>` : '';
    const name = i === 0 ? 'Heute' : i === 1 ? 'Morgen' : wochentag(t.time[i]);
    const regen = t.precipitation_probability_max[i];
    zeilen += `
      <div class="tag${i >= 14 ? ' sehrunsicher' : i >= 7 ? ' unsicher' : ''}" data-tag="${i}" role="button" tabindex="0" aria-label="Details für ${name}">
        <span class="wt"><b>${name}</b><small>${datum(t.time[i])}</small></span>
        <span class="ic" title="${esc(beschr.text)}">${beschr.icon}</span>
        <span class="rr"><b>${regen != null && regen >= 10 ? regen + ' %' : ''}</b><small>${t.precipitation_sum[i] >= 0.1 ? t.precipitation_sum[i].toFixed(1) + ' mm' : ''}</small></span>
        <span class="tmin">${grad(t.temperature_2m_min[i])}</span>
        <span class="bar">${hell}<i style="left:${links.toFixed(0)}%;width:${breite.toFixed(0)}%"></i></span>
        <span class="tmax">${grad(t.temperature_2m_max[i])}</span>
      </div>`;
  }
  const knopf = x => `<button data-tage="${x}" class="${x === n ? 'an' : ''}">${x} Tage</button>`;
  return `
  <section class="karte" aria-label="Vorhersage">
    <div class="kopfzeile">
      <h2>Vorhersage</h2>
      <div class="umschalter" role="group" aria-label="Anzahl Tage">${knopf(3)}${knopf(7)}${knopf(16)}</div>
    </div>
    <div class="tage">${zeilen}</div>
    <p class="hinweis">Tippe auf einen Tag für Details.${mod ? ' Der hellere Balken dahinter zeigt, wie weit die Wettermodelle auseinanderliegen.' : ''}</p>
    ${n > 7 ? '<p class="hinweis">Ab dem 8. Tag sind Vorhersagen deutlich unsicherer (blasser dargestellt), die letzten beiden Tage sind besonders vage.</p>' : ''}
  </section>`;
}
