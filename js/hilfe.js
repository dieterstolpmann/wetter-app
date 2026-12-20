// Hilfeseite (?): Bedienung und saubere Installation als App.
import { t } from './i18n.js';
const $ = id => document.getElementById(id);

let installAngebot = null; // Chrome meldet, dass die App installierbar ist
// Direkter Installationsknopf im Hinweisfenster: nur, wenn das Handy die Installation anbietet
function zeigeKnopf() {
  $('btnInstallJetzt').hidden = !installAngebot;
  $('installOhneKnopf').textContent = installAngebot ? t('hilfe.install.keinErfolg') : t('hilfe.install.soGehts');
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
  if (schonApp()) return `<p class="ok">${t('hilfe.install.schon')}</p>`;
  const knopf = installAngebot ? `<button id="btnInstallieren" class="knopf">${t('hilfe.install.knopf')}</button>` : '';
  return `${knopf}
    <h3>${t('hilfe.android.titel')}</h3>
    <ol>
      <li>${t('hilfe.android.s1')}</li>
      <li>${t('hilfe.android.s2')}</li>
      <li>${t('hilfe.android.s3')}</li>
      <li>${t('hilfe.android.s4')}</li>
      <li>${t('hilfe.android.s5')}</li>
    </ol>
    <h3>${t('hilfe.iphone.titel')}</h3>
    <ol>
      <li>${t('hilfe.iphone.s1')}</li>
      <li>${t('hilfe.iphone.s2')}</li>
      <li>${t('hilfe.iphone.s3')}</li>
    </ol>`;
}

// Unterschiede Cirrus (Web-App) und Nimbus (Android-App). Nur was es wirklich gibt; neue Nimbus-Funktionen hier nachtragen.
function vergleichBlock() {
  const zeilen = ['laeuft', 'install', 'updates', 'standort', 'widgets', 'symbol']
    .map(k => [t(`hilfe.vgl.${k}.was`), t(`hilfe.vgl.${k}.c`), t(`hilfe.vgl.${k}.n`)]);
  return `
    <h3>${t('hilfe.vgl.titel')}</h3>
    <p>${t('hilfe.vgl.intro')}</p>
    <table class="vergleich">
      <thead><tr><th></th><th>Cirrus<small>${t('hilfe.vgl.web')}</small></th><th>Nimbus<small>${t('hilfe.vgl.android')}</small></th></tr></thead>
      <tbody>${zeilen.map(([was, c, n]) => `<tr><th>${was}</th><td>${c}</td><td>${n}</td></tr>`).join('')}</tbody>
    </table>`;
}

// Sicherheit: in Cirrus (Web-App) und Nimbus (Android-App) teils verschieden
function sicherheitBlock() {
  const nimbus = !!window.Capacitor;
  const eigen = nimbus
    ? `<li>${t('hilfe.sicher.herkunftNimbus')}</li>
      <li>${t('hilfe.sicher.echtheit')}</li>
      <li>${t('hilfe.sicher.berechtigungen')}</li>`
    : `<li>${t('hilfe.sicher.browser')}</li>
      <li>${t('hilfe.sicher.herkunftWeb')}</li>`;
  return `
    <h3>${t('hilfe.sicher.titel')}</h3>
    <ul>
      <li>${t('hilfe.sicher.konto')}</li>
      <li>${t('hilfe.sicher.daten')}</li>
      <li>${t('hilfe.sicher.standort')}</li>
      <li>${t('hilfe.sicher.wetter')}</li>
      ${eigen}
      <li>${nimbus ? t('hilfe.sicher.offenNimbus') : t('hilfe.sicher.offenWeb')}</li>
    </ul>
    <p>${t('hilfe.sicher.amtlich')}</p>`;
}

function inhalt() {
  return `
    <h3>${t('hilfe.installTitel')}</h3>
    ${installBlock()}
    <h3>${t('hilfe.standortTitel')}</h3>
    <p>${t('hilfe.standortText')}</p>
    <h3>${t('hilfe.doppeltTitel')}</h3>
    <ul>
      <li>${t('hilfe.doppelt1')}</li>
      <li>${t('hilfe.doppelt2')}</li>
    </ul>
    <h3>${t('hilfe.bedienungTitel')}</h3>
    <ul>
      ${['ort', 'orte', 'stern', 'fadenkreuz', 'neuLaden', 'warnung', 'startbild', 'leiste', 'diagramme', 'zoom', 'radar', 'menue', 'uebertragen', 'zuruecksetzen', 'tag', 'kachel']
        .map(k => `<li>${t(`hilfe.bed.${k}`)}</li>`).join('\n      ')}
    </ul>
    ${vergleichBlock()}
    ${sicherheitBlock()}
    <h3>${t('hilfe.updatesTitel')}</h3>
    <p>${window.Capacitor ? t('hilfe.updates.nimbus') : t('hilfe.updates.web')}</p>
    <p class="hinweis">${t('hilfe.version', { v: self.NIMBUS_VERSION || self.APP_VERSION || '?' })}</p>`;
}

// Wird vom Menü aufgerufen (einst.js).
export function oeffneHilfe() {
  $('hilfeInhalt').innerHTML = inhalt();
  $('hilfe').hidden = false;
  const b = $('btnInstallieren');
  if (b) b.addEventListener('click', async () => {
    await installiere();
    $('hilfeInhalt').innerHTML = inhalt();
  });
}

export function initHilfe() {
  initInstallHinweis();
  $('btnHilfeZu').addEventListener('click', () => { $('hilfe').hidden = true; });
}
