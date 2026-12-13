// Zusätzliche Karten: Regen in den nächsten Stunden, Schnee, Luft & Pollen, Modellvergleich.
// Jede Karte prüft selbst, ob sie laut Einstellungen (⚙️) angezeigt werden soll, und liefert sonst ''.
import { esc, wochentag, infoKnopf } from './ui.js';
import { einstellung, frostPuffer } from './store.js';
import { grad, tempSpanne } from './einheiten.js';
import { t, zahl, dezimal } from './i18n.js';

const r = Math.round;
const ok = x => x !== null && x !== undefined && !Number.isNaN(x);

// ---------- Regen in den nächsten Stunden (15-Minuten-Werte) ----------
const nass = mm => ok(mm) && mm >= 0.05;
const staerke = mm => (mm >= 1.5 ? t('extras.regenNah.stark') : mm >= 0.5 ? t('extras.regenNah.maessig') : t('extras.regenNah.leicht')); // mm je 15 Minuten
const istSchnee = c => (c >= 71 && c <= 77) || c === 85 || c === 86; // WMO-Codes für Schneefall und Schneeschauer

export function renderRegenNah(d) {
  const m = d.minutely_15;
  if (!einstellung('regenNah') || !m || !m.time) return '';
  // "Jetzt" in der Ortszeit des Wetterorts, damit gespeicherte (ältere) Daten nicht Vergangenes als Zukunft zeigen.
  const jetztMs = Date.now() + (d.utc_offset_seconds || 0) * 1000;
  const start = m.time.findIndex(z => Date.parse(z + ':00Z') + 15 * 60000 > jetztMs);
  if (start < 0) return '';
  const werte = m.precipitation.slice(start).map(x => (ok(x) ? x : 0));
  if (werte.length < 3) return '';

  const erster = werte.findIndex(nass);
  // Regen oder Schnee: wie der Wetterdienst es meldet (jetzt: wie die Kachel darunter, später: Code der jeweiligen Stunde).
  // Nur wenn dort kein Niederschlag gemeldet ist, entscheidet die Temperatur.
  const codeBei = i => {
    if (i === 0 && ok(d.current.weather_code) && d.current.weather_code >= 51) return d.current.weather_code;
    const k = d.hourly?.time ? d.hourly.time.indexOf(m.time[start + i].slice(0, 13) + ':00') : -1;
    const c = k >= 0 && d.hourly.weather_code ? d.hourly.weather_code[k] : null;
    return ok(c) && c >= 51 ? c : null;
  };
  const code = erster >= 0 ? codeBei(erster) : null;
  const wort = code !== null ? (istSchnee(code) ? t('extras.regenNah.schnee') : t('extras.regenNah.regen'))
    : ok(d.current.temperature_2m) && d.current.temperature_2m <= 1 ? t('extras.regenNah.schnee') : t('extras.regenNah.regen');
  let text, ic;
  if (erster === 0) {
    const ende = werte.findIndex((x, i) => i > 0 && !nass(x));
    const stark = Math.max(...(ende < 0 ? werte : werte.slice(0, ende)));
    text = ende < 0 ? t('extras.regenNah.haelt', { wort, staerke: staerke(stark) })
      : t('extras.regenNah.endet', { wort, staerke: staerke(stark), n: ende * 15 });
    ic = '🌧️';
  } else if (erster > 0) {
    text = t('extras.regenNah.beginnt', { wort, staerke: staerke(werte[erster]), n: erster * 15 });
    ic = '🌦️';
  } else {
    // Trocken: nur eine schmale, dezente Zeile statt einer ganzen Karte
    return `<p class="rn-trocken" role="status">${t('extras.regenNah.trocken', { n: Math.max(1, r(werte.length / 4)) })}</p>`;
  }

  let balken = '';
  if (erster >= 0) {
    const skala = Math.max(1.5, ...werte);
    const saeulen = werte.map(x => `<i style="height:${nass(x) ? Math.max(8, Math.min(100, (x / skala) * 100)).toFixed(0) : 0}%"></i>`).join('');
    const marke = i => (i === 0 ? t('extras.regenNah.jetzt') : i % 4 === 0 ? t('extras.regenNah.plusStd', { n: i / 4 }) : '');
    const namen = werte.map((_, i) => `<span>${marke(i)}</span>`).join('');
    const spalten = `style="grid-template-columns:repeat(${werte.length},1fr)"`;
    // Bei leichtem Regen genügt ein flacher Balkenbereich, sonst entsteht viel Leerraum unter der Überschrift.
    const hoehe = Math.min(2.6, 1.2 + (Math.max(...werte) / 1.5) * 1.4).toFixed(2);
    balken = `<div class="rn-balken" style="grid-template-columns:repeat(${werte.length},1fr);height:${hoehe}rem" aria-hidden="true">${saeulen}</div><div class="rn-namen" ${spalten} aria-hidden="true">${namen}</div>`;
  }
  return `
  <section class="karte regennah mit-info" aria-label="${t('extras.regenNah.titel')}">
    ${infoKnopf('infoRegenNah', t('extras.regenNah.titel'), t('extras.regenNah.info'))}
    <div class="rn-text"><span class="ic">${ic}</span><b>${esc(text)}</b></div>
    ${balken}
  </section>`;
}

// ---------- Schnee und Nullgradgrenze ----------
export function renderSchnee(d) {
  if (!einstellung('schnee')) return '';
  const tg = d.daily, h = d.hourly;
  const schnee = (tg.snowfall_sum || []).slice(0, 7).map((cm, i) => ({ cm, i })).filter(x => ok(x.cm) && x.cm >= 0.1);
  const jetzt = d.current.time.slice(0, 13) + ':00';
  const i = Math.max(0, h.time.findIndex(z => z >= jetzt));
  const tiefe = h.snow_depth ? h.snow_depth[i] : null;    // in Metern
  const grenze = h.freezing_level_height ? h.freezing_level_height[i] : null; // in Metern
  const hatTiefe = ok(tiefe) && tiefe >= 0.01;
  // Die Nullgradgrenze zählt nur, wenn sie nahe am Ort liegt (Standard: aus den Bergen ringsum berechnet, 100 bis 1000 m darüber); in Papenburg sind 1400 m ohne Belang.
  const hoeheOrt = ok(d.elevation) ? d.elevation : 0;
  const wahl = frostPuffer();
  const puffer = wahl === 'auto' ? (ok(d.frostPuffer) ? d.frostPuffer : 300) : wahl; // ohne berechneten Wert: 300 m
  const frostNah = ok(grenze) && grenze < hoeheOrt + puffer;
  if (!schnee.length && !hatTiefe && !frostNah) return ''; // nichts Winterliches in Sicht
  const name = x => (x.i === 0 ? t('extras.schnee.heute') : x.i === 1 ? t('extras.schnee.morgen') : wochentag(tg.time[x.i]));
  const cm = x => (x >= 10 ? r(x) : dezimal(x, 1));
  const kacheln = [
    ['❄️', t('extras.schnee.neuschnee'), schnee.length ? schnee.map(x => `${name(x)} ${cm(x.cm)} cm`).join(' · ') : t('extras.schnee.keiner')],
    hatTiefe ? ['⛄', t('extras.schnee.hoehe'), `${r(tiefe * 100)} cm`] : null,
    ok(grenze) ? ['🏔️', t('extras.schnee.nullgrad'), `${zahl(r(grenze))} m`] : null,
  ].filter(Boolean);
  // Zweispaltig; bei drei Werten bekommt der Neuschnee (der längste Text) eine eigene Zeile darunter.
  if (kacheln.length === 3) kacheln.push([...kacheln.shift(), true]);
  return `
  <section class="karte mit-info" aria-label="${t('extras.schnee.aria')}">
    <h2>${t('extras.schnee.titel')}</h2>
    ${infoKnopf('infoSchnee', t('extras.schnee.titel'), t('extras.schnee.info'))}
    <dl class="werte versetzt">${kacheln.map(([ic, n, w, breit]) => `<div${breit ? ' class="breit"' : ''}><dt><span>${ic}</span>${n}</dt><dd>${esc(w)}</dd></div>`).join('')}</dl>
  </section>`;
}

// ---------- Luftqualität und Pollen ----------
// Europäischer Luftqualitäts-Index (EAQI)
const EAQI = [[20, t('extras.luft.eaqi.sehrGut'), '#3fbf7f'], [40, t('extras.luft.eaqi.gut'), '#8ccf4d'], [60, t('extras.luft.eaqi.maessig'), '#ffd54a'],
  [80, t('extras.luft.eaqi.schlecht'), '#ff9a3d'], [100, t('extras.luft.eaqi.sehrSchlecht'), '#ff5a4d'], [Infinity, t('extras.luft.eaqi.extremSchlecht'), '#c04bd0']];
const POLLEN = [['birke', t('extras.pollen.birke')], ['gras', t('extras.pollen.gras')], ['erle', t('extras.pollen.erle')],
  ['beifuss', t('extras.pollen.beifuss')], ['ambrosia', t('extras.pollen.ambrosia')]];
// grobe Einordnung in Pollenkörnern je m³ (die Schwellen sind je Pflanze etwas verschieden)
const pollenStufe = x => (x < 1 ? 0 : x < 10 ? 1 : x < 50 ? 2 : x < 200 ? 3 : 4);
const STUFENNAME = [t('extras.pollen.stufe0'), t('extras.pollen.stufe1'), t('extras.pollen.stufe2'), t('extras.pollen.stufe3'), t('extras.pollen.stufe4')];
const STUFENFARBE = ['#8fa6c4', '#8ccf4d', '#ffd54a', '#ff9a3d', '#ff5a4d'];

export function renderLuft(d) {
  const l = d.luft;
  const zeigeLuft = einstellung('luft'), zeigePollen = einstellung('pollen');
  if (!l || (!zeigeLuft && !zeigePollen)) return '';
  let teile = '';

  if (zeigeLuft && ok(l.aqi)) {
    const stufe = EAQI.find(s => l.aqi < s[0]);
    const kachel = (n, w, einheit) => (ok(w) ? `<div><dt>${n}</dt><dd>${r(w)} <small>${einheit}</small></dd></div>` : '');
    teile += `
      <div class="luft-kopf"><span class="punkt" style="background:${stufe[2]}"></span><b>${t('extras.luft.qualitaet', { stufe: stufe[1] })}</b><small>${t('extras.luft.index', { n: r(l.aqi) })}</small></div>
      <dl class="werte klein">
        ${kachel(t('extras.luft.pm25'), l.pm25, 'µg/m³')}${kachel(t('extras.luft.pm10'), l.pm10, 'µg/m³')}
        ${kachel(t('extras.luft.ozon'), l.o3, 'µg/m³')}${kachel(t('extras.luft.no2'), l.no2, 'µg/m³')}
      </dl>`;
  }

  if (zeigePollen) {
    const liste = POLLEN.map(([k, n]) => [n, l.pollen ? l.pollen[k] : null]).filter(([, w]) => ok(w));
    let inhalt;
    if (!liste.length) {
      inhalt = `<p class="hinweis">${t('extras.pollen.keineDaten')}</p>`;
    } else {
      const aktiv = liste.filter(([, w]) => pollenStufe(w) > 0);
      inhalt = aktiv.length
        ? `<div class="pollen">${aktiv.map(([n, w]) => `<span class="pollen-chip" style="border-color:${STUFENFARBE[pollenStufe(w)]}"><i style="background:${STUFENFARBE[pollenStufe(w)]}"></i>${n}: ${STUFENNAME[pollenStufe(w)]}</span>`).join('')}</div>`
        : `<p class="hinweis">${t('extras.pollen.kaum')}</p>`;
    }
    teile += `${zeigeLuft ? `<h3 class="luft-h3">${t('extras.pollen.ueberschrift')}</h3>` : `<p class="hinweis">${t('extras.pollen.hoechster')}</p>`}${inhalt}`;
  }
  if (!teile) return '';
  const titel = zeigeLuft && zeigePollen ? t('extras.luft.titelBeide') : zeigeLuft ? t('extras.luft.titelLuft') : t('extras.luft.titelPollen');
  return `
  <section class="karte mit-info" aria-label="${t('extras.luft.aria')}">
    ${infoKnopf('infoLuft', titel, `
      ${zeigeLuft ? t('extras.luft.infoLuft') : ''}
      ${zeigePollen ? t('extras.luft.infoPollen') : ''}
      ${t('extras.luft.infoMenue')}`)}
    <h2>${titel}</h2>
    ${teile}
  </section>`;
}

// ---------- Modellvergleich (für die Tages-Detailseite) ----------
const MODELLNAMEN = [['icon', t('extras.modelle.icon')], ['ecmwf', t('extras.modelle.ecmwf')], ['gfs', t('extras.modelle.gfs')]];

export function renderModelle(d, i) {
  if (!einstellung('modelle') || !d.modelle) return '';
  const zeilen = MODELLNAMEN.map(([k, name]) => {
    const m = d.modelle[k];
    if (!m || !ok(m.tmax[i]) || !ok(m.tmin[i])) return null;
    return { name, tmax: m.tmax[i], tmin: m.tmin[i], rr: m.rr[i] };
  }).filter(Boolean);
  if (zeilen.length < 2) return '';

  const maxe = zeilen.map(z => z.tmax);
  const spanne = Math.max(...maxe) - Math.min(...maxe);
  let urteil = spanne <= 2 ? t('extras.modelle.einig')
    : spanne <= 4 ? t('extras.modelle.etwas')
    : t('extras.modelle.uneinig');
  const rr = zeilen.map(z => z.rr).filter(ok);
  if (rr.length > 1 && Math.max(...rr) >= 1 && (Math.min(...rr) < 0.2 || Math.max(...rr) - Math.min(...rr) >= 4)) {
    urteil += ' ' + t('extras.modelle.regenUnterschied');
  }
  const mm = x => (ok(x) ? `${x >= 10 ? r(x) : dezimal(x, 1)} mm` : '–');
  return `
  <section class="karte mit-info" aria-label="${t('extras.modelle.titel')}">
    <h2>${t('extras.modelle.titel')}</h2>
    ${infoKnopf('infoModelle', t('extras.modelle.titel'), t('extras.modelle.info'))}
    <div class="modelle">
      <span></span><small>${t('extras.modelle.tief')}</small><small>${t('extras.modelle.hoch')}</small><small>${t('extras.modelle.regen')}</small>
      ${zeilen.map(z => `<b>${esc(z.name)}</b><span>${grad(z.tmin)}</span><span>${grad(z.tmax)}</span><span class="rr">${mm(z.rr)}</span>`).join('')}
    </div>
    <p class="hinweis">${esc(urteil)} ${t('extras.modelle.spanne', { n: r(tempSpanne(spanne)) })}</p>
  </section>`;
}
