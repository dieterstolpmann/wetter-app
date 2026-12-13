// Amtliche Unwetterwarnungen des DWD, bezogen über Bright Sky (nur Deutschland).
// Auf der Startseite ein schmaler Streifen, nur wenn etwas vorliegt; Antippen zeigt die ganzen Texte.
import { einstellung, warnOrte, ortKey } from './store.js';
import { esc } from './ui.js';
import { t, sprache, locale, uhrzeit } from './i18n.js';

// DWD-Felder gibt es auf Deutsch und Englisch (z. B. event_de / event_en); in anderen Sprachen oder wenn leer: Deutsch.
const feld = (a, name) => a[`${name}_${sprache()}`] || a[`${name}_de`] || '';

// DWD-Warnstufen 1 bis 4
const STUFEN = { minor: 1, moderate: 2, severe: 3, extreme: 4 };

export async function ladeWarnungen(lat, lon) {
  const antwort = await fetch(`https://api.brightsky.dev/alerts?lat=${lat}&lon=${lon}`, { signal: AbortSignal.timeout(10000) });
  if (antwort.status === 404) return []; // Ort liegt außerhalb des DWD-Gebiets
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  const d = await antwort.json();
  const g = d.location || {};
  const gebiet = g.name_short ? (g.district && g.district !== g.name_short ? t('warnungen.gebiet', { kurz: g.name_short, kreis: g.district }) : g.name_short) : '';
  return (d.alerts || []).filter(a => a.status === 'actual').map(a => ({
    gebiet,
    stufe: STUFEN[a.severity] || 1,
    ereignis: feld(a, 'event') || t('warnungen.warnung'),
    titel: feld(a, 'headline'),
    text: feld(a, 'description'),
    rat: feld(a, 'instruction'),
    von: a.onset || a.effective,
    bis: a.expires,
  }));
}

// "GEFRIERENDER REGEN" -> "Gefrierender Regen"
const schoen = s => s.toLowerCase().replace(/(^|[\s/(-])(\p{L})/gu, (_, vor, b) => vor + b.toUpperCase());

// "18:00" (heute) oder "Mi 06:00"
function zeit(iso) {
  const d = new Date(iso);
  const uhr = uhrzeit(d.getTime());
  return d.toDateString() === new Date().toDateString() ? uhr
    : `${d.toLocaleDateString(locale(), { weekday: 'short' }).replace('.', '')} ${uhr}`;
}
const beginnt = w => Date.parse(w.von) > Date.now();
const zeitraum = w => [beginnt(w) ? t('warnungen.ab', { zeit: zeit(w.von) }) : '', w.bis ? t('warnungen.bis', { zeit: zeit(w.bis) }) : ''].filter(Boolean).join(' ');

// Warnungen der im Menü gewählten Orte holen. Antwortet ein Ort nicht, gilt sein zuletzt gespeicherter Stand.
export function ladeWarnOrte(aktuellerOrt, alt = []) {
  return Promise.all(warnOrte().filter(o => ortKey(o) !== ortKey(aktuellerOrt)).map(async o => ({
    key: ortKey(o),
    name: o.name,
    liste: await ladeWarnungen(o.lat, o.lon).catch(() => alt.find(a => a.key === ortKey(o))?.liste || []),
  })));
}

// Abgelaufene weglassen (wichtig bei gespeicherten Daten); höchste Stufe zuerst, dann nach Beginn.
const gueltig = liste => liste.filter(w => !w.bis || Date.parse(w.bis) > Date.now())
  .sort((a, b) => b.stufe - a.stufe || Date.parse(a.von) - Date.parse(b.von));

function streifen(liste) {
  if (!liste.length) return '';
  const erste = liste[0];
  return `<details class="warnung stufe${erste.stufe}">
    <summary><span>⚠️ ${erste.ort ? `${esc(erste.ort)}: ` : ''}<b>${esc(schoen(erste.ereignis))}</b> ${esc(zeitraum(erste))}</span>${liste.length > 1 ? `<em>+${liste.length - 1}</em>` : ''}</summary>
    ${liste.map(w => `<div class="warntext stufe${w.stufe}">
      <b>${esc(w.titel || schoen(w.ereignis))}</b>
      <small>${w.gebiet ? t('warnungen.giltFuer', { gebiet: esc(w.gebiet) }) : ''}${esc(zeitraum(w))}</small>
      <p>${esc(w.text)}</p>
      ${w.rat ? `<p class="rat">${esc(w.rat)}</p>` : ''}
    </div>`).join('')}
    <small class="warnquelle">${t('warnungen.quelle')}</small>
  </details>`;
}

// Erst der gezeigte Ort, darunter gesammelt die anderen gewählten Orte.
export function renderWarnungen(daten, ort) {
  if (!einstellung('warnungen')) return '';
  const gewaehlt = new Set(warnOrte().map(ortKey).filter(k => !ort || k !== ortKey(ort)));
  const andere = (daten.warnorte || []).filter(o => gewaehlt.has(o.key))
    .flatMap(o => o.liste.map(w => ({ ...w, ort: o.name })));
  return streifen(gueltig(daten.warnungen || [])) + streifen(gueltig(andere));
}
