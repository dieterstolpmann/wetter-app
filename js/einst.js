// Einstellungsmenü (⚙️): schaltet Anzeigen ein und aus. Die Liste der Schalter steht in store.js (EINSTELLUNGEN).
import { EINSTELLUNGEN, einstellung, setzeEinstellung } from './store.js';
import { esc } from './ui.js';

const $ = id => document.getElementById(id);

function oeffne() {
  $('einstListe').innerHTML = EINSTELLUNGEN.map(e => `
    <label class="einst-zeile">
      <span><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
      <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
    </label>`).join('') + `<p class="hinweis">Die Einstellungen gelten nur auf diesem Gerät.</p><p class="hinweis">Version ${esc(self.APP_VERSION || '?')}</p>`;
  $('einst').hidden = false;
}

export function initEinstellungen(beiAenderung) {
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  $('einstListe').addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (!key) return;
    setzeEinstellung(key, e.target.checked);
    beiAenderung(key);
  });
}
