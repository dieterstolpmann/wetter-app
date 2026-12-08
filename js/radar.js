// Regenradar: Vollbild-Karte mit Zeitleiste und Abspielknopf.
// In Deutschland: DWD-Radar (Analyse + Vorhersage für ca. 2 Stunden). Sonst: RainViewer (die letzten 2 Stunden).
// Die Karten-Bibliothek Leaflet liegt in lib/ und wird erst beim ersten Öffnen des Radars geladen.

import { RADAR_SCHRITTE, radarSchritt, setzeRadarSchritt } from './store.js';

const DWD_WMS = 'https://maps.dwd.de/geoserver/dwd/wms';
const DWD_LAYER = 'dwd:Radar_rv_product_1x1km_ger';
const DWD_CAP = 'https://maps.dwd.de/geoserver/dwd/Radar_rv_product_1x1km_ger/wms?service=WMS&version=1.3.0&request=GetCapabilities';
const RV_JSON = 'https://api.rainviewer.com/public/weather-maps.json';
const KARTE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'; // OSM-Standardkarte, per CSS abgedunkelt (.basiskarte)
const MIN = 60000;
// Ab wann der DWD als "zu langsam" gilt und RainViewer einspringt
const DWD_ZEITLISTE_MS = 8000;   // Antwort auf die Liste der Zeitpunkte
const DWD_ERSTES_BILD_MS = 10000; // danach das erste Radarbild
const DWD_GEDULD_MS = 30000;      // wenn der DWD ausdrücklich gewünscht ist

const $ = id => document.getElementById(id);

// Grobes Gebiet, in dem das DWD-Radar Daten hat (Deutschland und Umgebung)
export const imDwdGebiet = (lat, lon) => lat >= 46.5 && lat <= 55.5 && lon >= 5 && lon <= 15.8;

// ---------- Leaflet bei Bedarf laden ----------
let leafletPromise = null;
function ladeLeaflet() {
  if (window.L) return Promise.resolve();
  if (!leafletPromise) {
    leafletPromise = new Promise((ok, nein) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = 'lib/leaflet.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = 'lib/leaflet.js';
      js.onload = ok;
      js.onerror = () => { leafletPromise = null; nein(new Error('Leaflet nicht geladen')); };
      document.head.appendChild(js);
    });
  }
  return leafletPromise;
}

// ---------- Bilderliste (Frames) ----------
async function holeJsonUndText(url, alsText, geduld = 12000) {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(geduld) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  return alsText ? antwort.text() : antwort.json();
}

// DWD: Bilder in 5-, 10- oder 15-Minuten-Schritten, von 90 Minuten vor der letzten Analyse bis zum Ende der Vorhersage.
async function dwdFrames(geduld = DWD_GEDULD_MS) {
  const xml = await holeJsonUndText(DWD_CAP, true, geduld);
  const zeit = xml.match(/<Dimension[^>]*name="time"[^>]*>([^<]*)<\/Dimension>/);
  if (!zeit) throw new Error('Keine Zeitachse');
  const [von, bis] = zeit[1].trim().split('/');
  const ende = Date.parse(bis), anfang = Date.parse(von);
  const ref = xml.match(/<Dimension[^>]*name="REFERENCE_TIME"[^>]*default="([^"]+)"/);
  const t0 = ref ? Date.parse(ref[1]) : ende - 120 * MIN; // Zeitpunkt der letzten Analyse
  const frames = [];
  const schritt = radarSchritt();
  for (let m = -90; m <= 120; m += schritt) {
    const t = t0 + m * MIN;
    if (t < anfang || t > ende) continue;
    frames.push({ zeit: t, vorhersage: t > t0, iso: new Date(t).toISOString() });
  }
  if (frames.length < 2) throw new Error('Zu wenige Bilder');
  return { quelle: 'dwd', schritt, frames, info: `DWD · Vorhersage bis ${uhr(ende)} Uhr`, zoom: 8 };
}

// RainViewer: die letzten Bilder (nur Vergangenheit), fest alle 10 Minuten.
async function rainviewerFrames() {
  const d = await holeJsonUndText(RV_JSON);
  const past = (d.radar && d.radar.past) || [];
  if (past.length < 2) throw new Error('Zu wenige Bilder');
  const frames = past.map(f => ({ zeit: f.time * 1000, vorhersage: false, url: `${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` }));
  return { quelle: 'rainviewer', schritt: 10, frames, info: 'RainViewer · letzte 2 Stunden, keine Vorhersage', zoom: 7 };
}

// RainViewer als Ersatz, weil der DWD zu langsam ist
async function ersatzFrames() {
  const d = await rainviewerFrames();
  return { ...d, ersatz: true, info: 'DWD zu langsam · RainViewer ohne Vorhersage' };
}

// wahl: null = automatisch, 'dwd' oder 'rainviewer' = vom Nutzer gewählt
async function holeFrames(ort, wahl) {
  if (wahl === 'rainviewer' || !imDwdGebiet(ort.lat, ort.lon)) return rainviewerFrames();
  if (wahl === 'dwd') return dwdFrames();
  try { return await dwdFrames(DWD_ZEITLISTE_MS); } catch { /* weiter mit RainViewer */ }
  try { return await ersatzFrames(); } catch { return dwdFrames(); } // beide träge: doch auf den DWD warten
}

// ---------- Anzeige ----------
const uhr = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
let karte = null, punkt = null;
let daten = null;       // { quelle, frames, info, zoom }
let ebenen = [];        // eine Kartenebene je Bild, erst bei Bedarf angelegt
let geladen = [];       // welche Ebenen fertig geladen sind
let ladeLauf = 0;       // bricht das Nachladen ab
let index = 0;
let timer = null;
let offen = false;
let radarOrt = null;
let ersteDa = false;    // ist schon ein Radarbild angekommen?
let auftrag = 0;        // verwirft veraltete Ladevorgänge

function ebeneFuer(frame, quelle) {
  const L = window.L;
  if (quelle === 'dwd') {
    return L.tileLayer.wms(DWD_WMS, {
      layers: DWD_LAYER, format: 'image/png', transparent: true, version: '1.3.0',
      time: frame.iso, opacity: 0, tileSize: 512, className: 'radarebene',
    });
  }
  return L.tileLayer(frame.url, { opacity: 0, maxNativeZoom: 7, maxZoom: 11, className: 'radarebene' });
}

// Ebene anlegen (falls noch nicht da) und melden, wenn ihre Bilder geladen sind.
function ebene(i) {
  if (!ebenen[i]) {
    const e = ebeneFuer(daten.frames[i], daten.quelle);
    e.on('load', () => { geladen[i] = true; ersteDa = true; });
    ebenen[i] = e.addTo(karte);
  }
  return ebenen[i];
}

// Die übrigen Bilder laden (ab dem gezeigten), höchstens drei gleichzeitig statt alle auf einmal.
function ladeNach() {
  const lauf = ++ladeLauf, n = daten.frames.length, start = index;
  let k = 0;
  const weiter = () => {
    if (lauf !== ladeLauf || !offen) return;
    while (k < n && geladen[(start + k) % n]) k++;
    const fertige = geladen.filter(Boolean).length;
    if (fertige === n) $('radarInfo').textContent = daten.info;
    if (k >= n) return;
    if (fertige < n) $('radarInfo').textContent = `Lade Bilder ${fertige} von ${n} …`;
    const i = (start + k++) % n;
    let fertig = false;
    const dann = () => { if (!fertig) { fertig = true; weiter(); } };
    ebene(i).once('load', dann);
    setTimeout(dann, 30000); // hängt ein Bild ganz, geht es trotzdem weiter
  };
  for (let j = 0; j < 3; j++) weiter();
}

function zeigeBild(i) {
  if (!daten) return;
  const neu = ebene(i);
  // Das vorige Bild bleibt stehen, bis das neue da ist (kein Aufblitzen der leeren Karte).
  const wechsel = () => { if (index === i) ebenen.forEach((e, k) => e && e.setOpacity(k === i ? 0.8 : 0)); };
  index = i;
  if (geladen[i]) wechsel(); else neu.once('load', wechsel);
  const f = daten.frames[i];
  const diff = Math.round((f.zeit - Date.now()) / MIN);
  const rel = Math.abs(diff) <= 7 ? 'jetzt' : diff > 0 ? `in ${diff} Min.` : `vor ${-diff} Min.`;
  $('radarZeit').textContent = `${uhr(f.zeit)} Uhr · ${rel}`;
  $('radarBadge').textContent = f.vorhersage ? 'Vorhersage' : '';
  $('radarBadge').hidden = !f.vorhersage;
  $('radarSlider').value = String(i);
}

function stoppe() {
  clearTimeout(timer);
  timer = null;
  $('btnRadarPlay').textContent = '▶';
  $('btnRadarPlay').setAttribute('aria-label', 'Abspielen');
}

function abspielen() {
  if (timer) { stoppe(); return; }
  $('btnRadarPlay').textContent = '⏸';
  $('btnRadarPlay').setAttribute('aria-label', 'Anhalten');
  const schritt = () => {
    const n = daten.frames.length;
    if (!geladen[index]) { timer = setTimeout(schritt, 200); return; } // auf das Bild warten
    zeigeBild((index + 1) % n);
    // Je kleiner der Zeitschritt, desto schneller; am Ende kurz verweilen
    timer = setTimeout(schritt, index === n - 1 ? 1600 : 250 + daten.schritt * 27);
  };
  timer = setTimeout(schritt, 100);
}

function raeumeAuf() {
  stoppe();
  ladeLauf++;
  if (karte) ebenen.forEach(e => e && karte.removeLayer(e));
  ebenen = [];
  geladen = [];
}

// Beim Verschieben/Zoomen nur das gezeigte Bild behalten und danach neu nachladen.
function karteBewegtSich() {
  if (!offen || !daten) return;
  ladeLauf++;
  ebenen.forEach((e, k) => { if (e && k !== index) { karte.removeLayer(e); delete ebenen[k]; } });
  geladen = [];
  ebenen[index]?.once('load', () => { geladen[index] = true; });
}

// Zeitbalken: Rückblick, Jetzt-Markierung, Vorhersage
function zeichneBalken() {
  const f = daten.frames, n = f.length;
  const ersteVorhersage = f.findIndex(x => x.vorhersage);
  const jetzt = ersteVorhersage < 0 ? n - 1 : ersteVorhersage - 1;
  $('radarBalken').style.setProperty('--jetzt', String(jetzt / (n - 1)));
  $('radarBalken').classList.toggle('ohne-vorhersage', ersteVorhersage < 0);
  const dauer = ms => `${Math.round(Math.abs(ms) / MIN)} Min.`;
  $('radarVon').textContent = `−${dauer(f[jetzt].zeit - f[0].zeit)}`;
  $('radarJetzt').textContent = `Jetzt ${uhr(f[jetzt].zeit)}`;
  $('radarBis').textContent = ersteVorhersage < 0 ? '' : `+${dauer(f[n - 1].zeit - f[jetzt].zeit)}`;
  $('radarSchritte').innerHTML = RADAR_SCHRITTE.map(s =>
    `<button data-schritt="${s}"${s === daten.schritt ? ' class="an"' : ''}${daten.quelle !== 'dwd' && s !== 10 ? ' disabled' : ''}>${s} Min.</button>`).join('');
}

async function wechsleSchritt(s) {
  if (!daten || daten.quelle !== 'dwd') return;
  setzeRadarSchritt(s);
  const zeit = daten.frames[index].zeit, nummer = ++auftrag;
  try {
    const d = await dwdFrames();
    if (nummer !== auftrag || !offen) return;
    raeumeAuf();
    daten = d;
    $('radarSlider').max = String(d.frames.length - 1);
    zeichneBalken();
    // auf dem Zeitpunkt bleiben, der vorher zu sehen war
    const naechstes = d.frames.reduce((best, f, i) => (Math.abs(f.zeit - zeit) < Math.abs(d.frames[best].zeit - zeit) ? i : best), 0);
    zeigeBild(naechstes);
    ladeNach();
  } catch { $('radarInfo').textContent = 'Radar nicht verfügbar. Bitte Internetverbindung prüfen.'; }
}

export async function oeffneRadar(ort) {
  if (!ort || offen) return;
  offen = true;
  const nummer = ++auftrag;
  $('radar').hidden = false;
  history.pushState({ radar: true }, '');
  await ladeRadar(ort, nummer);
}

// Anderer Ort bei offenem Radar: Bilder und Kartenausschnitt neu laden.
export function wechsleRadarOrt(ort) {
  if (!offen) return;
  raeumeAuf();
  entferneQuelle();
  ladeRadar(ort, ++auftrag);
}

// Zeile unter dem Zeitbalken: welcher Anbieter läuft und warum
function zeichneQuelle(aktiv, grund) {
  for (const k of $('radarQuellen').querySelectorAll('button')) k.classList.toggle('an', k.dataset.quelle === aktiv);
  $('radarQuellen').querySelector('[data-quelle="dwd"]').disabled = !imDwdGebiet(radarOrt.lat, radarOrt.lon);
  $('radarGrund').textContent = grund;
}

async function ladeRadar(ort, nummer, wahl = null) {
  radarOrt = ort;
  zeichneQuelle(wahl, wahl ? 'Von dir gewählt, lädt …' : 'Anbieter wird gewählt …');
  $('radarOrt').textContent = ort.name;
  $('radarInfo').textContent = 'Lade Radar …';
  $('radarZeit').textContent = '';
  $('radarBadge').hidden = true;
  $('radarSlider').disabled = true;
  try {
    const [, d] = await Promise.all([ladeLeaflet(), holeFrames(ort, wahl)]);
    if (nummer !== auftrag || !offen) return;
    zeige(ort, d, wahl);
    if (d.quelle === 'dwd' && !wahl) setTimeout(() => pruefeTempo(ort, nummer), DWD_ERSTES_BILD_MS);
  } catch {
    if (nummer !== auftrag) return;
    $('radarInfo').textContent = 'Radar nicht verfügbar. Bitte Internetverbindung prüfen.';
    zeichneQuelle(wahl, wahl ? 'Antwortet nicht, bitte den anderen wählen.' : 'Kein Anbieter erreichbar.');
  }
}

function zeige(ort, d, wahl) {
  raeumeAuf();
  entferneQuelle();
  daten = d;
  ersteDa = false;
  zeichneQuelle(d.quelle, wahl ? 'Von dir gewählt'
    : d.ersatz ? 'Automatisch: DWD ist gerade zu langsam'
    : !imDwdGebiet(ort.lat, ort.lon) ? 'Der DWD deckt diesen Ort nicht ab'
    : d.quelle === 'dwd' ? 'Automatisch gewählt' : 'Automatisch: DWD nicht erreichbar');
  baueKarte(ort);
}

// Zeitliste kam zügig, aber die Bilder trödeln: auf RainViewer wechseln.
async function pruefeTempo(ort, nummer) {
  if (nummer !== auftrag || !offen || ersteDa) return;
  try {
    const d = await ersatzFrames();
    if (nummer === auftrag && offen && !ersteDa) zeige(ort, d);
  } catch { /* dann eben weiter auf den DWD warten */ }
}

function baueKarte(ort) {
  const L = window.L;
  if (!karte) {
    karte = L.map('radarKarte', { minZoom: 4, maxZoom: 11, zoomSnap: 0.5, worldCopyJump: true });
    L.tileLayer(KARTE_URL, {
      maxZoom: 19, className: 'basiskarte',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    }).addTo(karte);
    karte.on('movestart', karteBewegtSich);
    karte.on('moveend', () => { if (offen && daten && ebenen.length) ladeNach(); });
  }
  raeumeAuf();
  karte.invalidateSize();
  karte.setView([ort.lat, ort.lon], daten.zoom);
  if (punkt) karte.removeLayer(punkt);
  punkt = L.circleMarker([ort.lat, ort.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#2d78c8', fillOpacity: 1 }).addTo(karte);

  punkt.bringToFront();
  const attribution = daten.quelle === 'dwd' ? 'Radar: Deutscher Wetterdienst' : 'Radar: RainViewer.com';
  karte.attributionControl.addAttribution(attribution);
  karte.attributionControl._radarText = attribution;

  const n = daten.frames.length;
  const jetzt = Math.max(0, daten.frames.findIndex(f => f.vorhersage) - 1); // letztes Bild der Vergangenheit
  const start = daten.frames.some(f => f.vorhersage) ? jetzt : n - 1;
  const slider = $('radarSlider');
  slider.max = String(n - 1);
  slider.disabled = false;
  zeichneBalken();
  $('radarInfo').textContent = 'Lade Bilder …';
  zeigeBild(start);
  ladeNach();
}

function schliesse() {
  if (!offen) return;
  offen = false;
  auftrag++;
  $('radar').hidden = true;
  raeumeAuf();
  entferneQuelle();
}

function entferneQuelle() {
  if (karte && karte.attributionControl._radarText) {
    karte.attributionControl.removeAttribution(karte.attributionControl._radarText);
    karte.attributionControl._radarText = null;
  }
}

export function initRadar() {
  $('radarQuellen').addEventListener('click', e => {
    const k = e.target.closest('button[data-quelle]');
    if (!k) return;
    raeumeAuf();
    entferneQuelle();
    daten = null;
    $('radarSlider').disabled = true;
    $('radarInfo').textContent = k.dataset.quelle === 'dwd' ? 'Warte auf den DWD …' : 'Lade RainViewer …';
    ladeRadar(radarOrt, ++auftrag, k.dataset.quelle);
  });
  $('radarOrtKnopf').addEventListener('click', () => $('btnOrte').click());
  $('btnRadarZu').addEventListener('click', () => {
    if (history.state && history.state.radar) history.back(); else schliesse();
  });
  $('btnRadarPlay').addEventListener('click', () => { if (daten && ebenen.length) abspielen(); });
  $('radarSchritte').addEventListener('click', e => { const s = +e.target.dataset.schritt; if (s) { stoppe(); wechsleSchritt(s); } });
  $('radarSlider').addEventListener('input', e => { stoppe(); zeigeBild(+e.target.value); });
  window.addEventListener('popstate', () => { if (offen) schliesse(); });
  document.addEventListener('keydown', e => { if (offen && e.key === 'Escape') { if (history.state && history.state.radar) history.back(); else schliesse(); } });
}
