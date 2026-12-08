// Einheiten für die Anzeige. Die Daten bleiben immer metrisch (°C, km/h), umgerechnet wird erst beim Anzeigen.
import { einheit } from './store.js';

const ok = x => x !== null && x !== undefined && !Number.isNaN(x);
// Obergrenzen der Beaufort-Stufen 0–11 in km/h
const BFT = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];

export const tempZahl = c => (einheit('temp') === 'f' ? c * 9 / 5 + 32 : c);
export const tempSpanne = diff => (einheit('temp') === 'f' ? diff * 9 / 5 : diff); // Unterschied zweier Temperaturen
export const grad = c => (ok(c) ? `${Math.round(tempZahl(c))}°` : '–');

export function windZahl(kmh) {
  const e = einheit('wind');
  if (e === 'ms') return kmh / 3.6;
  if (e === 'kn') return kmh / 1.852;
  if (e === 'bft') { const i = BFT.findIndex(g => kmh < g); return i < 0 ? 12 : i; }
  return kmh;
}
export const windEinheit = () => ({ kmh: 'km/h', ms: 'm/s', kn: 'kn', bft: 'Bft' })[einheit('wind')];
export const wind = kmh => (ok(kmh) ? `${Math.round(windZahl(kmh))} ${windEinheit()}` : '–');
