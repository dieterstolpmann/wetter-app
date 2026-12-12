// Zusätzliche Karten: Regen in den nächsten Stunden, Schnee, Luft & Pollen, Modellvergleich.
// Jede Karte prüft selbst, ob sie laut Einstellungen (⚙️) angezeigt werden soll, und liefert sonst ''.
import { esc, wochentag, infoKnopf } from './ui.js';
import { einstellung, frostPuffer } from './store.js';
import { grad, tempSpanne } from './einheiten.js';

const r = Math.round;
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);
const zahl = x => r(x).toLocaleString('de-DE');

// ---------- Regen in den nächsten Stunden (15-Minuten-Werte) ----------
const nass = mm => ok(mm) && mm >= 0.05;
const staerke = mm => (mm >= 1.5 ? 'stark' : mm >= 0.5 ? 'mäßig' : 'leicht'); // mm je 15 Minuten
const istSchnee = c => (c >= 71 && c <= 77) || c === 85 || c === 86; // WMO-Codes für Schneefall und Schneeschauer

export function renderRegenNah(d) {
  const m = d.minutely_15;
  if (!einstellung('regenNah') || !m || !m.time) return '';
  // "Jetzt" in der Ortszeit des Wetterorts, damit gespeicherte (ältere) Daten nicht Vergangenes als Zukunft zeigen.
  const jetztMs = Date.now() + (d.utc_offset_seconds || 0) * 1000;
  const start = m.time.findIndex(z => Date.parse(z + ':00Z') + 15 * 60000 > jetztMs);
  if (start < 0) return '';
  const werte = m.precipitation.slice(start).map(x => (ok(x) ? x : 0));
  if (werte.length < 3) return '';

  const erster = werte.findIndex(nass);
  // Regen oder Schnee: wie der Wetterdienst es meldet (jetzt: wie die Kachel darunter, später: Code der jeweiligen Stunde).
  // Nur wenn dort kein Niederschlag gemeldet ist, entscheidet die Temperatur.
  const codeBei = i => {
    if (i === 0 && ok(d.current.weather_code) && d.current.weather_code >= 51) return d.current.weather_code;
    const k = d.hourly?.time ? d.hourly.time.indexOf(m.time[start + i].slice(0, 13) + ':00') : -1;
    const c = k >= 0 && d.hourly.weather_code ? d.hourly.weather_code[k] : null;
    return ok(c) && c >= 51 ? c : null;
  };
  const code = erster >= 0 ? codeBei(erster) : null;
  const wort = code !== null ? (istSchnee(code) ? 'Schnee' : 'Regen')
    : ok(d.current.temperature_2m) && d.current.temperature_2m <= 1 ? 'Schnee' : 'Regen';
  let text, ic;
  if (erster === 0) {
    const ende = werte.findIndex((x, i) => i > 0 && !nass(x));
    const stark = Math.max(...(ende < 0 ? werte : werte.slice(0, ende)));
    text = `${wort} (${staerke(stark)}) – ` + (ende < 0 ? 'hält die nächsten Stunden an' : `endet in ca. ${ende * 15} Min.`);
    ic = '🌧️';
  } else if (erster > 0) {
    text = `${wort} (${staerke(werte[erster])}) beginnt in ca. ${erster * 15} Min.`;
    ic = '🌦️';
  } else {
    // Trocken: nur eine schmale, dezente Zeile statt einer ganzen Karte
    return `<p class="rn-trocken" role="status">☂️ Kein Niederschlag in den nächsten ${Math.max(1, r(werte.length / 4))} Std.</p>`;
  }

  let balken = '';
  if (erster >= 0) {
    const skala = Math.max(1.5, ...werte);
    const saeulen = werte.map(x => `<i style="height:${nass(x) ? Math.max(8, Math.min(100, (x / skala) * 100)).toFixed(0) : 0}%"></i>`).join('');
    const marke = i => (i === 0 ? 'Jetzt' : i % 4 === 0 ? `+${i / 4} Std.` : '');
    const namen = werte.map((_, i) => `<span>${marke(i)}</span>`).join('');
    const spalten = `style="grid-template-columns:repeat(${werte.length},1fr)"`;
    // Bei leichtem Regen genügt ein flacher Balkenbereich, sonst entsteht viel Leerraum unter der Überschrift.
    const hoehe = Math.min(2.6, 1.2 + (Math.max(...werte) / 1.5) * 1.4).toFixed(2);
    balken = `<div class="rn-balken" style="grid-template-columns:repeat(${werte.length},1fr);height:${hoehe}rem" aria-hidden="true">${saeulen}</div><div class="rn-namen" ${spalten} aria-hidden="true">${namen}</div>`;
  }
  return `
  <section class="karte regennah mit-info" aria-label="Regen in den nächsten Stunden">
    ${infoKnopf('infoRegenNah', 'Regen in den nächsten Stunden', `
      <p>Vorhersage für die nächsten Stunden in 15-Minuten-Schritten. Jeder Balken steht für eine Viertelstunde: je höher, desto stärker.</p>
      <p><b>Leicht</b> heißt weniger als 0,5 mm in 15 Minuten, <b>mäßig</b> bis 1,5 mm, <b>stark</b> mehr. Ob „Regen“ oder „Schnee“ dasteht, richtet sich nach der Meldung des Wetterdienstes, wie in der Kachel darunter.</p>
      <p>Einzelne Schauer lassen sich kaum auf die Minute genau vorhersagen. Was gerade wirklich fällt, zeigt das Radar in der Leiste unten.</p>
      <p>Ist es trocken, steht hier nur eine schmale Zeile. Ein- und ausschalten im Menü unter „Regen in den nächsten Stunden“.</p>`)}
    <div class="rn-text"><span class="ic">${ic}</span><b>${esc(text)}</b></div>
    ${balken}
  </section>`;
}

// ---------- Schnee und Nullgradgrenze ----------
export function renderSchnee(d) {
  if (!einstellung('schnee')) return '';
  const t = d.daily, h = d.hourly;
  const schnee = (t.snowfall_sum || []).slice(0, 7).map((cm, i) => ({ cm, i })).filter(x => ok(x.cm) && x.cm >= 0.1);
  const jetzt = d.current.time.slice(0, 13) + ':00';
  const i = Math.max(0, h.time.findIndex(z => z >= jetzt));
  const tiefe = h.snow_depth ? h.snow_depth[i] : null;    // in Metern
  const grenze = h.freezing_level_height ? h.freezing_level_height[i] : null; // in Metern
  const hatTiefe = ok(tiefe) && tiefe >= 0.01;
  // Die Nullgradgrenze zählt nur, wenn sie nahe am Ort liegt (Standard: aus den Bergen ringsum berechnet, 100 bis 1000 m darüber); in Papenburg sind 1400 m ohne Belang.
  const hoeheOrt = ok(d.elevation) ? d.elevation : 0;
  const wahl = frostPuffer();
  const puffer = wahl === 'auto' ? (ok(d.frostPuffer) ? d.frostPuffer : 300) : wahl; // ohne berechneten Wert: 300 m
  const frostNah = ok(grenze) && grenze < hoeheOrt + puffer;
  if (!schnee.length && !hatTiefe && !frostNah) return ''; // nichts Winterliches in Sicht
  const name = x => (x.i === 0 ? 'Heute' : x.i === 1 ? 'Morgen' : wochentag(t.time[x.i]));
  const cm = x => (x >= 10 ? r(x) : x.toFixed(1).replace('.', ','));
  const kacheln = [
    ['❄️', 'Neuschnee (7 Tage)', schnee.length ? schnee.map(x => `${name(x)} ${cm(x.cm)} cm`).join(' · ') : 'keiner erwartet'],
    hatTiefe ? ['⛄', 'Schneehöhe jetzt', `${r(tiefe * 100)} cm`] : null,
    ok(grenze) ? ['🏔️', 'Nullgradgrenze', `${zahl(grenze)} m`] : null,
  ].filter(Boolean);
  // Zweispaltig; bei drei Werten bekommt der Neuschnee (der längste Text) eine eigene Zeile darunter.
  if (kacheln.length === 3) kacheln.push([...kacheln.shift(), true]);
  return `
  <section class="karte mit-info" aria-label="Schnee">
    <h2>Schnee und Frost</h2>
    ${infoKnopf('infoSchnee', 'Schnee und Frost', `
      <p>Diese Kachel erscheint nur, wenn Schnee fällt oder liegt oder der Frost nahe am Ort ist.</p>
      <p><b>Neuschnee:</b> erwartete Schneemenge der nächsten 7 Tage, Tag für Tag.</p>
      <p><b>Schneehöhe:</b> wie viel Schnee jetzt liegt. Das ist ein berechneter Wert, kein gemessener. Vor Ort kann es anders aussehen.</p>
      <p><b>Nullgradgrenze:</b> Oberhalb dieser Höhe liegt die Lufttemperatur unter 0 °C. In klaren Nächten kann es am Boden trotzdem frieren.</p>
      <p>Wie nah die Nullgradgrenze am Ort sein muss, damit die Kachel erscheint, stellst du im Menü ein. „Auto“ richtet sich nach den Bergen ringsum.</p>`)}
    <dl class="werte versetzt">${kacheln.map(([ic, n, w, breit]) => `<div${breit ? ' class="breit"' : ''}><dt><span>${ic}</span>${n}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl>
  </section>`;
}

// ---------- Luftqualität und Pollen ----------
// Europäischer Luftqualitäts-Index (EAQI)
const EAQI = [[20, 'sehr gut', '#3fbf7f'], [40, 'gut', '#8ccf4d'], [60, 'mäßig', '#ffd54a'],
  [80, 'schlecht', '#ff9a3d'], [100, 'sehr schlecht', '#ff5a4d'], [Infinity, 'extrem schlecht', '#c04bd0']];
const POLLEN = [['birke', 'Birke'], ['gras', 'Gräser'], ['erle', 'Erle'], ['beifuss', 'Beifuß'], ['ambrosia', 'Ambrosia']];
// grobe Einordnung in Pollenkörnern je m³ (die Schwellen sind je Pflanze etwas verschieden)
const pollenStufe = x => (x < 1 ? 0 : x < 10 ? 1 : x < 50 ? 2 : x < 200 ? 3 : 4);
const STUFENNAME = ['keine', 'gering', 'mäßig', 'hoch', 'sehr hoch'];
const STUFENFARBE = ['#8fa6c4', '#8ccf4d', '#ffd54a', '#ff9a3d', '#ff5a4d'];

export function renderLuft(d) {
  const l = d.luft;
  const zeigeLuft = einstellung('luft'), zeigePollen = einstellung('pollen');
  if (!l || (!zeigeLuft && !zeigePollen)) return '';
  let teile = '';

  if (zeigeLuft && ok(l.aqi)) {
    const stufe = EAQI.find(s => l.aqi < s[0]);
    const kachel = (n, w, einheit) => (ok(w) ? `<div><dt>${n}</dt><dd>${r(w)} <small>${einheit}</small></dd></div>` : '');
    teile += `
      <div class="luft-kopf"><span class="punkt" style="background:${stufe[2]}"></span><b>Luftqualität: ${stufe[1]}</b><small>Index ${r(l.aqi)}</small></div>
      <dl class="werte klein">
        ${kachel('Feinstaub PM2,5', l.pm25, 'µg/m³')}${kachel('Feinstaub PM10', l.pm10, 'µg/m³')}
        ${kachel('Ozon', l.o3, 'µg/m³')}${kachel('Stickstoffdioxid', l.no2, 'µg/m³')}
      </dl>`;
  }

  if (zeigePollen) {
    const liste = POLLEN.map(([k, n]) => [n, l.pollen ? l.pollen[k] : null]).filter(([, w]) => ok(w));
    let inhalt;
    if (!liste.length) {
      inhalt = '<p class="hinweis">Für diesen Ort gibt es keine Pollendaten (nur in Europa verfügbar).</p>';
    } else {
      const aktiv = liste.filter(([, w]) => pollenStufe(w) > 0);
      inhalt = aktiv.length
        ? `<div class="pollen">${aktiv.map(([n, w]) => `<span class="pollen-chip" style="border-color:${STUFENFARBE[pollenStufe(w)]}"><i style="background:${STUFENFARBE[pollenStufe(w)]}"></i>${n}: ${STUFENNAME[pollenStufe(w)]}</span>`).join('')}</div>`
        : '<p class="hinweis">Zurzeit kaum Pollen in der Luft.</p>';
    }
    teile += `${zeigeLuft ? '<h3 class="luft-h3">Pollen (nächste 24 Std.)</h3>' : '<p class="hinweis">Höchster Wert der nächsten 24 Stunden</p>'}${inhalt}`;
  }
  if (!teile) return '';
  return `
  <section class="karte mit-info" aria-label="Luft und Pollen">
    ${infoKnopf('infoLuft', zeigeLuft && zeigePollen ? 'Luft und Pollen' : zeigeLuft ? 'Luft' : 'Pollen', `
      ${zeigeLuft ? `<p><b>Luftqualität</b> nach dem Europäischen Luftqualitätsindex: bis 20 sehr gut, bis 40 gut, bis 60 mäßig, bis 80 schlecht, bis 100 sehr schlecht, darüber extrem schlecht. Maßgeblich ist der schlechteste Einzelwert.</p>
      <p><b>Feinstaub PM2,5 und PM10:</b> winzige Teilchen, kleiner als 2,5 bzw. 10 tausendstel Millimeter, etwa aus Verkehr, Heizungen und Holzöfen. <b>Ozon:</b> entsteht bei Sonne und Wärme, im Sommer nachmittags am höchsten. <b>Stickstoffdioxid:</b> vor allem aus Autoabgasen.</p>
      <p>Die Werte sind in Mikrogramm je Kubikmeter Luft angegeben. Sie sind berechnet, nicht vor Ort gemessen.</p>` : ''}
      ${zeigePollen ? `<p><b>Pollen:</b> höchster Wert der nächsten 24 Stunden für Birke, Gräser, Erle, Beifuß und Ambrosia. Gezeigt werden nur Pflanzen, die gerade blühen. Grobe Einstufung nach Pollenkörnern je Kubikmeter Luft: gering unter 10, mäßig bis 50, hoch bis 200, sehr hoch darüber. Pollendaten gibt es nur für Europa.</p>` : ''}
      <p>Luft und Pollen lassen sich im Menü einzeln ein- und ausschalten.</p>`)}
    <h2>${zeigeLuft && zeigePollen ? 'Luft und Pollen' : zeigeLuft ? 'Luft' : 'Pollen'}</h2>
    ${teile}
  </section>`;
}

// ---------- Modellvergleich (für die Tages-Detailseite) ----------
const MODELLNAMEN = [['icon', 'ICON (DWD)'], ['ecmwf', 'ECMWF (Europa)'], ['gfs', 'GFS (USA)']];

export function renderModelle(d, i) {
  if (!einstellung('modelle') || !d.modelle) return '';
  const zeilen = MODELLNAMEN.map(([k, name]) => {
    const m = d.modelle[k];
    if (!m || !ok(m.tmax[i]) || !ok(m.tmin[i])) return null;
    return { name, tmax: m.tmax[i], tmin: m.tmin[i], rr: m.rr[i] };
  }).filter(Boolean);
  if (zeilen.length < 2) return '';

  const maxe = zeilen.map(z => z.tmax);
  const spanne = Math.max(...maxe) - Math.min(...maxe);
  let urteil = spanne <= 2 ? 'Die Modelle sind sich einig.'
    : spanne <= 4 ? 'Die Modelle weichen etwas voneinander ab.'
    : 'Die Modelle sind uneinig: Die Vorhersage ist unsicher.';
  const rr = zeilen.map(z => z.rr).filter(ok);
  if (rr.length > 1 && Math.max(...rr) >= 1 && (Math.min(...rr) < 0.2 || Math.max(...rr) - Math.min(...rr) >= 4)) {
    urteil += ' Bei der Niederschlagsmenge gibt es große Unterschiede.';
  }
  const mm = x => (ok(x) ? `${x >= 10 ? r(x) : x.toFixed(1).replace('.', ',')} mm` : '–');
  return `
  <section class="karte mit-info" aria-label="Modellvergleich">
    <h2>Modellvergleich</h2>
    ${infoKnopf('infoModelle', 'Modellvergleich', `
      <p>Drei große Wettermodelle berechnen das Wetter unabhängig voneinander: ICON vom Deutschen Wetterdienst, ECMWF vom Europäischen Zentrum für Wettervorhersage und GFS vom amerikanischen Wetterdienst.</p>
      <p>Liegen ihre Werte nah beieinander, ist die Vorhersage recht sicher. Weichen sie stark voneinander ab, kann es auch ganz anders kommen.</p>
      <p>Die übrigen Werte der App stammen aus einer automatischen Auswahl des besten Modells für den Ort.</p>`)}
    <div class="modelle">
      <span></span><small>Tief</small><small>Hoch</small><small>Regen</small>
      ${zeilen.map(z => `<b>${esc(z.name)}</b><span>${grad(z.tmin)}</span><span>${grad(z.tmax)}</span><span class="rr">${mm(z.rr)}</span>`).join('')}
    </div>
    <p class="hinweis">${esc(urteil)} Spanne der Höchstwerte: ${r(tempSpanne(spanne))}°.</p>
  </section>`;
}
