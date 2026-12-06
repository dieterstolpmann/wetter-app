// Wetter-Codes (WMO) von Open-Meteo -> deutscher Text und eigenes Symbol (SVG, auf jedem Gerät gleich).
const WEISS = '#f4f7fb', GRAU = '#bcc8da', DUNKEL = '#8d9bb3', GELB = '#ffd54a', MOND = '#f7e9a8', BLAU = '#6ec1ff';

const svg = inner => `<svg class="wi" viewBox="0 0 64 64" aria-hidden="true">${inner}</svg>`;
const g = (x, y, s, inner) => `<g transform="translate(${x} ${y}) scale(${s})">${inner}</g>`;
const wolke = f => `<path d="M14 40h28a9 9 0 0 0 1-17.9A13 13 0 0 0 18 24.5 8 8 0 0 0 14 40z" fill="${f}"/>`;
const strahlen = [0, 45, 90, 135, 180, 225, 270, 315].map(a =>
  `<line x1="0" y1="-13" x2="0" y2="-18" stroke="${GELB}" stroke-width="3" stroke-linecap="round" transform="rotate(${a})"/>`).join('');
const SONNE = `<circle r="9" fill="${GELB}"/>${strahlen}`;
const MONDSICHEL = `<path d="M5 -15A15.8 15.8 0 1 0 15 5A12 12 0 0 1 5 -15z" fill="${MOND}"/>`;
const tropfen = (x, y, breite = 3) =>
  `<line x1="${x}" y1="${y}" x2="${x - 3}" y2="${y + 8}" stroke="${BLAU}" stroke-width="${breite}" stroke-linecap="round"/>`;
const flocke = (x, y) =>
  `<g stroke="#fff" stroke-width="2" stroke-linecap="round" transform="translate(${x} ${y})"><line y1="-4" y2="4"/><line x1="-3.5" y1="-2" x2="3.5" y2="2"/><line x1="-3.5" y1="2" x2="3.5" y2="-2"/></g>`;
const BLITZ = `<path d="M35 36l-8 13h6l-4 11 13-16h-7l5-8z" fill="${GELB}"/>`;
const hagel = `<circle cx="17" cy="50" r="2.2" fill="#fff"/><circle cx="47" cy="52" r="2.2" fill="#fff"/><circle cx="26" cy="58" r="2.2" fill="#fff"/>`;

const ikone = {
  sonne:       svg(g(32, 32, 1.5, SONNE)),
  mond:        svg(g(32, 32, 1.6, MONDSICHEL)),
  sonneWolke:  svg(g(24, 24, 1, SONNE) + g(18, 24, .7, wolke(WEISS))),
  mondWolke:   svg(g(24, 24, 1, MONDSICHEL) + g(18, 24, .7, wolke(WEISS))),
  sonneWolke2: svg(g(22, 22, .9, SONNE) + g(10, 14, .9, wolke(WEISS))),
  mondWolke2:  svg(g(22, 22, .9, MONDSICHEL) + g(10, 14, .9, wolke(WEISS))),
  wolke:       svg(g(14, 6, .8, wolke(GRAU)) + g(0, 12, 1, wolke(WEISS))),
  nebel:       svg(g(4, 0, .9, wolke(WEISS)) + `<g stroke="${GRAU}" stroke-width="3" stroke-linecap="round"><line x1="12" y1="44" x2="46" y2="44"/><line x1="18" y1="51" x2="52" y2="51"/><line x1="12" y1="58" x2="40" y2="58"/></g>`),
  niesel:      svg(g(2, 0, 1, wolke(WEISS)) + tropfen(22, 44, 2.5) + tropfen(32, 44, 2.5) + tropfen(42, 44, 2.5)),
  regen:       svg(g(2, 0, 1, wolke(WEISS)) + tropfen(22, 44) + tropfen(32, 44) + tropfen(42, 44)),
  starkregen:  svg(g(2, 0, 1, wolke(GRAU)) + tropfen(18, 43, 3.5) + tropfen(27, 43, 3.5) + tropfen(36, 43, 3.5) + tropfen(45, 43, 3.5) + tropfen(22, 53, 3.5) + tropfen(40, 53, 3.5)),
  eisregen:    svg(g(2, 0, 1, wolke(GRAU)) + tropfen(22, 44) + flocke(34, 48) + tropfen(44, 44)),
  schnee:      svg(g(2, 0, 1, wolke(WEISS)) + flocke(22, 48) + flocke(33, 53) + flocke(44, 48)),
  starkschnee: svg(g(2, 0, 1, wolke(GRAU)) + flocke(18, 47) + flocke(30, 53) + flocke(42, 47) + flocke(24, 59) + flocke(37, 59)),
  schauerSonne: svg(g(22, 22, .8, SONNE) + g(10, 8, .9, wolke(WEISS)) + tropfen(26, 47) + tropfen(36, 47) + tropfen(46, 47)),
  schauerMond:  svg(g(22, 22, .8, MONDSICHEL) + g(10, 8, .9, wolke(WEISS)) + tropfen(26, 47) + tropfen(36, 47) + tropfen(46, 47)),
  gewitter:    svg(g(2, 0, 1, wolke(DUNKEL)) + BLITZ),
  gewitterHagel: svg(g(2, 0, 1, wolke(DUNKEL)) + BLITZ + hagel),
};

// code: [Text, Symbol am Tag, Symbol in der Nacht]
const TABELLE = {
  0:  ['Klar', 'sonne', 'mond'],
  1:  ['Überwiegend klar', 'sonneWolke', 'mondWolke'],
  2:  ['Teils bewölkt', 'sonneWolke2', 'mondWolke2'],
  3:  ['Bedeckt', 'wolke', 'wolke'],
  45: ['Nebel', 'nebel', 'nebel'],
  48: ['Reifnebel', 'nebel', 'nebel'],
  51: ['Leichter Nieselregen', 'niesel', 'niesel'],
  53: ['Nieselregen', 'niesel', 'niesel'],
  55: ['Starker Nieselregen', 'regen', 'regen'],
  56: ['Gefrierender Nieselregen', 'eisregen', 'eisregen'],
  57: ['Starker gefr. Nieselregen', 'eisregen', 'eisregen'],
  61: ['Leichter Regen', 'schauerSonne', 'schauerMond'],
  63: ['Regen', 'regen', 'regen'],
  65: ['Starker Regen', 'starkregen', 'starkregen'],
  66: ['Gefrierender Regen', 'eisregen', 'eisregen'],
  67: ['Starker gefr. Regen', 'eisregen', 'eisregen'],
  71: ['Leichter Schneefall', 'schnee', 'schnee'],
  73: ['Schneefall', 'schnee', 'schnee'],
  75: ['Starker Schneefall', 'starkschnee', 'starkschnee'],
  77: ['Schneegriesel', 'schnee', 'schnee'],
  80: ['Leichte Regenschauer', 'schauerSonne', 'schauerMond'],
  81: ['Regenschauer', 'regen', 'regen'],
  82: ['Starke Regenschauer', 'starkregen', 'starkregen'],
  85: ['Leichte Schneeschauer', 'schnee', 'schnee'],
  86: ['Starke Schneeschauer', 'starkschnee', 'starkschnee'],
  95: ['Gewitter', 'gewitter', 'gewitter'],
  96: ['Gewitter mit Hagel', 'gewitterHagel', 'gewitterHagel'],
  99: ['Starkes Gewitter mit Hagel', 'gewitterHagel', 'gewitterHagel'],
};

export function beschreibung(code, istTag = 1) {
  const e = TABELLE[code] || ['Unbekannt', 'wolke', 'wolke'];
  return { text: e[0], icon: ikone[istTag ? e[1] : e[2]] };
}

// Nur für Tests/Übersicht: alle Symbole.
export const ALLE_IKONEN = ikone;

const RICHTUNGEN = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW'];
export function windrichtung(grad) {
  return RICHTUNGEN[Math.round(grad / 45) % 8];
}
