// Gezeichneter Himmel hinter dem aktuellen Wetter (SVG, ohne Fotos). Farbverlauf: style.css, ".himmel".
// Der Zufall hat einen festen Startwert, damit das Bild beim Neuzeichnen nicht springt.
let nr = 0;
const H = 400; // Höhe der Zeichnung (Breite 400), reicht für die ganze Kachel
function zufall(start) {
  let s = start;
  return (von = 0, bis = 1) => { s = (s * 16807) % 2147483647; return von + (s / 2147483647) * (bis - von); };
}
const z = x => x.toFixed(1);
const mal = (n, f) => Array.from({ length: n }, f).join('');

export function himmelArt(code) {
  if (code >= 95) return 'gewitter';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'schnee';
  if (code >= 51) return 'regen';
  if (code >= 45) return 'nebel';
  return code === 3 ? 'bedeckt' : code === 2 ? 'wolkig' : 'klar';
}

// Wolkenschicht: menge = wie viel Himmel bedeckt ist (0 bis 1), farbe = [r, g, b] von 0 bis 1
function wolken(defs, { seed, menge, farbe, deckung = 1, freq = '.006 .012', dy = 0 }) {
  const id = `w${++nr}`, hart = 5;
  defs.push(`<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="${freq}" numOctaves="5" seed="${seed}"/>
    <feColorMatrix values="0 0 0 0 ${farbe[0]}  0 0 0 0 ${farbe[1]}  0 0 0 0 ${farbe[2]}  ${hart} 0 0 0 ${z(-hart * (.68 - menge * .36))}"/>
    <feComponentTransfer><feFuncA type="linear" slope="${deckung}"/></feComponentTransfer></filter>`);
  return `<rect y="${dy}" width="400" height="${H}" filter="url(#${id})"/>`;
}

function leuchten(defs, x, y, radius, farbe, staerke) {
  const id = `l${++nr}`;
  defs.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${farbe}" stop-opacity="${staerke}"/><stop offset=".35" stop-color="${farbe}" stop-opacity="${z(staerke * .45)}"/><stop offset="1" stop-color="${farbe}" stop-opacity="0"/></radialGradient>`);
  return `<circle cx="${x}" cy="${y}" r="${radius}" fill="url(#${id})"/>`;
}

function sonne(defs, x, y, r) {
  const w = zufall(11);
  const strahlen = mal(14, (_, i) => {
    const a = (i / 14) * 2 * Math.PI + w(-.15, .15), l = w(r * 4, r * 8), b = w(.03, .09);
    const p = (winkel) => `${z(x + Math.cos(winkel) * l)} ${z(y + Math.sin(winkel) * l)}`;
    return `<path d="M${x} ${y}L${p(a - b)}L${p(a + b)}z" fill="#fff3bd" opacity="${w(.06, .17).toFixed(2)}"/>`;
  });
  return leuchten(defs, x, y, r * 7, '#ffc94d', .85) + strahlen + leuchten(defs, x, y, r * 2.4, '#fff2b0', 1)
    + `<circle cx="${x}" cy="${y}" r="${r}" fill="#ffe27a"/>`;
}

function regen(code) {
  const w = zufall(code * 131 + 7);
  const niesel = code <= 57, stark = [55, 65, 67, 82, 99].includes(code);
  const [anzahl, lang, kurz, breit] = niesel ? [230, 7, 2, .8] : stark ? [190, 30, 12, 1.4] : [110, 22, 8, 1.1];
  return `<g stroke="#d4ecff" stroke-linecap="round">${mal(anzahl * 2, () => {
    const x = w(-10, 440), y = w(-20, H), l = w(kurz, lang), nah = w();
    return `<path d="M${z(x)} ${z(y)}l${z(-l * .27)} ${z(l)}" stroke-width="${z(breit * (.4 + nah))}" opacity="${(.1 + nah * .38).toFixed(2)}"/>`;
  })}</g>`;
}

function schnee(code) {
  const w = zufall(code * 97 + 3);
  const griesel = code === 77, stark = code === 75 || code === 86;
  const anzahl = griesel ? 210 : stark ? 170 : 80;
  // wenige große, unscharfe Flocken vorn, viele kleine hinten
  return `<g fill="#fff">${mal(anzahl * 2, () => {
    const x = w(0, 400), y = w(0, H), nah = w() ** 3;
    const r = griesel ? w(.5, 1.5) : .7 + nah * (stark ? 4 : 3.2);
    return `<circle cx="${z(x)}" cy="${z(y)}" r="${z(r)}" opacity="${(r > 2.4 ? w(.2, .42) : w(.3, .8)).toFixed(2)}"/>`;
  })}</g>`;
}

const sterne = () => {
  const w = zufall(5);
  return `<g fill="#fff">${mal(200, () => `<circle cx="${z(w(0, 400))}" cy="${z(w(0, H))}" r="${z(.35 + w() ** 4 * 1.2)}" opacity="${w(.25, .85).toFixed(2)}"/>`)}</g>`;
};

const BLITZ = `<g fill="none" stroke-linejoin="round"><path d="M232 -4L214 44L228 47L204 96L215 99L196 150" stroke="#b9a8ff" stroke-width="7" opacity=".28"/>
  <path d="M232 -4L214 44L228 47L204 96L215 99L196 150M214 44L190 70L194 82" stroke="#f4efff" stroke-width="1.6" opacity=".85"/></g>`;

// Stand der Sonne am Himmel: f = 0 bei Sonnenaufgang (links unten), 0,5 mittags (oben), 1 bei Untergang (rechts unten)
export function sonnenStand(f) {
  const k = Math.min(1, Math.max(0, f));
  return { x: 40 + k * 320, y: 62 - Math.sin(k * Math.PI) * 44 };
}
// Die Sonne steckt in einer eigenen Gruppe, damit sie beim Wischen durch die Stunden nur verschoben wird (weich, per CSS)
const sonneBei = (defs, p, r) =>
  `<g class="sonne" style="transform:translate(${z(p.x)}px,${z(p.y)}px)">${sonne(defs, 0, 0, r)}</g>`;

// Mond mit Phase (m aus mondAmHimmel in mond.js): dunkle Scheibe, darauf der beleuchtete Teil.
// Der helle Teil besteht aus einem Halbkreis (Außenrand) und einer halben Ellipse (Licht-Schatten-Grenze).
function mond(defs, m) {
  const r = 15, w = 2 * Math.PI * m.phase;
  const voll = (1 - Math.cos(w)) / 2; // beleuchteter Anteil 0 bis 1
  const rx = z(r * Math.abs(Math.cos(w)));
  const zunehmend = m.phase < .5, sichel = m.phase < .25 || m.phase > .75;
  const aussen = zunehmend ? 1 : 0, innen = zunehmend ? (sichel ? 0 : 1) : (sichel ? 1 : 0);
  return leuchten(defs, 0, 0, r * 6, '#c9d6ff', z(.12 + .4 * voll))
    + `<g transform="scale(${m.sued ? -1 : 1} 1)"><circle r="${r}" fill="#26324d" opacity=".6"/>`
    + `<path d="M0 ${-r}A${r} ${r} 0 0 ${aussen} 0 ${r}A${rx} ${r} 0 0 ${innen} 0 ${-r}z" fill="#f2efdf"/></g>`;
}
export const mondStil = m => `transform:translate(${z(m.x)}px,${z(m.y)}px);opacity:${m.sichtbar ? 1 : 0}`;
const mondBei = (defs, m) => (m ? `<g class="mond" style="${mondStil(m)}">${mond(defs, m)}</g>` : '');

// stand: Sonnenstand aus sonnenStand(); ohne Angabe steht die Sonne an ihrem festen Platz (Tagesansicht).
// mondInfo: Mond aus mondAmHimmel() (nur nachts); ohne Angabe gibt es nachts nur Sterne.
export function himmelBild(code, istTag, stand, mondInfo) {
  const art = himmelArt(code), nacht = !istTag, defs = [];
  const hell = nacht ? [.5, .57, .72] : [.93, .95, .98];
  let bild = '';
  if (art === 'klar') {
    bild = nacht ? sterne() + mondBei(defs, mondInfo) : sonneBei(defs, stand ?? { x: 366, y: 18 }, 19);
    if (code === 1) bild += wolken(defs, { seed: 8, menge: .22, farbe: hell, deckung: .7, freq: '.007 .022' });
  } else if (art === 'wolkig') {
    bild = (nacht ? sterne() + mondBei(defs, mondInfo) : sonneBei(defs, stand ?? { x: 222, y: 30 }, 20))
      + wolken(defs, { seed: 31, menge: .46, farbe: nacht ? [.22, .27, .4] : [.52, .64, .8], dy: 9 })
      + wolken(defs, { seed: 31, menge: .42, farbe: hell, deckung: .96 });
  } else if (art === 'nebel') {
    bild = (nacht ? '' : leuchten(defs, 230, 40, 90, '#fff6d8', .4))
      + wolken(defs, { seed: 3, menge: .6, farbe: hell, deckung: .5, freq: '.004 .045' })
      + wolken(defs, { seed: 17, menge: .45, farbe: hell, deckung: .4, freq: '.006 .03' });
  } else {
    // bedeckt und Niederschlag: heller Hintergrund, davor schwere dunkle Wolken
    const dunkel = art === 'gewitter' ? [.09, .08, .18] : nacht ? [.07, .09, .14] : [.17, .22, .3];
    const licht = art === 'gewitter' ? [.62, .55, .78] : nacht ? [.4, .46, .58] : [.8, .84, .9];
    bild = wolken(defs, { seed: 41, menge: .62, farbe: licht, deckung: .65 })
      + wolken(defs, { seed: 12, menge: .45, farbe: dunkel, deckung: .93, freq: '.006 .014', dy: -8 })
      + wolken(defs, { seed: 77, menge: .27, farbe: licht, deckung: .5, freq: '.01 .022', dy: 6 });
    if (art === 'gewitter') bild += leuchten(defs, 225, 20, 110, '#cbb8ff', .55) + BLITZ + regen(65);
    if (art === 'regen') bild += regen(code);
    if (art === 'schnee') bild += schnee(code);
  }
  return `<svg class="himmelbild" viewBox="0 0 400 ${H}" preserveAspectRatio="xMidYMin slice" aria-hidden="true"><defs>${defs.join('')}</defs>${bild}</svg>`;
}
