// Update-Bildschirm: Während der Admin eine neue Version einbaut, sehen alle anderen diese Seite.
// Die eigentliche Sperre sitzt auf dem Server (private.is_approved), das hier ist nur die Anzeige.
import { h, clear } from './ui.js?v=1798144720';
import * as sb from './sb.js?v=1798144720';

let last = null, ver = '2.0';
/** Nummer der laufenden Version, der Server zählt sie bei jedem Update-Modus hoch. */
export const version = () => ver;
/** Fragt den Server, ob gerade ein Update läuft. Ohne Antwort gilt der letzte bekannte Stand. */
export async function maintenanceOn() {
  try { const s = await sb.appStatus(); last = !!s.maintenance; ver = String(s.version || ver); } catch { /* offline oder alte Datenbank */ }
  return !!last;
}

export function updateScreen(app, { onAdmin } = {}) {
  document.body.classList.remove('in-app');
  const root = h('div.screen.upd-screen', {},
    h('div.upd-stripes'), h('div.upd-glow'),
    h('div.upd-in', {},
      h('img.upd-logo', { src: 'icons/grizzlys-badge.png', alt: 'Grizzlys', width: 132, height: 132 }),
      h('div.label', {}, 'Neues Update wird gemacht'),
      h('div.display.upd-title', {}, 'Version ', h('b', {}, ver)),
      h('p.upd-text', {}, 'Wir beheben Fehler und Lags und fügen kleine Sachen hinzu. Dein Album, deine Sticker und deine Päckli sind sicher gespeichert.'),
      h('div.upd-bar', {}, h('i')),
      h('p.small.muted', {}, 'Schau bald wieder vorbei – die Seite öffnet sich von selbst, sobald es losgeht.'),
      onAdmin ? h('button.upd-admin', { onclick: onAdmin }, 'Admin-Anmeldung') : null));
  clear(app).append(root);
  const t = setInterval(async () => {
    if (!root.isConnected) { clearInterval(t); return; }
    if (!document.hidden && !(await maintenanceOn())) { clearInterval(t); location.reload(); }
  }, 30000);
}
