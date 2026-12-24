// Überraschungen vom Verein (Admin-Geschenke): erscheinen beim Öffnen der App als Geschenk-Box.
import { h, modal, sfx, buzz, sparks, toast, sleep } from './ui.js?v=1798144720';
import { rpc } from './sb.js?v=1798144720';
import { S, apply, errText } from './store.js?v=1798144720';
import { pushReward } from './rewardq.js?v=1798144720';
import { duck } from './music.js?v=1798144720';

const WHAT = {
  gold: (n) => (n > 1 ? `${n} Gold-Sticker` : 'einen Gold-Sticker'), holo: (n) => (n > 1 ? `${n} Holo-Teamfotos` : 'ein Holo-Teamfoto'),
  legend: (n) => (n > 1 ? `${n} Legenden` : 'eine Legende'), camp: (n) => (n > 1 ? `${n} Camp-Sticker` : 'einen Camp-Sticker'),
  stickers: () => 'Sticker', packs: (n) => `${n} Päckli`, special: (n) => (n > 1 ? `${n} Spezial-Päckli` : 'ein Spezial-Päckli'),
  coins: (n) => `${n} Grizzlys-Coins`, wheel: (n) => (n > 1 ? `${n} Glücksrad-Drehs` : 'einen Glücksrad-Dreh'), mega: (n) => (n > 1 ? `${n} Mega-Drehs` : 'einen Mega-Dreh'), item: () => 'ein Geschenk',
};

let busy = false;
export async function checkGifts(nav) {
  if (busy || !S.state || !(S.state.gifts > 0)) return;
  busy = true;
  try {
    const list = await rpc('my_gifts');
    for (const g of list) { if (!(await showGift(g, nav))) break; }
  } catch { /* später nochmals */ }
  busy = false;
}

function showGift(g, nav) {
  return new Promise((done) => {
    const unduck = duck();
    sfx('shine'); buzz([30, 30, 60]);
    modal((box, close) => {
      box.classList.add('gift-box');
      const present = h('div.gift-present', {}, h('div.gift-lid'), h('div.gift-body'), h('div.gift-ribbon'), h('div.gift-glow'));
      const text = h('div.gift-text', {},
        h('div.label', {}, g.friend ? 'EIN GESCHENK FÜR DICH' : 'ÜBERRASCHUNG VOM GRIZZLYS-TEAM'),
        h('div.display.gift-title', {}, g.message || 'Ein Geschenk für dich!'),
        h('div.muted', {}, 'Tippe auf das Geschenk, um es auszupacken.'));
      const finish = (go) => { unduck(); close(); done(go); };
      const later = h('button.btn.ghost.small', { onclick: () => finish(false) }, 'Später');
      let opened = false;
      async function open() {
        if (opened) return; opened = true;
        later.remove();
        let r;
        try { r = await rpc('open_gift', { p_id: g.id }); } catch (e) { toast(errText(e)); finish(false); return; }
        apply(r);
        present.classList.add('open');
        sfx('legend'); buzz([60, 40, 140]);
        const pr = present.getBoundingClientRect();
        sparks(pr.left + pr.width / 2, pr.top + pr.height / 3, { count: 160, power: 15, colors: ['#ffcc4d', '#ff6b00', '#fff', '#7df9ff'] });
        await sleep(700);
        const cards = r.cards || [];
        const qid = cards.length ? pushReward(cards, 'Geschenk', 'gift:' + g.id) : null;
        text.replaceChildren(
          h('div.label', {}, 'DU HAST BEKOMMEN'),
          h('div.display.gift-title', {}, g.kind === 'item' ? g.itemName || 'Ein Geschenk' : g.kind === 'stickers' ? `${cards.length} Sticker` : WHAT[g.kind](g.amount)),
          g.message ? h('div.gift-msg', {}, `«${g.message}»`) : null,
          h('div.gift-btns', {},
            qid ? h('button.btn.gold', { onclick: () => { finish(true); nav('packs', { rewardQ: qid }); } }, 'Jetzt aufreissen ⚡') : null,
            ['packs', 'special'].includes(g.kind) ? h('button.btn.gold', { onclick: () => { finish(true); nav('packs', { special: g.kind === 'special' }); } }, 'Zu den Päckli') : null,
            ['wheel', 'mega'].includes(g.kind) ? h('button.btn.gold', { onclick: () => { finish(true); nav('wheel'); } }, 'Zum Glücksrad') : null,
            g.kind === 'item' ? h('button.btn.gold', { onclick: async () => { try { apply(await rpc('shop_equip', { p_slot: g.item.split(':')[0], p_item: g.item })); toast(`${g.itemName} ist eingeschaltet.`); } catch (e) { toast(errText(e)); } finish(true); } }, 'Gleich einschalten') : null,
            g.kind === 'coins' ? h('button.btn.gold', { onclick: () => { finish(true); nav('shop'); } }, 'Zum Shop') : null,
            h('button.btn.ghost', { onclick: () => finish(!qid) }, qid ? 'Später' : 'Super!')));
      }
      present.addEventListener('click', open);
      box.append(present, text, h('div.gift-btns', {}, h('button.btn.gold', { onclick: open }, 'Auspacken 🎁'), later));
    }, { closable: false });
  });
}
