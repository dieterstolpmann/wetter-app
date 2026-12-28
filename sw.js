// Service Worker: macht die Seite installierbar und hält die App-Dateien offline verfügbar.
// Wetterdaten selbst werden in der App (localStorage) zwischengespeichert, nicht hier.
importScripts('version.js'); // setzt self.APP_VERSION
const CACHE = 'wetter-v' + self.APP_VERSION;
const DATEIEN = [
  './', 'index.html', 'version.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png', 'icon-web-192.png', 'icon-web-512.png', 'icon-web-maskable-512.png',
  'css/geruest.css', 'css/style.css', 'js/geruest.js', 'js/app.js', 'js/api.js', 'js/store.js', 'js/ui.js', 'js/himmel.js', 'js/mond.js', 'js/symbole.js', 'js/neu.js', 'js/codes.js', 'js/tag.js', 'js/tagseite.js', 'js/extras.js', 'js/einst.js', 'js/hilfe.js', 'js/radar.js', 'js/brightsky.js', 'js/einheiten.js', 'js/diagramme.js', 'js/warnungen.js', 'js/update.js', 'js/i18n.js', 'lib/leaflet.js', 'lib/leaflet.css',
  'js/lang/alle.js', 'js/lang/seite.js', 'js/lang/app.js', 'js/lang/ui.js', 'js/lang/tagseite.js', 'js/lang/himmel.js', 'js/lang/mond.js', 'js/lang/warnungen.js', 'js/lang/radar.js', 'js/lang/brightsky.js', 'js/lang/extras.js', 'js/lang/api.js', 'js/lang/update.js', 'js/lang/diagramme.js', 'js/lang/tag.js', 'js/lang/codes.js', 'js/lang/einheiten.js', 'js/lang/einst.js', 'js/lang/store.js', 'js/lang/hilfe.js', 'js/lang/neu.js',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)));
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  // Nur eigene alte Speicher löschen: auf derselben Adresse liegen auch andere Apps.
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('wetter-') && k !== CACHE).map(k => caches.delete(k))))
  );
  self.clients.claim();
});

// Nur eigene Dateien: erst Netz (so sieht man Updates sofort), bei Fehler der Zwischenspeicher.
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(
    fetch(e.request, { cache: 'no-cache' }).then(antwort => {
      const kopie = antwort.clone();
      caches.open(CACHE).then(c => c.put(e.request, kopie));
      return antwort;
    }).catch(() => caches.match(e.request))
  );
});
