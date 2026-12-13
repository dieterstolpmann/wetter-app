// Sprachverwaltung: alle Texte der App stehen in js/lang/<modul>.js, je Sprache nebeneinander.
//
// So benutzt man es:
//   import { t } from './i18n.js';
//   t('modul.schluessel')                    → Text in der gewählten Sprache
//   t('modul.schluessel', { n: 3 })          → ersetzt {n} im Text
// Texte dürfen auch Funktionen sein (für Mehrzahl): 'modul.tage': v => v.n === 1 ? '1 Tag' : `${v.n} Tage`
//
// In index.html: data-i18n="schluessel" (Text), data-i18n-html="schluessel" (Text mit HTML),
// data-i18n-attr="aria-label:schluessel;placeholder:schluessel2" (Attribute).
//
// Neue Sprache hinzufügen: unten in SPRACHEN eintragen und in jeder Datei js/lang/*.js einen Block
// mit dem Sprachkürzel ergänzen (Schlüssel wie bei „de“). Fehlt ein Text, springt die App auf Deutsch zurück.
// Mit „node Scripts/pruefe_sprachen.mjs“ (im Werkstatt-Projekt) lässt sich prüfen, ob etwas fehlt.
import TEILE from './lang/alle.js';

// locale = Zahlen-/Datumsformat der Sprache (Browser-Standard „BCP 47“)
export const SPRACHEN = [
  { code: 'de', name: 'Deutsch', locale: 'de-DE' },
  { code: 'en', name: 'English', locale: 'en-GB' },
];
const STANDARD = 'de';
const SPEICHER = 'sprache';

// Alle Teil-Dateien zu einem Wörterbuch je Sprache zusammenführen.
const woerter = {};
for (const teil of Object.values(TEILE)) {
  for (const [code, texte] of Object.entries(teil)) Object.assign(woerter[code] ??= {}, texte);
}

function gespeicherteSprache() {
  try {
    const code = JSON.parse(localStorage.getItem(SPEICHER));
    if (SPRACHEN.some(s => s.code === code)) return code;
  } catch { /* nichts gespeichert */ }
  return STANDARD;
}
const aktuell = gespeicherteSprache();

export const sprache = () => aktuell;
export const locale = () => SPRACHEN.find(s => s.code === aktuell).locale;

// Sprache wechseln: speichern und neu laden, dann baut sich alles in der neuen Sprache auf.
export function setzeSprache(code) {
  if (!SPRACHEN.some(s => s.code === code) || code === aktuell) return;
  try { localStorage.setItem(SPEICHER, JSON.stringify(code)); } catch { /* Speicher voll */ }
  location.reload();
}

export function t(schluessel, werte) {
  let text = woerter[aktuell]?.[schluessel] ?? woerter[STANDARD]?.[schluessel];
  if (text === undefined) {
    console.warn('Text fehlt:', schluessel);
    return schluessel;
  }
  if (typeof text === 'function') return text(werte || {});
  return werte ? text.replace(/\{(\w+)\}/g, (m, k) => (k in werte ? werte[k] : m)) : text;
}

// Zahlen je nach Sprache: zahl = mit Tausendertrennung (1.234 / 1,234), dezimal = ohne (wie toFixed, aber mit Komma/Punkt)
export const zahl = (x, stellen = 0) =>
  Number(x).toLocaleString(locale(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen });
export const dezimal = (x, stellen = 1) =>
  Number(x).toLocaleString(locale(), { minimumFractionDigits: stellen, maximumFractionDigits: stellen, useGrouping: false });

// Uhrzeit hh:mm aus Millisekunden
export const uhrzeit = ms => new Date(ms).toLocaleTimeString(locale(), { hour: '2-digit', minute: '2-digit' });

// Statischen Text in index.html (oder einem Teil davon) übersetzen.
export function uebersetzeSeite(wurzel = document) {
  document.documentElement.lang = aktuell;
  for (const el of wurzel.querySelectorAll('[data-i18n]')) el.textContent = t(el.dataset.i18n);
  for (const el of wurzel.querySelectorAll('[data-i18n-html]')) el.innerHTML = t(el.dataset.i18nHtml);
  for (const el of wurzel.querySelectorAll('[data-i18n-attr]')) {
    for (const paar of el.dataset.i18nAttr.split(';')) {
      const [attribut, schluessel] = paar.split(':').map(s => s.trim());
      if (attribut && schluessel) el.setAttribute(attribut, t(schluessel));
    }
  }
}
