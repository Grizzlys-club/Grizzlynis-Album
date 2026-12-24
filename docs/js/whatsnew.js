// Beim ersten Öffnen nach dem Update: grosser Bildschirm mit den Neuigkeiten.
import { h, sfx } from './ui.js?v=1798095535';
import { ico } from './icons.js?v=1798095535';
import { packStill } from './pack3d.js?v=1798095535';
const KEY = 'grz.seen.v2';
const NEWS = [['pack', '3D-Päckli', 'Mit dem Finger aufreissen, alles echt gerendert', 'packs'], ['sparkle', 'Hologramme', 'Sticker neigen sich und schimmern wie Folie', 'album'], ['bear', 'Boss-Bär', 'Der ganze Verein gegen einen Boss, mit vier Belohnungen', 'boss'], ['goal', 'Penaltyduell', 'Live gegen andere Mitglieder', 'shootout'], ['up', 'Aufwerten', 'Doppelte werden zu Silber und Diamant', 'stickers'], ['vitrine', 'Vitrine', 'Deine 6 besten Sticker hinter Glas', 'showcase'], ['coin', 'Coins verdienen', 'Jeden Tag drei Aufgaben und viele Wege zu Coins', 'earn'], ['scoreboard', 'Matchtag-Tipps', 'Tippe jeden Match und werde bester Tipper aller Zeiten', 'tips'], ['shop', 'Mega-Shop', 'Über 160 Sachen: Intros, Musik, Effekte und Designs', 'shop'], ['swap', 'Marktplatz', 'Doppelte verkaufen und Auktionen', 'market'], ['pad', '3D-Spiele', 'Penalty, Goalie, Slalom, Torwand – mit Coins', 'games'], ['book', 'Neues Album', 'Echt umblättern, 9 Events mit 117 Stickern, U18 und Herren neu', 'album']];
export function whatsNew(nav) {
  let seen = false; try { seen = localStorage.getItem(KEY) === '1'; } catch { /* */ } if (seen) return Promise.resolve();
  return new Promise((ok) => {
    const im = h('img.v2-pack', { alt: '' }), end = (to) => { try { localStorage.setItem(KEY, '1'); } catch { /* */ } ov.remove(); if (to) nav(to); ok(); };
    const ov = h('div.v2-box', { role: 'dialog', 'aria-label': 'Update 2.0 ist fertig, viel Spass' }, h('div.upd-stripes'), h('div.v2-in', {}, h('div.v2-hero', {}, h('div', {}, h('div.label', {}, 'GRIZZLYS STICKERALBUM'), h('div.display.v2-t', {}, 'Update'), h('div.display.v2-n', {}, '2.0'), h('div.display.v2-s', {}, 'ist fertig'), h('p.v2-fun', {}, 'Viel Spass!')), im), h('div.v2-list', {}, NEWS.map(([i, t, s, r]) => h('button', { onclick: () => end(r) }, ico(i), h('div', {}, h('b', {}, t), h('small', {}, s))))), h('button.btn.v2-go', { onclick: () => { sfx('win'); end(); } }, 'Probiere es aus')));
    document.body.append(ov); sfx('fanfare'); packStill('normal').then((u) => { if (u) im.src = u; else im.remove(); });
  });
}
