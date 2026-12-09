// Menü: Einheiten wählen, Anzeigen ein- und ausschalten. Die Liste der Schalter steht in store.js (EINSTELLUNGEN).
import { EINSTELLUNGEN, einstellung, setzeEinstellung, einheit, setzeEinheit, FROST_PUFFER, frostPuffer, setzeFrostPuffer } from './store.js';
import { esc } from './ui.js';
import { initNeu, zeigeNeu } from './neu.js';

const $ = id => document.getElementById(id);

const EINHEITEN = [
  ['temp', 'Temperatur', [['c', '°C'], ['f', '°F']]],
  ['wind', 'Wind', [['kmh', 'km/h'], ['ms', 'm/s'], ['kn', 'kn'], ['bft', 'Bft']]],
];
const einheitenBlock = () => '<h3>Einheiten</h3>' + EINHEITEN.map(([art, name, wahl]) => `
  <div class="einheit"><span>${name}</span><div class="reiter">${wahl.map(([w, text]) =>
    `<button data-art="${art}" data-wert="${w}"${einheit(art) === w ? ' class="an"' : ''}>${text}</button>`).join('')}</div></div>`).join('');

// Nimbus (Android-App): Zeile nur auf Android und nicht in der App selbst. Die APK liegt in den Releases von nimbus-app.
const NIMBUS_REPO = 'dieterstolpmann/nimbus-app';
const nimbusSichtbar = /Android/i.test(navigator.userAgent) && !window.Capacitor;
const nimbusZeile = nimbusSichtbar
  ? '<a id="btnNimbus" class="zeile" href="https://dieterstolpmann.github.io/nimbus-app/" target="_blank" rel="noopener"><span>📲</span><span><b>Nimbus installieren</b><small id="nimbusInfo">Die Android-App zum Herunterladen. Android fragt einmal nach „unbekannten Apps“.</small></span></a>'
  : '';

// Neueste APK suchen; Link zeigt direkt auf die Datei, bei Fehler bleibt die Download-Seite.
async function ladeNimbus() {
  if (!nimbusSichtbar) return;
  try {
    const r = await fetch(`https://api.github.com/repos/${NIMBUS_REPO}/releases?per_page=10`);
    if (!r.ok) return;
    for (const rel of await r.json()) {
      const apk = !rel.draft && (rel.assets || []).find(a => /\.apk$/i.test(a.name));
      if (!apk) continue;
      const link = $('btnNimbus'), info = $('nimbusInfo');
      if (!link || !info) return;
      link.href = apk.browser_download_url;
      info.textContent = `Version ${(rel.name || rel.tag_name || '').replace(/^v/i, '')}${rel.prerelease ? ' (Vorabversion)' : ''} · ${(apk.size / 1048576).toFixed(1).replace('.', ',')} MB. Android fragt einmal nach „unbekannten Apps“.`;
      return;
    }
  } catch { /* offline: Link zur Download-Seite bleibt */ }
}

function oeffne() {
  $('einstListe').innerHTML = einheitenBlock() + '<h3>Anzeigen</h3>' + EINSTELLUNGEN.map(e => `
    <label class="einst-zeile">
      <span><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
      <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
    </label>`).join('')
    + `<div class="einheit mit-text"><span><b>Schnee-Kachel ab</b><small>Nullgradgrenze höchstens so viele Meter über dem Ort. „Auto“ rechnet es aus den Bergen rund um den Ort aus (Flachland wenig, Tal mit Bergen mehr).</small></span>
      <div class="reiter">${FROST_PUFFER.map(n => `<button data-puffer="${n}"${frostPuffer() === n ? ' class="an"' : ''}>${n === 'auto' ? 'Auto' : n + ' m'}</button>`).join('')}</div></div>`
    + `<p class="hinweis">Die Einstellungen gelten nur auf diesem Gerät.</p><p class="hinweis">Version ${esc(self.APP_VERSION || '?')}</p>`
    + '<button id="btnNeu" class="zeile"><span>✨</span><span><b>Neu in der App</b></span></button>'
    + '<button id="btnQuellen" class="zeile"><span>📚</span><span><b>Verwendete Quellen</b></span></button>'
    + '<button id="btnUeber" class="zeile"><span>ℹ️</span><span><b>Über diese App</b></span></button>'
    + nimbusZeile;
  $('einst').hidden = false;
  ladeNimbus();
}

export function initEinstellungen(beiAenderung) {
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  initNeu();
  $('btnQuellenFuss').addEventListener('click', () => { $('quellen').hidden = false; });
  $('btnQuellenZu').addEventListener('click', () => { $('quellen').hidden = true; });
  $('btnUeberZu').addEventListener('click', () => { $('ueber').hidden = true; });
  $('einstListe').addEventListener('click', e => {
    if (e.target.closest('#btnNeu')) { zeigeNeu(); return; }
    if (e.target.closest('#btnQuellen')) { $('quellen').hidden = false; return; }
    if (e.target.closest('#btnUeber')) { $('ueber').hidden = false; return; }
    const p = e.target.closest('button[data-puffer]');
    if (p) { setzeFrostPuffer(p.dataset.puffer === 'auto' ? 'auto' : +p.dataset.puffer); oeffne(); beiAenderung(); return; }
    const k = e.target.closest('button[data-art]');
    if (!k) return;
    setzeEinheit(k.dataset.art, k.dataset.wert);
    oeffne();
    beiAenderung();
  });
  $('einstListe').addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (!key) return;
    setzeEinstellung(key, e.target.checked);
    beiAenderung(key);
  });
}
