// Schutz der Sticker, so gut es in einem Browser geht:
// - Speichern, Ziehen, Kopieren und Drucken der Bilder ist gesperrt
// - alles wird schwarz, sobald die App den Fokus verliert (App-Umschalter, Tab-Wechsel) oder eine Bildschirmfoto-Taste gedrückt wird
// - startet diese Seite eine Bildschirmaufnahme (getDisplayMedia, z. B. eine Browser-Erweiterung), wird sie abgelehnt
// Ehrlich: Das Bildschirmfoto mit den Tasten am Handy meldet der Browser keiner Webseite – das lässt sich nicht verhindern.
// Darum trägt jeder grosse Sticker die Mitgliedsnummer als Wasserzeichen; der Admin kann sie einem Konto zuordnen.
import { toast } from './ui.js?v=1798103515';

const html = document.documentElement, cover = document.createElement('div');
cover.className = 'shield-cover'; cover.textContent = 'Grizzlys'; cover.setAttribute('aria-hidden', 'true'); html.append(cover);
let t = 0, printing = false;
const secret = () => document.querySelector('.book, .stk, .modal img, .walkout, .fan, .p3d');
function shield(on, ms = 0) { clearTimeout(t); on = on && document.body.classList.contains('in-app'); /* Anmeldung und Update-Seite zeigen keine Sticker */ html.classList.toggle('shield', on); if (on && ms) t = setTimeout(() => { if (!printing && !document.hidden) html.classList.remove('shield'); }, ms); }
const say = () => toast('Bildschirmfotos der Sticker sind nicht erlaubt.', 2500);

document.addEventListener('contextmenu', (e) => { if (e.target.closest && e.target.closest('img, canvas, .stk, .slot, .book, .modal, .walkout, .fan, .pile')) e.preventDefault(); }, true);
document.addEventListener('dragstart', (e) => { if (e.target && (e.target.tagName === 'IMG' || e.target.tagName === 'CANVAS')) e.preventDefault(); }, true);
document.addEventListener('copy', (e) => { const sel = getSelection && getSelection(); if (!sel || !String(sel)) e.preventDefault(); }, true);

document.addEventListener('visibilitychange', () => shield(document.hidden));
addEventListener('pagehide', () => shield(true));
addEventListener('pageshow', () => shield(false));
addEventListener('blur', () => { if (secret() && document.activeElement?.tagName !== 'IFRAME') shield(true); });
addEventListener('focus', () => { if (!printing) shield(false); });
// Finger mit drei oder mehr Punkten: Wischgeste für Bildschirmfotos auf vielen Android-Geräten
addEventListener('touchstart', (e) => { if (e.touches.length >= 3 && secret()) { shield(true, 1800); say(); } }, { capture: true, passive: true });

const isShot = (e) => { const c = e.code || '', k = String(e.key || '').toLowerCase(); return k === 'printscreen' || (e.metaKey && e.shiftKey && (/^Digit[3-6]$/.test(c) || k === 's' || k === 'r')); };
addEventListener('keydown', (e) => {
  if (isShot(e)) { shield(true, 2500); say(); }
  else if ((e.metaKey || e.ctrlKey) && e.shiftKey && !e.repeat && secret()) shield(true, 700);          // Cmd+Shift gedrückt: schon vor der Zahl schwarz
  else if ((e.metaKey || e.ctrlKey) && ['p', 's'].includes(String(e.key).toLowerCase()) && document.body.classList.contains('in-app')) { e.preventDefault(); toast('Drucken und Speichern ist im Album ausgeschaltet.', 2500); }
}, true);
addEventListener('keyup', (e) => { if (e.key === 'PrintScreen') { shield(true, 2500); say(); try { navigator.clipboard && navigator.clipboard.writeText('').catch(() => {}); } catch { /* */ } } }, true);
addEventListener('beforeprint', () => { printing = true; shield(true); });
addEventListener('afterprint', () => { printing = false; shield(false); });
try { if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) navigator.mediaDevices.getDisplayMedia = () => { shield(true, 3000); say(); return Promise.reject(new DOMException('nicht erlaubt', 'NotAllowedError')); }; } catch { /* */ }

new MutationObserver((list) => {
  for (const m of list) for (const n of m.addedNodes) {
    if (n.nodeType !== 1) continue;
    if (n.tagName === 'IMG') n.draggable = false; else if (n.querySelectorAll) n.querySelectorAll('img').forEach((i) => { i.draggable = false; });
  }
}).observe(html, { childList: true, subtree: true });
export const PROTECTED = true;
