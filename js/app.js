// Steuerung: Ort wählen, Daten laden, Seite aufbauen.
import { sucheOrte, ladeVorhersage } from './api.js';
import * as store from './store.js';
import { renderAktuell, renderStunden, renderTage, esc } from './ui.js';
import { initTagSeite, oeffneTag, aktualisiereTag } from './tagseite.js';

// Reihenfolge der Abschnitte auf der Seite. Neue Funktionen (Radar, Warnungen, ...) hier ergänzen.
const ABSCHNITTE = [renderAktuell, renderStunden, renderTage];
const AUTO_AKTUALISIEREN_NACH_MS = 10 * 60 * 1000;

const $ = id => document.getElementById(id);
let ort = null;
let aktuell = null; // { zeit, daten } des angezeigten Orts
let ladeNummer = 0;

// ---------- Anzeige ----------
function uhrzeitText(ms) {
  return new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' });
}

// "heute, 22:43 Uhr" / "gestern, 22:43 Uhr" / "03.12.2026, 22:43 Uhr"
function zeitpunktText(ms) {
  const d = new Date(ms);
  const uhr = `${uhrzeitText(ms)} Uhr`;
  if (d.toDateString() === new Date().toDateString()) return `heute, ${uhr}`;
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return `gestern, ${uhr}`;
  return `${d.toLocaleDateString('de-DE', { day: '2-digit', month: '2-digit', year: 'numeric' })}, ${uhr}`;
}

// modus: 'ok' (frisch geladen), 'laedt' (zeigt gespeicherte Daten, lädt neu), 'offline' (Laden fehlgeschlagen)
let modus = 'ok';
function zeichne(neuerModus) {
  if (!aktuell) return;
  if (neuerModus) modus = neuerModus;
  document.body.dataset.zeit = aktuell.daten.current.is_day ? 'tag' : 'nacht';
  const hinweis = modus === 'offline'
    ? `<section class="karte offline" role="status">
         <b>📴 Keine Verbindung</b>
         <span>Gezeigt werden gespeicherte Daten von ${zeitpunktText(aktuell.zeit)}. Sie können veraltet sein.</span>
         <button id="btnNochmal" class="knopf">Erneut laden</button>
       </section>`
    : '';
  $('inhalt').innerHTML = hinweis + ABSCHNITTE.map(f => f(aktuell.daten, ort)).join('');
  $('stand').textContent = modus === 'offline' ? `Offline · Stand ${zeitpunktText(aktuell.zeit)}`
    : modus === 'laedt' ? 'Aktualisiere …'
    : `Stand ${uhrzeitText(aktuell.zeit)} Uhr`;
  aktualisiereTag();
}

function zeichneKopf() {
  $('ortName').textContent = ort ? ort.name : 'Ort wählen';
  const fav = ort && store.istFavorit(ort);
  $('btnStern').textContent = fav ? '★' : '☆';
  $('btnStern').setAttribute('aria-label', fav ? 'Aus Favoriten entfernen' : 'Zu Favoriten hinzufügen');
  $('btnStern').hidden = !ort;
  const favs = store.favoriten();
  $('chips').innerHTML = favs.map(f =>
    `<button class="chip${ort && store.ortKey(f) === store.ortKey(ort) ? ' an' : ''}" data-key="${esc(store.ortKey(f))}">${esc(f.name)}</button>`
  ).join('');
  $('chips').hidden = favs.length === 0;
}

function zeigeFehler(text) {
  $('inhalt').innerHTML = `<section class="karte fehler"><p>${esc(text)}</p><button id="btnNochmal" class="knopf">Nochmal versuchen</button></section>`;
}

// ---------- Laden ----------
async function lade() {
  if (!ort) return;
  const nummer = ++ladeNummer;
  const cache = store.cacheLesen(ort);
  if (cache) { aktuell = { zeit: cache.zeit, daten: cache.daten }; zeichne('laedt'); }
  else { aktuell = null; $('inhalt').innerHTML = '<p class="laedt">Lade Wetter …</p>'; $('stand').textContent = ''; }
  $('btnReload').classList.add('dreht');
  try {
    const daten = await ladeVorhersage(ort.lat, ort.lon);
    if (nummer !== ladeNummer) return; // inzwischen anderer Ort gewählt
    store.cacheSchreiben(ort, daten);
    aktuell = { zeit: Date.now(), daten };
    zeichne('ok');
  } catch (fehler) {
    if (nummer !== ladeNummer) return;
    if (aktuell) zeichne('offline');
    else zeigeFehler('Das Wetter konnte nicht geladen werden. Bitte Internetverbindung prüfen.');
  } finally {
    if (nummer === ladeNummer) $('btnReload').classList.remove('dreht');
  }
}

function waehleOrt(neu, speichern = true) {
  ort = neu;
  if (speichern) store.setzeAktuellenOrt(neu);
  zeichneKopf();
  schliesseSheet();
  lade();
}

// ---------- Ort-Auswahl (Sheet) ----------
let sucheTimer = null;
function oeffneSheet() {
  $('sheet').hidden = false;
  $('suche').value = '';
  zeigeFavoriten();
  setTimeout(() => $('suche').focus(), 50);
}
function schliesseSheet() { $('sheet').hidden = true; }

function zeigeFavoriten() {
  const favs = store.favoriten();
  $('sheetListe').innerHTML = `
    <button class="zeile" id="btnStandort"><span>📍</span><span><b>Mein Standort</b><small>Fragt das Handy nach deiner Position</small></span></button>
    ${favs.length ? '<h3>Favoriten</h3>' : '<p class="hinweis">Noch keine Favoriten. Ort suchen und oben auf ☆ tippen.</p>'}
    ${favs.map(f => `
      <div class="zeile">
        <button class="waehlen" data-key="${esc(store.ortKey(f))}"><b>${esc(f.name)}</b><small>${esc(f.region)}</small></button>
        <button class="weg" data-weg="${esc(store.ortKey(f))}" aria-label="${esc(f.name)} entfernen">🗑️</button>
      </div>`).join('')}`;
}

async function suche(text) {
  const liste = $('sheetListe');
  liste.innerHTML = '<p class="hinweis">Suche …</p>';
  try {
    const treffer = await sucheOrte(text);
    if ($('suche').value.trim() !== text) return; // veraltet
    window.__treffer = treffer;
    liste.innerHTML = treffer.length
      ? treffer.map((t, i) => `<button class="zeile" data-treffer="${i}"><span>📍</span><span><b>${esc(t.name)}</b><small>${esc(t.region)}</small></span></button>`).join('')
      : '<p class="hinweis">Kein Ort gefunden.</p>';
  } catch {
    liste.innerHTML = '<p class="hinweis">Suche nicht möglich. Bitte Internetverbindung prüfen.</p>';
  }
}

function standortHolen() {
  if (!navigator.geolocation) { alert('Dieses Gerät kann den Standort nicht bestimmen.'); return; }
  $('sheetListe').innerHTML = '<p class="hinweis">Standort wird ermittelt …</p>';
  navigator.geolocation.getCurrentPosition(
    pos => waehleOrt({ name: 'Mein Standort', region: '', lat: +pos.coords.latitude.toFixed(2), lon: +pos.coords.longitude.toFixed(2) }),
    () => { zeigeFavoriten(); $('sheetListe').insertAdjacentHTML('afterbegin', '<p class="hinweis">Standort nicht verfügbar. Bitte den Zugriff erlauben oder einen Ort suchen.</p>'); },
    { enableHighAccuracy: false, timeout: 15000, maximumAge: 10 * 60 * 1000 }
  );
}

// ---------- Ereignisse ----------
function verdrahten() {
  initTagSeite(() => (aktuell ? aktuell.daten : null));
  $('btnOrte').addEventListener('click', oeffneSheet);
  $('btnZu').addEventListener('click', schliesseSheet);
  $('btnReload').addEventListener('click', lade);
  $('btnStern').addEventListener('click', () => { if (ort) { store.favoritUmschalten(ort); zeichneKopf(); } });

  $('suche').addEventListener('input', () => {
    clearTimeout(sucheTimer);
    const text = $('suche').value.trim();
    if (text.length < 2) { zeigeFavoriten(); return; }
    sucheTimer = setTimeout(() => suche(text), 350);
  });

  $('sheetListe').addEventListener('click', e => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.id === 'btnStandort') return standortHolen();
    if (k.dataset.treffer !== undefined) return waehleOrt(window.__treffer[+k.dataset.treffer]);
    if (k.dataset.key) return waehleOrt(store.favoriten().find(f => store.ortKey(f) === k.dataset.key));
    if (k.dataset.weg) {
      const f = store.favoriten().find(x => store.ortKey(x) === k.dataset.weg);
      if (f) store.favoritUmschalten(f);
      zeigeFavoriten(); zeichneKopf();
    }
  });

  $('chips').addEventListener('click', e => {
    const k = e.target.closest('button[data-key]');
    if (k) waehleOrt(store.favoriten().find(f => store.ortKey(f) === k.dataset.key));
  });

  $('inhalt').addEventListener('click', e => {
    const tag = e.target.closest('.tag[data-tag]');
    if (tag) { oeffneTag(+tag.dataset.tag); return; }
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.tage) { store.setzeTageAnzeige(+k.dataset.tage); zeichne(); window.scrollTo({ top: window.scrollY }); }
    if (k.id === 'btnNochmal') lade();
  });

  $('inhalt').addEventListener('keydown', e => {
    const tag = e.target.closest('.tag[data-tag]');
    if (tag && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); oeffneTag(+tag.dataset.tag); }
  });

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && ort && aktuell && Date.now() - aktuell.zeit > AUTO_AKTUALISIEREN_NACH_MS) lade();
  });
}

// ---------- Start ----------
function start() {
  verdrahten();
  // Zum Ausprobieren: ?lat=48.78&lon=9.18&name=Stuttgart (wird nicht gespeichert)
  const p = new URLSearchParams(location.search);
  if (p.has('lat') && p.has('lon')) {
    waehleOrt({ name: p.get('name') || 'Ort', region: '', lat: +p.get('lat'), lon: +p.get('lon') }, false);
    return;
  }
  ort = store.aktuellerOrt();
  zeichneKopf();
  if (ort) lade();
  else { $('inhalt').innerHTML = '<p class="laedt">Willkommen! Tippe oben auf „Ort wählen“.</p>'; oeffneSheet(); }
}
start();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js');
