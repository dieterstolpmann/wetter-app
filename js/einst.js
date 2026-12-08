// Menü: Einheiten wählen, Anzeigen ein- und ausschalten. Die Liste der Schalter steht in store.js (EINSTELLUNGEN).
import { EINSTELLUNGEN, einstellung, setzeEinstellung, einheit, setzeEinheit } from './store.js';
import { esc } from './ui.js';
import { initNeu, zeigeNeu } from './neu.js';

const $ = id => document.getElementById(id);

const EINHEITEN = [
  ['temp', 'Temperatur', [['c', '°C'], ['f', '°F']]],
  ['wind', 'Wind', [['kmh', 'km/h'], ['ms', 'm/s'], ['kn', 'kn'], ['bft', 'Bft']]],
];
const einheitenBlock = () => '<h3>Einheiten</h3>' + EINHEITEN.map(([art, name, wahl]) => `
  <div class="einheit"><span>${name}</span><div class="reiter">${wahl.map(([w, text]) =>
    `<button data-art="${art}" data-wert="${w}"${einheit(art) === w ? ' class="an"' : ''}>${text}</button>`).join('')}</div></div>`).join('');

function oeffne() {
  $('einstListe').innerHTML = einheitenBlock() + '<h3>Anzeigen</h3>' + EINSTELLUNGEN.map(e => `
    <label class="einst-zeile">
      <span><b>${esc(e.label)}</b><small>${esc(e.hinweis)}</small></span>
      <input type="checkbox" class="schalter" role="switch" data-key="${esc(e.key)}"${einstellung(e.key) ? ' checked' : ''}>
    </label>`).join('') + `<p class="hinweis">Die Einstellungen gelten nur auf diesem Gerät.</p><p class="hinweis">Version ${esc(self.APP_VERSION || '?')}</p>`
    + '<button id="btnNeu" class="zeile"><span>✨</span><span><b>Neu in der App</b></span></button>'
    + '<button id="btnQuellen" class="zeile"><span>📚</span><span><b>Verwendete Quellen</b></span></button>'
    + '<button id="btnUeber" class="zeile"><span>ℹ️</span><span><b>Über diese App</b></span></button>';
  $('einst').hidden = false;
}

export function initEinstellungen(beiAenderung) {
  $('btnEinst').addEventListener('click', oeffne);
  $('btnEinstZu').addEventListener('click', () => { $('einst').hidden = true; });
  initNeu();
  $('btnQuellenFuss').addEventListener('click', () => { $('quellen').hidden = false; });
  $('btnQuellenZu').addEventListener('click', () => { $('quellen').hidden = true; });
  $('btnUeberZu').addEventListener('click', () => { $('ueber').hidden = true; });
  $('einstListe').addEventListener('click', e => {
    if (e.target.closest('#btnNeu')) { zeigeNeu(); return; }
    if (e.target.closest('#btnQuellen')) { $('quellen').hidden = false; return; }
    if (e.target.closest('#btnUeber')) { $('ueber').hidden = false; return; }
    const k = e.target.closest('button[data-art]');
    if (!k) return;
    setzeEinheit(k.dataset.art, k.dataset.wert);
    oeffne();
    beiAenderung();
  });
  $('einstListe').addEventListener('change', e => {
    const key = e.target.dataset.key;
    if (!key) return;
    setzeEinstellung(key, e.target.checked);
    beiAenderung(key);
  });
}
