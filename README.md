# Cirrus – Weather web app · Wetter-Web-App

🇬🇧 **Cirrus** is a small installable web app (PWA) for weather: no account, no ads, no tracking, everything stays on your device. Forecast data by [Open-Meteo](https://open-meteo.com/), rain radar by DWD and RainViewer.
**Try it:** https://dieterstolpmann.github.io/wetter-app/ · **Android:** see [Nimbus](https://github.com/dieterstolpmann/nimbus-app).
Features: location search & favourites, rain in the next hours, 48-hour view, 16-day forecast with model comparison, snow & freezing level, air quality, pollen, rain radar. Static files only, no build step (`python -m http.server 8080`). Licensed under MIT.

<!-- Screenshot hier einfügen -->

🇩🇪 Die deutsche Beschreibung folgt unten.

## Auf Deutsch

Kleine Wetter-App als installierbare Web-App (PWA), ohne Konto und ohne Werbung. Läuft komplett im Browser, Daten bleiben auf dem Gerät.

Seite: https://dieterstolpmann.github.io/wetter-app/

## Funktionen

Ortssuche, Favoriten, „Mein Standort“ (Fadenkreuz, wandert mit), Regen in den nächsten Stunden, 48-Stunden-Verlauf, Vorhersage bis 16 Tage mit Tagesdetails und Modellvergleich, Schnee und Nullgradgrenze, Luftqualität, Pollen, Regenradar. Anzeigen lassen sich im Einstellungsmenü ein- und ausschalten.

## Entwickeln

Kein Build nötig, nur statische Dateien:

```
python -m http.server 8080
```

Dann http://localhost:8080/ öffnen. Zum Ausprobieren ohne Standort: `?lat=48.78&lon=9.18&name=Stuttgart`.

- `js/api.js`: alle Abfragen (Open-Meteo, Nominatim)
- `js/diagramme.js`: Diagramm-Seite
- `js/einheiten.js`: Umrechnung °C/°F und Windeinheiten
- `js/brightsky.js`: Regenradar-Daten von Bright Sky holen und zeichnen
- `js/extras.js`: Zusatzkarten (Regen nah, Schnee, Luft, Pollen, Modellvergleich)
- `js/radar.js`: Regenradar (DWD, RainViewer) mit Leaflet aus `lib/`
- `js/store.js`: gespeicherte Orte und Einstellungen (`EINSTELLUNGEN` listet die Schalter)
- `version.js`: Versionsnummer, bei jeder Veröffentlichung um 1 erhöhen (bestimmt auch den Cache des Service Workers)

## Datenquellen und Lizenzen

- Wetterdaten: [Open-Meteo.com](https://open-meteo.com/) (CC BY 4.0), Luft und Pollen: Copernicus (CAMS)
- Radar: Deutscher Wetterdienst (Deutschland), [RainViewer](https://www.rainviewer.com/) (weltweit)
- Orte: GeoNames, OpenStreetMap-Mitwirkende (Ortsnamen und Kartenhintergrund)
- Karten-Bibliothek: [Leaflet](https://leafletjs.com/) 1.9.4 (BSD-2-Clause, Lizenz in `lib/LICENSE-leaflet.txt`)

## Lizenz · License

Eigener Code: [MIT](LICENSE). Datenquellen und Bibliotheken haben eigene Lizenzen (siehe oben).
