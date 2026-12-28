// Menü: Allgemein, Einstellungen, Daten und Info, Weitere Apps (in allen Apps gleich aufgebaut).
// Die Liste der Schalter steht in store.js (EINSTELLUNGEN), die Liste der weiteren Apps in geruest.js.
import { EINSTELLUNGEN, einstellung, setzeEinstellung, einheit, setzeEinheit, FROST_PUFFER, frostPuffer, setzeFrostPuffer,
  uebertragCode, leseUebertragCode, uebernimm, zuruecksetzen, sicherungArt, stelleSicherungWiederHer, favoriten } from './store.js';
import { esc } from './ui.js';
import { initNeu, zeigeNeu } from './neu.js';
import { istNimbus, eigeneVersion, pruefeJetzt } from './update.js';
import { oeffneHilfe } from './hilfe.js';
import { t, SPRACHEN, sprache, setzeSprache, dezimal } from './i18n.js';

const $ = id => document.getElementById(id);

const G = window.Geruest;

// ---------- Bausteine des Menüs (Aussehen: css/geruest.css) ----------
const zeichen = (name, groesse) => G.symbol(name, groesse);
const PFEIL = () => `<span class="g-pfeil">${zeichen('pfeil', 18)}</span>`;
const zeile = (id, bild, titel, unter = '', unterId = '') =>
  `<button id="${id}" class="g-zeile">${zeichen(bild)}<span class="m"><b>${titel}</b>${unter ? `<small${unterId ? ` id="${unterId}"` : ''}>${unter}</small>` : ''}</span>${PFEIL()}</button>`;
const knopf = (attr, wert, text, an) => `<button data-${attr}="${wert}"${an ? ' class="an"' : ''} aria-pressed="${an}">${text}</button>`;
const auswahl = (titel, knoepfe, bild = '', unter = '') =>
  `<div class="g-breit"><div class="g-kopf">${bild ? zeichen(bild) : ''}<span class="m"><b>${titel}</b>${unter ? `<small>${unter}</small>` : ''}</span></div><div class="g-wahl" role="group" aria-label="${titel}">${knoepfe}</div></div>`;
const karte = inhalt => `<div class="g-karte">${inhalt}</div>`;
const abschnitt = titel => `<h3 class="g-ab">${titel}</h3>`;

// ---------- App-Karte und „Allgemein“ ----------
// Das Bild zeigt in Nimbus das gewählte App-Symbol.
const symbolBild = () => {
  if (!istNimbus) return 'icon-192.png';
  let gewaehlt = null;
  try { gewaehlt = localStorage.getItem('nimbusSymbol'); } catch { /* kein Speicher */ }
  return `img/symbole/${(SYMBOLE.find(s => s[0] === gewaehlt) || SYMBOLE[0])[1]}.png`;
};
const appKarte = () => karte(`<div class="g-appkarte"><img id="appBild" src="${symbolBild()}" alt=""><span><b>CAVEsky ${APPNAME}</b><small>${t('seite.splash.slogan')}</small></span></div>`);

// Der Sprachwechsel lädt die App neu (siehe i18n.js). Die Namen der Sprachen stehen in ihrer eigenen Sprache.
const allgemeinBlock = () => abschnitt(t('einst.ab.allgemein')) + karte(
  zeile('btnHilfe', 'hilfe', t('seite.hilfe.titel'), t('seite.hilfe.untertitel'))
  + auswahl(t('einst.sprache.titel'), SPRACHEN.map(s => knopf('sprache', s.code, s.name, sprache() === s.code)).join(''), 'sprache')
  + auswahl(t('einst.darstellung.titel'), ['standard', 'hell', 'dunkel'].map(w => knopf('darstellung', w, t(`einst.darstellung.${w}`), G.darstellung() === w)).join(''), 'darstellung'));

// ---------- „Einstellungen“ ----------
const EINHEITEN = [
  ['temp', t('einst.einheit.temp'), [['c', '°C'], ['f', '°F']]],
  ['wind', t('einst.einheit.wind'), [['kmh', 'km/h'], ['ms', 'm/s'], ['kn', 'kn'], ['bft', 'Bft']]],
];
const einheitenBlock = () => karte(EINHEITEN.map(([art, name, wahl]) =>
  `<div class="g-breit"><div class="g-kopf"><span class="m"><b>${name}</b></span></div><div class="g-wahl" role="group" aria-label="${name}">${wahl.map(([w, text]) =>
    `<button data-art="${art}" data-wert="${w}"${einheit(art) === w ? ' class="an"' : ''} aria-pressed="${einheit(art) === w}">${text}</button>`).join('')}</div></div>`).join(''));

const anzeigenBlock = () => karte(EINSTELLUNGEN.map(e => `
  <label class="g-zeile">
    <span class="m"><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
    <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
  </label>`).join(''))
  + karte(auswahl(t('einst.schnee.titel'),
    FROST_PUFFER.map(n => knopf('puffer', n, n === 'auto' ? t('einst.schnee.auto') : n + ' m', frostPuffer() === n)).join(''), '', t('einst.schnee.hinweis')));

// ---------- „Weitere Apps“ ----------
// Nimbus (Android-App): Auf Android zeigt der Link in Cirrus direkt auf die neueste APK aus den Releases von nimbus-app.
const NIMBUS_REPO = 'dieterstolpmann/nimbus-app';
const nimbusSichtbar = /Android/i.test(navigator.userAgent) && !window.Capacitor;
const weitereBlock = () => abschnitt(t('einst.ab.weitere')) + karte(G.weitere(sprache()).map(a => `
  <div class="g-fam">${a.id === 'alle' ? `<span class="g-mono">${zeichen('stern')}</span>` : `<img src="img/apps/${a.id}.png" alt="">`}
    <span class="m"><b>${a.name}</b><small${a.id === 'nimbus' ? ' id="nimbusInfo"' : ''}>${a.text}</small>
      <span class="g-links">${a.links.map(([text, url]) => `<a${a.id === 'nimbus' ? ' id="btnNimbus"' : ''} href="${url}" target="_blank" rel="noopener">${text}</a>`).join('')}</span></span>
  </div>`).join(''));

// Neueste APK suchen; Link zeigt direkt auf die Datei, bei Fehler bleibt die Download-Seite.
async function ladeNimbus() {
  if (!nimbusSichtbar || !$('btnNimbus')) return; // Eintrag nur vorhanden, wenn Nimbus in der Liste steht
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

// ---------- Nur in Nimbus: App-Symbol wählen ----------
// Android kann das Symbol nicht direkt tauschen: Nimbus hat je Symbol einen eigenen Eingang (activity-alias),
// von denen immer nur einer eingeschaltet ist (NimbusWidgetPlugin.symbol). Bilder: img/symbole (Scripts/nimbus_symbole.py).
const SYMBOLE = [
  ['MainActivity', 'hoehle_morgen', t('einst.symbol.hoehleMorgen')],
  ['SymbolRegenbogen', 'hoehle_regenbogen', t('einst.symbol.hoehleRegenbogen')],
  ['SymbolOrangeHolz', 'orange_holz', t('einst.symbol.orangeHolz')],
  ['SymbolOrangePinsel', 'orange_pinsel', t('einst.symbol.orangePinsel')],
  ['SymbolBlauHolz', 'blau_holz', t('einst.symbol.blauHolz')],
  ['SymbolBlauPinsel', 'blau_pinsel', t('einst.symbol.blauPinsel')],
];
const symbolBlock = () => istNimbus ? karte(`<div class="g-breit"><div class="g-kopf"><span class="m"><b>${t('einst.symbol.titel')}</b></span></div>
  <div class="symbole">${SYMBOLE.map(([n, bild, titel]) => `
    <button data-symbol="${n}" aria-pressed="false"><img src="img/symbole/${bild}.png" alt=""><small>${titel}</small></button>`).join('')}</div>
  <p class="hinweis" id="symbolInfo">${t('einst.symbol.hinweis')}</p></div>`) : '';
async function symbol(name) {
  const cap = window.Capacitor;
  if (!cap || !cap.nativePromise) return;
  try {
    const r = await cap.nativePromise('NimbusWidget', 'symbol', name ? { name } : {});
    try { localStorage.setItem('nimbusSymbol', r.name); } catch { /* Speicher voll */ } // fürs Startbild (index.html)
    document.querySelectorAll('.symbole button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.symbol === r.name)));
    if ($('appBild')) $('appBild').src = symbolBild();
    if (name) $('symbolInfo').textContent = t('einst.symbol.geaendert');
  } catch { if (name) $('symbolInfo').textContent = t('einst.symbol.fehler'); }
}

// ---------- Wo die Daten liegen (nur im Browser, Nimbus hat einen eigenen Speicher) ----------
const HINWEIS_WEG = 'speicherHinweisWeg'; // „1“ = nicht mehr zeigen
// Erinnerung unter dem Wetter: erst, wenn es Favoriten zu verlieren gibt
export function zeigeSpeicherHinweis() {
  const box = $('speicherHinweis');
  box.hidden = !!window.Capacitor || localStorage.getItem(HINWEIS_WEG) === '1' || !favoriten().length;
  box.innerHTML = box.hidden ? '' : `<p>${t('einst.sp.wo')} ${t('einst.sp.karte')}</p>
    <div class="ue-knoepfe"><button id="btnSpeicherSichern" class="knopf">${t('einst.sp.sichern')}</button><button id="btnSpeicherWeg" class="knopf zweit">${t('einst.sp.weg')}</button></div>`;
}
function initSpeicherHinweis() {
  $('speicherHinweis').addEventListener('click', e => {
    if (e.target.closest('#btnSpeicherWeg')) {
      try { localStorage.setItem(HINWEIS_WEG, '1'); } catch { /* Speicher voll */ }
      zeigeSpeicherHinweis();
    } else if (e.target.closest('#btnSpeicherSichern')) {
      oeffne(); // Menü auf, „Daten sichern“ aufgeklappt
      const d = $('einstListe').querySelector('details.uebertragen');
      d.open = true;
      d.scrollIntoView({ block: 'start' });
    }
  });
}

// ---------- Einstellungen übertragen ----------
const APPNAME = window.Capacitor ? 'Nimbus' : 'Cirrus';
const uebertragBlock = () => `
  <details class="uebertragen">
    <summary class="g-zeile">${zeichen('daten')}<span class="m"><b>${t('einst.ue.titel')}</b><small>${t('einst.ue.untertitel')}</small></span>${PFEIL()}</summary>
    <div class="ue-inhalt">
      <p class="hinweis">${t('einst.ue.hinweis')}</p>
      ${window.Capacitor ? '' : `<p class="hinweis speicher-wo">${t('einst.sp.wo')} ${t('einst.sp.aufheben')}</p>`}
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
    <summary class="g-zeile">${zeichen('besen')}<span class="m"><b>${t('einst.reset.titel')}</b><small>${t('einst.reset.untertitel')}</small></span>${PFEIL()}</summary>
    <div class="ue-inhalt">
      <p class="hinweis">${t('einst.reset.hinweis')}</p>
      <div class="ue-knoepfe"><button id="btnReset" class="knopf">${t('einst.reset.knopf')}</button></div>
      <p id="resetInfo" class="hinweis" role="status"></p>
    </div>
  </details>
  ${sicherungArt() ? zeile('btnUeRueck', 'zurueck', sicherungArt() === 'zuruecksetzen' ? t('einst.rueck.zuruecksetzen') : t('einst.rueck.uebernahme'), t('einst.rueck.hinweis')) : ''}`;

const infoBlock = () => abschnitt(t('einst.ab.daten')) + karte(
  uebertragBlock()
  + (istNimbus ? zeile('btnUpdate', 'hoch', t('einst.update.titel'), t('einst.update.info'), 'updateInfo') : '')
  + zeile('btnNeu', 'stern', t('einst.neu'))
  + zeile('btnQuellen', 'quelle', t('einst.quellen'))
  + zeile('btnUeber', 'info', t('einst.ueber')));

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
  $('einstListe').innerHTML = appKarte() + allgemeinBlock()
    + abschnitt(t('einst.ab.einstellungen')) + einheitenBlock() + anzeigenBlock() + symbolBlock()
    + `<p class="hinweis">${t('einst.geraet.hinweis')}</p>`
    + infoBlock()
    + weitereBlock()
    + `<p class="g-fuss">${t('einst.version', { v: esc(eigeneVersion()) })} · 2026 by Dieter Stolpmann with Claude Code</p>`;
  $('einst').hidden = false;
  ladeNimbus();
  symbol(); // aktuelles Symbol markieren
}

// Nur Nimbus: Symbole in Status- und Navigationsleiste passend zum Hintergrund. Startbild und Radar sind immer dunkel.
let leistenTimer = null;
function systemleisten() {
  const cap = window.Capacitor;
  if (!cap || !cap.nativePromise) return;
  clearTimeout(leistenTimer);
  if ($('splash')) { leistenTimer = setTimeout(systemleisten, 200); return; }
  const hell = G.thema() === 'hell' && $('radar').hidden;
  cap.nativePromise('SystemBars', 'setStyle', { style: hell ? 'LIGHT' : 'DARK' })
    // ältere WebView: die Fläche hinter den Leisten ist Sache der App, nicht der Seite
    .then(() => cap.nativePromise('NimbusWidget', 'leisten', { farbe: hell ? '#cfe6fb' : '#1b2c4d' }))
    .catch(() => {});
}

export function initEinstellungen(beiAenderung) {
  document.addEventListener('geruest:thema', systemleisten);
  new MutationObserver(systemleisten).observe($('radar'), { attributes: true, attributeFilter: ['hidden'] });
  systemleisten();
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  initNeu();
  initSpeicherHinweis();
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
    const da = e.target.closest('button[data-darstellung]');
    if (da) { G.setzeDarstellung(da.dataset.darstellung); oeffne(); return; }
    if (e.target.closest('#btnHilfe')) { oeffneHilfe(); return; }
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
