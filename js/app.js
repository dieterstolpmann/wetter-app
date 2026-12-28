// Steuerung: Ort wählen, Daten laden, Seite aufbauen.
import { sucheOrte, ladeVorhersage, ladeLuft, ladeModelle, ortZuKoordinaten, ladeFrostPuffer } from './api.js';
import * as store from './store.js';
import { renderAktuell, renderTage, esc } from './ui.js';
import { renderRegenNah, renderSchnee, renderLuft } from './extras.js';
import { ladeWarnungen, ladeWarnOrte, renderWarnungen } from './warnungen.js';
import { initRadar, oeffneRadar, wechsleRadarOrt } from './radar.js';
import { initDiagramme, oeffneDiagramme, schliesseDiagramme, aktualisiereDiagramme } from './diagramme.js';
import { initEinstellungen, zeigeSpeicherHinweis } from './einst.js';
import { initHilfe } from './hilfe.js';
import { initTagSeite, oeffneTag, aktualisiereTag } from './tagseite.js';
import { pruefeBeimStart } from './update.js';
import { uebersetzeSeite, t, uhrzeit, locale } from './i18n.js';

uebersetzeSeite(); // statische Texte aus index.html in die gewählte Sprache bringen

document.getElementById('splash')?.classList.remove('splash-wartet'); // Startbild: Texte sind übersetzt

// Reihenfolge der Abschnitte auf der Seite. Neue Funktionen (Radar, Warnungen, ...) hier ergänzen.
const ABSCHNITTE = [renderWarnungen, renderRegenNah, renderAktuell, renderSchnee, renderTage, renderLuft];
const AUTO_AKTUALISIEREN_NACH_MS = 10 * 60 * 1000;

const $ = id => document.getElementById(id);
let ort = null;
let aktuell = null; // { zeit, daten } des angezeigten Orts
let ladeNummer = 0;

// ---------- Anzeige ----------
// "heute, 22:43 Uhr" / "gestern, 22:43 Uhr" / "03.12.2026, 22:43 Uhr" (englisch: "today, 22:43")
function zeitpunktText(ms) {
  const d = new Date(ms);
  const uhr = uhrzeit(ms);
  if (d.toDateString() === new Date().toDateString()) return t('app.zeit.tagHeute', { uhr });
  if (d.toDateString() === new Date(Date.now() - 864e5).toDateString()) return t('app.zeit.gestern', { uhr });
  return t('app.zeit.datum', { datum: d.toLocaleDateString(locale(), { day: '2-digit', month: '2-digit', year: 'numeric' }), uhr });
}

// modus: 'ok' (frisch geladen), 'laedt' (zeigt gespeicherte Daten, lädt neu), 'offline' (Laden fehlgeschlagen)
let modus = 'ok';
function zeichne(neuerModus) {
  if (!aktuell) return;
  if (neuerModus) modus = neuerModus;
  const hinweis = modus === 'offline'
    ? `<section class="karte offline" role="status">
         <b>📴 ${t('app.offline.titel')}</b>
         <span>${t('app.offline.text', { zeit: zeitpunktText(aktuell.zeit) })}</span>
         <button id="btnNochmal" class="knopf">${t('app.offline.erneut')}</button>
       </section>`
    : '';
  $('inhalt').innerHTML = hinweis + ABSCHNITTE.map(f => f(aktuell.daten, ort)).join('');
  $('stand').textContent = (ort && ort.folgt ? `${t('app.meinStandort')} · ` : '') + (modus === 'offline' ? t('app.stand.offline', { zeit: zeitpunktText(aktuell.zeit) })
    : modus === 'laedt' ? t('app.stand.aktualisiere')
    : t('app.stand.uhr', { uhr: uhrzeit(aktuell.zeit) }))
    + (ort && ort.folgt && ortungFehler ? ` · ${t('app.stand.standortAlt')}` : '');
  aktualisiereTag();
  aktualisiereDiagramme();
  haftKopf();
}

// Kopf der Vorhersage bleibt beim Scrollen unter der Ortszeile stehen (CSS: .tage-kopf).
// Hier nur: Höhe der Ortszeile merken und festhalten, ob der Kopf gerade klebt (dann bekommt er einen festen Hintergrund).
function haftKopf() {
  const kopf = document.querySelector('.kopf'), k = document.querySelector('.tage-kopf');
  if (!kopf) return;
  document.documentElement.style.setProperty('--kopfh', `${kopf.offsetHeight}px`);
  if (k) k.classList.toggle('haftet', k.getBoundingClientRect().top <= kopf.offsetHeight + 1);
}
window.addEventListener('scroll', haftKopf, { passive: true });
window.addEventListener('resize', haftKopf);

function zeichneKopf() {
  zeigeSpeicherHinweis();
  $('ortName').textContent = ort ? (ort.name === OHNE_NAME ? t('app.meinStandort') : ort.name) : t('app.ortWaehlen');
  const land = store.landKuerzel(ort); // nur außerhalb Deutschlands, z. B. „US“
  $('ortLand').textContent = land;
  $('ortLand').hidden = !land;
  const folgt = !!(ort && ort.folgt);
  $('btnHier').setAttribute('aria-pressed', String(folgt));
  $('btnHier').setAttribute('aria-label', folgt ? t('app.kopf.hierGewaehlt') : t('app.kopf.hierWaehlen'));
  // Stern: den gezeigten Ort als Favorit merken. Geht auch bei „Mein Standort“: gespeichert wird nur
  // der Ort selbst (Name, Koordinaten), der Standort bleibt gewählt. Ohne ermittelten Ortsnamen kein Stern.
  const stern = $('btnStern'), gemerkt = !!ort && store.istFavorit(ort);
  stern.hidden = !ort || (folgt && ort.name === OHNE_NAME);
  stern.textContent = gemerkt ? '★' : '☆';
  stern.classList.toggle('an', gemerkt);
  stern.setAttribute('aria-label', gemerkt ? t('app.kopf.favEntfernen') : t('app.kopf.favMerken'));
  // Nur die ersten Favoriten als Schnellwahl, der Rest steht in der Ortsliste (Tippen auf den Ortsnamen).
  const favs = store.favoriten(), anzahl = store.chipAnzahl();
  $('chips').innerHTML = favs.slice(0, anzahl).map(f =>
    `<button class="chip${ort && store.ortKey(f) === store.ortKey(ort) ? ' an' : ''}" data-key="${esc(store.ortKey(f))}">${esc(f.name)}${store.landKuerzel(f) ? `<small class="land">${store.landKuerzel(f)}</small>` : ''}</button>`
  ).join('') + (favs.length > anzahl ? `<button class="chip" data-alle="1">${t('app.kopf.alle', { n: favs.length })}</button>` : '');
  $('chips').hidden = favs.length === 0;
}

function zeigeFehler(text) {
  $('inhalt').innerHTML = `<section class="karte fehler"><p>${esc(text)}</p><button id="btnNochmal" class="knopf">${t('app.fehler.nochmal')}</button></section>`;
}

// ---------- Laden ----------
async function lade() {
  if (!ort) return;
  const nummer = ++ladeNummer;
  const cache = store.cacheLesen(ort);
  if (cache) { aktuell = { zeit: cache.zeit, daten: cache.daten }; zeichne('laedt'); }
  else { aktuell = null; $('inhalt').innerHTML = `<p class="laedt">${t('app.laedt')}</p>`; $('stand').textContent = ''; }
  $('btnReload').classList.add('dreht');
  try {
    // Zusatzdaten nur holen, wenn sie laut Einstellungen angezeigt werden. Schlägt eine Zusatzabfrage fehl,
    // bleibt der Rest trotzdem nutzbar (dann gilt der zuletzt gespeicherte Wert oder die Karte entfällt).
    const brauchtLuft = store.einstellung('luft') || store.einstellung('pollen');
    const brauchtModelle = store.einstellung('modelle');
    // Höhe der Berge rund um den Ort (für die Schnee-Kachel): einmal je Ort abfragen, dann aus dem Speicher.
    const puffer = store.einstellung('schnee') && store.frostPuffer() === 'auto'
      ? (store.umgebungLesen(ort) ?? ladeFrostPuffer(ort.lat, ort.lon).then(n => { store.umgebungSchreiben(ort, n); return n; }).catch(() => null))
      : null;
    const [daten, luft, modelle, warnungen, warnorte, frostPuffer] = await Promise.all([
      ladeVorhersage(ort.lat, ort.lon),
      brauchtLuft ? ladeLuft(ort.lat, ort.lon).catch(() => null) : null,
      brauchtModelle ? ladeModelle(ort.lat, ort.lon).catch(() => null) : null,
      store.einstellung('warnungen') ? ladeWarnungen(ort.lat, ort.lon).catch(() => null) : null,
      store.einstellung('warnungen') ? ladeWarnOrte(ort, cache?.daten.warnorte || []) : [],
      puffer,
    ]);
    if (nummer !== ladeNummer) return; // inzwischen anderer Ort gewählt
    daten.luft = luft || (cache && cache.daten.luft) || null;
    daten.modelle = modelle || (cache && cache.daten.modelle) || null;
    daten.warnungen = warnungen || (cache && cache.daten.warnungen) || null;
    daten.warnorte = warnorte;
    daten.frostPuffer = frostPuffer ?? store.umgebungLesen(ort);
    store.cacheSchreiben(ort, daten);
    aktuell = { zeit: Date.now(), daten };
    zeichne('ok');
  } catch (fehler) {
    if (nummer !== ladeNummer) return;
    if (aktuell) zeichne('offline');
    else zeigeFehler(t('app.fehler.wetter'));
  } finally {
    if (nummer === ladeNummer) $('btnReload').classList.remove('dreht');
  }
}

function waehleOrt(neu, speichern = true) {
  ortungNummer++; // eine noch laufende Ortung darf die neue Wahl nicht überschreiben
  ort = neu;
  aktuell = null;
  if (speichern) store.setzeAktuellenOrt(neu);
  zeichneKopf();
  schliesseSheet();
  lade();
  aktualisiereDiagramme(true);
  wechsleRadarOrt(neu);
}

// ---------- Ort-Auswahl (Sheet) ----------
let sucheTimer = null;
function oeffneSheet() {
  $('sheet').hidden = false;
  $('suche').value = '';
  zeigeFavoriten();
  // Beim ersten Start erst nach dem Startbild ins Suchfeld springen, sonst klappt die Tastatur darüber auf
  const fokus = () => { if ($('splash')) setTimeout(fokus, 200); else $('suche').focus(); };
  setTimeout(fokus, 50);
}
function schliesseSheet() { $('sheet').hidden = true; }

function zeigeFavoriten() {
  const favs = store.favoriten();
  const warn = new Set(store.warnOrte().map(store.ortKey));
  $('sheetListe').innerHTML = `
    <button class="zeile" id="btnStandort"><span><svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="3.5" fill="currentColor"/><circle cx="12" cy="12" r="7.5"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3"/></svg></span><span><b>${t('app.meinStandort')}</b><small>${ort && ort.folgt && ort.name !== OHNE_NAME ? t('app.sheet.gerade', { name: esc(ort.name) }) : t('app.sheet.folgt')}</small></span></button>
    ${favs.length ? `<h3>${t('app.sheet.favoriten')}</h3>
      <div class="anzahl"><span>${t('app.sheet.ortePlatz')}</span>
        <div class="reiter">${store.CHIP_ZAHLEN.map(n => `<button data-anzahl="${n}"${n === store.chipAnzahl() ? ' class="an"' : ''}>${n}</button>`).join('')}</div>
      </div>
      <p class="hinweis">${t('app.sheet.hinweis')}</p>` : `<p class="hinweis">${t('app.sheet.keineFavoriten')}</p>`}
    <div id="favListe" data-zeile="${store.chipAnzahl()}">${favs.map(f => `
      <div class="zeile fav" data-fav="${esc(store.ortKey(f))}">
        <span class="griff" aria-hidden="true">≡</span>
        <button class="waehlen" data-key="${esc(store.ortKey(f))}"><b>${esc(f.name)}</b><small>${esc(f.region)}</small></button>
        <button class="warnwahl" data-warn="${esc(store.ortKey(f))}" aria-pressed="${warn.has(store.ortKey(f))}" aria-label="${t('app.sheet.warnFuer', { name: esc(f.name) })}">⚠️</button>
        <button class="weg" data-weg="${esc(store.ortKey(f))}" aria-label="${t('app.sheet.favWeg', { name: esc(f.name) })}">★</button>
      </div>`).join('')}</div>`;
}

// Favoriten mit dem Finger (oder der Maus) am Griff verschieben. Bewegt werden die Nachbarzeilen
// um die gezogene Zeile herum, damit diese den Finger nicht „verliert“.
function ziehenStarten(e) {
  const griff = e.target.closest('.griff');
  if (!griff) return;
  e.preventDefault();
  $('suche').blur(); // Tastatur weg, damit die Liste sichtbar ist
  const zeile = griff.closest('.fav');
  zeile.classList.add('zieht');
  const bewegen = ev => {
    let n;
    while ((n = zeile.previousElementSibling) && ev.clientY < n.getBoundingClientRect().top + n.offsetHeight / 2) zeile.after(n);
    while ((n = zeile.nextElementSibling) && ev.clientY > n.getBoundingClientRect().top + n.offsetHeight / 2) zeile.before(n);
  };
  const ende = () => {
    window.removeEventListener('pointermove', bewegen);
    window.removeEventListener('pointerup', ende);
    window.removeEventListener('pointercancel', ende);
    zeile.classList.remove('zieht');
    store.favoritenOrdnen([...$('favListe').children].map(z => z.dataset.fav));
    zeichneKopf();
  };
  window.addEventListener('pointermove', bewegen);
  window.addEventListener('pointerup', ende);
  window.addEventListener('pointercancel', ende);
}

// Orte in der Zeile oben direkt anfassen und seitlich ziehen. Ein einfaches Tippen wählt weiter den Ort.
const CHIP_HALTEN_MS = 1000;
let ziehenGerade = false; // verschluckt den Klick, der nach dem Loslassen noch kommt
function chipsZiehenStarten(e) {
  const chip = e.target.closest('.chip[data-key]');
  if (!chip || (e.pointerType === 'mouse' && e.button !== 0)) return;
  const startX = e.clientX, startY = e.clientY;
  let zieht = false;
  // Erst 1 Sekunde festhalten (ohne zu wischen) schaltet den Verschieben-Modus ein; vorher scrollt die Zeile normal.
  const sperre = ev => ev.preventDefault(); // verhindert das Scrollen, solange verschoben wird
  const timer = setTimeout(() => {
    zieht = true;
    chip.classList.add('zieht');
    window.addEventListener('touchmove', sperre, { passive: false });
    if (navigator.vibrate) navigator.vibrate(30);
  }, CHIP_HALTEN_MS);
  const bewegen = ev => {
    if (!zieht) {
      if (Math.abs(ev.clientX - startX) > 10 || Math.abs(ev.clientY - startY) > 10) { clearTimeout(timer); abbrechen(); }
      return;
    }
    let n;
    while ((n = chip.previousElementSibling) && n.dataset.key && ev.clientX < n.getBoundingClientRect().left + n.offsetWidth / 2) chip.after(n);
    while ((n = chip.nextElementSibling) && n.dataset.key && ev.clientX > n.getBoundingClientRect().left + n.offsetWidth / 2) chip.before(n);
  };
  const abbrechen = () => {
    window.removeEventListener('pointermove', bewegen);
    window.removeEventListener('pointerup', ende);
    window.removeEventListener('pointercancel', ende);
    window.removeEventListener('touchmove', sperre);
  };
  const ende = () => {
    clearTimeout(timer);
    abbrechen();
    if (!zieht) return;
    chip.classList.remove('zieht');
    ziehenGerade = true;
    setTimeout(() => { ziehenGerade = false; }, 0);
    // Gezeigte Orte in neuer Reihenfolge, die übrigen Favoriten behalten ihren Platz dahinter.
    const sichtbar = [...$('chips').querySelectorAll('.chip[data-key]')].map(c => c.dataset.key);
    const rest = store.favoriten().map(store.ortKey).filter(k => !sichtbar.includes(k));
    store.favoritenOrdnen([...sichtbar, ...rest]);
    zeichneKopf();
  };
  window.addEventListener('pointermove', bewegen);
  window.addEventListener('pointerup', ende);
  window.addEventListener('pointercancel', ende);
}

async function suche(text) {
  const liste = $('sheetListe');
  liste.innerHTML = `<p class="hinweis">${t('app.suche.laeuft')}</p>`;
  try {
    const treffer = await sucheOrte(text);
    if ($('suche').value.trim() !== text) return; // veraltet
    window.__treffer = treffer;
    liste.innerHTML = treffer.length
      ? treffer.map((o, i) => `
        <div class="zeile">
          <button class="waehlen" data-treffer="${i}"><b>${esc(o.name)}</b><small>${esc(o.region)}</small></button>
          <button class="weg" data-favtreffer="${i}" aria-label="${t('app.suche.favUmschalten', { name: esc(o.name) })}">${store.istFavorit(o) ? '★' : '☆'}</button>
        </div>`).join('')
      : `<p class="hinweis">${t('app.suche.keinOrt')}</p>`;
  } catch {
    liste.innerHTML = `<p class="hinweis">${t('app.suche.fehler')}</p>`;
  }
}

// Schalter im ⚙️-Menü: Seite neu aufbauen; fehlen dafür noch Daten (z. B. Pollen eben erst eingeschaltet), neu laden.
function einstellungGeaendert() {
  leisteFest();
  if (!aktuell) return;
  const d = aktuell.daten;
  const fehlt = ((store.einstellung('luft') || store.einstellung('pollen')) && !d.luft)
    || (store.einstellung('modelle') && !d.modelle)
    || (store.einstellung('warnungen') && !d.warnungen)
    || (store.einstellung('schnee') && store.frostPuffer() === 'auto' && d.frostPuffer == null);
  if (fehlt) lade(); else zeichne();
}

// ---------- Mein Standort (folgt dem Handy) ----------
// Ein Ort mit folgt:true wandert mit: Position und Ortsname werden bei Start, Rückkehr in die App,
// Aktualisieren und alle 5 Minuten neu bestimmt. Im Hintergrund kann eine Web-App nicht orten.
// Zwei Genauigkeiten: Das Wetter bekommt die Position auf 2 Nachkommastellen (ca. 1 km), der Ortsname auf
// 3 Stellen (ca. 100 m), sonst fragt man für einen Punkt, der schon im Nachbarort liegen kann.
const STANDORT_INTERVALL_MS = 5 * 60 * 1000;
const NAME_NEU_AB_M = 500; // Beim Folgen: Name erst neu, wenn man sich so weit bewegt hat (sonst springt er)
let ortungLaeuft = 0;
let ortungNummer = 0;      // nur das Ergebnis der jüngsten Ortung zählt
let ortungFehler = false;
const OHNE_NAME = store.OHNE_NAME; // Platzhalter, solange kein Ortsname ermittelt werden konnte

// genau = per Knopf: frisch und so genau wie möglich messen. Klappt das nicht (z. B. kein GPS im Haus),
// wird wie beim Folgen gemessen.
function holePosition(genau) {
  const messen = optionen => new Promise((ok, nein) => {
    if (!navigator.geolocation) return nein(new Error('keine Ortung'));
    navigator.geolocation.getCurrentPosition(ok, nein, optionen);
  });
  const grob = () => messen({ enableHighAccuracy: false, timeout: 15 * 1000, maximumAge: 2 * 60 * 1000 });
  return genau ? messen({ enableHighAccuracy: true, timeout: 20 * 1000, maximumAge: 0 }).catch(grob) : grob();
}

// Messung in Wetter-Punkt (lat, lon) und Namens-Punkt (nameLat, nameLon) umrechnen
const punkte = ({ latitude, longitude }) => ({
  lat: +latitude.toFixed(2), lon: +longitude.toFixed(2),
  nameLat: +latitude.toFixed(3), nameLon: +longitude.toFixed(3),
});

// Entfernung in Metern, für kurze Strecken genau genug
function meter(lat1, lon1, lat2, lon2) {
  const JE_GRAD = 111320;
  return Math.hypot((lat2 - lat1) * JE_GRAD, (lon2 - lon1) * JE_GRAD * Math.cos(lat1 * Math.PI / 180));
}

async function ortsnameZu(lat, lon) {
  try {
    const treffer = await ortZuKoordinaten(lat, lon);
    if (treffer) return treffer;
  } catch { /* ohne Namen weitermachen, das Wetter geht trotzdem */ }
  return { name: OHNE_NAME, region: '' };
}

async function standortAktualisieren(neuLaden, genau = false) {
  // Ein Knopfdruck geht auch dann durch, wenn gerade eine Ortung im Hintergrund läuft.
  if (!ort || !ort.folgt || (ortungLaeuft && !genau)) return;
  ortungLaeuft++;
  const nummer = ++ortungNummer;
  if (genau) $('stand').textContent = t('app.standort.ermittelt');
  try {
    const pos = await holePosition(genau);
    if (nummer !== ortungNummer || !ort || !ort.folgt) return;
    const { lat, lon, nameLat, nameLon } = punkte(pos.coords);
    ortungFehler = false;
    const gleich = store.ortKey({ lat, lon }) === store.ortKey(ort);
    // Ortsname neu: per Knopf immer, beim Folgen erst nach einer deutlichen Bewegung (ungenaue Messungen
    // zählen nicht). Fehlt der Name noch oder stammt er aus einer älteren Version, wird auch gefragt.
    const nameNeu = genau || ort.name === OHNE_NAME || ort.nameLat == null
      || meter(ort.nameLat, ort.nameLon, nameLat, nameLon) > Math.max(NAME_NEU_AB_M, pos.coords.accuracy || 0);
    const treffer = nameNeu ? await ortsnameZu(nameLat, nameLon) : null;
    if (nummer !== ortungNummer || !ort || !ort.folgt) return; // inzwischen anderer Ort gewählt
    let neu = gleich ? ort : { ...ort, lat, lon };
    // Kein Name ermittelbar: im selben Wetter-Feld den alten behalten
    if (treffer && (treffer.name !== OHNE_NAME || !gleich)) {
      const { name, region, land = '' } = treffer;
      neu = { ...neu, name, region, land, nameLat, nameLon };
    }
    const geaendert = !gleich || neu.name !== ort.name;
    ort = neu;
    store.setzeAktuellenOrt(ort); // speichert und frischt das Widget auf
    if (geaendert) zeichneKopf();
    if (geaendert || neuLaden) lade(); else if (aktuell) zeichne();
  } catch {
    if (nummer !== ortungNummer) return;
    ortungFehler = true;
    if (neuLaden) lade(); else if (aktuell) zeichne();
  } finally {
    ortungLaeuft--;
  }
}

// Knopf ◎ in der Kopfzeile: wählt „Mein Standort“ wie einen Ort aus (wandert dann immer mit).
// Ist er schon gewählt, wird die Position neu bestimmt. Verlassen: einfach einen anderen Ort wählen.
function meinStandort() {
  if (ort && ort.folgt) standortAktualisieren(true, true);
  else standortHolen(false);
}

async function standortHolen(imSheet = true) {
  if (imSheet) $('sheetListe').innerHTML = `<p class="hinweis">${t('app.standort.ermittelt')}</p>`;
  else $('stand').textContent = t('app.standort.ermittelt');
  ortungLaeuft++; // solange keine Prüfung im Hintergrund starten
  const nummer = ++ortungNummer;
  try {
    const pos = await holePosition(true);
    const { lat, lon, nameLat, nameLon } = punkte(pos.coords);
    const { name, region, land = '' } = await ortsnameZu(nameLat, nameLon);
    if (nummer !== ortungNummer) return;
    ortungFehler = false;
    waehleOrt({ name, region, land, lat, lon, nameLat, nameLon, folgt: true });
  } catch {
    if (nummer !== ortungNummer) return;
    if (imSheet) {
      zeigeFavoriten();
      $('sheetListe').insertAdjacentHTML('afterbegin', `<p class="hinweis">${t('app.standort.nichtVerfuegbarSheet')}</p>`);
    } else {
      $('stand').textContent = t('app.standort.nichtVerfuegbar');
    }
  } finally {
    ortungLaeuft--;
  }
}

// ---------- Leiste unten ----------
function markiere(id) {
  for (const k of ['navStart', 'navDia']) $(k).classList.toggle('an', k === id);
}
// Einstellung „Leiste unten immer zeigen“: Radar und Tagesansicht enden dann über der Leiste (CSS .leiste-fest)
const leisteFest = () => document.documentElement.classList.toggle('leiste-fest', store.einstellung('leisteFest'));
// Das Menü endet über der Leiste: Ein Leisten-Knopf schließt es zuerst (samt Verlaufseintrag), dann geht es weiter.
function menueZu(dann) {
  if ($('einst').hidden) return dann();
  const imVerlauf = !!history.state?.sheet;
  if (imVerlauf) window.addEventListener('popstate', () => setTimeout(dann, 0), { once: true });
  $('einst').hidden = true;
  if (!imVerlauf) dann();
}
// Ist Radar oder Tagesansicht offen, erst diese schließen (über den Verlauf, wie die Zurück-Taste), dann weiter
function erstZurueck(dann) {
  if ($('radar').hidden && $('tagSeite').hidden) return dann();
  window.addEventListener('popstate', () => setTimeout(dann, 0), { once: true });
  history.back();
}

// ---------- Zurück-Taste und Menüs ----------
// Jedes Menü (Orte, Einstellungen, Hilfe, Über, Quellen, Neu ...) liegt als „Sheet“ über der Übersicht.
// Ist mindestens eins offen, steht ein Eintrag {sheet:true} im Verlauf. Zurück schließt dann das oberste
// Menü (wie sein ✕); sind danach noch Menüs offen, kommt der Eintrag wieder. Erst ohne Menü verlässt Zurück die App.
function sheetVerlauf() {
  const sheets = [...document.querySelectorAll('.sheet')];
  const offene = () => sheets.filter(s => !s.hidden);
  let selbst = false; // wir lösen history.back() selbst aus (Menü per ✕ geschlossen)
  new MutationObserver(() => {
    const n = offene().length;
    if (n && !history.state?.sheet) history.pushState({ sheet: true }, '');
    else if (!n && history.state?.sheet) { selbst = true; history.back(); }
  }).observe(document.body, { attributes: true, attributeFilter: ['hidden'], subtree: true });
  window.addEventListener('popstate', () => {
    if (selbst) { selbst = false; return; }
    if (history.state?.sheet) return;
    const oben = offene().pop();
    if (!oben) return;
    const zu = oben.querySelector('.sheet-kopf .symbol');
    if (zu) zu.click(); else oben.hidden = true;
    if (offene().length) history.pushState({ sheet: true }, '');
  });
}

// ---------- Ereignisse ----------
function verdrahten() {
  sheetVerlauf();
  initTagSeite(() => (aktuell ? aktuell.daten : null));
  initEinstellungen(einstellungGeaendert);
  initHilfe();
  initRadar();
  initDiagramme(() => (aktuell ? aktuell.daten : null), () => ort, () => markiere('navStart'));
  leisteFest();
  $('navStart').addEventListener('click', () => menueZu(() => erstZurueck(() => { schliesseDiagramme(); markiere('navStart'); window.scrollTo({ top: 0, behavior: 'smooth' }); })));
  $('navDia').addEventListener('click', () => menueZu(() => erstZurueck(() => { oeffneDiagramme(); markiere('navDia'); })));
  $('navRadar').addEventListener('click', () => menueZu(() => {
    if (!$('radar').hidden) return;
    erstZurueck(() => (ort ? oeffneRadar(ort) : oeffneSheet()));
  }));
  $('btnOrte').addEventListener('click', oeffneSheet);
  $('btnStern').addEventListener('click', () => { store.favoritUmschalten(ort); zeichneKopf(); });
  $('btnZu').addEventListener('click', schliesseSheet);
  $('btnReload').addEventListener('click', () => (ort && ort.folgt ? standortAktualisieren(true) : lade()));
  $('btnHier').addEventListener('click', meinStandort);

  $('suche').addEventListener('input', () => {
    clearTimeout(sucheTimer);
    const text = $('suche').value.trim();
    if (text.length < 2) { zeigeFavoriten(); return; }
    sucheTimer = setTimeout(() => suche(text), 350);
  });

  $('sheetListe').addEventListener('pointerdown', ziehenStarten);
  $('sheetListe').addEventListener('click', e => {
    const k = e.target.closest('button');
    if (!k) return;
    if (k.id === 'btnStandort') return standortHolen();
    if (k.dataset.anzahl) { store.setzeChipAnzahl(+k.dataset.anzahl); zeigeFavoriten(); zeichneKopf(); return; }
    if (k.dataset.treffer !== undefined) return waehleOrt(window.__treffer[+k.dataset.treffer]);
    if (k.dataset.favtreffer !== undefined) {
      const t = window.__treffer[+k.dataset.favtreffer];
      store.favoritUmschalten(t);
      k.textContent = store.istFavorit(t) ? '★' : '☆';
      zeichneKopf();
      return;
    }
    if (k.dataset.key) return waehleOrt(store.favoriten().find(f => store.ortKey(f) === k.dataset.key));
    if (k.dataset.warn) {
      store.setzeWarnOrt(k.dataset.warn, k.getAttribute('aria-pressed') !== 'true');
      zeigeFavoriten();
      if (ort) lade();
      return;
    }
    if (k.dataset.weg) {
      const f = store.favoriten().find(x => store.ortKey(x) === k.dataset.weg);
      if (f) store.favoritUmschalten(f);
      zeigeFavoriten(); zeichneKopf();
    }
  });

  $('chips').addEventListener('pointerdown', chipsZiehenStarten);
  $('chips').addEventListener('contextmenu', e => e.preventDefault()); // kein Android-Menü beim langen Halten
  $('chips').addEventListener('click', e => {
    const k = e.target.closest('button');
    if (!k || ziehenGerade) return;
    if (k.dataset.alle) return oeffneSheet();
    if (k.dataset.key) waehleOrt(store.favoriten().find(f => store.ortKey(f) === k.dataset.key));
  });

  $('inhalt').addEventListener('click', e => {
    const tag = e.target.closest('.tag[data-tag]');
    if (tag) { oeffneTag(+tag.dataset.tag); return; }
    const k = e.target.closest('button');
    if (!k) return;
    if (k.dataset.tage) { store.setzeTageAnzeige(+k.dataset.tage); zeichne(); window.scrollTo({ top: window.scrollY }); }
    if (k.id === 'btnNochmal') (ort && ort.folgt ? standortAktualisieren(true) : lade());
  });

  $('inhalt').addEventListener('keydown', e => {
    const tag = e.target.closest('.tag[data-tag]');
    if (tag && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); oeffneTag(+tag.dataset.tag); }
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden || !ort) return;
    const veraltet = !!aktuell && Date.now() - aktuell.zeit > AUTO_AKTUALISIEREN_NACH_MS;
    if (ort.folgt) standortAktualisieren(veraltet); // Position neu bestimmen, Wetter nur laden wenn nötig
    else if (veraltet) lade();
  });
  // Solange die App offen ist, regelmäßig prüfen, ob man weitergezogen ist.
  setInterval(() => { if (!document.hidden && ort && ort.folgt) standortAktualisieren(false); }, STANDORT_INTERVALL_MS);
}

// ---------- Start ----------
function start() {
  verdrahten();
  // Zum Ausprobieren: ?lat=48.78&lon=9.18&name=Stuttgart (wird nicht gespeichert)
  const p = new URLSearchParams(location.search);
  if (p.has('lat') && p.has('lon')) {
    waehleOrt({ name: p.get('name') || t('app.ortStandard'), region: '', lat: +p.get('lat'), lon: +p.get('lon') }, false);
    return;
  }
  ort = store.aktuellerOrt();
  zeichneKopf();
  if (ort) { lade(); standortAktualisieren(false); } // zeigt sofort gespeicherte Daten, prüft parallel die Position
  else { $('inhalt').innerHTML = `<p class="laedt">${t('app.willkommen')}</p>`; oeffneSheet(); }
}
start();
pruefeBeimStart(); // nur Nimbus: neue Version da?

// Version anzeigen (Fußzeile und Einstellungen), damit man sieht, welche Fassung wirklich läuft.
const versionText = t('app.version', { v: self.NIMBUS_VERSION || self.APP_VERSION || '?' }); // Nimbus: eigene Nummer, z. B. 49.1
$('version').textContent = versionText;

// Service Worker: Updates immer am Server prüfen (nicht aus dem Browser-Zwischenspeicher) und
// bei neuer Version die Seite einmal neu laden, damit sofort die neue Fassung läuft.
if ('serviceWorker' in navigator) {
  const hatteSw = !!navigator.serviceWorker.controller;
  let neuGeladen = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hatteSw || neuGeladen) return;
    neuGeladen = true;
    // Nicht mitten ins Startbild hinein neu laden (nach dem Neuladen wird es übersprungen)
    const neu = () => { if ($('splash')) setTimeout(neu, 300); else location.reload(); };
    neu();
  });
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(reg => {
    document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
  });
}
