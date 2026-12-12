// Menü: Einheiten wählen, Anzeigen ein- und ausschalten. Die Liste der Schalter steht in store.js (EINSTELLUNGEN).
import { EINSTELLUNGEN, einstellung, setzeEinstellung, einheit, setzeEinheit, FROST_PUFFER, frostPuffer, setzeFrostPuffer,
  uebertragCode, leseUebertragCode, uebernimm, zuruecksetzen, sicherungArt, stelleSicherungWiederHer } from './store.js';
import { esc } from './ui.js';
import { initNeu, zeigeNeu } from './neu.js';
import { istNimbus, eigeneVersion, pruefeJetzt } from './update.js';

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

// Nur in Nimbus: von Hand nach einer neuen Version suchen (der Hinweis erscheint dann oben).
const updateZeile = istNimbus
  ? '<button id="btnUpdate" class="zeile"><span>⬆️</span><span><b>Nach Updates suchen</b><small id="updateInfo">Nimbus prüft das sonst einmal am Tag beim Start</small></span></button>'
  : '';

// ---------- Nur in Nimbus: App-Symbol wählen ----------
// Android kann das Symbol nicht direkt tauschen: Nimbus hat je Symbol einen eigenen Eingang (activity-alias),
// von denen immer nur einer eingeschaltet ist (NimbusWidgetPlugin.symbol). Bilder: img/symbole (Scripts/nimbus_symbole.py).
const SYMBOLE = [
  ['MainActivity', 'orange_holz', 'Orange Holzschnitt'],
  ['SymbolOrangePinsel', 'orange_pinsel', 'Orange Pinsel'],
  ['SymbolBlauHolz', 'blau_holz', 'Blau Holzschnitt'],
  ['SymbolBlauPinsel', 'blau_pinsel', 'Blau Pinsel'],
];
const symbolBlock = () => istNimbus ? `<h3>App-Symbol</h3>
  <div class="symbole">${SYMBOLE.map(([n, bild, titel]) => `
    <button data-symbol="${n}" aria-pressed="false"><img src="img/symbole/${bild}.png" alt=""><small>${titel}</small></button>`).join('')}</div>
  <p class="hinweis" id="symbolInfo">Die Form (rund oder eckig) bestimmt dein Startbildschirm. Verschwindet das Symbol nach dem Wechsel vom Startbildschirm, zieh es einfach aus der App-Übersicht wieder hin. Widgets bleiben erhalten.</p>` : '';
async function symbol(name) {
  const cap = window.Capacitor;
  if (!cap || !cap.nativePromise) return;
  try {
    const r = await cap.nativePromise('NimbusWidget', 'symbol', name ? { name } : {});
    document.querySelectorAll('.symbole button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.symbol === r.name)));
    if (name) $('symbolInfo').textContent = 'Symbol geändert. Bis es auf dem Startbildschirm erscheint, kann es ein paar Sekunden dauern. Verschwindet es dort, zieh es aus der App-Übersicht wieder hin.';
  } catch { if (name) $('symbolInfo').textContent = 'Das hat nicht geklappt. Bitte Nimbus einmal neu starten und es nochmal versuchen.'; }
}

// ---------- Einstellungen übertragen ----------
const APPNAME = window.Capacitor ? 'Nimbus' : 'Cirrus';
const uebertragBlock = () => `
  <details class="uebertragen">
    <summary class="zeile"><span>🔄</span><span><b>Einstellungen übertragen</b><small>Favoriten und Einstellungen zwischen Cirrus und Nimbus oder auf ein anderes Gerät mitnehmen</small></span></summary>
    <div class="ue-inhalt">
      <p class="hinweis">Übertragen werden Favoriten, Warn-Orte, Einheiten und alle Schalter. Nicht übertragen werden die Wetterdaten selbst und die Standort-Freigabe.</p>
      <h3>1. Hier in ${APPNAME} mitnehmen</h3>
      <div class="ue-knoepfe"><button id="btnUeKopieren" class="knopf">Code kopieren</button>${navigator.share ? '<button id="btnUeTeilen" class="knopf zweit">Teilen …</button>' : ''}</div>
      <textarea id="ueCodeAus" class="ue-feld" readonly hidden aria-label="Code zum Mitnehmen"></textarea>
      <p id="ueInfoAus" class="hinweis" role="status"></p>
      <h3>2. In der anderen App übernehmen</h3>
      <textarea id="ueCodeEin" class="ue-feld" placeholder="Code hier einfügen: lange ins Feld tippen, dann „Einfügen“" aria-label="Code einfügen"></textarea>
      <div class="ue-knoepfe"><button id="btnUeUebernehmen" class="knopf">Übernehmen</button></div>
      <p id="ueInfoEin" class="hinweis" role="status"></p>
    </div>
  </details>
  <details class="uebertragen">
    <summary class="zeile"><span>🧹</span><span><b>Einstellungen zurücksetzen</b><small>Alle Schalter und Einheiten wieder wie beim ersten Start</small></span></summary>
    <div class="ue-inhalt">
      <p class="hinweis">Setzt Einheiten, Anzeigen, Schnee-Kachel, Radar, die Auswahl und den Zoom der Diagramme, die Zahl der Vorhersage-Tage und wie viele Orte oben in der Zeile stehen, zurück. Deine Favoriten, der gewählte Ort und die Warn-Orte bleiben erhalten. Danach kannst du es mit „Rückgängig“ wieder zurückholen.</p>
      <div class="ue-knoepfe"><button id="btnReset" class="knopf">Zurücksetzen</button></div>
      <p id="resetInfo" class="hinweis" role="status"></p>
    </div>
  </details>
  ${sicherungArt() ? `<button id="btnUeRueck" class="zeile"><span>↩️</span><span><b>${sicherungArt() === 'zuruecksetzen' ? 'Zurücksetzen rückgängig machen' : 'Letzte Übernahme rückgängig machen'}</b><small>Holt den Stand von davor zurück</small></span></button>` : ''}`;

async function kopiere(text) {
  const feld = $('ueCodeAus');
  feld.value = text;
  feld.hidden = false;
  try { await navigator.clipboard.writeText(text); return true; } catch { /* z. B. in Nimbus nicht erlaubt */ }
  feld.focus();
  feld.select();
  try { return document.execCommand('copy'); } catch { return false; }
}

let ueGeprueft = null; // Daten aus dem eingefügten Code, nach dem ersten Tippen auf „Übernehmen“
let resetGefragt = false; // erstes Tippen auf „Zurücksetzen“ fragt nur nach

async function uebertragKlick(e) {
  if (e.target.closest('#btnUeKopieren')) {
    const ok = await kopiere(uebertragCode());
    $('ueInfoAus').textContent = ok
      ? `Kopiert. Jetzt die andere App öffnen (${APPNAME === 'Cirrus' ? 'Nimbus' : 'Cirrus'} oder dieselbe App auf einem anderen Gerät), dort im Menü „Einstellungen übertragen“ wählen, den Code unter 2. einfügen und übernehmen.`
      : 'Kopieren hat nicht geklappt. Bitte den Code oben lange antippen, „Alles auswählen“ und „Kopieren“ wählen.';
    return true;
  }
  if (e.target.closest('#btnUeTeilen')) {
    try { await navigator.share({ title: 'Wetter-Einstellungen', text: uebertragCode() }); } catch { /* abgebrochen */ }
    return true;
  }
  if (e.target.closest('#btnUeUebernehmen')) {
    const info = $('ueInfoEin'), knopf = $('btnUeUebernehmen');
    if (ueGeprueft) {
      uebernimm(ueGeprueft);
      ueGeprueft = null;
      location.reload();
      return true;
    }
    const daten = leseUebertragCode($('ueCodeEin').value);
    if (!daten) {
      info.textContent = 'Das ist kein gültiger Code. Bitte den ganzen Code einfügen, er beginnt mit „WETTER1:“.';
      return true;
    }
    const n = Array.isArray(daten.favoriten) ? daten.favoriten.length : 0;
    ueGeprueft = daten;
    info.textContent = `Code gefunden: ${n === 1 ? '1 Favorit' : n + ' Favoriten'} und Einstellungen. Das ersetzt die Favoriten und Einstellungen auf diesem Gerät. Zum Bestätigen auf „Ja, ersetzen“ tippen.`;
    knopf.textContent = 'Ja, ersetzen';
    return true;
  }
  if (e.target.closest('#btnReset')) {
    if (resetGefragt) {
      zuruecksetzen();
      location.reload();
      return true;
    }
    resetGefragt = true;
    $('resetInfo').textContent = 'Wirklich alle Einstellungen zurücksetzen? Zum Bestätigen auf „Ja, zurücksetzen“ tippen.';
    $('btnReset').textContent = 'Ja, zurücksetzen';
    return true;
  }
  if (e.target.closest('#btnUeRueck')) {
    stelleSicherungWiederHer();
    location.reload();
    return true;
  }
  return false;
}

function oeffne() {
  ueGeprueft = null;
  resetGefragt = false;
  $('einstListe').innerHTML = einheitenBlock() + '<h3>Anzeigen</h3>' + EINSTELLUNGEN.map(e => `
    <label class="einst-zeile">
      <span><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
      <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
    </label>`).join('')
    + `<div class="einheit mit-text"><span><b>Schnee-Kachel ab</b><small>Nullgradgrenze höchstens so viele Meter über dem Ort. „Auto“ rechnet es aus den Bergen rund um den Ort aus (Flachland wenig, Tal mit Bergen mehr).</small></span>
      <div class="reiter">${FROST_PUFFER.map(n => `<button data-puffer="${n}"${frostPuffer() === n ? ' class="an"' : ''}>${n === 'auto' ? 'Auto' : n + ' m'}</button>`).join('')}</div></div>`
    + symbolBlock()
    + `<p class="hinweis">Die Einstellungen gelten nur auf diesem Gerät. Mitnehmen kannst du sie mit „Einstellungen übertragen“.</p>`
    + uebertragBlock()
    + `<p class="hinweis">Version ${esc(eigeneVersion())}</p>`
    + updateZeile
    + '<button id="btnNeu" class="zeile"><span>✨</span><span><b>Neu in der App</b></span></button>'
    + '<button id="btnQuellen" class="zeile"><span>📚</span><span><b>Verwendete Quellen</b></span></button>'
    + '<button id="btnUeber" class="zeile"><span>ℹ️</span><span><b>Über diese App</b></span></button>'
    + nimbusZeile;
  $('einst').hidden = false;
  ladeNimbus();
  symbol(); // aktuelles Symbol markieren
}

export function initEinstellungen(beiAenderung) {
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  initNeu();
  $('btnQuellenFuss').addEventListener('click', () => { $('quellen').hidden = false; });
  $('btnQuellenZu').addEventListener('click', () => { $('quellen').hidden = true; });
  $('btnUeberZu').addEventListener('click', () => { $('ueber').hidden = true; });
  $('einstListe').addEventListener('click', async e => {
    if (await uebertragKlick(e)) return;
    if (e.target.closest('#btnUpdate')) {
      $('updateInfo').textContent = 'Prüfe …';
      $('updateInfo').textContent = await pruefeJetzt();
      return;
    }
    const sy = e.target.closest('button[data-symbol]');
    if (sy) { if (sy.getAttribute('aria-pressed') !== 'true') symbol(sy.dataset.symbol); return; }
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
  $('einstListe').addEventListener('input', e => {
    if (e.target.id !== 'ueCodeEin' || !ueGeprueft) return;
    ueGeprueft = null; // neuer Code: wieder erst prüfen
    $('btnUeUebernehmen').textContent = 'Übernehmen';
    $('ueInfoEin').textContent = '';
  });
  $('einstListe').addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (!key) return;
    setzeEinstellung(key, e.target.checked);
    beiAenderung(key);
  });
}
