// "Neu in der App": erscheint einmal nach einem größeren Update, später über das Menü.
// STAND nur ändern, wenn der Text in index.html (#neu) neu geschrieben wird – bei kleinen Updates nicht.
// Aufbau des Textes: Gruppen mehrerer Versionen (<details>), neueste oben und aufgeklappt; ältere Gruppen bleiben stehen.
const STAND = '2026-12-20-2'; // beliebiger Text, Hauptsache neu (zweiter Text am selben Tag: -2)
const KEY = 'neuGesehen';

const $ = id => document.getElementById(id);
// Wird beim Laden geprüft, bevor die App selbst etwas speichert: Ist das Gerät schon bekannt?
const warSchonDa = localStorage.length > 0;

const gesehen = () => { try { localStorage.setItem(KEY, STAND); } catch { /* Speicher voll */ } };
export const zeigeNeu = () => { $('neu').hidden = false; };

export function initNeu() {
  // Einträge nur für eine der beiden Apps (Klassen nur-nimbus / nur-cirrus im Text in index.html)
  const nimbus = !!window.Capacitor;
  document.querySelectorAll(nimbus ? '#neu .nur-cirrus, #quellen .nur-cirrus' : '#neu .nur-nimbus, #quellen .nur-nimbus').forEach(p => p.remove());
  for (const id of ['btnNeuZu', 'btnNeuLos']) $(id).addEventListener('click', () => { $('neu').hidden = true; gesehen(); });
  if (localStorage.getItem(KEY) === STAND) return;
  if (warSchonDa) zeigeNeu();
  else gesehen(); // erster Start: alles ist neu, nichts anzeigen
}
