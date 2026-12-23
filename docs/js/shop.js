// Grizzlys-Shop: über 60 Artikel für Grizzlys-Coins (Spielgeld, kein echtes Geld).
// Artikel, Preise, Tagesangebote und Besitz kommen vom Server und werden dort geprüft.
import { h, clear, toast, sfx, buzz, sparks, confirmBox, guard } from './ui.js?v=1798025017';
import { rpc } from './sb.js?v=1798025017';
import { S, apply, errText } from './store.js?v=1798025017';
import { header } from './components.js?v=1798025017';
import { ico } from './icons.js?v=1798025017';
import { packStill } from './pack3d.js?v=1798025017';
import { playPackFx, packFxStill, effectStill, effectAt, setTrial, trialId } from './looks.js?v=1798025017';
import { previewPack } from './audio.js?v=1798025017';
import { avatar } from './social.js?v=1798025017';

const CATS = [['alle', 'Alle'], ['theme', 'App-Designs'], ['homebg', 'Startseite'], ['cover', 'Album'], ['packfx', 'Aufreiss-Effekte'], ['wrap', 'Päckli-Folien'], ['frame2', 'Profilrahmen'], ['sound', 'Klänge'], ['effect', 'Fingereffekte'], ['item', 'Extras'], ['mein', 'Meine Sachen'], ['verlauf', 'Verlauf']];
const CAT_NAME = Object.fromEntries(CATS);
const REASON = { start: 'Startguthaben', shop: 'Shop', xp: 'Gesammelte Punkte', spiel: 'Mini-Spiel', verkauf: 'Verkauf am Markt', kauf: 'Kauf am Markt', gebot: 'Gebot (reserviert)', 'gebot-zurueck': 'Gebot zurück', admin: 'Vom Verein', geschenk: 'Geschenk', fusion: 'Fusion', 'eventkarten-umtausch': 'Alte Eventkarten umgetauscht', sonstiges: 'Gutschrift' };
const GAME = { goalie: 'Goalie', slalom: 'Slalom', puzzle: 'Sticker-Puzzle', torwand: 'Torwand' };

export const coinChip = (nav) => h('button.chip.coin-chip', { onclick: () => nav('shop'), 'aria-label': 'Grizzlys-Shop' }, ico('coin'), h('span.chip-t', {}, ' ' + ((S.state && S.state.coins) || 0)));

/** Vorschau: zeigt, was man wirklich bekommt. Antippen spielt Effekte und Klänge ab. */
function preview(it) {
  const [cat, n] = it.id.split(':'), pv = h('button.shop-pv', { 'aria-label': `Vorschau ${it.name}` });
  if (cat === 'theme') pv.append(h('div.pv-fill.pvt.pvt-' + n, {}, h('i.a'), h('i.m', {}, h('i', {}, h('b', {}, '62%')), h('i', {}, h('b', {}, '3'))), h('i.b')));
  else if (cat === 'homebg') pv.append(h('div.pv-fill.pvh-' + n));
  else if (cat === 'cover') pv.append(h('div.pv-fill.pvc-' + n, {}, h('div.minibook', {}, Array.from({ length: 12 }, () => h('i')))));
  else if (cat === 'packfx') { pv.append(packFxStill(n), h('span.shop-play', {}, 'Abspielen')); pv.onclick = () => { pv.querySelectorAll('.pv-cv').forEach((c) => c.remove()); playPackFx(n, pv); sfx('crackle'); }; }
  else if (cat === 'wrap') { const im = h('img', { alt: '' }); pv.append(h('div.pv-fill.pv-room', {}, im)); packStill('normal', 5, n).then((u) => { if (u) im.src = u; else im.replaceWith(ico('pack')); }); }
  else if (cat === 'frame2') { const a = avatar(S.state.avatar, 74); a.classList.add('pf2', 'pf2-' + n); pv.append(h('div.pv-fill.pv-room', {}, a)); }
  else if (cat === 'sound') { pv.append(h('div.pv-fill.pv-eq', {}, Array.from({ length: 15 }, (_, i) => h('i', { style: { '--k': 18 + ((i * 37 + n.length * 13) % 60) } }))), h('span.shop-play', {}, 'Anhören')); pv.onclick = () => { previewPack(n); pv.classList.add('playing'); setTimeout(() => pv.classList.remove('playing'), 1800); }; }
  else if (cat === 'effect') { pv.append(effectStill(n), h('span.shop-play', {}, 'Ausprobieren')); pv.onclick = (e) => { const r = pv.getBoundingClientRect(); effectAt(n, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); }; }
  else { const im = h('img', { alt: '' }); pv.append(h('div.pv-fill.pv-room', {}, n === 'rad' ? ico('wheel') : im)); if (n !== 'rad') packStill(n === 'spezial' ? 'special' : 'normal', 5, '').then((u) => { if (u) im.src = u; else im.replaceWith(ico('pack')); }); }
  if (it.price < it.full) pv.append(h('span.shop-tag', {}, 'HEUTE GÜNSTIGER'));
  if (it.until || it.stock !== null) pv.append(h('span.shop-tag.lim', {}, it.stock !== null ? `NOCH ${it.stock}` : 'BIS ' + new Date(it.until).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit' })));
  return pv;
}

const ORD = CATS.map((c) => c[0]);
const order = (d) => { d.items.sort((a, b) => ORD.indexOf(a.cat) - ORD.indexOf(b.cat)); return d; };
/** Ein Design 20 Sekunden lang in der echten App ausprobieren. */
let trialTimer = 0;
export function tryOut(it, nav) {
  const cat = it.id.split(':')[0]; setTrial(it.id); document.querySelectorAll('.trialbar').forEach((x) => x.remove()); clearInterval(trialTimer);
  let left = 20; const n = h('span', {}, `${it.name} · noch 20 s`); const end = () => { clearInterval(trialTimer); setTrial(null); bar.remove(); nav('shop', { cat }); };
  const bar = h('div.trialbar', {}, n, h('button.btn.small', { onclick: end }, 'Fertig')); document.body.append(bar);
  trialTimer = setInterval(() => { left--; n.textContent = `${it.name} · noch ${left} s`; if (left <= 0) end(); }, 1000);
  nav({ cover: 'album', wrap: 'packs', packfx: 'packs', frame2: 'leader' }[cat] || 'home', { quiet: true });
}

export function shopScreen(nav, opts = {}) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.shop-page.shop2', {}, h('div.muted', {}, 'Lade …')); let cat = opts.cat || 'alle', sort = 'empf', data = null, hist = null;
  const has = (id) => (S.state.owned || []).includes(id), on = (id) => (S.state.equip || {})[id.split(':')[0]] === id;
  function card(it) {
    const [c] = it.id.split(':'), multi = c === 'item', mine = has(it.id), act = on(it.id), rich = (S.state.coins || 0) >= it.price;
    const buyB = h('button.btn.small' + (rich ? '.gold' : '.ghost'), { disabled: !rich, onclick: guard(() => buy(it)) }, it.price < it.full ? h('s', {}, String(it.full)) : null, ico('coin'), ` ${it.price}`);
    const tryB = ['theme', 'homebg', 'cover'].includes(c) ? h('button.btn.ghost.small', { onclick: () => tryOut(it, nav) }, 'Testen') : null;
    return h('div.panel.shop-item' + (act ? '.on' : mine ? '.has' : ''), { 'data-item': it.id }, preview(it),
      h('div.shop-name', {}, h('div', {}, h('b', {}, it.name), h('div.small.muted', {}, CAT_NAME[c])), act ? h('span.chip.lime', {}, 'AKTIV') : mine && !multi ? h('span.chip', {}, 'DEINS') : null),
      h('div.shop-act', {}, mine && !multi ? h('button.btn.small' + (act ? '.ghost' : ''), { onclick: guard(() => equip(c, act ? '' : it.id)) }, act ? 'Ausschalten' : 'Einschalten') : [tryB, buyB]));
  }
  function list() {
    let L = data.items.filter((i) => cat === 'alle' || cat === 'mein' ? true : i.cat === cat); if (cat === 'mein') L = L.filter((i) => has(i.id));
    if (sort === 'auf') L.sort((a, b) => a.price - b.price); if (sort === 'ab') L.sort((a, b) => b.price - a.price); if (sort === 'leist') L = L.filter((i) => i.price <= (S.state.coins || 0) && !has(i.id)).sort((a, b) => b.price - a.price);
    return L.length ? h('div.shop-grid', {}, L.map(card)) : h('div.muted', { style: { padding: '20px' } }, cat === 'mein' ? 'Du hast noch nichts gekauft.' : 'Hier ist gerade nichts dabei.');
  }
  function render() {
    if (!data) return; const y = body.scrollTop, deals = data.items.filter((i) => data.deals.includes(i.id));
    clear(body).append(
      h('div.panel.shop-hero', {}, h('div.grow', {}, h('div.label', {}, 'GRIZZLYS-SHOP'), h('div.display', { style: { fontSize: '30px' } }, 'Mach die App zu deiner'), h('div.small.muted', {}, 'Grizzlys-Coins sind Spielgeld. Du bekommst sie für Punkte, Mini-Spiele und Verkäufe am Marktplatz.')),
        h('div.shop-act', { style: { flex: '0 0 auto' } }, h('button.btn.small', { onclick: () => nav('games') }, 'Coins verdienen'), h('button.btn.ghost.small', { onclick: () => nav('market') }, 'Marktplatz')),
        h('div.shop-coins', {}, ico('coin'), h('b', {}, String(S.state.coins || 0)), h('small', {}, 'COINS'))),
      data.on ? null : h('div.panel', { style: { padding: '14px' } }, 'Der Shop ist gerade geschlossen. Deine gekauften Sachen kannst du weiter benutzen.'),
      cat === 'alle' && deals.length ? h('div', {}, h('div.label', { style: { margin: '4px 2px 8px' } }, 'TAGESANGEBOTE · WECHSELN UM MITTERNACHT'), h('div.shop-deals', {}, deals.map(card))) : null,
      h('div.shop-top', {}, h('div.seg', {}, CATS.map(([k, l]) => h('button' + (k === cat ? '.on' : ''), { onclick: () => { cat = k; body.scrollTop = 0; if (k === 'verlauf') loadHist(); else render(); } }, l))),
        cat === 'verlauf' ? null : h('select.input', { 'aria-label': 'Sortieren', onchange: (e) => { sort = e.target.value; render(); } }, [['empf', 'Empfohlen'], ['auf', 'Preis: tief zuerst'], ['ab', 'Preis: hoch zuerst'], ['leist', 'Kann ich mir leisten']].map(([v, l]) => h('option', { value: v, selected: v === sort }, l)))),
      cat === 'verlauf' ? history() : list());
    body.scrollTop = y;
  }
  const nameOf = (id) => ((data.items.find((i) => i.id === id) || {}).name) || id;
  function history() {
    if (!hist) return h('div.muted', {}, 'Lade …'); if (!hist.length) return h('div.muted', { style: { padding: '20px' } }, 'Noch keine Bewegungen.');
    return h('div.hist', {}, hist.map((r) => h('div', {}, h('div', {}, h('b', {}, REASON[r.reason] || r.reason), h('div.small.muted', {}, [r.reason === 'shop' ? nameOf(r.ref) : r.reason === 'spiel' ? GAME[r.ref] || '' : '', new Date(r.at).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' })].filter(Boolean).join(' · '))), h('span.' + (r.delta > 0 ? 'plus' : 'minus'), {}, (r.delta > 0 ? '+' : '−') + Math.abs(r.delta)), h('span.small.muted', {}, `Stand ${r.balance}`))));
  }
  async function loadHist() { hist = null; render(); try { hist = await rpc('coin_history'); } catch (e) { toast(errText(e)); hist = []; } render(); }
  async function buy(it) {
    if (!(await confirmBox(`${it.name} kaufen?`, `Kostet ${it.price} Grizzlys-Coins. Danach hast du noch ${(S.state.coins || 0) - it.price}.`, `Für ${it.price} kaufen`))) return;
    try {
      apply(await rpc('shop_buy', { p_item: it.id })); sfx('win'); buzz([30, 30, 60]); sparks(innerWidth / 2, innerHeight / 3, { count: 90 });
      const c = it.id.split(':')[0]; if (c !== 'item') { apply(await rpc('shop_equip', { p_slot: c, p_item: it.id })); toast(`${it.name} gehört dir und ist eingeschaltet.`); } else toast(`${it.name} ist da!`);
    } catch (e) { toast(errText(e)); }
    data = order(await rpc('shop_list').catch(() => data)); render();
  }
  async function equip(slot, id) { try { apply(await rpc('shop_equip', { p_slot: slot, p_item: id })); sfx('pop'); render(); } catch (e) { toast(errText(e)); } }
  root.append(header('Shop'), body);
  rpc('shop_list').then((d) => { data = order(d); render(); }).catch((e) => clear(body).append(h('div.error', {}, errText(e))));
  return root;
}
void trialId;
