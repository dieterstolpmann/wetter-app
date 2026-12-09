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

const schonApp = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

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
      <li><b>☆</b>: den gezeigten Ort als Favorit merken.</li>
      <li><b>Fadenkreuz</b>: „Mein Standort“ folgt dir, wohin du auch gehst.</li>
      <li><b>⟳</b>: Daten neu laden.</li>
      <li><b>⚠️ Farbiger Streifen oben</b>: amtliche Unwetterwarnung (nur Deutschland), antippen zeigt den ganzen Text. Mit ⚠️ in der Ortsliste markierst du Favoriten, für die immer mit gewarnt wird. Die App warnt nur, solange sie offen ist.</li>
      <li><b>Leiste unten</b>: Wetter, Diagramme, Radar und Menü.</li>
      <li><b>Diagramme</b>: Wert und Zeitschritt wählen, seitlich wischen, antippen zeigt die genauen Zahlen.</li>
      <li><b>Menü</b>: Einheiten wählen und Anzeigen ein- und ausschalten (gilt nur auf diesem Gerät).</li>
      <li><b>Tag antippen</b>: Details stündlich und 3-stündlich, nach links/rechts wischen für den nächsten Tag.</li>
      <li><b>Kachel oben in der Tagesansicht</b>: zeigt den ganzen Tag von 0 bis 24 Uhr, nicht einen Zeitpunkt. Die große Zahl ist die höchste Temperatur des Tages, die kleine die tiefste desselben Kalendertags (meist Nacht oder früher Morgen, nicht die kommende Nacht). Symbol, Text und Hintergrund zeigen den bedeutsamsten Wetterzustand des Tages laut Wetterdienst: Gab es zwischendurch Regen oder ein Gewitter, steht das dort, auch wenn sonst die Sonne schien. Rechts: höchste Regenwahrscheinlichkeit, Niederschlagsmenge, stärkster Wind und Sonnenscheindauer. Wann genau es regnet, zeigen „Verlauf“ und „Tagesabschnitte“ darunter.</li>
    </ul>
    <h3>Updates</h3>
    <p>Die App aktualisiert sich selbst, sobald du Internet hast. Die Versionsnummer steht ganz unten und im Menü. Ohne Netz zeigt die App die zuletzt geladenen Daten mit einem Hinweis.</p>
    <p class="hinweis">Version ${self.APP_VERSION || '?'}</p>`;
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
