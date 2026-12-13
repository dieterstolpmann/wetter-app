// Regenradar: Vollbild-Karte mit Zeitleiste und Abspielknopf.
// In Deutschland: DWD-Radar über Bright Sky (Messung + Vorhersage für ca. 2 Stunden). Sonst: RainViewer (die letzten 2 Stunden).
// Die Karten-Bibliothek Leaflet liegt in lib/ und wird erst beim ersten Öffnen des Radars geladen.

import { RADAR_SCHRITTE, radarSchritt, setzeRadarSchritt, radarAnbieter, setzeRadarAnbieter, ortAnzeigename } from './store.js';
import { holeBrightSky } from './brightsky.js';
import { t, uhrzeit } from './i18n.js';

const RV_JSON = 'https://api.rainviewer.com/public/weather-maps.json';
const RV_ABSPIELEN = 7;       // so viele neueste RainViewer-Bilder laufen in der Wiedergabe (je 6 Kacheln)
const RV_RUHE_MS = 1500;      // nach dem Verschieben/Zoomen so lange warten, bevor die übrigen Bilder neu geladen werden
const KARTE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'; // OSM-Standardkarte, per CSS abgedunkelt (.basiskarte)
const MIN = 60000;
const LEER = 'data:,'; // Platzhalter, bis das Radarbild gezeichnet ist
const BS_ZUEGIG_MS = 8000;  // so lange darf Bright Sky brauchen, bevor RainViewer einspringt
const BS_GEDULD_MS = 30000; // wenn ausdrücklich gewünscht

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
async function holeJson(url) {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  return antwort.json();
}

// Aus allen 5-Minuten-Bildern die zum gewählten Zeitschritt passenden auswählen (gezählt ab "jetzt").
function mitSchritt({ t0, alle }) {
  const schritt = radarSchritt();
  const frames = alle.filter(f => Math.round((f.zeit - t0) / MIN) % schritt === 0);
  if (frames.length < 2) throw new Error('Zu wenige Bilder');
  return { quelle: 'brightsky', schritt, frames, t0, alle, zoom: 8,
    info: t('radar.info.brightsky', { zeit: uhr(alle[alle.length - 1].zeit) }) };
}
const brightskyFrames = async (ort, geduld) => mitSchritt(await holeBrightSky(ort, geduld));

// RainViewer: die letzten Bilder (nur Vergangenheit), fest alle 10 Minuten.
async function rainviewerFrames() {
  const d = await holeJson(RV_JSON);
  const past = (d.radar && d.radar.past) || [];
  if (past.length < 2) throw new Error('Zu wenige Bilder');
  const frames = past.map(f => ({ zeit: f.time * 1000, vorhersage: false, url: `${d.host}${f.path}/256/{z}/{x}/{y}/2/1_1.png` }));
  // Vorgeladen und abgespielt werden nur die neuesten Bilder; die älteren lädt erst der Zeitregler, wenn man dorthin zieht.
  // So bleibt das Öffnen weit unter dem Limit von RainViewer (100 Anfragen je Minute und Gerät).
  return { quelle: 'rainviewer', schritt: 10, frames, info: t('radar.info.rainviewer'), zoom: 7, abspielenAb: Math.max(0, frames.length - RV_ABSPIELEN) };
}

// wahl: null = automatisch, 'brightsky' oder 'rainviewer' = vom Nutzer gewählt
async function holeFrames(ort, wahl) {
  if (wahl === 'rainviewer' || !imDwdGebiet(ort.lat, ort.lon)) return rainviewerFrames();
  if (wahl === 'brightsky') return brightskyFrames(ort, BS_GEDULD_MS);
  try { return await brightskyFrames(ort, BS_ZUEGIG_MS); } catch { /* weiter mit RainViewer */ }
  return { ...await rainviewerFrames(), ersatz: true };
}

// ---------- Anzeige ----------
const uhr = uhrzeit;
let karte = null, punkt = null;
let daten = null;       // { quelle, frames, info, zoom }
let ebenen = [];        // eine Kartenebene je Bild, erst bei Bedarf angelegt
let geladen = [];       // welche Ebenen fertig geladen sind
let ladeLauf = 0;       // bricht das Nachladen ab
let index = 0;
let timer = null;
let offen = false;
let radarOrt = null;
let auftrag = 0;        // verwirft veraltete Ladevorgänge

function ebeneFuer(frame, quelle) {
  const L = window.L;
  if (quelle === 'brightsky') {
    const e = L.imageOverlay(LEER, frame.grenzen, { opacity: 0, className: 'radarebene' });
    frame.bild().then(url => e.setUrl(url));
    return e;
  }
  return L.tileLayer(frame.url, { opacity: 0, maxNativeZoom: 7, maxZoom: 11, className: 'radarebene' });
}

// Ebene anlegen (falls noch nicht da) und melden, wenn ihre Bilder geladen sind.
function ebene(i) {
  if (!ebenen[i]) {
    const e = ebeneFuer(daten.frames[i], daten.quelle);
    e.on('load', () => { geladen[i] = true; });
    ebenen[i] = e.addTo(karte);
  }
  return ebenen[i];
}

// Die übrigen Bilder laden (ab dem gezeigten), höchstens drei gleichzeitig statt alle auf einmal.
function ladeNach() {
  // Nur das Fenster der abgespielten Bilder (bei RainViewer die neuesten), ältere nur auf Wunsch über den Zeitregler.
  const lauf = ++ladeLauf, ab = daten.abspielenAb || 0, n = daten.frames.length - ab, start = Math.max(index, ab) - ab;
  const bild = k => ab + ((start + k) % n);
  let k = 0;
  const weiter = () => {
    if (lauf !== ladeLauf || !offen) return;
    while (k < n && geladen[bild(k)]) k++;
    let fertige = 0;
    for (let j = 0; j < n; j++) if (geladen[ab + j]) fertige++;
    if (fertige === n) $('radarInfo').textContent = daten.info;
    if (k >= n) return;
    if (fertige < n) $('radarInfo').textContent = t('radar.laedtBilderVon', { fertige, n });
    const i = bild(k++);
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
  const rel = Math.abs(diff) <= 7 ? t('radar.rel.jetzt') : diff > 0 ? t('radar.rel.in', { n: diff }) : t('radar.rel.vor', { n: -diff });
  $('radarZeit').textContent = t('radar.zeit', { zeit: uhr(f.zeit), rel });
  $('radarBadge').textContent = f.vorhersage ? t('radar.badge.vorhersage') : '';
  $('radarBadge').hidden = !f.vorhersage;
  $('radarSlider').value = String(i);
}

// Das Radar läuft von allein, sobald es offen ist, und läuft nach einem Wechsel (Anbieter, Zeitschritt, Ort) weiter.
// Nur ein Tipp auf Pause oder der Zeitregler halten es an (stoppe); Neuaufbau und Wechsel pausieren nur kurz (pausiere).
let spielWunsch = true;

function pausiere() {
  clearTimeout(timer);
  timer = null;
  $('btnRadarPlay').textContent = '▶';
  $('btnRadarPlay').setAttribute('aria-label', t('radar.abspielen'));
}

function stoppe() {
  spielWunsch = false;
  pausiere();
}

// Nach dem Neuaufbau: weiterlaufen, wenn es laufen soll.
function setzeFort() {
  if (spielWunsch) starteAbspielen();
}

function starteAbspielen() {
  if (timer || !daten) return;
  spielWunsch = true;
  $('btnRadarPlay').textContent = '⏸';
  $('btnRadarPlay').setAttribute('aria-label', t('radar.anhalten'));
  const schritt = () => {
    const n = daten.frames.length;
    if (!geladen[index]) { timer = setTimeout(schritt, 200); return; } // auf das Bild warten
    zeigeBild(index + 1 >= n ? (daten.abspielenAb || 0) : index + 1);
    // Je kleiner der Zeitschritt, desto schneller; am Ende kurz verweilen
    timer = setTimeout(schritt, index === n - 1 ? 1600 : 250 + daten.schritt * 27);
  };
  timer = setTimeout(schritt, 100);
}

let ruheTimer = null;   // wartet, bis die Karte zur Ruhe gekommen ist (RainViewer-Limit schonen)

function raeumeAuf() {
  clearTimeout(ruheTimer);
  pausiere();
  ladeLauf++;
  if (karte) ebenen.forEach(e => e && karte.removeLayer(e));
  ebenen = [];
  geladen = [];
}

// Beim Verschieben/Zoomen nur das gezeigte Bild behalten und danach neu nachladen.
function karteBewegtSich() {
  if (!offen || daten?.quelle !== 'rainviewer') return; // Bright-Sky-Bilder müssen nicht neu geladen werden
  ladeLauf++;
  clearTimeout(ruheTimer);
  clearTimeout(timer); timer = null; // Wiedergabe still anhalten (Knopf bleibt), sonst lädt sie die Bilder einzeln nach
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
  const dauer = ms => t('radar.dauer', { n: Math.round(Math.abs(ms) / MIN) });
  $('radarVon').textContent = `−${dauer(f[jetzt].zeit - f[0].zeit)}`;
  $('radarJetzt').textContent = t('radar.balken.jetzt', { zeit: uhr(f[jetzt].zeit) });
  $('radarBis').textContent = ersteVorhersage < 0 ? '' : `+${dauer(f[n - 1].zeit - f[jetzt].zeit)}`;
  $('radarSchritte').innerHTML = RADAR_SCHRITTE.map(s =>
    `<button data-schritt="${s}"${s === daten.schritt ? ' class="an"' : ''}${daten.quelle !== 'brightsky' && s !== 10 ? ' disabled' : ''}>${t('radar.schritt', { n: s })}</button>`).join('');
}

function wechsleSchritt(s) {
  if (!daten || daten.quelle !== 'brightsky') return;
  setzeRadarSchritt(s);
  const zeit = daten.frames[index].zeit, d = mitSchritt(daten);
  raeumeAuf();
  daten = d;
  $('radarSlider').max = String(d.frames.length - 1);
  zeichneBalken();
  // auf dem Zeitpunkt bleiben, der vorher zu sehen war
  const naechstes = d.frames.reduce((best, f, i) => (Math.abs(f.zeit - zeit) < Math.abs(d.frames[best].zeit - zeit) ? i : best), 0);
  zeigeBild(naechstes);
  ladeNach();
  setzeFort();
}

export async function oeffneRadar(ort) {
  if (!ort || offen) return;
  offen = true;
  spielWunsch = true; // beim Hineingehen läuft das Radar von selbst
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
  $('radarQuellen').querySelector('[data-quelle="brightsky"]').disabled = !imDwdGebiet(radarOrt.lat, radarOrt.lon);
  $('radarGrund').textContent = grund;
}

async function ladeRadar(ort, nummer, wahl = radarAnbieter() === 'rainviewer' ? 'rainviewer' : null) {
  radarOrt = ort;
  zeichneQuelle(wahl, '');
  $('radarOrt').textContent = ortAnzeigename(ort.name);
  $('radarInfo').textContent = t('radar.laedtRadar');
  $('radarZeit').textContent = '';
  $('radarBadge').hidden = true;
  $('radarSlider').disabled = true;
  try {
    const [, d] = await Promise.all([ladeLeaflet(), holeFrames(ort, wahl)]);
    if (nummer !== auftrag || !offen) return;
    zeige(ort, d, wahl);
  } catch {
    if (nummer !== auftrag) return;
    $('radarInfo').textContent = t('radar.nichtVerfuegbar');
    zeichneQuelle(wahl, wahl ? t('radar.grund.antwortetNicht') : t('radar.grund.keinAnbieter'));
  }
}

function zeige(ort, d, wahl) {
  raeumeAuf();
  entferneQuelle();
  daten = d;
  zeichneQuelle(d.quelle, wahl ? ''
    : d.ersatz ? t('radar.grund.ersatz')
    : !imDwdGebiet(ort.lat, ort.lon) ? t('radar.grund.nichtImGebiet')
    : '');
  baueKarte(ort);
}

function baueKarte(ort) {
  const L = window.L;
  if (!karte) {
    karte = L.map('radarKarte', { minZoom: 4, maxZoom: 11, zoomSnap: 0.5, worldCopyJump: true });
    L.tileLayer(KARTE_URL, {
      maxZoom: 19, className: 'basiskarte',
      attribution: t('radar.attribution.osm'),
    }).addTo(karte);
    karte.on('movestart', karteBewegtSich);
    karte.on('moveend', () => {
      if (!(offen && daten && ebenen.length)) return;
      if (daten.quelle !== 'rainviewer') { ladeNach(); return; }
      // Erst nach kurzer Ruhe die übrigen Bilder laden und weiterspielen: mehrere Bewegungen hintereinander kosten so nur einen Ladevorgang.
      clearTimeout(ruheTimer);
      ruheTimer = setTimeout(() => { if (offen && daten) { ladeNach(); setzeFort(); } }, RV_RUHE_MS);
    });
  }
  raeumeAuf();
  karte.invalidateSize();
  karte.setView([ort.lat, ort.lon], daten.zoom);
  if (punkt) karte.removeLayer(punkt);
  punkt = L.circleMarker([ort.lat, ort.lon], { radius: 6, color: '#fff', weight: 2, fillColor: '#2d78c8', fillOpacity: 1 }).addTo(karte);

  punkt.bringToFront();
  const attribution = daten.quelle === 'brightsky' ? t('radar.attribution.brightsky') : t('radar.attribution.rainviewer');
  karte.attributionControl.addAttribution(attribution);
  karte.attributionControl._radarText = attribution;

  const n = daten.frames.length;
  const jetzt = Math.max(0, daten.frames.findIndex(f => f.vorhersage) - 1); // letztes Bild der Vergangenheit
  const start = daten.frames.some(f => f.vorhersage) ? jetzt : n - 1;
  const slider = $('radarSlider');
  slider.max = String(n - 1);
  slider.disabled = false;
  zeichneBalken();
  $('radarInfo').textContent = t('radar.laedtBilder');
  zeigeBild(start);
  ladeNach();
  setzeFort();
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
    setzeRadarAnbieter(k.dataset.quelle);
    raeumeAuf();
    entferneQuelle();
    daten = null;
    $('radarSlider').disabled = true;
    $('radarInfo').textContent = k.dataset.quelle === 'brightsky' ? t('radar.laedtBrightsky') : t('radar.laedtRainviewer');
    ladeRadar(radarOrt, ++auftrag, k.dataset.quelle);
  });
  $('radarOrtKnopf').addEventListener('click', () => $('btnOrte').click());
  $('btnRadarZu').addEventListener('click', () => {
    if (history.state && history.state.radar) history.back(); else schliesse();
  });
  $('btnRadarPlay').addEventListener('click', () => { if (daten && ebenen.length) { if (timer) stoppe(); else starteAbspielen(); } });
  $('radarSchritte').addEventListener('click', e => { const s = +e.target.dataset.schritt; if (s) wechsleSchritt(s); });
  $('radarSlider').addEventListener('input', e => { stoppe(); zeigeBild(+e.target.value); });
  window.addEventListener('popstate', () => { if (offen) schliesse(); });
  document.addEventListener('keydown', e => { if (offen && e.key === 'Escape') { if (history.state && history.state.radar) history.back(); else schliesse(); } });
}
