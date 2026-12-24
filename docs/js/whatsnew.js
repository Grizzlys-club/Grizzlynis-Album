// Beim ersten Öffnen nach dem Update: grosser Bildschirm mit den Neuigkeiten.
import { h, sfx } from './ui.js?v=1798103515';
import { ico } from './icons.js?v=1798103515';
import { packStill } from './pack3d.js?v=1798103515';
const KEY = 'grz.seen.v21';
const NEWS = [['team', 'Team gegen Team', 'Sammelt zusammen Punkte, das Siegerteam trägt die Krone', 'leader'], ['trophy', 'Wochenend-Turnier', 'Viertelfinal, Halbfinal, Final. Wer holt den Pokal?', 'tour'], ['scoreboard', 'Matchtag', 'Countdown bis zum Anpfiff und Coins für jeden Sieg', 'matchday'], ['crown', 'Titel', 'Nur für die Besten. Kaufen geht nicht', 'titles'], ['bear', 'Bär anziehen', 'Helm, Brille, Trikot, Umhang und deine Nummer', 'shop'], ['firework', 'Torjubel', 'Flammen, Laser, Nebelhorn oder ein tanzender Bär', 'shop'], ['flame', 'Serie', 'Geschenke nach 3, 7, 14 und 30 Tagen', 'home'], ['book', 'Volle Seiten', 'Jede fertige Teamseite bringt Coins', 'album'], ['gift', 'Schenken', 'Mach jemandem eine Freude aus dem Shop', 'shop'], ['image', 'Saison-Rückblick', 'Deine Zahlen als Bild zum Teilen', 'recap']];
export function whatsNew(nav) {
  let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch { /* */ } if (seen) return Promise.resolve();
  return new Promise((ok) => {
    const im = h('img.v2-pack', { alt: '' }), end = (to) => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } ov.remove(); if (to) nav(to); ok(); };
    const ov = h('div.v2-box', { role: 'dialog', 'aria-label': 'Update 2.1 ist fertig, viel Spass' }, h('div.upd-stripes'), h('div.v2-in', {}, h('div.v2-hero', {}, h('div', {}, h('div.label', {}, 'GRIZZLYS STICKERALBUM'), h('div.display.v2-t', {}, 'Update'), h('div.display.v2-n', {}, '2.1'), h('div.display.v2-s', {}, 'ist fertig'), h('p.v2-fun', {}, 'Viel Spass!')), im), h('div.v2-list', {}, NEWS.map(([i, t, s, r]) => h('button', { onclick: () => end(r) }, ico(i), h('div', {}, h('b', {}, t), h('small', {}, s))))), h('button.btn.v2-go', { onclick: () => { sfx('win'); end(); } }, 'Probiere es aus')));
    document.body.append(ov); sfx('fanfare'); packStill('normal').then((u) => { if (u) im.src = u; else im.remove(); });
  });
}
