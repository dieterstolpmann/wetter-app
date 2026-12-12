// Diagramm-Seite: zwei frei wählbare Verläufe übereinander (gemeinsame Zeitachse), wählbar nach Zeitschritt.
import { tempZahl, windZahl, windEinheit } from './einheiten.js';
import { einheit, diaWahl, setzeDiaWahl, diaZoom, setzeDiaZoom } from './store.js';

const $ = id => document.getElementById(id);
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);
const mittel = l => l.reduce((s, x) => s + x, 0) / l.length;
const summe = l => l.reduce((s, x) => s + x, 0);
const hoechst = l => Math.max(...l);
const zahl = (x, n = 0) => (Math.abs(x) < 0.5 / 10 ** n ? 0 : x).toLocaleString('de-DE', { minimumFractionDigits: n, maximumFractionDigits: n });

const GELB = '#ffd54a', BLAU = '#6ec1ff', WEISS = '#ffffff';

// Je Diagramm eine Liste von Reihen: Spalte der Stundenwerte, Zusammenfassung, Form, Farbe.
// Reihen mit „zweite: true“ haben eine eigene Skala rechts (in mm), „prozent: true“ nutzt rechts 0–100 %.
// Optional je Reihe: um (Umrechnung), einheit, stellen – sonst gelten die Werte des Diagramms.
const ARTEN = {
  tempregen: { name: 'Temperatur & Niederschlag', kurz: 'Temp. & Niederschlag', gruppen: [{ n: 2, stapel: true }, { n: 2, unter: true }], einheit: () => (einheit('temp') === 'f' ? '°F' : '°C'), um: tempZahl, reihen: [
    { feld: 'temperature_2m', fasse: mittel, form: 'linie', farbe: GELB, name: 'Temp.' },
    { feld: 'apparent_temperature', fasse: mittel, form: 'band', farbe: WEISS, name: 'Gefühlt', bandZu: 0 },
    { feld: 'precipitation', fasse: summe, form: 'balken', farbe: BLAU, name: 'Menge', zweite: true, um: x => x, einheit: () => 'mm', stellen: 1, deckung: 3 },
    { feld: 'precipitation_probability', fasse: hoechst, form: 'hinter', farbe: BLAU, name: 'Wahrscheinlichkeit', prozent: true, ohneAchse: true }],
    info: 'Gelbe Linie: Temperatur in 2 m Höhe (Skala links). Helles Band: Abstand zur gefühlten Temperatur (Mit Wind und Feuchte). Blaue Balken: Niederschlagsmenge im Zeitraum (Skala rechts, in mm). Je kräftiger Balken und Hintergrundstreifen, desto wahrscheinlicher der Niederschlag. Die genauen Zahlen stehen beim Antippen oben.' },
  temp: { name: 'Temperatur', einzug: true, einheit: () => (einheit('temp') === 'f' ? '°F' : '°C'), um: tempZahl, reihen: [
    { feld: 'temperature_2m', fasse: mittel, form: 'linie', farbe: GELB, name: 'Temp.' },
    { feld: 'apparent_temperature', fasse: mittel, form: 'strich', farbe: WEISS, name: 'Gefühlt' }],
    info: 'Temperatur in 2 m Höhe und gefühlte Temperatur (mit Wind und Feuchte).' },
  regen: { name: 'Niederschlag', einzug: true, gruppen: [{ n: 2, stapel: true }], einheit: () => 'mm', um: x => x, vonNull: true, stellen: 1, mindestMax: 2, reihen: [
    { feld: 'precipitation', fasse: summe, form: 'balken', farbe: BLAU, name: 'Menge' },
    { feld: 'precipitation_probability', fasse: hoechst, form: 'linie', farbe: WEISS, name: 'Wahrscheinlichkeit', prozent: true }],
    info: 'Balken: Niederschlagsmenge im Zeitraum (Skala links). Linie: Wahrscheinlichkeit in Prozent (Skala rechts).' },
  wind: { name: 'Wind & Böen', gruppen: [{ n: 2, stapel: true }], einheit: windEinheit, um: windZahl, vonNull: true, reihen: [
    { feld: 'wind_speed_10m', fasse: mittel, form: 'balken', farbe: BLAU, name: 'Wind' },
    { feld: 'wind_gusts_10m', fasse: hoechst, form: 'linie', farbe: GELB, name: 'Böen' }],
    info: 'Balken: mittlere Windgeschwindigkeit. Linie: stärkste Böe im Zeitraum.' },
  sonne: { name: 'Sonne & Wolken', gruppen: [{ n: 2, stapel: true }], einheit: s => (s === 1 ? 'Min.' : 'Std.'), um: (x, s) => x / (s === 1 ? 60 : 3600), vonNull: true, stellen: 1, reihen: [
    { feld: 'sunshine_duration', fasse: summe, form: 'balken', farbe: GELB, name: 'Sonne' },
    { feld: 'cloud_cover', fasse: mittel, form: 'linie', farbe: WEISS, name: 'Bewölkung', prozent: true }],
    info: 'Balken: Sonnenscheindauer im Zeitraum (Skala links). Linie: Anteil des Himmels, der von Wolken bedeckt ist, in Prozent (Skala rechts).' },
  druckfeuchte: { name: 'Luftdruck & -feuchte', gruppen: [{ n: 2, stapel: true }], einheit: () => 'hPa', um: x => x, reihen: [
    { feld: 'pressure_msl', fasse: mittel, form: 'linie', farbe: GELB, name: 'Luftdruck' },
    { feld: 'relative_humidity_2m', fasse: mittel, form: 'linie', farbe: BLAU, name: 'Feuchte', prozent: true }],
    info: 'Gelbe Linie: Luftdruck auf Meereshöhe (Skala links, in hPa). Fallender Druck kündigt oft schlechteres Wetter an. Blaue Linie: relative Luftfeuchte in 2 m Höhe (Skala rechts, in Prozent).' },
};
// Früher gespeicherte Namen von Diagrammen, die es nicht mehr einzeln gibt, gehen im Kombi-Diagramm auf.
const FRUEHER = { wolken: 'sonne', druck: 'druckfeuchte', feuchte: 'druckfeuchte' };
const SCHRITTE = [[1, 'stündlich', 18], [3, '3-stündlich', 22], [12, '12-stündlich', 30]]; // Stunden, Name, Spaltenbreite
const STANDARD = ['tempregen', 'sonne'];

let holeDaten = () => null, holeOrt = () => null;
let schritt = 3, offen = false;
// Gewählte Diagramme (oben, unten). Gespeicherte Namen, die es nicht mehr gibt (z. B. das frühere „wolken“), werden ersetzt.
let wahl = diaWahl().map((k, i) => (ARTEN[k] ? k : ARTEN[FRUEHER[k]] ? FRUEHER[k] : STANDARD[i]));
let ziehEnde = 0; // Zeitpunkt, an dem zuletzt mit der Maus gezogen wurde
let felder = []; // je Feld: { el, punkte: [{ zeit, werte[] }] }

const wochentag = iso => new Intl.DateTimeFormat('de-DE', { weekday: 'short', timeZone: 'UTC' })
  .format(new Date(iso.slice(0, 10) + 'T00:00:00Z')).replace('.', '');

function fasseZusammen(d, a) {
  const h = d.hourly, liste = [];
  for (let i = 0; i < h.time.length; i += schritt) {
    liste.push({ zeit: h.time[i], werte: a.reihen.map(r => {
      const l = (h[r.feld] || []).slice(i, i + schritt).filter(ok);
      if (!l.length) return null;
      const w = r.fasse(l);
      return r.prozent ? w : (r.um || a.um)(w, schritt);
    }) });
  }
  return liste;
}

// "schöne" Schrittweite für etwa fünf Skalenstriche
function stufe(spanne, n) {
  const roh = spanne / n, z = 10 ** Math.floor(Math.log10(roh));
  return [1, 2, 2.5, 5, 10].map(f => f * z).find(s => s >= roh);
}

// Skala der linken Achse (zweite = false) oder der mm-Achse rechts (zweite = true).
function skala(a, punkte, n, zweite = false) {
  const alle = punkte.flatMap(p => p.werte.filter((w, k) => ok(w) && !a.reihen[k].prozent && !!a.reihen[k].zweite === zweite));
  if (!alle.length) return zweite ? { min: 0, max: 1, marken: [0, 1], stellen: 0 } : null;
  let min = a.vonNull || zweite ? 0 : Math.min(...alle), max = a.fest || Math.max(a.mindestMax || (zweite ? 4 : 1), ...alle);
  if (max - min < 1) max = min + 1;
  const s = stufe(max - min, n);
  min = Math.floor(min / s) * s;
  max = a.fest || Math.ceil(max / s) * s;
  const marken = [];
  for (let v = min; v <= max + s / 100; v += s) marken.push(v);
  return { min, max, marken, stellen: s % 1 ? 1 : 0 };
}

const ZOOM_MIN = 0.2, ZOOM_MAX = 4;
let zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, diaZoom())); // Streckung der Zeitachse (gilt für beide Diagramme), wird gemerkt
const breiteSchritt = () => SCHRITTE.find(x => x[0] === schritt)[2] * zoom;

// Zurücksetzen nur dann „aktiv“, wenn gezoomt ist
const zoomKnopfAnzeigen = () => $('diaReset').classList.toggle('blass', Math.abs(zoom - 1) < 0.01);

// Zeitachse stauchen oder strecken. mitte = Stelle im sichtbaren Ausschnitt (in Pixeln), die an ihrem Platz bleiben soll;
// pos = dort liegender Zeitpunkt in Spalten (Standard: wie es gerade ist).
function setzeZoom(neu, mitte, pos) {
  const rollen = felder[0].el.querySelector('.dia-rollen');
  if (mitte === undefined) mitte = rollen.clientWidth / 2;
  if (pos === undefined) pos = (rollen.scrollLeft + mitte) / breiteSchritt();
  zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, neu));
  setzeDiaZoom(zoom);
  zoomKnopfAnzeigen();
  zeichne(false, true, Math.max(0, pos * breiteSchritt() - mitte));
}

function zeichneFeld(f, d, k) {
  const a = ARTEN[wahl[k]];
  const rollen = f.el.querySelector('.dia-rollen'), achse = f.el.querySelector('.dia-achse'), achse2 = f.el.querySelector('.dia-achse2');
  f.el.querySelector('.dia-wahl span').textContent = a.kurz || a.name;
  f.punkte = d ? fasseZusammen(d, a) : [];
  const H = f.H = Math.max(110, rollen.clientHeight - 4), oben = 14, unten = 34;
  const sk = f.punkte.length ? skala(a, f.punkte, H > 260 ? 5 : 3) : null;
  if (!sk) {
    rollen.innerHTML = '<p class="hinweis">Noch keine Daten. Bitte einmal aktualisieren ⟳.</p>';
    achse.innerHTML = achse2.innerHTML = f.el.querySelector('.dia-werte').innerHTML = '';
    return;
  }
  const breite = breiteSchritt(), W = f.punkte.length * breite;
  const y = v => oben + (H - oben - unten) * (1 - (v - sk.min) / (sk.max - sk.min));
  const yProzent = v => oben + (H - oben - unten) * (1 - v / 100);
  const sk2 = a.reihen.some(r => r.zweite) ? skala(a, f.punkte, H > 260 ? 4 : 3, true) : null;
  const y2 = v => oben + (H - oben - unten) * (1 - (v - sk2.min) / (sk2.max - sk2.min));
  const x = i => i * breite + breite / 2;

  let gitter = sk.marken.map(v => `<line x1="0" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="#fff" opacity=".14"/>`).join('');
  let zeitachse = '';
  // Stundenzahlen an der Zeitachse: so oft, wie sie nebeneinander noch Platz haben (Tage stehen ohnehin dabei).
  const stundenAbstand = [1, 2, 3, 6, 12].find(s => s % schritt === 0 && s / schritt * breite >= 40) || 0;
  f.punkte.forEach((p, i) => {
    const std = +p.zeit.slice(11, 13);
    if (std === 0) {
      gitter += `<line x1="${i * breite}" x2="${i * breite}" y1="${oben}" y2="${H - 4}" stroke="#fff" opacity=".4"/>`;
      zeitachse += `<text x="${i * breite + 4}" y="${H - 5}" class="dg-wert">${wochentag(p.zeit)} ${p.zeit.slice(8, 10)}.</text>`;
    }
    if (stundenAbstand && std % stundenAbstand === 0) zeitachse += `<text x="${x(i)}" y="${H - 20}" text-anchor="middle" class="dg-achse">${std}</text>`;
  });

  // Balken zuerst zeichnen, damit Linien darüber liegen.
  // Reihenfolge: Hintergrundstreifen, Band, Balken, zuletzt Linien (liegen oben).
  const rang = r => ({ hinter: 0, band: 1, balken: 2 })[r.form] ?? 3;
  const formen = a.reihen.map((r, j) => ({ r, j })).sort((p, q) => rang(p.r) - rang(q.r)).map(({ r, j }) => {
    const yy = r.prozent ? yProzent : r.zweite ? y2 : y;
    if (r.form === 'hinter') { // Streifen über die ganze Höhe, Stärke = Wahrscheinlichkeit
      return f.punkte.map((p, i) => ok(p.werte[j]) && p.werte[j] > 0
        ? `<rect x="${i * breite}" y="${oben}" width="${breite}" height="${H - oben - unten}" fill="${r.farbe}" opacity="${(0.04 + 0.26 * p.werte[j] / 100).toFixed(2)}"/>` : '').join('');
    }
    if (r.form === 'band') { // Fläche zwischen der Bezugslinie (bandZu) und dieser Reihe
      return f.punkte.slice(0, -1).map((p, i) => {
        const q = f.punkte[i + 1], v = [p.werte[r.bandZu], p.werte[j], q.werte[j], q.werte[r.bandZu]];
        if (!v.every(ok)) return '';
        const pt = [[x(i), y(v[0])], [x(i), y(v[1])], [x(i + 1), y(v[2])], [x(i + 1), y(v[3])]];
        return `<polygon points="${pt.map(s => s.map(n => n.toFixed(1)).join(',')).join(' ')}" fill="${r.farbe}" opacity=".3" stroke="${r.farbe}" stroke-opacity=".3" stroke-width=".6"/>`;
      }).join('');
    }
    if (r.form === 'balken') {
      const grund = r.zweite ? y2(sk2.min) : yy(sk.min);
      return f.punkte.map((p, i) => {
        const w = p.werte[j];
        if (!ok(w) || w <= 0) return '';
        const wahr = r.deckung !== undefined ? p.werte[r.deckung] : null; // Stärke nach Wahrscheinlichkeit
        const deck = ok(wahr) ? 0.35 + 0.6 * wahr / 100 : 0.75;
        return `<rect x="${i * breite + 2}" y="${yy(w)}" width="${Math.max(1, breite - 4)}" height="${Math.max(1, grund - yy(w))}" rx="2" fill="${r.farbe}" opacity="${deck.toFixed(2)}"/>`;
      }).join('');
    }
    let pfad = '', neu = true;
    f.punkte.forEach((p, i) => {
      const w = p.werte[j];
      if (!ok(w)) { neu = true; return; }
      pfad += `${neu ? 'M' : 'L'}${x(i)} ${yy(w).toFixed(1)}`;
      neu = false;
    });
    return `<path d="${pfad}" fill="none" stroke="${r.farbe}" stroke-width="${r.form === 'strich' ? 1.4 : 2.4}"${r.form === 'strich' ? ' stroke-dasharray="4 3" opacity=".8"' : ''} stroke-linejoin="round"/>`;
  }).join('');

  rollen.innerHTML = `<svg width="${W}" height="${H}" role="img" aria-label="Verlauf ${a.name}">${gitter}${formen}<line class="dia-marke" y1="${oben}" y2="${H - unten}" stroke="#fff" stroke-dasharray="3 3" x1="-9" x2="-9"/>${zeitachse}</svg>`;
  const seitenAchse = (marken, yy, text, farbe) => `<svg width="38" height="${H}">${marken.map(v => `<text x="19" y="${yy(v) + 4}" text-anchor="middle" class="dg-achse"${farbe ? ` fill="${farbe}"` : ''}>${text(v)}</text>`).join('')}</svg>`;
  achse.innerHTML = seitenAchse(sk.marken, y, v => zahl(v, sk.stellen));
  const mitProzent = a.reihen.some(r => r.prozent && !r.ohneAchse);
  // Rechts bis zu zwei Skalen nebeneinander: mm (blau) und Prozent.
  achse2.innerHTML = (sk2 ? seitenAchse(sk2.marken, y2, v => zahl(v, sk2.stellen), mitProzent ? BLAU : '') : '')
    + (mitProzent ? seitenAchse([0, 25, 50, 75, 100], yProzent, v => `${v}%`, sk2 ? '#9be37a' : '') : '');
  achse2.style.display = mitProzent || sk2 ? 'flex' : 'none';
  achse2.hidden = !mitProzent && !sk2;
}

function zeichne(zuJetzt, nochmal = true, linksNeu = null) {
  const d = holeDaten();
  $('diaOrt').textContent = holeOrt()?.name || 'Ort wählen';
  $('diaSchritt').innerHTML = SCHRITTE.map(([s, n]) => `<button data-schritt="${s}"${s === schritt ? ' class="an"' : ''}>${n}</button>`).join('');
  $('infoDia').innerHTML = `<p>Zwei Diagramme übereinander mit gemeinsamer Zeitachse. Oben und unten wählst du selbst, was angezeigt wird. Die Auswahl wird gemerkt.</p><p>Die Zeitachse lässt sich mit + und − (oder mit zwei Fingern, am PC mit Strg und Mausrad) stauchen und strecken.</p>`
    + wahl.map(k => `<p><b>${ARTEN[k].name}:</b> ${ARTEN[k].info}</p>`).join('');
  const vorher = felder[0].el.querySelector('.dia-rollen').scrollLeft;
  felder.forEach((f, k) => zeichneFeld(f, d, k));
  if (!d || !felder[0].punkte.length) { $('diaZeit').textContent = ''; return; }

  // Start: der Zeitraum, in dem "jetzt" liegt
  let jetzt = 0;
  felder[0].punkte.forEach((p, i) => { if (p.zeit <= d.current.time) jetzt = i; });
  const links = zuJetzt ? Math.max(0, (jetzt - 1) * breiteSchritt()) : linksNeu ?? vorher;
  felder.forEach(f => { f.el.querySelector('.dia-rollen').scrollLeft = links; });
  zeigeWerte(jetzt);
  // Die Kopfzeile wird erst jetzt mit Werten gefüllt und kann dadurch höher werden: dann einmal neu zeichnen.
  if (nochmal && felder.some(f => Math.max(110, f.el.querySelector('.dia-rollen').clientHeight - 4) !== f.H)) {
    zeichne(zuJetzt, false, linksNeu);
  }
}

function zeigeWerte(i) {
  const p0 = felder[0].punkte[i];
  if (!p0) return;
  const von = +p0.zeit.slice(11, 13);
  // Zwei Teile, die nie in sich umbrechen: Wenn die Zeile zu eng wird, steht „12–15 Uhr“ komplett in der zweiten Zeile.
  $('diaZeit').innerHTML = `<span>${wochentag(p0.zeit)} ${p0.zeit.slice(8, 10)}.${p0.zeit.slice(5, 7)}. ·</span> <span>${von}${schritt > 1 ? '–' + (von + schritt) : ''} Uhr</span>`;
  const mitte = i * breiteSchritt() + breiteSchritt() / 2;
  felder.forEach((f, k) => {
    const p = f.punkte[i], a = ARTEN[wahl[k]];
    if (!p) return;
    const teile = a.reihen.map((r, j) => {
      const w = p.werte[j];
      const text = !ok(w) ? '–' : r.prozent ? `${zahl(w)} %` : `${zahl(w, r.stellen ?? a.stellen ?? 0)} ${(r.einheit || a.einheit)(schritt)}`;
      return `<span><i style="background:${r.farbe}"></i>${r.name}: <b>${text}</b></span>`;
    });
    // Anordnung der Werte: ohne „gruppen“ der Reihe nach, sonst in Gruppen (stapel = untereinander, unter = eigene Zeile darunter).
    let html = '', ab = 0;
    for (const g of a.gruppen || [{ n: teile.length, stapel: true }]) {
      const inhalt = teile.slice(ab, ab += g.n).join('');
      html += g.fliess ? inhalt : `<div class="dia-gr${g.stapel ? ' stapel' : ''}${g.unter ? ' unter' : ''}">${inhalt}</div>`;
    }
    f.el.querySelector('.dia-werte').innerHTML = html;
    const marke = f.el.querySelector('.dia-marke');
    if (marke) { marke.setAttribute('x1', mitte); marke.setAttribute('x2', mitte); }
  });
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
  felder = [...document.querySelectorAll('#diaSeite .dia-feld')].map(el => ({ el, punkte: [] }));
  // Eigene Auswahlliste: Kombi-Diagramme als normale Zeilen, ihre Einzeldiagramme (einzug) eingerückt darunter.
  const menueZu = () => felder.forEach(g => { g.el.querySelector('.dia-menue').hidden = true; });
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.dia-wahlbox')) menueZu(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') menueZu(); });
  felder.forEach((f, k) => {
    const knopf = f.el.querySelector('.dia-wahl'), menue = f.el.querySelector('.dia-menue');
    menue.classList.toggle('nach-oben', k > 0); // unteres Feld: Liste nach oben aufklappen
    menue.innerHTML = Object.entries(ARTEN).map(([key, x]) => `<button role="option" data-art="${key}"${x.einzug ? ' class="unter"' : ''}>${x.kurz || x.name}</button>`).join('');
    knopf.addEventListener('click', () => {
      const war = menue.hidden;
      menueZu();
      menue.hidden = !war;
      menue.querySelectorAll('button').forEach(b => b.classList.toggle('an', b.dataset.art === wahl[k]));
    });
    menue.addEventListener('click', e => {
      const key = e.target.closest('button')?.dataset.art;
      if (!key) return;
      wahl[k] = key; setzeDiaWahl(wahl); menueZu(); zeichne(false);
    });
    const rollen = f.el.querySelector('.dia-rollen');
    // Beide Diagramme laufen zusammen: wer gewischt wird, zieht das andere mit.
    rollen.addEventListener('scroll', () => felder.forEach(g => {
      const r = g.el.querySelector('.dia-rollen');
      if (r !== rollen && r.scrollLeft !== rollen.scrollLeft) r.scrollLeft = rollen.scrollLeft;
    }));
    // Am PC: mit gedrückter Maustaste ziehen und mit dem Mausrad seitlich bewegen (Touch scrollt von selbst).
    let zug = null;
    rollen.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      zug = { x: e.clientX, links: rollen.scrollLeft, bewegt: false };
      rollen.setPointerCapture(e.pointerId);
    });
    rollen.addEventListener('pointermove', e => {
      if (!zug) return;
      const dx = e.clientX - zug.x;
      if (Math.abs(dx) > 4) zug.bewegt = true;
      if (zug.bewegt) rollen.scrollLeft = zug.links - dx;
    });
    const zugEnde = () => { if (zug && zug.bewegt) ziehEnde = Date.now(); zug = null; };
    rollen.addEventListener('pointerup', zugEnde);
    rollen.addEventListener('pointercancel', zugEnde);
    rollen.addEventListener('wheel', e => {
      if (e.ctrlKey) { // Strg + Mausrad (und Pinch auf dem Touchpad): Zeitachse stauchen/strecken, Mauszeiger bleibt an seiner Stelle
        const mitte = e.clientX - rollen.getBoundingClientRect().left;
        setzeZoom(zoom * (e.deltaY < 0 ? 1.15 : 1 / 1.15), mitte, (rollen.scrollLeft + mitte) / breiteSchritt());
        e.preventDefault();
      } else if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { rollen.scrollLeft += e.deltaY; e.preventDefault(); }
    }, { passive: false });
    // Am Handy: mit zwei Fingern zusammen- oder auseinanderziehen. Mit einem Finger scrollt das Handy weiter von selbst.
    let kneif = null;
    const abstand = t => Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY);
    rollen.addEventListener('touchstart', e => {
      if (e.touches.length !== 2) return;
      const mitte = (e.touches[0].clientX + e.touches[1].clientX) / 2 - rollen.getBoundingClientRect().left;
      kneif = { d: abstand(e.touches), z: zoom, mitte, pos: (rollen.scrollLeft + mitte) / breiteSchritt(), warten: false };
    }, { passive: true });
    rollen.addEventListener('touchmove', e => {
      if (!kneif || e.touches.length !== 2) return;
      if (e.cancelable) e.preventDefault();
      kneif.neu = kneif.z * abstand(e.touches) / kneif.d;
      if (kneif.warten) return;
      kneif.warten = true; // höchstens einmal pro Bild neu zeichnen
      requestAnimationFrame(() => { kneif.warten = false; setzeZoom(kneif.neu, kneif.mitte, kneif.pos); });
    }, { passive: false });
    const kneifEnde = e => { if (kneif && e.touches.length < 2) { kneif = null; ziehEnde = Date.now(); } };
    rollen.addEventListener('touchend', kneifEnde);
    rollen.addEventListener('touchcancel', kneifEnde);
    rollen.addEventListener('click', e => {
      if (Date.now() - ziehEnde < 300) return; // Ziehen ist kein Antippen
      const svg = rollen.querySelector('svg');
      if (!svg) return;
      zeigeWerte(Math.min(f.punkte.length - 1, Math.max(0, Math.floor((e.clientX - svg.getBoundingClientRect().left) / breiteSchritt()))));
    });
  });
  // Beim Zurück aus dem Radar steht wieder {dia:true} im Verlauf, dann bleibt die Seite offen.
  window.addEventListener('popstate', () => { if (offen && !history.state?.dia) { schliesse(); beiWechsel(); } });
  $('diaOrtKnopf').addEventListener('click', () => $('btnOrte').click());
  zoomKnopfAnzeigen();
  $('diaReset').addEventListener('click', () => setzeZoom(1));
  $('diaPlus').addEventListener('click', () => setzeZoom(zoom * 1.3));
  $('diaMinus').addEventListener('click', () => setzeZoom(zoom / 1.3));
  $('diaSchritt').addEventListener('click', e => { const s = +e.target.dataset.schritt; if (s) { schritt = s; zeichne(true); } });
  window.addEventListener('resize', () => aktualisiereDiagramme());
}
