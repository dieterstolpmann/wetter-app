# Wetter

Kleine Wetter-App als installierbare Web-App (PWA), ohne Konto und ohne Werbung. Läuft komplett im Browser, Daten bleiben auf dem Gerät.

Seite: https://dieterstolpmann.github.io/wetter-app/

## Funktionen

Ortssuche, Favoriten, „Mein Standort“ (Fadenkreuz, wandert mit), Regen in den nächsten Stunden, 48-Stunden-Verlauf, Vorhersage bis 16 Tage mit Tagesdetails und Modellvergleich, Schnee und Nullgradgrenze, Luftqualität, Pollen, Regenradar. Anzeigen lassen sich im Einstellungsmenü ein- und ausschalten.

## Entwickeln

Kein Build nötig, nur statische Dateien:

```
python -m http.server 8080
```

Dann http://localhost:8080/ öffnen. Zum Ausprobieren ohne Standort: `?lat=48.69&lon=8.73&name=Bad%20Teinach`.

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
