// Steuerung der Tages-Detailseite: öffnen/schließen, Reiter, Tageswechsel per Wischen, Tasten oder Tagesleiste.
import { renderTagDetail, tageLeiste, kopfText } from './tag.js';

const $ = id => document.getElementById(id);
const WISCH_MIN_PX = 60;

let holeDaten = () => null;
let index = 0;
let reiter = 'ueberblick';
let offen = false;

export function initTagSeite(datenQuelle) {
  holeDaten = datenQuelle;
  verdrahten();
}

export function oeffneTag(i) {
  index = i;
  if (!offen) {
    offen = true;
    $('tagSeite').hidden = false;
    // Eigener Verlaufseintrag: die Zurück-Taste/-Geste des Handys schließt dann nur die Detailseite.
    history.pushState({ tag: true }, '');
  }
  zeichne(0);
}

// Nach neu geladenen Daten die offene Detailseite auffrischen.
export function aktualisiereTag() {
  if (offen) zeichne(0, true);
}

function schliesse() {
  offen = false;
  $('tagSeite').hidden = true;
}

function zurueck() {
  if (history.state && history.state.tag) history.back();
  else schliesse();
}

function wechsle(schritt) {
  const d = holeDaten();
  if (!d) return;
  const neu = index + schritt;
  if (neu < 0 || neu >= d.daily.time.length) return;
  index = neu;
  zeichne(schritt);
}

function zeichne(richtung, ohneNachOben = false) {
  const d = holeDaten();
  if (!d) { schliesse(); return; }
  if (index >= d.daily.time.length) index = d.daily.time.length - 1;
  const kopf = kopfText(d, index);
  $('tagName').textContent = kopf.name;
  $('tagDatum').textContent = kopf.datum;
  $('tagLeiste').innerHTML = tageLeiste(d, index);
  $('tagInhalt').innerHTML = renderTagDetail(d, index, reiter);
  document.querySelectorAll('#tagReiter button').forEach(b => {
    const an = b.dataset.reiter === reiter;
    b.classList.toggle('an', an);
    b.setAttribute('aria-selected', an);
  });
  $('btnTagVor').disabled = index === 0;
  $('btnTagNach').disabled = index >= d.daily.time.length - 1;
  if (richtung !== 0) {
    const el = $('tagInhalt');
    el.classList.remove('von-rechts', 'von-links');
    void el.offsetWidth; // Animation neu starten
    el.classList.add(richtung > 0 ? 'von-rechts' : 'von-links');
    $('tagSeite').scrollTop = 0;
  } else if (!ohneNachOben) {
    $('tagSeite').scrollTop = 0;
  }
  const aktiv = $('tagLeiste').querySelector('.an');
  if (aktiv) aktiv.scrollIntoView({ inline: 'center', block: 'nearest' });
}

function verdrahten() {
  $('btnTagZu').addEventListener('click', zurueck);
  $('btnTagVor').addEventListener('click', () => wechsle(-1));
  $('btnTagNach').addEventListener('click', () => wechsle(1));
  $('tagReiter').addEventListener('click', e => {
    const b = e.target.closest('button[data-reiter]');
    if (b) { reiter = b.dataset.reiter; zeichne(0); }
  });
  $('tagLeiste').addEventListener('click', e => {
    const b = e.target.closest('button[data-tag]');
    if (b) {
      const neu = +b.dataset.tag;
      if (neu !== index) { const schritt = neu > index ? 1 : -1; index = neu; zeichne(schritt); }
    }
  });
  window.addEventListener('popstate', () => { if (offen) schliesse(); });
  document.addEventListener('keydown', e => {
    if (!offen) return;
    if (e.key === 'ArrowRight') wechsle(1);
    else if (e.key === 'ArrowLeft') wechsle(-1);
    else if (e.key === 'Escape') zurueck();
  });

  // Wischen: nach links = nächster Tag, nach rechts = voriger Tag.
  let start = null;
  const seite = $('tagSeite');
  seite.addEventListener('touchstart', e => {
    if (e.target.closest('#tagLeiste') || e.touches.length !== 1) { start = null; return; }
    const t = e.touches[0];
    start = { x: t.clientX, y: t.clientY, zeit: Date.now() };
  }, { passive: true });
  seite.addEventListener('touchend', e => {
    if (!start) return;
    const t = e.changedTouches[0];
    const dx = t.clientX - start.x, dy = t.clientY - start.y;
    const schnell = Date.now() - start.zeit < 900;
    start = null;
    if (schnell && Math.abs(dx) >= WISCH_MIN_PX && Math.abs(dx) > Math.abs(dy) * 1.5) wechsle(dx < 0 ? 1 : -1);
  }, { passive: true });
}
