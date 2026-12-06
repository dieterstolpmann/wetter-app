// Regenradar: Vollbild-Karte mit Zeitleiste und Abspielknopf.
// In Deutschland: DWD-Radar (Analyse + Vorhersage für ca. 2 Stunden). Sonst: RainViewer (die letzten 2 Stunden).
// Die Karten-Bibliothek Leaflet liegt in lib/ und wird erst beim ersten Öffnen des Radars geladen.

const DWD_WMS = 'https://maps.dwd.de/geoserver/dwd/wms';
const DWD_LAYER = 'dwd:Radar_rv_product_1x1km_ger';
const DWD_CAP = 'https://maps.dwd.de/geoserver/dwd/Radar_rv_product_1x1km_ger/wms?service=WMS&version=1.3.0&request=GetCapabilities';
const RV_JSON = 'https://api.rainviewer.com/public/weather-maps.json';
const KARTE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'; // OSM-Standardkarte, per CSS abgedunkelt (.basiskarte)
const MIN = 60000;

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
async function holeJsonUndText(url, alsText) {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  return alsText ? antwort.text() : antwort.json();
}

// DWD: alle 15 Minuten ein Bild, von 90 Minuten vor der letzten Analyse bis zum Ende der Vorhersage.
async function dwdFrames() {
  const xml = await holeJsonUndText(DWD_CAP, true);
  const zeit = xml.match(/<Dimension[^>]*name="time"[^>]*>([^<]*)<\/Dimension>/);
  if (!zeit) throw new Error('Keine Zeitachse');
  const [von, bis] = zeit[1].trim().split('/');
  const ende = Date.parse(bis), anfang = Date.parse(von);
  const ref = xml.match(/<Dimension[^>]*name="REFERENCE_TIME"[^>]*default="([^"]+)"/);
  const t0 = ref ? Date.parse(ref[1]) : ende - 120 * MIN; // Zeitpunkt der letzten Analyse
  const frames = [];
  for (let k = -6; k <= 8; k++) {
    const t = t0 + k * 15 * MIN;
    if (t < anfang || t > ende) continue;
    frames.push({ zeit: t, vorhersage: t > t0, iso: new Date(t).toISOString() });
  }
  if (frames.length < 2) throw new Error('Zu wenige Bilder');
  return { quelle: 'dwd', frames, info: `DWD · Vorhersage bis ${uhr(ende)} Uhr`, zoom: 8 };
}

// RainViewer: die letzten Bilder (nur Vergangenheit), jedes zweite genügt.
async function rainviewerFrames() {
  const d = await holeJsonUndText(RV_JSON);
  const past = (d.radar && d.radar.past) || [];
  if (past.length < 2) throw new Error('Zu wenige Bilder');
  const wahl = past.filter((_, i) => (past.length - 1 - i) % 2 === 0);
  const frames = wahl.map(f => ({ zeit: f.time * 1000, vorhersage: false, url: `${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` }));
  return { quelle: 'rainviewer', frames, info: 'RainViewer · letzte 2 Stunden, keine Vorhersage', zoom: 7 };
}

async function holeFrames(ort) {
  if (imDwdGebiet(ort.lat, ort.lon)) {
    try { return await dwdFrames(); } catch { /* weiter mit RainViewer */ }
  }
  return rainviewerFrames();
}

// ---------- Anzeige ----------
const uhr = ms => new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
let karte = null, punkt = null;
let daten = null;       // { quelle, frames, info, zoom }
let ebenen = [];        // eine Kartenebene je Bild
let index = 0;
let timer = null;
let offen = false;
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

function zeigeBild(i) {
  if (!daten) return;
  index = i;
  ebenen.forEach((e, k) => e.setOpacity(k === i ? 0.8 : 0));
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
    zeigeBild((index + 1) % n);
    timer = setTimeout(schritt, index === n - 1 ? 1600 : 650); // am Ende kurz verweilen
  };
  timer = setTimeout(schritt, 100);
}

function raeumeAuf() {
  stoppe();
  if (karte) ebenen.forEach(e => karte.removeLayer(e));
  ebenen = [];
}

export async function oeffneRadar(ort) {
  if (!ort || offen) return;
  offen = true;
  const nummer = ++auftrag;
  $('radar').hidden = false;
  history.pushState({ radar: true }, '');
  $('radarInfo').textContent = 'Lade Radar …';
  $('radarZeit').textContent = '';
  $('radarBadge').hidden = true;
  $('radarSlider').disabled = true;
  try {
    const [, d] = await Promise.all([ladeLeaflet(), holeFrames(ort)]);
    if (nummer !== auftrag || !offen) return;
    daten = d;
    baueKarte(ort);
  } catch {
    if (nummer !== auftrag) return;
    $('radarInfo').textContent = 'Radar nicht verfügbar. Bitte Internetverbindung prüfen.';
  }
}

function baueKarte(ort) {
  const L = window.L;
  if (!karte) {
    karte = L.map('radarKarte', { minZoom: 4, maxZoom: 11, zoomSnap: 0.5, worldCopyJump: true });
    L.tileLayer(KARTE_URL, {
      maxZoom: 19, className: 'basiskarte',
      attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>-Mitwirkende',
    }).addTo(karte);
  }
  raeumeAuf();
  karte.invalidateSize();
  karte.setView([ort.lat, ort.lon], daten.zoom);
  if (punkt) karte.removeLayer(punkt);
  punkt = L.circleMarker([ort.lat, ort.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#2d78c8', fillOpacity: 1 }).addTo(karte);

  ebenen = daten.frames.map(f => ebeneFuer(f, daten.quelle).addTo(karte));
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
  zeigeBild(start);
  $('radarInfo').textContent = 'Lade Bilder …';
  ebenen[start].once('load', () => { if (offen) $('radarInfo').textContent = daten.info; });
}

function schliesse() {
  if (!offen) return;
  offen = false;
  auftrag++;
  $('radar').hidden = true;
  raeumeAuf();
  if (karte && karte.attributionControl._radarText) {
    karte.attributionControl.removeAttribution(karte.attributionControl._radarText);
    karte.attributionControl._radarText = null;
  }
}

export function initRadar() {
  $('btnRadarZu').addEventListener('click', () => {
    if (history.state && history.state.radar) history.back(); else schliesse();
  });
  $('btnRadarPlay').addEventListener('click', () => { if (daten && ebenen.length) abspielen(); });
  $('radarSlider').addEventListener('input', e => { stoppe(); zeigeBild(+e.target.value); });
  window.addEventListener('popstate', () => { if (offen) schliesse(); });
  document.addEventListener('keydown', e => { if (offen && e.key === 'Escape') { if (history.state && history.state.radar) history.back(); else schliesse(); } });
}
