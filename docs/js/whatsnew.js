// Beim ersten Öffnen nach dem Update: grosser Bildschirm mit den Neuigkeiten.
import { h, sfx } from './ui.js?v=1798722646';
import { ico } from './icons.js?v=1798722646';
import { version } from './update.js?v=1798722646';
import { packStill } from './pack3d.js?v=1798722646';
const FIX = [['shield', 'Fehler behoben', 'Vieles läuft jetzt so, wie es soll', null], ['bolt', 'Flüssiger', 'Spiele und Menüs ruckeln weniger', null], ['gift', 'Kleine Extras', 'Schau dich um, es gibt Neues', 'shop']];
// Neuigkeiten je Version. Fehlt eine Nummer, gilt FIX.
const NEWS = { '2.2': [['star', 'Übersichtlicher', 'Aufgeräumte Startseite, alle Spiele an einem Ort', null], ['gift', 'Event-Seiten', 'Bessere Chancen, und die Seite erscheint erst zum Event', 'eventcards'], ['target', 'Schiessen', 'Der Ball fliegt genau dorthin, wohin du wischst oder tippst', null], ['pack', 'Päckli im Shop', 'Kaufe 1 oder 3 Päckli mit deinen Coins', 'shop'], ...FIX.slice(0, 2)], '2.1': [['target', 'Penalty', 'Der Goalie hält nur dort, wo er hinspringt. Kein Pfosten mehr online', 'shootout'], ['trophy', 'Jubel', 'Wer trifft, jubelt. Der andere Goalie lässt den Kopf hängen', 'shootout'], ['bolt', 'Weniger Lags', 'Spiele laufen flüssiger und starten ohne Ruckeln', null], ['shop', 'Neu im Shop', '26 neue Sachen: Hüte, Trikots, Bälle, Jubel und Sprüche', 'shop'], ['shield', 'Fehler behoben', 'Online-Duelle zeigen immer den richtigen Schuss', null]] };
export function whatsNew(nav) {
  const v = version(), KEY = 'grz.seen.u' + v; if (v === '2.0') return Promise.resolve();
  let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch { /* */ } if (seen) return Promise.resolve();
  return new Promise((ok) => {
    const im = h('img.v2-pack', { alt: '' }), end = (to) => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } ov.remove(); if (to) nav(to); ok(); };
    const ov = h('div.v2-box', { role: 'dialog', 'aria-label': `Update ${v} ist fertig, viel Spass` }, h('div.upd-stripes'), h('div.v2-in', {}, h('div.v2-hero', {}, h('div', {}, h('div.label', {}, 'GRIZZLYS STICKERALBUM'), h('div.display.v2-t', {}, 'Update'), h('div.display.v2-n', {}, v), h('div.display.v2-s', {}, 'ist fertig'), h('p.v2-fun', {}, 'Viel Spass!')), im), h('div.v2-list' + ((NEWS[v] || FIX).length < 7 ? '.few' : ''), {}, (NEWS[v] || FIX).map(([i, t, s, r]) => h('button', { onclick: () => end(r) }, ico(i), h('div', {}, h('b', {}, t), h('small', {}, s))))), h('button.btn.v2-go', { onclick: () => { sfx('win'); end(); } }, 'Probiere es aus')));
    document.body.append(ov); sfx('fanfare'); packStill('normal').then((u) => { if (u) im.src = u; else im.remove(); });
  });
}
