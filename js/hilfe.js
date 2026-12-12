// Hilfeseite (?): Bedienung und saubere Installation als App.
const $ = id => document.getElementById(id);

let installAngebot = null; // Chrome meldet, dass die App installierbar ist
// Direkter Installationsknopf im Hinweisfenster: nur, wenn das Handy die Installation anbietet
function zeigeKnopf() {
  $('btnInstallJetzt').hidden = !installAngebot;
  $('installOhneKnopf').textContent = installAngebot ? 'Kein Erfolg mit dem Knopf? So geht es von Hand:' : 'So geht es:';
}
window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); installAngebot = e; zeigeKnopf(); });
window.addEventListener('appinstalled', () => { installAngebot = null; $('installSeite').hidden = true; });

async function installiere() {
  if (!installAngebot) return;
  installAngebot.prompt();
  await installAngebot.userChoice;
  installAngebot = null;
}

// Hinweis beim Aufruf im Browser: einmal, nie in der installierten App
function initInstallHinweis() {
  const zu = () => {
    $('installSeite').hidden = true;
    try { localStorage.setItem('installHinweis', '1'); } catch { /* Speicher voll */ }
  };
  $('btnInstallZu').addEventListener('click', zu);
  $('btnInstallSpaeter').addEventListener('click', zu);
  $('btnInstallJetzt').addEventListener('click', async () => { await installiere(); zu(); });
  if (schonApp() || localStorage.getItem('installHinweis')) return;
  zeigeKnopf();
  $('installSeite').hidden = false;
}

const schonApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true || !!window.Capacitor; // Capacitor = Android-App Nimbus

function installBlock() {
  if (schonApp()) return '<p class="ok">✅ Du nutzt gerade die installierte App. Alles in Ordnung.</p>';
  const knopf = installAngebot ? '<button id="btnInstallieren" class="knopf">App jetzt installieren</button>' : '';
  return `${knopf}
    <h3>Android (Chrome)</h3>
    <ol>
      <li>Den Link zur Wetter-App <b>direkt in Chrome</b> öffnen. Nicht in WhatsApp, E-Mail oder Samsung Internet – dort fehlt die Installation oder sie wird nur als Lesezeichen angelegt.</li>
      <li>Oben rechts auf die <b>drei Punkte ⋮</b> tippen.</li>
      <li><b>„App installieren“</b> wählen. Steht dort nur „Zum Startbildschirm hinzufügen“, danach im nächsten Fenster wieder <b>„Installieren“</b> (nicht „Verknüpfung erstellen“).</li>
      <li>Mit <b>„Installieren“</b> bestätigen. Das Symbol liegt jetzt auf dem Startbildschirm und in der App-Übersicht.</li>
      <li>Ab jetzt die App <b>über dieses Symbol</b> starten, nicht mehr über Chrome. Sie öffnet sich ohne Adressleiste im Vollbild.</li>
    </ol>
    <h3>iPhone (Safari)</h3>
    <ol>
      <li>Den Link in <b>Safari</b> öffnen (nicht in Chrome oder einer anderen App).</li>
      <li>Unten auf das <b>Teilen-Symbol</b> tippen (Quadrat mit Pfeil nach oben).</li>
      <li><b>„Zum Home-Bildschirm“</b> wählen und mit <b>„Hinzufügen“</b> bestätigen.</li>
    </ol>`;
}

// Unterschiede Cirrus (Web-App) und Nimbus (Android-App). Nur was es wirklich gibt; neue Nimbus-Funktionen hier nachtragen.
function vergleichBlock() {
  const zeilen = [
    ['Läuft auf', 'Android, iPhone und PC, im Browser', 'nur Android (ab Version 8)'],
    ['Installieren', 'im Browser „App installieren“ bzw. „Zum Home-Bildschirm“', 'App-Datei von der Download-Seite'],
    ['Updates', 'automatisch', 'Hinweis in der App, Installation mit einem Tipp bestätigen'],
    ['Standort', 'Erlaubnis über den Browser', 'Erlaubnis direkt für Nimbus'],
    ['Widgets', '–', 'fünf Größen für den Startbildschirm, je Widget Ort, Farbe und Transparenz einstellbar (lange auf den Startbildschirm drücken → Widgets → Nimbus)'],
    ['App-Symbol', 'fest', 'vier Motive zur Wahl (Menü → App-Symbol)'],
  ];
  return `
    <h3>Cirrus und Nimbus</h3>
    <p>Beide zeigen dasselbe Wetter mit denselben Funktionen. Einstellungen lassen sich zwischen ihnen übertragen (Menü). Die Unterschiede:</p>
    <table class="vergleich">
      <thead><tr><th></th><th>Cirrus<small>Web-App</small></th><th>Nimbus<small>Android-App</small></th></tr></thead>
      <tbody>${zeilen.map(([was, c, n]) => `<tr><th>${was}</th><td>${c}</td><td>${n}</td></tr>`).join('')}</tbody>
    </table>`;
}

// Sicherheit: in Cirrus (Web-App) und Nimbus (Android-App) teils verschieden
function sicherheitBlock() {
  const nimbus = !!window.Capacitor;
  const eigen = nimbus
    ? `<li><b>Herkunft:</b> Nimbus kommt nicht aus dem Play Store, sondern von der Download-Seite der App bei GitHub. Android fragt deshalb einmal, ob der Browser „unbekannte Apps“ installieren darf. Diese Erlaubnis kannst du nach der Installation in den Handy-Einstellungen wieder ausschalten.</li>
      <li><b>Echtheit:</b> Jede Version ist mit dem Schlüssel des Entwicklers signiert. Android nimmt ein Update nur an, wenn es mit demselben Schlüssel signiert ist. Eine fremde oder veränderte Fassung lässt sich also nicht über Nimbus installieren.</li>
      <li><b>Berechtigungen:</b> Nimbus darf nur ins Internet und, wenn du „Mein Standort“ nutzt und es erlaubst, deinen Standort sehen. Damit ein Widget dir auch bei geschlossener App folgt, kannst du in den Android-Einstellungen bei Nimbus den Standort auf „Immer zulassen“ stellen – das ist freiwillig, ohne zeigt das Widget den Ort, an dem du Nimbus zuletzt geöffnet hast. Auf Fotos, Kontakte, Nachrichten, Anrufe oder Dateien hat die App keinen Zugriff.</li>`
    : `<li><b>Geschützt im Browser:</b> Die App läuft im abgeschirmten Bereich deines Browsers. Sie kann nicht auf Fotos, Kontakte, Nachrichten oder andere Apps zugreifen und installiert nichts im Hintergrund.</li>
      <li><b>Herkunft:</b> Die App liegt bei GitHub und wird verschlüsselt (https) geladen. Updates kommen nur von dort. Wie bei jeder Webseite sieht GitHub, dass sie aufgerufen wurde.</li>`;
  return `
    <h3>Sicherheit und Datenschutz</h3>
    <ul>
      <li><b>Kein Konto:</b> keine Anmeldung, keine Werbung, keine Cookies, kein Tracking.</li>
      <li><b>Deine Daten bleiben bei dir:</b> Favoriten und Einstellungen werden nur auf diesem Gerät gespeichert. Niemand sonst sieht sie, auch der Entwickler nicht. Beim „Einstellungen übertragen“ landen sie nur dort, wo du den Code selbst einfügst.</li>
      <li><b>Standort:</b> Die App fragt ihn nur, wenn du „Mein Standort“ (Fadenkreuz) nutzt. Die Freigabe kannst du jederzeit in den Einstellungen des Handys zurücknehmen.</li>
      <li><b>Wetterdaten:</b> Die App fragt direkt bei bekannten Diensten nach: Open-Meteo, Deutscher Wetterdienst (über Bright Sky), RainViewer und OpenStreetMap für Karte und Ortsnamen. Diese Dienste sehen wie bei jeder Webseite deine Internetadresse und den abgefragten Ort, aber keinen Namen.</li>
      ${eigen}
      <li><b>Offen einsehbar:</b> ${nimbus ? 'Der Programmcode der Wetteranzeige ist öffentlich, er ist derselbe wie in der Web-App Cirrus.' : 'Der Programmcode ist öffentlich.'} Jeder kann nachprüfen, was die App tut.</li>
    </ul>
    <p>Bei Unwetter zählen immer die amtlichen Warnungen, zum Beispiel des Deutschen Wetterdienstes. Die App ist nur eine Hilfe.</p>`;
}

function inhalt() {
  return `
    <h3>So bekommst du die App sauber aufs Handy</h3>
    ${installBlock()}
    <h3>Standort erlauben</h3>
    <p>Beim ersten Start fragt das Handy nach dem Standort. Wähle <b>„Beim Verwenden der App“</b> (und am besten „Genau“). Hast du es abgelehnt: in den Handy-Einstellungen unter Apps → Wetter (bzw. Chrome) → Berechtigungen → Standort erlauben. Du kannst die App auch ganz ohne Standort mit einem gesuchten Ort nutzen.</p>
    <h3>Doppelt installiert oder alles komisch?</h3>
    <ul>
      <li>Ein altes Symbol, das mit Adressleiste öffnet, ist nur eine Verknüpfung: lange drücken → <b>Entfernen</b>, dann wie oben richtig installieren.</li>
      <li>Auf Android erscheint die richtige App in der App-Übersicht; lange drücken zeigt „App-Info“ und „Deinstallieren“.</li>
    </ul>
    <h3>Bedienung</h3>
    <ul>
      <li><b>Ortsname mit roter Nadel</b>: Ort suchen oder Favoriten wählen (☆/★ merkt einen Ort). In der Liste lassen sich Favoriten am ≡ verschieben und die Anzahl in der Zeile wählen.</li>
      <li><b>Orte unter dem Namen</b>: antippen wählt den Ort, seitlich wischen verschiebt die Zeile. Einen Ort 1 Sekunde festhalten (er hebt sich ab, das Handy vibriert kurz), dann ziehen: ändert die Reihenfolge.</li>
      <li><b>☆ neben dem Namen</b>: den gezeigten Ort als Favorit merken (★ = schon gemerkt). Geht auch bei „Mein Standort“, der Standort bleibt dabei gewählt.</li>
      <li><b>Fadenkreuz</b>: wählt „Mein Standort“. Solange er gewählt ist (Knopf hervorgehoben, unter dem Namen steht „Mein Standort“), wandert der Ort mit dir mit, wohin du auch gehst. Zurück zu einem festen Ort: einfach einen anderen Ort wählen. Nochmal tippen bestimmt die Position neu.</li>
      <li><b>⟳</b>: Daten neu laden.</li>
      <li><b>⚠️ Farbiger Streifen oben</b>: amtliche Unwetterwarnung (nur Deutschland), antippen zeigt den ganzen Text. Mit ⚠️ in der Ortsliste markierst du Favoriten, für die immer mit gewarnt wird. Die App warnt nur, solange sie offen ist.</li>
      <li><b>Leiste unten</b>: Wetter, Diagramme, Radar und Menü.</li>
      <li><b>Diagramme</b>: Zwei Diagramme übereinander mit gemeinsamer Zeitachse. Oben und unten wählst du über den Namen links, was angezeigt wird: Temperatur &amp; Niederschlag, Wind &amp; Böen, Sonne &amp; Wolken oder Luftdruck &amp; -feuchte (Temperatur und Niederschlag auch einzeln). Die Auswahl wird gemerkt. Zeitschritt wählen, seitlich wischen, antippen zeigt die genauen Zahlen.</li>
      <li><b>Zeitachse zoomen</b>: Mit + und − (oben rechts) oder mit zwei Fingern stauchen und strecken, ↺ setzt zurück. Am PC geht es mit Strg und Mausrad, Verschieben mit gedrückter Maustaste. Die Zoomstufe wird gemerkt.</li>
      <li><b>Radar</b>: Die Wiedergabe startet beim Öffnen von selbst und läuft nach einem Wechsel von Anbieter oder Zeitschritt weiter. Mit ⏸ oder dem Zeitregler hältst du sie an, mit ▶ startest du sie wieder.</li>
      <li><b>Menü</b>: Einheiten wählen und Anzeigen ein- und ausschalten (gilt nur auf diesem Gerät).</li>
      <li><b>Einstellungen übertragen</b> (im Menü): Favoriten und Einstellungen als Code kopieren und in der anderen App (Cirrus oder Nimbus) oder auf einem anderen Gerät einfügen. Mit „Rückgängig“ kommt der alte Stand zurück.</li>
      <li><b>Einstellungen zurücksetzen</b> (im Menü): alle Schalter und Einheiten wie beim ersten Start. Favoriten bleiben. Auch das lässt sich rückgängig machen.</li>
      <li><b>Tag antippen</b>: Details stündlich und 3-stündlich, nach links/rechts wischen für den nächsten Tag.</li>
      <li><b>Kachel oben in der Tagesansicht</b>: zeigt den ganzen Tag von 0 bis 24 Uhr, nicht einen Zeitpunkt. Die große Zahl ist die höchste Temperatur des Tages, die kleine die tiefste desselben Kalendertags (meist Nacht oder früher Morgen, nicht die kommende Nacht). Symbol, Text und Hintergrund zeigen den bedeutsamsten Wetterzustand des Tages laut Wetterdienst: Gab es zwischendurch Regen oder ein Gewitter, steht das dort, auch wenn sonst die Sonne schien. Rechts: höchste Regenwahrscheinlichkeit, Niederschlagsmenge, stärkster Wind und Sonnenscheindauer. Wann genau es regnet, zeigen „Verlauf“ und „Tagesabschnitte“ darunter.</li>
    </ul>
    ${vergleichBlock()}
    ${sicherheitBlock()}
    <h3>Updates</h3>
    <p>${window.Capacitor
      ? 'Nimbus schaut einmal am Tag beim Start nach, ob es eine neue Version gibt, und zeigt dann oben einen Hinweis. „Jetzt aktualisieren“ lädt sie im Browser herunter, danach die Installation bestätigen. Favoriten und Einstellungen bleiben erhalten. „Später“ blendet den Hinweis für 3 Tage aus. Im Menü kannst du mit „Nach Updates suchen“ auch selbst nachsehen. Alle Versionen gibt es außerdem auf der Download-Seite (https://dieterstolpmann.github.io/nimbus-app/).'
      : 'Die App aktualisiert sich selbst, sobald du Internet hast.'} Die Versionsnummer steht ganz unten und im Menü. Ohne Netz zeigt die App die zuletzt geladenen Daten mit einem Hinweis.</p>
    <p class="hinweis">Version ${self.NIMBUS_VERSION || self.APP_VERSION || '?'}</p>`;
}

export function initHilfe() {
  initInstallHinweis();
  $('btnHilfe').addEventListener('click', () => {
    $('hilfeInhalt').innerHTML = inhalt();
    $('hilfe').hidden = false;
    const b = $('btnInstallieren');
    if (b) b.addEventListener('click', async () => {
      await installiere();
      $('hilfeInhalt').innerHTML = inhalt();
    });
  });
  $('btnHilfeZu').addEventListener('click', () => { $('hilfe').hidden = true; });
}
