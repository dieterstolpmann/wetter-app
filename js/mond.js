// Mond am Himmel: Stand (Höhe, Himmelsrichtung) und Phase für Ort und Zeit, ohne Internet.
// Näherungsformeln nach astronomischen Standardverfahren (wie in vielen Sonnen-/Mond-Rechnern), auf etwa 1° genau –
// für das Bild in der Wetterkachel mehr als genug.
const rad = Math.PI / 180;
const TAG_MS = 864e5;
const NEIGUNG = rad * 23.4397; // Schiefe der Ekliptik

const tageSeit2000 = ms => ms / TAG_MS - 0.5 + 2440588 - 2451545;

function mondKoordinaten(d) {
  const L = rad * (218.316 + 13.176396 * d); // mittlere Länge
  const M = rad * (134.963 + 13.064993 * d); // mittlere Anomalie
  const F = rad * (93.272 + 13.229350 * d);  // Abstand vom aufsteigenden Knoten
  const l = L + rad * 6.289 * Math.sin(M), b = rad * 5.128 * Math.sin(F);
  return {
    ra: Math.atan2(Math.sin(l) * Math.cos(NEIGUNG) - Math.tan(b) * Math.sin(NEIGUNG), Math.cos(l)),
    dec: Math.asin(Math.sin(b) * Math.cos(NEIGUNG) + Math.cos(b) * Math.sin(NEIGUNG) * Math.sin(l)),
  };
}

// Höhe über dem Horizont und Azimut (von Süden aus gemessen, nach Westen positiv), beides im Bogenmaß
function mondStand(ms, lat, lon) {
  const d = tageSeit2000(ms), phi = rad * lat, c = mondKoordinaten(d);
  const H = rad * (280.16 + 360.9856235 * d) + rad * lon - c.ra; // Stundenwinkel
  return {
    hoehe: Math.asin(Math.sin(phi) * Math.sin(c.dec) + Math.cos(phi) * Math.cos(c.dec) * Math.cos(H)),
    azimut: Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(c.dec) * Math.cos(phi)),
  };
}

// Phase 0 = Neumond, 0,25 = zunehmender Halbmond, 0,5 = Vollmond, 0,75 = abnehmender Halbmond
const NEUMOND_2000 = Date.UTC(2000, 0, 6, 18, 14);
const MONAT = 29.530588853; // Tage von Neumond zu Neumond
export const mondPhase = ms => ((((ms - NEUMOND_2000) / TAG_MS) % MONAT) + MONAT) % MONAT / MONAT;

// Alles fürs Bild: Platz in der Zeichnung (Breite 400; Blick nach Süden: links Osten, rechts Westen,
// oben hoch am Himmel), ob er über dem Horizont steht, Phase, und ob der Ort auf der Südhalbkugel liegt
// (dort ist das Bild gespiegelt: zunehmender Mond links hell).
export function mondAmHimmel(msUtc, lat, lon) {
  const s = mondStand(msUtc, lat, lon);
  const x = Math.min(370, Math.max(30, 200 + (s.azimut / (Math.PI / 2)) * 160));
  const y = 62 - Math.min(1, Math.max(0, s.hoehe / (60 * rad))) * 44;
  return { x, y, sichtbar: s.hoehe > -rad, phase: mondPhase(msUtc), sued: lat < 0 };
}

// Mondauf- und -untergänge zwischen zwei Zeitpunkten (Weltzeit in ms), auf etwa 10 Minuten genau (Höhe alle 15 Minuten,
// Zeitpunkt des Nulldurchgangs linear dazwischen). Der Horizont gilt als Mondmitte etwas über 0° (Brechung und Mondparallaxe).
export function mondEreignisse(vonMs, bisMs, lat, lon) {
  const SCHRITT = 15 * 60 * 1000, H0 = 0.133 * rad, aus = [];
  let t0 = vonMs, h0 = mondStand(t0, lat, lon).hoehe - H0;
  for (let t1 = vonMs + SCHRITT; t1 <= bisMs + SCHRITT; t1 += SCHRITT) {
    const h1 = mondStand(t1, lat, lon).hoehe - H0;
    if ((h0 < 0) !== (h1 < 0)) aus.push({ ms: t0 + (SCHRITT * h0) / (h0 - h1), auf: h1 > h0 });
    t0 = t1; h0 = h1;
  }
  return aus;
}
