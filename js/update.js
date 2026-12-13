// Update-Hinweis, nur in Nimbus (Android-App). Cirrus aktualisiert sich selbst über den Service Worker.
// Fragt höchstens einmal am Tag das neueste Release in nimbus-app ab und zeigt bei einer neueren
// Version oben eine Zeile. „Jetzt aktualisieren“ öffnet die APK im Browser (Chrome); installieren
// bestätigt der Nutzer wie gewohnt. Nimbus braucht dafür keine eigene Installations-Berechtigung.
// Die eigene Nummer (z. B. 49.1) schreibt das Bau-Skript als NIMBUS_VERSION in version.js.

import { t } from './i18n.js';

const REPO ='dieterstolpmann/nimbus-app';
const TAG_MS = 24 * 60 * 60 * 1000;
const SPAETER_MS = 3 * TAG_MS;
const K_PRUEFUNG = 'updatePruefung'; // Zeitpunkt der letzten automatischen Prüfung
const K_SPAETER = 'updateSpaeter';   // { version, bis }: „Später“ gilt nur für diese Version

export const istNimbus = !!window.Capacitor;
export const eigeneVersion = () => String(self.NIMBUS_VERSION || self.APP_VERSION || '0');

const $ = id => document.getElementById(id);
const lies = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const schreib = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* egal */ } };

// "49" < "49.1" < "49.2" < "50"
function vergleiche(a, b) {
  const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number);
  for (let i = 0; i < 2; i++) {
    const d = (x[i] || 0) - (y[i] || 0);
    if (d) return d;
  }
  return 0;
}

// Neuestes Release mit APK: { version, url } oder null. Wirft bei Netzfehlern.
async function neuestesRelease() {
  const r = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=10`, { cache: 'no-store' });
  if (!r.ok) throw new Error('GitHub ' + r.status);
  for (const rel of await r.json()) {
    const apk = !rel.draft && (rel.assets || []).find(a => /\.apk$/i.test(a.name));
    if (apk) return { version: (rel.tag_name || rel.name || '').replace(/^v/i, ''), url: apk.browser_download_url };
  }
  return null;
}

function zeigeZeile(rel) {
  const z = $('updateZeile');
  if (!z) return;
  // Link ohne target: Nimbus gibt fremde Adressen an den Browser weiter, dort startet der Download.
  z.innerHTML = `<span>${t('update.zeile.da', { version: rel.version })}</span>
    <a class="knopf" href="${rel.url}">${t('update.zeile.jetzt')}</a>
    <button type="button" class="knopf zweit" id="btnUpdateSpaeter">${t('update.zeile.spaeter')}</button>`;
  z.hidden = false;
  $('btnUpdateSpaeter').addEventListener('click', () => {
    schreib(K_SPAETER, { version: rel.version, bis: Date.now() + SPAETER_MS });
    z.hidden = true;
  });
}

// Beim Start: höchstens einmal am Tag, still (Fehler werden nicht angezeigt).
export async function pruefeBeimStart() {
  if (!istNimbus) return;
  const zuletzt = lies(K_PRUEFUNG) || 0;
  if (Date.now() - zuletzt < TAG_MS) return;
  try {
    const rel = await neuestesRelease();
    schreib(K_PRUEFUNG, Date.now());
    if (!rel || vergleiche(rel.version, eigeneVersion()) <= 0) return;
    const sp = lies(K_SPAETER);
    if (sp && sp.version === rel.version && Date.now() < sp.bis) return;
    zeigeZeile(rel);
  } catch { /* offline: beim nächsten Start noch einmal */ }
}

// Aus dem Menü: sofort prüfen, Ergebnis als Text zurück. „Später“ wird dabei übergangen.
export async function pruefeJetzt() {
  try {
    const rel = await neuestesRelease();
    schreib(K_PRUEFUNG, Date.now());
    if (!rel || vergleiche(rel.version, eigeneVersion()) <= 0) return t('update.pruefen.aktuell', { version: eigeneVersion() });
    localStorage.removeItem(K_SPAETER);
    zeigeZeile(rel);
    return t('update.pruefen.neu', { version: rel.version });
  } catch {
    return t('update.pruefen.fehler');
  }
}
