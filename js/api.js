// Alle Netzwerkabfragen an Open-Meteo (Wetterdaten: Open-Meteo.com, CC BY 4.0).
const GEO = 'https://geocoding-api.open-meteo.com/v1/search';
const VORHERSAGE = 'https://api.open-meteo.com/v1/forecast';

async function holeJson(url) {
  const antwort = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!antwort.ok) throw new Error('Serverfehler ' + antwort.status);
  return antwort.json();
}

export async function sucheOrte(name) {
  const url = `${GEO}?name=${encodeURIComponent(name)}&count=8&language=de&format=json`;
  const daten = await holeJson(url);
  return (daten.results || []).map(r => ({
    name: r.name,
    region: [r.admin1, r.country].filter(Boolean).join(', '),
    lat: r.latitude,
    lon: r.longitude,
  }));
}

export function ladeVorhersage(lat, lon) {
  const p = new URLSearchParams({
    latitude: lat,
    longitude: lon,
    timezone: 'auto',
    forecast_days: 16,
    wind_speed_unit: 'kmh',
    current: 'temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m',
    hourly: 'temperature_2m,apparent_temperature,relative_humidity_2m,cloud_cover,pressure_msl,wind_speed_10m,wind_direction_10m,wind_gusts_10m,precipitation_probability,precipitation,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,apparent_temperature_max,apparent_temperature_min,precipitation_sum,precipitation_hours,precipitation_probability_max,wind_speed_10m_max,wind_gusts_10m_max,wind_direction_10m_dominant,sunshine_duration,sunrise,sunset,uv_index_max',
  });
  return holeJson(`${VORHERSAGE}?${p}`);
}
