// Speichert Orte, Einstellungen und die zuletzt geladenen Wetterdaten auf dem Gerät (localStorage).
// Nichts davon verlässt das Handy.
function lies(schluessel, standard) {
  try {
    const v = localStorage.getItem(schluessel);
    return v ? JSON.parse(v) : standard;
  } catch { return standard; }
}
function schreibe(schluessel, wert) {
  try { localStorage.setItem(schluessel, JSON.stringify(wert)); } catch { /* Speicher voll: ignorieren */ }
}

export const ortKey = o => `${o.lat.toFixed(2)},${o.lon.toFixed(2)}`;

export const favoriten = () => lies('favoriten', []);
export const istFavorit = o => favoriten().some(f => ortKey(f) === ortKey(o));

export function favoritUmschalten(o) {
  const liste = favoriten();
  const i = liste.findIndex(f => ortKey(f) === ortKey(o));
  if (i >= 0) liste.splice(i, 1);
  else liste.push({ name: o.name, region: o.region || '', lat: o.lat, lon: o.lon });
  schreibe('favoriten', liste);
}

export const aktuellerOrt = () => lies('ort', null);
export const setzeAktuellenOrt = o => schreibe('ort', o);

export const tageAnzeige = () => { const n = lies('tage', 7); return [3, 7, 16].includes(n) ? n : 7; };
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
