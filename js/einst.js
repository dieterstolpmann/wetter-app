// Menü: Einheiten wählen, Anzeigen ein- und ausschalten. Die Liste der Schalter steht in store.js (EINSTELLUNGEN).
import { EINSTELLUNGEN, einstellung, setzeEinstellung, einheit, setzeEinheit, FROST_PUFFER, frostPuffer, setzeFrostPuffer,
  uebertragCode, leseUebertragCode, uebernimm, zuruecksetzen, sicherungArt, stelleSicherungWiederHer } from './store.js';
import { esc } from './ui.js';
import { initNeu, zeigeNeu } from './neu.js';
import { istNimbus, eigeneVersion, pruefeJetzt } from './update.js';
import { t, SPRACHEN, sprache, setzeSprache, dezimal } from './i18n.js';

const $ = id => document.getElementById(id);

// Sprache der App. Der Wechsel lädt die App neu (siehe i18n.js). Die Namen der Sprachen stehen in ihrer eigenen Sprache.
const spracheBlock = () => `<h3>${t('einst.sprache.titel')}</h3>
  <div class="einheit"><span>${t('einst.sprache.zeile')}</span><div class="reiter">${SPRACHEN.map(s =>
    `<button data-sprache="${s.code}"${sprache() === s.code ? ' class="an"' : ''}>${s.name}</button>`).join('')}</div></div>`;

const EINHEITEN = [
  ['temp', t('einst.einheit.temp'), [['c', '°C'], ['f', '°F']]],
  ['wind', t('einst.einheit.wind'), [['kmh', 'km/h'], ['ms', 'm/s'], ['kn', 'kn'], ['bft', 'Bft']]],
];
const einheitenBlock = () => `<h3>${t('einst.einheiten.titel')}</h3>` + EINHEITEN.map(([art, name, wahl]) => `
  <div class="einheit"><span>${name}</span><div class="reiter">${wahl.map(([w, text]) =>
    `<button data-art="${art}" data-wert="${w}"${einheit(art) === w ? ' class="an"' : ''}>${text}</button>`).join('')}</div></div>`).join('');

// Nimbus (Android-App): Zeile nur auf Android und nicht in der App selbst. Die APK liegt in den Releases von nimbus-app.
const NIMBUS_REPO = 'dieterstolpmann/nimbus-app';
const nimbusSichtbar = /Android/i.test(navigator.userAgent) && !window.Capacitor;
const nimbusZeile = nimbusSichtbar
  ? '<a id="btnNimbus" class="zeile" href="https://dieterstolpmann.github.io/nimbus-app/" target="_blank" rel="noopener"><span>📲</span><span><b>' + t('einst.nimbus.titel') + '</b><small id="nimbusInfo">' + t('einst.nimbus.info') + '</small></span></a>'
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
      const werte = { v: (rel.name || rel.tag_name || '').replace(/^v/i, ''), mb: dezimal(apk.size / 1048576, 1) };
      info.textContent = rel.prerelease ? t('einst.nimbus.versionVorab', werte) : t('einst.nimbus.version', werte);
      return;
    }
  } catch { /* offline: Link zur Download-Seite bleibt */ }
}

// Nur in Nimbus: von Hand nach einer neuen Version suchen (der Hinweis erscheint dann oben).
const updateZeile = istNimbus
  ? '<button id="btnUpdate" class="zeile"><span>⬆️</span><span><b>' + t('einst.update.titel') + '</b><small id="updateInfo">' + t('einst.update.info') + '</small></span></button>'
  : '';

// ---------- Nur in Nimbus: App-Symbol wählen ----------
// Android kann das Symbol nicht direkt tauschen: Nimbus hat je Symbol einen eigenen Eingang (activity-alias),
// von denen immer nur einer eingeschaltet ist (NimbusWidgetPlugin.symbol). Bilder: img/symbole (Scripts/nimbus_symbole.py).
const SYMBOLE = [
  ['MainActivity', 'orange_holz', t('einst.symbol.orangeHolz')],
  ['SymbolOrangePinsel', 'orange_pinsel', t('einst.symbol.orangePinsel')],
  ['SymbolBlauHolz', 'blau_holz', t('einst.symbol.blauHolz')],
  ['SymbolBlauPinsel', 'blau_pinsel', t('einst.symbol.blauPinsel')],
];
const symbolBlock = () => istNimbus ? `<h3>${t('einst.symbol.titel')}</h3>
  <div class="symbole">${SYMBOLE.map(([n, bild, titel]) => `
    <button data-symbol="${n}" aria-pressed="false"><img src="img/symbole/${bild}.png" alt=""><small>${titel}</small></button>`).join('')}</div>
  <p class="hinweis" id="symbolInfo">${t('einst.symbol.hinweis')}</p>` : '';
async function symbol(name) {
  const cap = window.Capacitor;
  if (!cap || !cap.nativePromise) return;
  try {
    const r = await cap.nativePromise('NimbusWidget', 'symbol', name ? { name } : {});
    try { localStorage.setItem('nimbusSymbol', r.name); } catch { /* Speicher voll */ } // fürs Startbild (index.html)
    document.querySelectorAll('.symbole button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.symbol === r.name)));
    if (name) $('symbolInfo').textContent = t('einst.symbol.geaendert');
  } catch { if (name) $('symbolInfo').textContent = t('einst.symbol.fehler'); }
}

// ---------- Einstellungen übertragen ----------
const APPNAME = window.Capacitor ? 'Nimbus' : 'Cirrus';
const uebertragBlock = () => `
  <details class="uebertragen">
    <summary class="zeile"><span>🔄</span><span><b>${t('einst.ue.titel')}</b><small>${t('einst.ue.untertitel')}</small></span></summary>
    <div class="ue-inhalt">
      <p class="hinweis">${t('einst.ue.hinweis')}</p>
      <h3>${t('einst.ue.schritt1', { app: APPNAME })}</h3>
      <div class="ue-knoepfe"><button id="btnUeKopieren" class="knopf">${t('einst.ue.kopieren')}</button>${navigator.share ? `<button id="btnUeTeilen" class="knopf zweit">${t('einst.ue.teilen')}</button>` : ''}</div>
      <textarea id="ueCodeAus" class="ue-feld" readonly hidden aria-label="${t('einst.ue.codeAus')}"></textarea>
      <p id="ueInfoAus" class="hinweis" role="status"></p>
      <h3>${t('einst.ue.schritt2')}</h3>
      <textarea id="ueCodeEin" class="ue-feld" placeholder="${t('einst.ue.platzhalter')}" aria-label="${t('einst.ue.codeEin')}"></textarea>
      <div class="ue-knoepfe"><button id="btnUeUebernehmen" class="knopf">${t('einst.ue.uebernehmen')}</button></div>
      <p id="ueInfoEin" class="hinweis" role="status"></p>
    </div>
  </details>
  <details class="uebertragen">
    <summary class="zeile"><span>🧹</span><span><b>${t('einst.reset.titel')}</b><small>${t('einst.reset.untertitel')}</small></span></summary>
    <div class="ue-inhalt">
      <p class="hinweis">${t('einst.reset.hinweis')}</p>
      <div class="ue-knoepfe"><button id="btnReset" class="knopf">${t('einst.reset.knopf')}</button></div>
      <p id="resetInfo" class="hinweis" role="status"></p>
    </div>
  </details>
  ${sicherungArt() ? `<button id="btnUeRueck" class="zeile"><span>↩️</span><span><b>${sicherungArt() === 'zuruecksetzen' ? t('einst.rueck.zuruecksetzen') : t('einst.rueck.uebernahme')}</b><small>${t('einst.rueck.hinweis')}</small></span></button>` : ''}`;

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
      ? t('einst.ue.kopiert', { andere: APPNAME === 'Cirrus' ? 'Nimbus' : 'Cirrus' })
      : t('einst.ue.kopierFehler');
    return true;
  }
  if (e.target.closest('#btnUeTeilen')) {
    try { await navigator.share({ title: t('einst.ue.teilenTitel'), text: uebertragCode() }); } catch { /* abgebrochen */ }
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
      info.textContent = t('einst.ue.ungueltig');
      return true;
    }
    const n = Array.isArray(daten.favoriten) ? daten.favoriten.length : 0;
    ueGeprueft = daten;
    info.textContent = t('einst.ue.gefunden', { n });
    knopf.textContent = t('einst.ue.jaErsetzen');
    return true;
  }
  if (e.target.closest('#btnReset')) {
    if (resetGefragt) {
      zuruecksetzen();
      location.reload();
      return true;
    }
    resetGefragt = true;
    $('resetInfo').textContent = t('einst.reset.frage');
    $('btnReset').textContent = t('einst.reset.ja');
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
  $('einstListe').innerHTML = spracheBlock() + einheitenBlock() + `<h3>${t('einst.anzeigen.titel')}</h3>` + EINSTELLUNGEN.map(e => `
    <label class="einst-zeile">
      <span><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
      <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
    </label>`).join('')
    + `<div class="einheit mit-text"><span><b>${t('einst.schnee.titel')}</b><small>${t('einst.schnee.hinweis')}</small></span>
      <div class="reiter">${FROST_PUFFER.map(n => `<button data-puffer="${n}"${frostPuffer() === n ? ' class="an"' : ''}>${n === 'auto' ? t('einst.schnee.auto') : n + ' m'}</button>`).join('')}</div></div>`
    + symbolBlock()
    + `<p class="hinweis">${t('einst.geraet.hinweis')}</p>`
    + uebertragBlock()
    + `<p class="hinweis">${t('einst.version', { v: esc(eigeneVersion()) })}</p>`
    + updateZeile
    + '<button id="btnNeu" class="zeile"><span>✨</span><span><b>' + t('einst.neu') + '</b></span></button>'
    + '<button id="btnQuellen" class="zeile"><span>📚</span><span><b>' + t('einst.quellen') + '</b></span></button>'
    + '<button id="btnUeber" class="zeile"><span>ℹ️</span><span><b>' + t('einst.ueber') + '</b></span></button>'
    + nimbusZeile;
  $('einst').hidden = false;
  ladeNimbus();
  symbol(); // aktuelles Symbol markieren
}

export function initEinstellungen(beiAenderung) {
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  initNeu();
  if (istNimbus) symbol(); // gewähltes Symbol fürs nächste Startbild merken
  $('btnQuellenFuss').addEventListener('click', () => { $('quellen').hidden = false; });
  $('btnQuellenZu').addEventListener('click', () => { $('quellen').hidden = true; });
  $('btnUeberZu').addEventListener('click', () => { $('ueber').hidden = true; });
  $('einstListe').addEventListener('click', async e => {
    if (await uebertragKlick(e)) return;
    if (e.target.closest('#btnUpdate')) {
      $('updateInfo').textContent = t('einst.update.pruefe');
      $('updateInfo').textContent = await pruefeJetzt();
      return;
    }
    const sp = e.target.closest('button[data-sprache]');
    if (sp) { setzeSprache(sp.dataset.sprache); return; }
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
    $('btnUeUebernehmen').textContent = t('einst.ue.uebernehmen');
    $('ueInfoEin').textContent = '';
  });
  $('einstListe').addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (!key) return;
    setzeEinstellung(key, e.target.checked);
    beiAenderung(key);
  });
}
