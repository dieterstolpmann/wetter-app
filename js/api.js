// Alle Netzwerkabfragen an Open-Meteo (Wetterdaten: Open-Meteo.com, CC BY 4.0).
import { sprache } from './i18n.js';

const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const VORHERSAGE = 'https://api.open-meteo.com/v1/forecast';
const LUFT = 'https://air-quality-api.open-meteo.com/v1/air-quality';

async function holeJson(url) {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  return antwort.json();
}

export async function sucheOrte(name) {
  const url = `${GEO}?name=${encodeURIComponent(name)}&count=8&language=${sprache()}&format=json`;
  const daten = await holeJson(url);
  return (daten.results || []).map(r => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    land: r.country_code || '',
    lat: r.latitude,
    lon: r.longitude,
  }));
}

// Wie viel höher als der Ort sind die Berge ringsum? Höhen von 24 Punkten in 5, 10 und 20 km Entfernung (8 Richtungen)
// über den Höhendienst von Open-Meteo. Ergebnis: höchster Punkt minus Ortshöhe, auf 100 m gerundet, zwischen 100 und 1000 m.
export async function ladeFrostPuffer(lat, lon) {
  const punkte = [[lat, lon]];
  for (const km of [5, 10, 20]) {
    for (let k = 0; k < 8; k++) {
      const w = (k * Math.PI) / 4;
      punkte.push([lat + (km * Math.cos(w)) / 111.2, lon + (km * Math.sin(w)) / (111.2 * Math.cos((lat * Math.PI) / 180))]);
    }
  }
  const p = new URLSearchParams({ latitude: punkte.map(x => x[0].toFixed(4)).join(','), longitude: punkte.map(x => x[1].toFixed(4)).join(',') });
  const h = (await holeJson(`https://api.open-meteo.com/v1/elevation?${p}`)).elevation;
  if (!Array.isArray(h) || h.length !== punkte.length || h.some(x => typeof x !== 'number')) throw new Error('Keine Höhen');
  const unterschied = Math.max(...h.slice(1)) - h[0];
  return Math.min(1000, Math.max(100, Math.round(unterschied / 100) * 100));
}

// Ortsname zu Koordinaten (OpenStreetMap Nominatim, © OpenStreetMap-Mitwirkende, ODbL).
// Liefert { name, region } oder null, wenn nichts gefunden wurde.
// Gemerkt wird je Punkt (3 Nachkommastellen, ca. 100 m) und Sprache 30 Tage (Nominatim-Richtlinie: nicht ständig dasselbe fragen).
// Nach einem Fehler wird 30 Minuten lang gar nicht gefragt.
const NAMEN_KEY = 'ortnamen', NAMEN_FEHLER_KEY = 'ortnamenFehler';
const NAMEN_GUELTIG_MS = 30 * 24 * 3600 * 1000, NAMEN_PAUSE_MS = 30 * 60 * 1000, NAMEN_MAX = 40;
function namenLesen() { try { return JSON.parse(localStorage.getItem(NAMEN_KEY)) || {}; } catch { return {}; } }
export async function ortZuKoordinaten(lat, lon) {
  const jetzt = Date.now();
  const schluessel = `${sprache()}|${(+lat).toFixed(3)}|${(+lon).toFixed(3)}`;
  const gemerkt = namenLesen()[schluessel];
  if (gemerkt && jetzt - gemerkt.t < NAMEN_GUELTIG_MS) return gemerkt.w;
  let fehlerZeit = 0; try { fehlerZeit = +localStorage.getItem(NAMEN_FEHLER_KEY) || 0; } catch { /* egal */ }
  if (jetzt - fehlerZeit < NAMEN_PAUSE_MS) throw new Error('Ortsname: Pause nach Fehler');
  let wert;
  try { wert = await ortAbfragen(lat, lon); } catch (e) {
    try { localStorage.setItem(NAMEN_FEHLER_KEY, String(jetzt)); } catch { /* egal */ }
    throw e;
  }
  try {
    const alle = namenLesen();
    alle[schluessel] = { t: jetzt, w: wert };
    const eintraege = Object.entries(alle).filter(([, v]) => jetzt - v.t < NAMEN_GUELTIG_MS).sort((x, y) => y[1].t - x[1].t).slice(0, NAMEN_MAX);
    localStorage.setItem(NAMEN_KEY, JSON.stringify(Object.fromEntries(eintraege)));
  } catch { /* Speicher voll oder gesperrt: ohne Merken weiter */ }
  return wert;
}
async function ortAbfragen(lat, lon) {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&zoom=14&addressdetails=1&accept-language=${sprache()}&lat=${lat}&lon=${lon}`;
  const daten = await holeJson(url);
  const a = daten.address || {};
  // kleinste Ortsebene zuerst (Dorf vor Stadt), damit z. B. der Ortsteil statt der Nachbarstadt erscheint
  const name = a.village || a.town || a.city || a.municipality || a.suburb || a.hamlet;
  if (!name) return null;
  return { name, region: [a.state, a.country].filter(Boolean).join(', '), land: a.country_code || '' };
}

export function ladeVorhersage(lat, lon) {
  const p = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timezone: 'auto',
    forecast_days: 16,
    wind_speed_unit: 'kmh',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation_probability,precipitation,weather_code,is_day,snowfall,snow_depth,freezing_level_height,sunshine_duration',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,sunshine_duration,sunrise,sunset,uv_index_max,snowfall_sum',
    minutely_15: 'precipitation', // Regen in 15-Minuten-Schritten für "Regen in 20 Min."
    forecast_minutely_15: 12,     // = die nächsten 3 Stunden
  });
  return holeJson(`${VORHERSAGE}?${p}`);
}

// Luftqualität und Pollen (eigener Open-Meteo-Dienst; Daten: Copernicus CAMS). Wird klein zusammengefasst gespeichert.
export async function ladeLuft(lat, lon) {
  const p = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 2,
    current: 'european_aqi,pm10,pm2_5,ozone,nitrogen_dioxide',
    hourly: 'birch_pollen,grass_pollen,alder_pollen,mugwort_pollen,ragweed_pollen',
  });
  const d = await holeJson(`${LUFT}?${p}`);
  const c = d.current || {};
  const h = d.hourly || { time: [] };
  const jetzt = c.time ? c.time.slice(0, 13) + ':00' : '';
  const von = Math.max(0, h.time.findIndex(z => z >= jetzt));
  // Höchster Wert der nächsten 24 Stunden je Pollenart (null = keine Daten für diesen Ort)
  const maxWert = name => {
    const l = (h[name] || []).slice(von, von + 24).filter(x => x !== null && x !== undefined);
    return l.length ? Math.max(...l) : null;
  };
  return {
    aqi: c.european_aqi ?? null, pm10: c.pm10 ?? null, pm25: c.pm2_5 ?? null,
    o3: c.ozone ?? null, no2: c.nitrogen_dioxide ?? null,
    pollen: {
      birke: maxWert('birch_pollen'), gras: maxWert('grass_pollen'), erle: maxWert('alder_pollen'),
      beifuss: maxWert('mugwort_pollen'), ambrosia: maxWert('ragweed_pollen'),
    },
  };
}

// Mehrere Wettermodelle im Vergleich (Tageswerte, 16 Tage). Die Zeitachse ist dieselbe wie bei ladeVorhersage.
const MODELLE = { icon: 'icon_seamless', ecmwf: 'ecmwf_ifs025', gfs: 'gfs_seamless' };
export async function ladeModelle(lat, lon) {
  const p = new URLSearchParams({
    latitude: lat, longitude: lon, timezone: 'auto', forecast_days: 16,
    models: Object.values(MODELLE).join(','),
    daily: 'temperature_2m_max,temperature_2m_min,precipitation_sum',
  });
  const d = await holeJson(`${VORHERSAGE}?${p}`);
  const aus = { time: d.daily.time };
  for (const [kurz, name] of Object.entries(MODELLE)) {
    aus[kurz] = {
      tmax: d.daily[`temperature_2m_max_${name}`] || [],
      tmin: d.daily[`temperature_2m_min_${name}`] || [],
      rr: d.daily[`precipitation_sum_${name}`] || [],
    };
  }
  return aus;
}
