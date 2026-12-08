// Radar über Bright Sky (https://brightsky.dev): liefert das DWD-Radarprodukt "RV" (Messung + ca. 2 Std. Vorhersage)
// als Rohzahlen. Hier werden daraus Bilder für die Karte gezeichnet.
const URL_RADAR = 'https://api.brightsky.dev/radar';
export const UMKREIS_M = 200000;
const MIN = 60000;

// Farben wie in der Legende; Schwellen in mm je Stunde
const FARBEN = [[0.1, 62, 224, 255], [0.5, 25, 179, 107], [1, 155, 212, 0], [2, 255, 212, 0],
  [5, 255, 138, 0], [10, 255, 42, 31], [20, 196, 0, 138], [50, 106, 27, 209]];

// Kartenprojektion des DWD-Rasters (polar-stereografisch, 1 km), WGS84
const A = 6378137, E = Math.sqrt(1 - (6356752.3142451802 / A) ** 2);
const X0 = 543196.83521776402, Y0 = 3622588.8619310022;
const bog = Math.PI / 180;
const t = p => Math.tan(Math.PI / 4 - p / 2) / ((1 - E * Math.sin(p)) / (1 + E * Math.sin(p))) ** (E / 2);
const K = A * (Math.cos(60 * bog) / Math.sqrt(1 - (E * Math.sin(60 * bog)) ** 2)) / t(60 * bog);

// Mercator (so zeichnet die Karte) hin und zurück
const mercY = lat => Math.log(Math.tan(Math.PI / 4 + lat * bog / 2));
const mercLat = y => (2 * Math.atan(Math.exp(y)) - Math.PI / 2) / bog;

async function entpacke(base64) {
  const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
  const strom = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate'));
  return new Uint16Array(await new Response(strom).arrayBuffer()); // Einheit: 0,01 mm je 5 Minuten
}

// Für jeden Bildpunkt der Karte einmal ausrechnen, welches Rasterfeld dort liegt.
function baueZuordnung(bbox, ecken) {
  const [oben, links, unten, rechts] = bbox;
  const breite = rechts - links + 1, hoehe = unten - oben + 1;
  const lons = ecken.map(c => c[0]), lats = ecken.map(c => c[1]);
  const west = Math.min(...lons), ost = Math.max(...lons), sued = Math.min(...lats), nord = Math.max(...lats);
  const w = Math.round(breite * 1.5), h = Math.round(hoehe * 1.5);
  const feld = new Int32Array(w * h).fill(-1);
  const yN = mercY(nord), yS = mercY(sued);
  for (let zeile = 0; zeile < h; zeile++) {
    const rho = K * t(mercLat(yN + (yS - yN) * (zeile + 0.5) / h) * bog);
    for (let spalte = 0; spalte < w; spalte++) {
      const l = (west + (ost - west) * (spalte + 0.5) / w - 10) * bog;
      const x = Math.round((rho * Math.sin(l) + X0) / 1000) - links;
      const y = Math.round((rho * Math.cos(l) - Y0) / 1000) - oben;
      if (x >= 0 && x < breite && y >= 0 && y < hoehe) feld[zeile * w + spalte] = y * breite + x;
    }
  }
  return { w, h, feld, grenzen: [[sued, west], [nord, ost]] };
}

// Ein Radarbild als Daten-URL zeichnen
async function zeichne(base64, z) {
  const werte = await entpacke(base64);
  const flaeche = document.createElement('canvas');
  flaeche.width = z.w;
  flaeche.height = z.h;
  const ctx = flaeche.getContext('2d');
  const bild = ctx.createImageData(z.w, z.h);
  for (let p = 0; p < z.feld.length; p++) {
    const f = z.feld[p];
    if (f < 0) continue;
    const mmh = werte[f] * 0.12;
    if (mmh < 0.1 || werte[f] > 60000) continue;
    let k = 0;
    while (k < FARBEN.length - 1 && mmh >= FARBEN[k + 1][0]) k++;
    bild.data.set([FARBEN[k][1], FARBEN[k][2], FARBEN[k][3], 255], p * 4);
  }
  ctx.putImageData(bild, 0, 0);
  return flaeche.toDataURL();
}

// Alle Bilder (alle 5 Minuten) für den Umkreis eines Orts holen: 90 Minuten zurück bis 2 Stunden voraus.
export async function holeBrightSky(ort, geduld) {
  if (!('DecompressionStream' in window)) throw new Error('Browser zu alt');
  const iso = ms => new Date(ms).toISOString().slice(0, 16);
  const p = new URLSearchParams({
    lat: ort.lat, lon: ort.lon, distance: UMKREIS_M,
    date: iso(Date.now() - 105 * MIN), last_date: iso(Date.now() + 125 * MIN),
  });
  const antwort = await fetch(`${URL_RADAR}?${p}`, { signal: AbortSignal.timeout(geduld) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  const d = await antwort.json();
  if (!d.radar || d.radar.length < 2) throw new Error('Zu wenige Bilder');
  // "RADARCOMP::RV::<Zeit>": Zeitpunkt der Messung, aus der das Bild berechnet wurde. Die jüngste ist "jetzt".
  const t0 = Math.max(...d.radar.map(r => Date.parse(String(r.source).split('::')[2])).filter(Number.isFinite));
  const zuordnung = baueZuordnung(d.bbox, d.geometry.coordinates);
  const bilder = new Map();
  const alle = d.radar.map(r => {
    const zeit = Date.parse(r.timestamp);
    return {
      zeit, vorhersage: zeit > t0, grenzen: zuordnung.grenzen,
      bild: () => { if (!bilder.has(zeit)) bilder.set(zeit, zeichne(r.precipitation_5, zuordnung)); return bilder.get(zeit); },
    };
  }).filter(f => f.zeit >= t0 - 90 * MIN);
  return { t0, alle };
}
