// Grizzly-Shop: mit Spielgeld (Grizzly-Coins, kein echtes Geld) App-Designs, Startseiten-Hintergründe,
// Album-Designs, Päckli-Effekte und Extras kaufen. Preise und Besitz prüft der Server.
import { h, clear, toast, sfx, buzz, sparks, confirmBox, guard } from './ui.js?v=1798016527';
import { rpc } from './sb.js?v=1798016527';
import { S, apply, errText } from './store.js?v=1798016527';
import { header } from './components.js?v=1798016527';
import { ico } from './icons.js?v=1798016527';

export const SHOP = {
  theme: { title: 'App-Design', sub: 'Farben der ganzen App', items: [
    ['theme:eis', 'Eis', 400, ['#4dd9ff', '#bff3ff', '#0b2233']], ['theme:wald', 'Wald', 400, ['#3ddc84', '#c7f254', '#0d2116']],
    ['theme:nacht', 'Mitternacht', 500, ['#8b7bff', '#c9b8ff', '#0c0a1f']], ['theme:neon', 'Neon', 700, ['#ff2bd6', '#29f0ff', '#120018']],
    ['theme:lava', 'Lava', 800, ['#ff2a00', '#ffb000', '#1f0500']], ['theme:gold', 'Gold-Edition', 900, ['#ffcc4d', '#fff1b8', '#1a1200']]] },
  homebg: { title: 'Startseite', sub: 'Hintergrund der Halle', items: [
    ['homebg:schnee', 'Schneefall', 300, ['#dff6ff', '#7fb8ff', '#0a1424']], ['homebg:sterne', 'Sternenhimmel', 450, ['#ffffff', '#8b7bff', '#05040f']],
    ['homebg:stadion', 'Flutlicht', 500, ['#fff6d6', '#ff6b00', '#0a0a0a']], ['homebg:feuer', 'Feuer', 600, ['#ff6b00', '#ffcc4d', '#1a0500']],
    ['homebg:aurora', 'Polarlicht', 750, ['#3ddc84', '#4dd9ff', '#02101a']]] },
  cover: { title: 'Album-Design', sub: 'Rahmen und Look deines Albums', items: [
    ['cover:retro', 'Retro', 450, ['#e8c58a', '#8a5a2b', '#2a1a0c']], ['cover:winter', 'Winter', 500, ['#e6f7ff', '#7fb8ff', '#16324a']],
    ['cover:carbon', 'Carbon', 600, ['#9aa0a6', '#3a3f45', '#0c0d0f']], ['cover:gold', 'Gold', 1000, ['#ffe28a', '#c98a12', '#3a2600']],
    ['cover:holo', 'Holo', 1200, ['#ff6ad5', '#94d0ff', '#8affc1']]] },
  packfx: { title: 'Päckli-Effekte', sub: 'So knallt es beim Aufreissen', items: [
    ['packfx:konfetti', 'Konfetti', 300, ['#ff5c9e', '#ffcc4d', '#4dd9ff']], ['packfx:blitz', 'Blitz', 350, ['#ffffff', '#4dd9ff', '#1a2b5a']],
    ['packfx:schnee', 'Schneesturm', 400, ['#ffffff', '#bff3ff', '#7fb8ff']], ['packfx:feuer', 'Feuer', 500, ['#ff2a00', '#ff9e2e', '#ffcc4d']],
    ['packfx:galaxie', 'Galaxie', 900, ['#8b7bff', '#ff2bd6', '#29f0ff']]] },
  item: { title: 'Extras', sub: 'Kann man mehrmals kaufen', items: [
    ['item:paeckli', '1 Päckli', 250, ['#ff6b00', '#ffcc4d', '#1a0a00']], ['item:rad', 'Glücksrad-Dreh', 400, ['#ffcc4d', '#ff6b00', '#2a1a00']],
    ['item:spezial', 'Spezial-Päckli', 1500, ['#ffcc4d', '#ff2bd6', '#1a0a20']]] },
};
export const SHOP_PACKFX = { konfetti: ['#ff5c9e', '#ffcc4d', '#4dd9ff', '#7dff5a', '#fff'], blitz: ['#ffffff', '#bff3ff', '#4dd9ff'], schnee: ['#ffffff', '#dff6ff', '#bff3ff'],
  feuer: ['#ff2a00', '#ff6b00', '#ff9e2e', '#ffcc4d'], galaxie: ['#8b7bff', '#ff2bd6', '#29f0ff', '#fff'] };

/** Gekaufte Designs auf die App anwenden (Attribute am <html>, CSS macht den Rest). */
export function applyLook() {
  const e = (S.state && S.state.equip) || {};
  const root = document.documentElement;
  for (const slot of ['theme', 'homebg', 'cover', 'packfx']) {
    const v = e[slot] ? String(e[slot]).split(':')[1] : '';
    if (v) root.dataset[slot] = v; else delete root.dataset[slot];
  }
}

export function coinChip(nav) {
  return h('button.chip.coin-chip', { onclick: () => nav('shop'), 'aria-label': 'Grizzly-Shop' }, '🪙', h('span.chip-t', {}, ' ' + ((S.state && S.state.coins) || 0)));
}

export function shopScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll.shop-page');
  let tab = 'theme';
  function render() {
    const coins = S.state.coins || 0, owned = new Set(S.state.owned || []), equip = S.state.equip || {};
    const sec = SHOP[tab];
    clear(body).append(
      h('div.panel.shop-hero', {},
        h('div.shop-hero-ic', {}, '🛍️'),
        h('div.grow', {}, h('div.label', {}, 'GRIZZLY-SHOP'), h('div.display', { style: { fontSize: '30px' } }, 'Mach die App zu deiner'),
          h('div.small.muted', {}, 'Bezahlt wird nur mit Grizzly-Coins (Spielgeld). Coins gibt es für XP, Spiele, Challenges und Fusionen.')),
        h('div.shop-coins', {}, ico('coin'), h('b', {}, String(coins)), h('small', {}, 'COINS'))),
      h('div.segmented.shop-tabs', {}, Object.entries(SHOP).map(([k, s]) => h('button' + (k === tab ? '.on' : ''), { onclick: () => { tab = k; render(); } }, s.title))),
      h('div.small.muted', { style: { margin: '6px 2px 10px' } }, sec.sub),
      h('div.shop-grid', {}, sec.items.map(([id, name, price, cols]) => {
        const slot = id.split(':')[0], has = owned.has(id), on = equip[slot] === id, multi = slot === 'item';
        const pv = h('div.shop-pv.pv-' + slot + '.pv-' + id.split(':')[1]);
        pv.style.setProperty('--a', cols[0]); pv.style.setProperty('--b', cols[1]); pv.style.setProperty('--c', cols[2]);
        if (multi) pv.append(ico(id === 'item:rad' ? 'wheel' : id === 'item:spezial' ? 'crown' : 'pack'));
        return h('div.panel.shop-item' + (on ? '.on' : has ? '.has' : ''), {},
          pv,
          h('div.shop-name', {}, h('b', {}, name), on ? h('span.chip.lime', {}, 'AKTIV') : has && !multi ? h('span.chip', {}, 'GEKAUFT') : null),
          !has || multi
            ? h('button.btn' + (coins >= price ? '.gold' : '.ghost') + '.small', { disabled: coins < price, onclick: guard(() => buy(id, name, price)) }, h('span', {}, ico('coin')), ` ${price}`)
            : on ? h('button.btn.ghost.small', { onclick: guard(() => equipIt(slot, '')) }, 'Ablegen')
              : h('button.btn.small', { onclick: guard(() => equipIt(slot, id)) }, 'Benutzen'));
      })));
  }
  async function buy(id, name, price) {
    if (!(await confirmBox(`${name} kaufen?`, `Kostet ${price} Grizzly-Coins (Spielgeld).`, 'Kaufen'))) return;
    try {
      apply(await rpc('shop_buy', { p_item: id }));
      sfx('win'); buzz([30, 30, 60]); sparks(innerWidth / 2, innerHeight / 3, { count: 90 });
      if (!id.startsWith('item:')) { apply(await rpc('shop_equip', { p_slot: id.split(':')[0], p_item: id })); applyLook(); toast(`${name} gekauft und aktiviert!`); }
      else toast(`${name} gekauft!`);
      render();
    } catch (e) { toast(errText(e)); }
  }
  async function equipIt(slot, id) {
    try { apply(await rpc('shop_equip', { p_slot: slot, p_item: id })); applyLook(); sfx('pop'); render(); } catch (e) { toast(errText(e)); }
  }
  root.append(header('Shop'), body);
  render();
  return root;
}
