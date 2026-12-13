// Eigene kleine Symbole für Sonne, UV-Index, Sonnenauf- und -untergang.
// Als Emoji sahen sie je nach Gerät klobig oder unscharf aus (die Sonnenbrille für UV war kaum zu erkennen).
// Hier sind sie als einfache SVG-Grafiken gezeichnet: überall gleich, scharf in jeder Größe, im Stil der übrigen Symbole.
// Jedes Symbol ist ein Textstück (HTML) und wird dort eingesetzt, wo vorher das Emoji stand.

const GOLD = '#FFB300', KORALLE = '#FF6B35';

// n Strahlen auf einem Kreisbogen (von/bis in Grad; 0 = rechts, 90 = unten)
function strahlen(cx, cy, r1, r2, n, farbe, breite, von = 0, bis = 360) {
  const schritt = (bis - von) / (bis - von === 360 ? n : n - 1);
  let s = '';
  for (let i = 0; i < n; i++) {
    const w = (von + i * schritt) * Math.PI / 180, c = Math.cos(w), si = Math.sin(w);
    s += `<line x1="${(cx + c * r1).toFixed(2)}" y1="${(cy + si * r1).toFixed(2)}" x2="${(cx + c * r2).toFixed(2)}" y2="${(cy + si * r2).toFixed(2)}" stroke="${farbe}" stroke-width="${breite}" stroke-linecap="round"/>`;
  }
  return s;
}

const svg = (inhalt, klasse = '') => `<svg class="sym${klasse}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${inhalt}</svg>`;

// Halbe Sonne auf dem Horizont mit Pfeil darunter (hoch = Aufgang, runter = Untergang)
const horizont = (farbe, pfeil) => svg(
  `<path d="M5.8 14.6a6.2 6.2 0 0 1 12.4 0z" fill="${farbe}"/>${strahlen(12, 14.6, 9, 11.5, 5, farbe, 2.4, 180, 360)}` +
  `<line x1="1.6" y1="16.3" x2="22.4" y2="16.3" stroke="${farbe}" stroke-width="2.2" stroke-linecap="round"/>` +
  `<path d="${pfeil}" fill="none" stroke="${farbe}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`);

export const SYM_SONNE = svg(`<circle cx="12" cy="12" r="5.8" fill="${GOLD}"/>${strahlen(12, 12, 8.9, 11.4, 8, GOLD, 2.5)}`);
// UV: gezackte Sonne oben links (zeigt „starke Strahlung“), „UV“ weiß mit dunkler Umrandung unten rechts
function zackenSonne(cx, cy, R, r, n) {
  const p = [];
  for (let i = 0; i < n * 2; i++) {
    const w = 0.1 + i * Math.PI / n, rr = i % 2 ? r : R;
    p.push(`${(cx + Math.cos(w) * rr).toFixed(2)},${(cy + Math.sin(w) * rr).toFixed(2)}`);
  }
  return p.join(' ');
}
const DUNKEL = '#3a2600';
export const SYM_UV = svg(
  `<polygon points="${zackenSonne(10.4, 10.4, 10.4, 7, 12)}" fill="${GOLD}" stroke="${DUNKEL}" stroke-width="1.1" stroke-linejoin="round"/>` +
  `<text x="14.9" y="22.8" text-anchor="middle" font-family="system-ui,'Segoe UI',Arial,sans-serif" font-weight="900" font-size="11.4" fill="#fff" stroke="${DUNKEL}" stroke-width="2.4" stroke-linejoin="round" paint-order="stroke">UV</text>`, ' sym-uv');
export const SYM_AUFGANG = horizont(GOLD, 'M12 22.8v-4M9.6 20.8 12 18.4l2.4 2.4');
export const SYM_UNTERGANG = horizont(KORALLE, 'M12 18.4v4M9.6 20.4 12 22.8l2.4-2.4');
