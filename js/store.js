// Speichert Orte, Einstellungen und die zuletzt geladenen Wetterdaten auf dem Gerät (localStorage).
// Nichts davon verlässt das Handy.
import { t, sprache } from './i18n.js';

// Platzhalter-Name, solange kein Ortsname ermittelt werden konnte. Er steckt auch in gespeicherten Orten und bleibt deshalb Deutsch;
// angezeigt wird er über ortAnzeigename() in der gewählten Sprache.
export const OHNE_NAME = 'Mein Standort';
export const ortAnzeigename = name => (name === OHNE_NAME ? t('store.meinStandort') : name);

function lies(schluessel, standard) {
  try {
    const v = localStorage.getItem(schluessel);
    return v ? JSON.parse(v) : standard;
  } catch { return standard; }
}
function schreibe(schluessel, wert) {
  try { localStorage.setItem(schluessel, JSON.stringify(wert)); } catch { /* Speicher voll: ignorieren */ }
  if (schluessel === 'favoriten' || schluessel === 'einheiten') listenAnWidget();
}

export const ortKey = o => `${o.lat.toFixed(2)},${o.lon.toFixed(2)}`;

export const favoriten = () => lies('favoriten', []);
export const istFavorit = o => favoriten().some(f => ortKey(f) === ortKey(o));

export function favoritUmschalten(o) {
  const liste = favoriten();
  const i = liste.findIndex(f => ortKey(f) === ortKey(o));
  if (i >= 0) liste.splice(i, 1);
  else liste.push({ name: o.name, region: o.region || '', land: o.land || '', lat: o.lat, lon: o.lon });
  schreibe('favoriten', liste);
}

// Länderkürzel für Orte außerhalb Deutschlands (z. B. „US“), sonst ''. Ältere Orte ohne Feld „land“:
// Kürzel aus dem Ländernamen am Ende der Region ableiten („…, Vereinigte Staaten“ → US).
let landNamen = null;
export function landKuerzel(o) {
  if (!o) return '';
  let code = (o.land || '').toUpperCase();
  if (!code) {
    const name = (o.region || '').split(',').pop().trim();
    if (!name || name === 'Deutschland') return '';
    if (!landNamen) {
      landNamen = new Map();
      try {
        // Deutsche Ländernamen (ältere gespeicherte Orte) und die der gewählten Sprache (neu gesuchte Orte)
        for (const sp of new Set(['de', sprache()])) {
          const dn = new Intl.DisplayNames([sp], { type: 'region' });
          const A = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
          for (const x of A) for (const y of A) {
            const n = dn.of(x + y);
            if (n && n !== x + y && !landNamen.has(n)) landNamen.set(n, x + y);
          }
        }
      } catch { /* sehr alter Browser: kein Kürzel */ }
    }
    code = landNamen.get(name) || '';
  }
  return code === 'DE' ? '' : code;
}

// Neue Reihenfolge nach dem Verschieben: keys = ortKey in der gewünschten Folge.
export function favoritenOrdnen(keys) {
  schreibe('favoriten', favoriten().sort((a, b) => keys.indexOf(ortKey(a)) - keys.indexOf(ortKey(b))));
}

// So viele Favoriten stehen als Schnellwahl unter der Kopfzeile.
export const CHIP_ZAHLEN = [2, 3, 4, 5, 6];
export const chipAnzahl = () => { const n = lies('chips', 3); return CHIP_ZAHLEN.includes(n) ? n : 3; };
export const setzeChipAnzahl = n => schreibe('chips', n);

// Einheiten (Menü): temp = c | f, wind = kmh | ms | kn | bft
const EINHEIT_STANDARD = { temp: 'c', wind: 'kmh' };
export const einheit = art => lies('einheiten', {})[art] || EINHEIT_STANDARD[art];
export const setzeEinheit = (art, wert) => schreibe('einheiten', { ...lies('einheiten', {}), [art]: wert });

// Zeitschritt der Radarbilder in Minuten
export const RADAR_SCHRITTE = [5, 10, 15];
export const radarSchritt = () => { const n = lies('radarSchritt', 15); return RADAR_SCHRITTE.includes(n) ? n : 15; };
export const setzeRadarSchritt = n => schreibe('radarSchritt', n);

// Zuletzt selbst gewählter Radar-Anbieter (Standard: Bright Sky)
export const radarAnbieter = () => (lies('radarAnbieter', '') === 'rainviewer' ? 'rainviewer' : 'brightsky');
export const setzeRadarAnbieter = a => schreibe('radarAnbieter', a);

export const aktuellerOrt = () => lies('ort', null);
export const setzeAktuellenOrt = o => { schreibe('ort', o); anWidget(o); };

// Nur Nimbus: „Mein Standort“ an das Startbildschirm-Widget weitergeben (es zeigt immer den Standort).
export function anWidget(o) {
  const cap = window.Capacitor;
  if (!o || !o.folgt || !cap || !cap.nativePromise) return;
  cap.nativePromise('NimbusWidget', 'standort', { lat: o.lat, lon: o.lon, name: o.name }).catch(() => {});
}

// Nur Nimbus: Favoriten (für die Ortswahl im Widget), Einheiten und die gewählte Sprache an die Widgets weitergeben.
// Die Sprache wechselt nur mit Neuladen, der Aufruf beim Start (unten) reicht also.
function listenAnWidget() {
  const cap = window.Capacitor;
  if (!cap || !cap.nativePromise) return;
  const favs = favoriten().map(f => { const k = landKuerzel(f); return { name: k ? `${f.name} ${k}` : f.name, lat: f.lat, lon: f.lon }; });
  cap.nativePromise('NimbusWidget', 'listen', { favoriten: favs, temp: einheit('temp'), wind: einheit('wind'), sprache: sprache() }).catch(() => {});
}
setTimeout(listenAnWidget, 0); // einmal beim Start (nach dem Laden aller Funktionen)

// Favoriten, für die auch dann gewarnt wird, wenn ein anderer Ort gezeigt wird (⚠️ in der Ortsliste)
export const warnOrte = () => { const keys = lies('warnorte', []); return favoriten().filter(f => keys.includes(ortKey(f))); };
export function setzeWarnOrt(key, an) {
  const keys = lies('warnorte', []).filter(k => k !== key);
  schreibe('warnorte', an ? [...keys, key] : keys);
}

// Ein- und ausschaltbare Anzeigen (Menü ⚙️). Neue Funktionen hier eintragen, dann erscheint der Schalter automatisch.
export const EINSTELLUNGEN = [
  { key: 'warnungen', label: t('store.warnungen.label'), hinweis: t('store.warnungen.hinweis'), standard: true },
  { key: 'regenNah', label: t('store.regenNah.label'), hinweis: t('store.regenNah.hinweis'), standard: true },
  { key: 'schnee', label: t('store.schnee.label'), hinweis: t('store.schnee.hinweis'), standard: true },
  { key: 'luft', label: t('store.luft.label'), hinweis: t('store.luft.hinweis'), standard: true },
  { key: 'pollen', label: t('store.pollen.label'), hinweis: t('store.pollen.hinweis'), standard: false },
  { key: 'modelle', label: t('store.modelle.label'), hinweis: t('store.modelle.hinweis'), standard: true },
  { key: 'stunden', label: t('store.stunden.label'), hinweis: t('store.stunden.hinweis'), standard: true },
  { key: 'sonnenMarken', label: t('store.sonnenMarken.label'), hinweis: t('store.sonnenMarken.hinweis'), standard: true },
  { key: 'leisteFest', label: t('store.leisteFest.label'), hinweis: t('store.leisteFest.hinweis'), standard: true },
  // Wird in index.html schon vor app.js gelesen (dort direkt aus localStorage 'einst')
  { key: 'startbild', label: t('store.startbild.label'), hinweis: t('store.startbild.hinweis'), standard: true },
];
export function einstellung(key) {
  const gespeichert = lies('einst', {});
  if (key in gespeichert) return !!gespeichert[key];
  const e = EINSTELLUNGEN.find(x => x.key === key);
  return e ? e.standard : false;
}
export function setzeEinstellung(key, wert) {
  schreibe('einst', { ...lies('einst', {}), [key]: !!wert });
}

// Schnee-Kachel: Wie viele Meter über dem Ort die Nullgradgrenze höchstens liegen darf, damit die Kachel erscheint.
// 'auto' = aus den Bergen rund um den Ort berechnet (siehe ladeFrostPuffer), sonst ein fester Wert.
export const FROST_PUFFER = ['auto', 100, 300, 500, 1000];
export const frostPuffer = () => { const n = lies('frostPuffer', 'auto'); return FROST_PUFFER.includes(n) ? n : 'auto'; };
export const setzeFrostPuffer = n => schreibe('frostPuffer', n);
// Berechneter Wert je Ort (auf ca. 11 km gerundet, damit „Mein Standort“ nicht ständig neu fragt). Berge ändern sich nicht.
const puffKey = o => `${o.lat.toFixed(1)},${o.lon.toFixed(1)}`;
export const umgebungLesen = o => lies('umgebung', {})[puffKey(o)] ?? null;
export function umgebungSchreiben(o, n) {
  const alle = { ...lies('umgebung', {}), [puffKey(o)]: n };
  schreibe('umgebung', Object.fromEntries(Object.entries(alle).slice(-60)));
}

// Diagramm-Seite: welche zwei Diagramme (oben, unten) gewählt sind. Gültigkeit prüft die Diagramm-Seite selbst.
export const diaWahl = () => { const w = lies('diaWahl', ['tempregen', 'sonne']); return Array.isArray(w) && w.length === 2 ? w : ['tempregen', 'sonne']; };
export const setzeDiaWahl = w => schreibe('diaWahl', w);
// Zuletzt eingestellte Streckung der Zeitachse in den Diagrammen (1 = Normalgröße).
export const diaZoom = () => { const z = lies('diaZoom', 1); return typeof z === 'number' && z > 0.1 && z < 10 ? z : 1; };
export const setzeDiaZoom = z => schreibe('diaZoom', Math.round(z * 1000) / 1000);

export const tageAnzeige =() => { const n = lies('tage', 7); return [3, 7, 16].includes(n) ? n : 7; };
export const setzeTageAnzeige = n => schreibe('tage', n);

// Zwischenspeicher: letzte Wetterdaten je Ort, damit die App auch offline etwas zeigt.
export function cacheLesen(o) {
  return lies('cache', {})[ortKey(o)] || null;
}
export function cacheSchreiben(o, daten) {
  const alle = lies('cache', {});
  alle[ortKey(o)] = { zeit: Date.now(), daten };
  const behalten = Object.entries(alle).sort((a, b) => b[1].zeit - a[1].zeit).slice(0, 10);
  schreibe('cache', Object.fromEntries(behalten));
}

// ---------- Einstellungen übertragen (zwischen Cirrus, Nimbus und anderen Geräten) ----------
// Übertragen werden nur Orte und Einstellungen, nicht der Wetter-Zwischenspeicher und nicht die Standort-Freigabe.
const UEBERTRAGBAR = ['favoriten', 'ort', 'warnorte', 'chips', 'einheiten', 'einst', 'frostPuffer', 'radarAnbieter', 'radarSchritt', 'tage', 'diaWahl', 'diaZoom'];
const KENNUNG = 'WETTER1:';
const zuB64 = text => btoa(String.fromCharCode(...new TextEncoder().encode(text)));
const ausB64 = b64 => new TextDecoder().decode(Uint8Array.from(atob(b64), c => c.charCodeAt(0)));

function sammle() {
  const daten = {};
  for (const k of UEBERTRAGBAR) {
    const v = localStorage.getItem(k);
    if (v !== null) { try { daten[k] = JSON.parse(v); } catch { /* defekter Eintrag: weglassen */ } }
  }
  return daten;
}

export const uebertragCode = () => KENNUNG + zuB64(JSON.stringify({ v: 1, daten: sammle() }));

// Liefert die Daten aus einem eingefügten Code oder null, wenn er nicht passt (Leerzeichen und Umbrüche aus Messengern werden ignoriert).
export function leseUebertragCode(text) {
  const roh = String(text || '').replace(/\s+/g, '');
  const start = roh.indexOf(KENNUNG);
  if (start < 0) return null;
  try {
    const paket = JSON.parse(ausB64(roh.slice(start + KENNUNG.length)));
    if (!paket || paket.v !== 1 || typeof paket.daten !== 'object') return null;
    return Object.fromEntries(Object.entries(paket.daten).filter(([k]) => UEBERTRAGBAR.includes(k)));
  } catch { return null; }
}

// Vor dem Übernehmen oder Zurücksetzen wird der alte Stand gesichert, damit „Rückgängig“ ihn zurückholen kann.
const sichere = art => schreibe('sicherung', { art, daten: sammle() });

// Ersetzt Orte und Einstellungen dieses Geräts durch die aus dem Code.
export function uebernimm(daten) {
  sichere('uebernahme');
  for (const k of UEBERTRAGBAR) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(daten)) schreibe(k, v);
}

// Setzt nur die Einstellungen auf Anfang zurück; Favoriten, gewählter Ort und Warn-Orte bleiben.
const ORTE = ['favoriten', 'ort', 'warnorte'];
export function zuruecksetzen() {
  sichere('zuruecksetzen');
  for (const k of UEBERTRAGBAR) if (!ORTE.includes(k)) localStorage.removeItem(k);
}

// 'uebernahme', 'zuruecksetzen' oder null
export const sicherungArt = () => lies('sicherung', null)?.art || null;
export function stelleSicherungWiederHer() {
  const alt = lies('sicherung', null);
  if (!alt || !alt.daten) return;
  for (const k of UEBERTRAGBAR) localStorage.removeItem(k);
  for (const [k, v] of Object.entries(alt.daten)) schreibe(k, v);
  localStorage.removeItem('sicherung');
}
