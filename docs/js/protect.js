// Schutz der Sticker (so gut es im Browser geht):
// - kein Speichern per Rechtsklick, Langdruck oder Ziehen von Bildern
// - Bilder werden unscharf, sobald die App verlassen wird (App-Umschalter-Vorschau) oder das Fenster den Fokus verliert
// - Druck-Taste / Mac-Bildschirmfoto-Tasten: kurz unscharf + Hinweis
// Ehrlich: Ein echter Bildschirmfoto-Knopf am Handy lässt sich von einer Webseite aus NICHT sperren.
// Darum steht auf jedem grossen Sticker der Name des Betrachters als Wasserzeichen.
import { toast } from './ui.js?v=1797680689';

const html = document.documentElement;
let t = 0;
function shield(on, ms = 0) {
  clearTimeout(t);
  html.classList.toggle('shield', on);
  if (on && ms) t = setTimeout(() => html.classList.remove('shield'), ms);
}

// Rechtsklick / Langdruck-Menü auf Bildern und im Album
document.addEventListener('contextmenu', (e) => {
  if (e.target.closest && e.target.closest('img, canvas, .stk, .slot, .book, .modal, .walkout, .fan, .pile')) e.preventDefault();
}, true);
// Bilder nicht herausziehen
document.addEventListener('dragstart', (e) => { if (e.target && (e.target.tagName === 'IMG' || e.target.tagName === 'CANVAS')) e.preventDefault(); }, true);
// Kopieren von Bildern verhindern
document.addEventListener('copy', (e) => { const sel = getSelection && getSelection(); if (!sel || !String(sel)) e.preventDefault(); }, true);

// App verlassen / Fenster ohne Fokus -> unscharf (die Vorschau im App-Umschalter zeigt dann keine Sticker)
document.addEventListener('visibilitychange', () => shield(document.hidden));
addEventListener('pagehide', () => shield(true));
addEventListener('pageshow', () => shield(false));
addEventListener('blur', () => { if (document.querySelector('.book, .modal, .walkout')) shield(true); });
addEventListener('focus', () => shield(false));

// Tasten für Bildschirmfotos am Computer
addEventListener('keydown', (e) => {
  const mac = e.metaKey && e.shiftKey && ['3', '4', '5', '6', 'Digit3', 'Digit4', 'Digit5', 'Digit6'].includes(e.key || e.code);
  const win = e.key === 'PrintScreen' || (e.metaKey && e.shiftKey && (e.key === 's' || e.key === 'S'));
  if (mac || win) { shield(true, 1500); toast('Bildschirmfotos der Sticker sind nicht erlaubt.', 2500); }
}, true);
addEventListener('keyup', (e) => { if (e.key === 'PrintScreen') { shield(true, 1500); try { navigator.clipboard && navigator.clipboard.writeText(''); } catch { /* */ } } }, true);
addEventListener('beforeprint', () => shield(true));
addEventListener('afterprint', () => shield(false));

// Bilder nie als «ziehbar» markieren
new MutationObserver((list) => {
  for (const m of list) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.tagName === 'IMG') n.draggable = false;
    else if (n.querySelectorAll) n.querySelectorAll('img').forEach((i) => { i.draggable = false; });
  }
}).observe(document.documentElement, { childList: true, subtree: true });
export const PROTECTED = true;
