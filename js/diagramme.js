// Diagramm-Seite: Verläufe über alle Vorhersagetage, wählbar nach Wert und Zeitschritt.
import { tempZahl, windZahl, windEinheit } from './einheiten.js';
import { einheit } from './store.js';

const $ = id => document.getElementById(id);
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);
const mittel = l => l.reduce((s, x) => s + x, 0) / l.length;
const summe = l => l.reduce((s, x) => s + x, 0);
const hoechst = l => Math.max(...l);
const zahl = (x, n = 0) => (Math.abs(x) < 0.5 / 10 ** n ? 0 : x).toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

const GELB = '#ffd54a', BLAU = '#6ec1ff', WEISS = '#ffffff';

// Je Diagramm eine Liste von Reihen: Spalte der Stundenwerte, Zusammenfassung, Form, Farbe.
const ARTEN = {
  temp: { name: 'Temperatur', einheit: () => (einheit('temp') === 'f' ? '°F' : '°C'), um: tempZahl, reihen: [
    { feld: 'temperature_2m', fasse: mittel, form: 'linie', farbe: GELB, name: 'Temperatur' },
    { feld: 'apparent_temperature', fasse: mittel, form: 'strich', farbe: WEISS, name: 'Gefühlt' }],
    info: 'Temperatur in 2 m Höhe und gefühlte Temperatur (mit Wind und Feuchte).' },
  regen: { name: 'Niederschlag', einheit: () => 'mm', um: x => x, vonNull: true, stellen: 1, mindestMax: 2, reihen: [
    { feld: 'precipitation', fasse: summe, form: 'balken', farbe: BLAU, name: 'Menge' },
    { feld: 'precipitation_probability', fasse: hoechst, form: 'linie', farbe: WEISS, name: 'Wahrscheinlichkeit', prozent: true }],
    info: 'Balken: Niederschlagsmenge im Zeitraum (Skala links). Linie: Wahrscheinlichkeit in Prozent (Skala rechts).' },
  wind: { name: 'Wind', einheit: windEinheit, um: windZahl, vonNull: true, reihen: [
    { feld: 'wind_speed_10m', fasse: mittel, form: 'balken', farbe: BLAU, name: 'Wind' },
    { feld: 'wind_gusts_10m', fasse: hoechst, form: 'linie', farbe: GELB, name: 'Böen' }],
    info: 'Balken: mittlere Windgeschwindigkeit. Linie: stärkste Böe im Zeitraum.' },
  sonne: { name: 'Sonnenschein', einheit: s => (s === 1 ? 'Min.' : 'Std.'), um: (x, s) => x / (s === 1 ? 60 : 3600), vonNull: true, stellen: 1, reihen: [
    { feld: 'sunshine_duration', fasse: summe, form: 'balken', farbe: GELB, name: 'Sonne' }],
    info: 'Sonnenscheindauer im Zeitraum.' },
  wolken: { name: 'Bewölkung', einheit: () => '%', um: x => x, vonNull: true, fest: 100, reihen: [
    { feld: 'cloud_cover', fasse: mittel, form: 'linie', farbe: WEISS, name: 'Bewölkung' }],
    info: 'Anteil des Himmels, der von Wolken bedeckt ist.' },
  feuchte: { name: 'Luftfeuchte', einheit: () => '%', um: x => x, vonNull: true, fest: 100, reihen: [
    { feld: 'relative_humidity_2m', fasse: mittel, form: 'linie', farbe: BLAU, name: 'Luftfeuchte' }],
    info: 'Relative Luftfeuchte in 2 m Höhe.' },
  druck: { name: 'Luftdruck', einheit: () => 'hPa', um: x => x, reihen: [
    { feld: 'pressure_msl', fasse: mittel, form: 'linie', farbe: GELB, name: 'Luftdruck' }],
    info: 'Luftdruck auf Meereshöhe. Fallender Druck kündigt oft schlechteres Wetter an.' },
};
const SCHRITTE = [[1, 'stündlich', 18], [3, '3-stündlich', 22], [12, '12-stündlich', 30]]; // Stunden, Name, Spaltenbreite

let holeDaten = () => null, holeOrt = () => null;
let art = 'temp', schritt = 3, offen = false;
let punkte = []; // { zeit, werte[] } der aktuellen Zeichnung

const wochentag = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace('.', '');

function fasseZusammen(d, a) {
  const h = d.hourly, liste = [];
  for (let i = 0; i < h.time.length; i += schritt) {
    liste.push({ zeit: h.time[i], werte: a.reihen.map(r => {
      const l = (h[r.feld] || []).slice(i, i + schritt).filter(ok);
      if (!l.length) return null;
      const w = r.fasse(l);
      return r.prozent ? w : a.um(w, schritt);
    }) });
  }
  return liste;
}

// "schöne" Schrittweite für etwa fünf Skalenstriche
function stufe(spanne) {
  const roh = spanne / 5, z = 10 ** Math.floor(Math.log10(roh));
  return [1, 2, 2.5, 5, 10].map(f => f * z).find(s => s >= roh);
}

function skala(a) {
  const alle = punkte.flatMap(p => p.werte.filter((w, k) => ok(w) && !a.reihen[k].prozent));
  if (!alle.length) return null;
  let min = a.vonNull ? 0 : Math.min(...alle), max = a.fest || Math.max(a.mindestMax || 1, ...alle);
  if (max - min < 1) max = min + 1;
  const s = stufe(max - min);
  min = Math.floor(min / s) * s;
  max = a.fest || Math.ceil(max / s) * s;
  const marken = [];
  for (let v = min; v <= max + s / 100; v += s) marken.push(v);
  return { min, max, marken, stellen: s % 1 ? 1 : 0 };
}

function zeichne(zuJetzt) {
  const d = holeDaten(), a = ARTEN[art];
  $('diaOrt').textContent = holeOrt()?.name || 'Ort wählen';
  $('diaArten').innerHTML = Object.entries(ARTEN).map(([k, x]) => `<button class="chip${k === art ? ' an' : ''}" data-art="${k}">${x.name}</button>`).join('');
  $('diaSchritt').innerHTML = SCHRITTE.map(([s, n]) => `<button data-schritt="${s}"${s === schritt ? ' class="an"' : ''}>${n}</button>`).join('');
  $('infoDia').textContent = a.info;
  const rollen = $('diaRollen'), vorher = rollen.scrollLeft;
  punkte = d ? fasseZusammen(d, a) : [];
  const sk = punkte.length ? skala(a) : null;
  if (!sk) {
    rollen.innerHTML = '<p class="hinweis">Noch keine Daten. Bitte einmal aktualisieren ⟳.</p>';
    $('diaAchse').innerHTML = $('diaAchse2').innerHTML = $('diaWerte').innerHTML = '';
    return;
  }
  const breite = SCHRITTE.find(x => x[0] === schritt)[2];
  const H = Math.max(220, rollen.clientHeight - 4), oben = 14, unten = 34, W = punkte.length * breite;
  const y = v => oben + (H - oben - unten) * (1 - (v - sk.min) / (sk.max - sk.min));
  const yProzent = v => oben + (H - oben - unten) * (1 - v / 100);
  const x = i => i * breite + breite / 2;

  let gitter = sk.marken.map(v => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" opacity=".14"/>`).join('');
  let achse = '';
  punkte.forEach((p, i) => {
    const std = +p.zeit.slice(11, 13);
    if (std === 0) {
      gitter += `<line x1="${i * breite}" x2="${i * breite}" y1="${oben}" y2="${H - 4}" stroke="#fff" opacity=".4"/>`;
      achse += `<text x="${i * breite + 4}" y="${H - 5}" class="dg-wert">${wochentag(p.zeit)} ${p.zeit.slice(8, 10)}.</text>`;
    }
    if (schritt < 12 && std % (schritt === 1 ? 3 : 6) === 0) achse += `<text x="${x(i)}" y="${H - 20}" text-anchor="middle" class="dg-achse">${std}</text>`;
  });

  const formen = a.reihen.map((r, k) => {
    const yy = r.prozent ? yProzent : y;
    if (r.form === 'balken') {
      return punkte.map((p, i) => {
        const w = p.werte[k];
        if (!ok(w) || w <= 0) return '';
        return `<rect x="${i * breite + 2}" y="${yy(w)}" width="${breite - 4}" height="${Math.max(1, yy(sk.min) - yy(w))}" rx="2" fill="${r.farbe}" opacity=".75"/>`;
      }).join('');
    }
    let pfad = '', neu = true;
    punkte.forEach((p, i) => {
      const w = p.werte[k];
      if (!ok(w)) { neu = true; return; }
      pfad += `${neu ? 'M' : 'L'}${x(i)} ${yy(w).toFixed(1)}`;
      neu = false;
    });
    return `<path d="${pfad}" fill="none" stroke="${r.farbe}" stroke-width="${r.form === 'strich' ? 1.4 : 2.4}"${r.form === 'strich' ? ' stroke-dasharray="4 3" opacity=".8"' : ''} stroke-linejoin="round"/>`;
  }).join('');

  rollen.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Verlauf ${a.name}">${gitter}${formen}<line id="diaMarke" y1="${oben}" y2="${H - unten}" stroke="#fff" stroke-dasharray="3 3" x1="-9" x2="-9"/>${achse}</svg>`;
  const seitenAchse = (marken, yy, text) => `<svg width="38" height="${H}">${marken.map(v => `<text x="19" y="${yy(v) + 4}" text-anchor="middle" class="dg-achse">${text(v)}</text>`).join('')}</svg>`;
  $('diaAchse').innerHTML = seitenAchse(sk.marken, y, v => zahl(v, sk.stellen));
  const mitProzent = a.reihen.some(r => r.prozent);
  $('diaAchse2').innerHTML = mitProzent ? seitenAchse([0, 25, 50, 75, 100], yProzent, v => `${v}%`) : '';
  $('diaAchse2').hidden = !mitProzent;

  // Start: der Zeitraum, in dem "jetzt" liegt
  let jetzt = 0;
  punkte.forEach((p, i) => { if (p.zeit <= d.current.time) jetzt = i; });
  rollen.scrollLeft = zuJetzt ? Math.max(0, (jetzt - 1) * breite) : vorher;
  zeigeWerte(jetzt);
}

function zeigeWerte(i) {
  const p = punkte[i], a = ARTEN[art];
  if (!p) return;
  const von = +p.zeit.slice(11, 13);
  const zeit = `${wochentag(p.zeit)} ${p.zeit.slice(8, 10)}.${p.zeit.slice(5, 7)}. · ${von}${schritt > 1 ? '–' + (von + schritt) : ''} Uhr`;
  const werte = a.reihen.map((r, k) => {
    const w = p.werte[k];
    const text = !ok(w) ? '–' : r.prozent ? `${zahl(w)} %` : `${zahl(w, a.stellen || 0)} ${a.einheit(schritt)}`;
    return `<span><i style="background:${r.farbe}"></i>${r.name}: <b>${text}</b></span>`;
  }).join('');
  $('diaWerte').innerHTML = `<small>${zeit}</small>${werte}`;
  const marke = $('diaMarke'), breite = SCHRITTE.find(x => x[0] === schritt)[2];
  if (marke) { marke.setAttribute('x1', i * breite + breite / 2); marke.setAttribute('x2', i * breite + breite / 2); }
}

function schliesse() {
  offen = false;
  $('diaSeite').hidden = true;
}

export function oeffneDiagramme() {
  if (offen) return;
  offen = true;
  $('diaSeite').hidden = false;
  history.pushState({ dia: true }, ''); // Zurück-Taste führt zur Übersicht
  zeichne(true);
}
export function schliesseDiagramme() {
  if (!offen) return;
  if (history.state && history.state.dia) history.back(); else schliesse();
}
// Nach neuen Daten, anderem Ort oder anderer Einheit neu zeichnen.
export function aktualisiereDiagramme(zuJetzt = false) {
  if (offen) zeichne(zuJetzt);
}

export function initDiagramme(datenQuelle, ortQuelle, beiWechsel) {
  holeDaten = datenQuelle;
  holeOrt = ortQuelle;
  // Beim Zurück aus dem Radar steht wieder {dia:true} im Verlauf, dann bleibt die Seite offen.
  window.addEventListener('popstate', () => { if (offen && !history.state?.dia) { schliesse(); beiWechsel(); } });
  $('diaOrtKnopf').addEventListener('click', () => $('btnOrte').click());
  $('diaArten').addEventListener('click', e => { const k = e.target.dataset.art; if (k) { art = k; zeichne(false); } });
  $('diaSchritt').addEventListener('click', e => { const s = +e.target.dataset.schritt; if (s) { schritt = s; zeichne(true); } });
  $('diaRollen').addEventListener('click', e => {
    const svg = $('diaRollen').querySelector('svg');
    if (!svg) return;
    const breite = SCHRITTE.find(x => x[0] === schritt)[2];
    zeigeWerte(Math.min(punkte.length - 1, Math.max(0, Math.floor((e.clientX - svg.getBoundingClientRect().left) / breite))));
  });
  window.addEventListener('resize', () => aktualisiereDiagramme());
}
