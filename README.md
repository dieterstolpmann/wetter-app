# CAVEsky Cirrus – Weather web app · Wetter-Web-App

🇬🇧 **Cirrus** is a small installable web app (PWA) for weather: no account, no ads, no tracking, everything stays on your device. Forecast data by [Open-Meteo](https://open-meteo.com/), rain radar by DWD and RainViewer.
**Try it:** https://dieterstolpmann.github.io/wetter-app/ · **Android:** see [Nimbus](https://github.com/dieterstolpmann/nimbus-app).
Features: location search & favourites, rain in the next hours, 48-hour view, 16-day forecast with model comparison, snow & freezing level, air quality, pollen, rain radar. Languages: German (default) and English, switchable in the menu; more languages can be added by translation files (see `js/lang/`). Static files only, no build step (`python -m http.server 8080`). Licensed under MIT.

<!-- Screenshot hier einfügen -->

🇩🇪 Die deutsche Beschreibung folgt unten.

## Auf Deutsch

Kleine Wetter-App als installierbare Web-App (PWA), ohne Konto und ohne Werbung. Läuft komplett im Browser, Daten bleiben auf dem Gerät.

Seite: https://dieterstolpmann.github.io/wetter-app/

## Funktionen

Ortssuche, Favoriten, „Mein Standort“ (Fadenkreuz, wandert mit), Regen in den nächsten Stunden, 48-Stunden-Verlauf, Vorhersage bis 16 Tage mit Tagesdetails und Modellvergleich, Schnee und Nullgradgrenze, Luftqualität, Pollen, Regenradar. Anzeigen lassen sich im Menü ein- und ausschalten.

## Darstellung und Menü

Standard (folgt dem Gerät), Hell oder Dunkel, gemerkt je Gerät. Das Menü ist in allen unseren Apps gleich aufgebaut: Allgemein, Einstellungen, Daten und Info, Weitere Apps. Die Regenradar-Seite bleibt immer dunkel.

## Sprachen

Deutsch (Standard) und Englisch, umschaltbar im Menü ganz oben („Sprache · Language“). Die Wahl wird auf dem Gerät gemerkt und gilt nicht für „Daten sichern“ (Einstellungen übertragen).

**Neue Sprache hinzufügen:** In `js/i18n.js` die Sprache in `SPRACHEN` eintragen (Kürzel, Name, Formatkennung wie `fr-FR`) und in jeder Datei unter `js/lang/` einen Block mit dem Kürzel neben `de` und `en` ergänzen. Fehlt ein Text, zeigt die App den deutschen. Eigene Texte im Code immer über `t('modul.schluessel')` und die Datei `js/lang/<modul>.js` anlegen, nie deutsche Texte direkt in den Code schreiben.

## Entwickeln

Kein Build nötig, nur statische Dateien:

```
python -m http.server 8080
```

Dann http://localhost:8080/ öffnen. Zum Ausprobieren ohne Standort: `?lat=48.78&lon=9.18&name=Stuttgart`.

- `js/i18n.js` und `js/lang/*.js`: Sprachverwaltung und alle Texte je Sprache
- `js/api.js`: alle Abfragen (Open-Meteo, Nominatim)
- `js/geruest.js` und `css/geruest.css`: gemeinsames Gerüst aller unserer Apps (Darstellung, Leiste, Menü, weitere Apps); die Farben je Darstellung stehen oben in `css/style.css`
- `js/diagramme.js`: Diagramm-Seite
- `js/einheiten.js`: Umrechnung °C/°F und Windeinheiten
- `js/brightsky.js`: Regenradar-Daten von Bright Sky holen und zeichnen
- `js/extras.js`: Zusatzkarten (Regen nah, Schnee, Luft, Pollen, Modellvergleich)
- `js/radar.js`: Regenradar (DWD, RainViewer) mit Leaflet aus `lib/`
- `js/store.js`: gespeicherte Orte und Einstellungen (`EINSTELLUNGEN` listet die Schalter)
- `version.js`: Versionsnummer, bei jeder Veröffentlichung um 1 erhöhen (bestimmt auch den Cache des Service Workers)
- Neue Dateien auch in `DATEIEN` in `sw.js` eintragen, sonst fehlen sie ohne Netz

## Datenquellen und Lizenzen

- Wetterdaten: [Open-Meteo.com](https://open-meteo.com/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)), von der App umgerechnet und aufbereitet (Modelle: DWD ICON, ECMWF, NOAA GFS)
- Luft und Pollen: Open-Meteo Air Quality. Contains modified [Copernicus Atmosphere Monitoring Service](https://atmosphere.copernicus.eu/) information 2026. Neither the European Commission nor ECMWF is responsible for any use that may be made of the Copernicus information or data it contains.
- Radar und Warnungen: Datenbasis: Deutscher Wetterdienst ([CC BY 4.0](https://www.dwd.de/copyright)), Radar-Rasterdaten bildlich wiedergegeben, Warnungen unverändert; bezogen über [Bright Sky](https://brightsky.dev/). Radar weltweit: Weather data by [RainViewer](https://www.rainviewer.com/) (laut deren Bedingungen nur für private und kleine Gemeinschaftsprojekte).
- Orte: [GeoNames](https://www.geonames.org/) ([CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)) über Open-Meteo; © OpenStreetMap-Mitwirkende (ODbL; Ortsname zum Standort über Nominatim, Kartenhintergrund)
- Karten-Bibliothek: [Leaflet](https://leafletjs.com/) 1.9.4 (BSD-2-Clause, Lizenz in `lib/LICENSE-leaflet.txt`)
- Android-Fassung Nimbus: Capacitor (MIT), AndroidX und Apache Cordova (Apache-2.0), Texte in `THIRD-PARTY-NOTICES.txt`

## Lizenz · License

Eigener Code: [MIT](LICENSE). Datenquellen und Bibliotheken haben eigene Lizenzen (siehe oben).
