// Grizzlys-Shop: über 160 Artikel für Grizzlys-Coins (Spielgeld, kein echtes Geld).
// Artikel, Preise, Tagesangebote und Besitz kommen vom Server und werden dort geprüft.
import { h, clear, toast, sfx, buzz, sparks, confirmBox, guard, fmtCountdown, msToZurichMidnight } from './ui.js?v=1798095535';
import { rpc } from './sb.js?v=1798095535';
import { S, apply, errText } from './store.js?v=1798095535';
import { header } from './components.js?v=1798095535';
import { EVENT_IDS } from './data.js?v=1798095535';
import { ico } from './icons.js?v=1798095535';
import { packStill } from './pack3d.js?v=1798095535';
import { playPackFx, packFxStill, effectStill, ballStill, effectAt, setTrial, trialId } from './looks.js?v=1798095535';
import { previewTrack, previewing } from './music.js?v=1798095535';
import { liveBg, photoUrl, PIN } from './homefx.js?v=1798095535';
import { playIntro } from './intro.js?v=1798095535';
import { canGL, lowPower } from './gl.js?v=1798095535';
import { previewPack } from './audio.js?v=1798095535';
import { avatar } from './social.js?v=1798095535';
import { rewardDialog } from './pass.js?v=1798095535';

const CATS = [['alle', 'Entdecken'], ['intro', 'Intros'], ['music', 'Musik'], ['theme', 'App-Designs'], ['homebg', 'Startseite'], ['cover', 'Album'], ['packfx', 'Aufreiss-Effekte'], ['wrap', 'Päckli-Folien'], ['frame2', 'Profilrahmen'], ['sound', 'Klänge'], ['effect', 'Fingereffekte'], ['arena', 'Arenen'], ['ball', 'Bälle'], ['item', 'Extras'], ['mein', 'Meine Sachen'], ['verlauf', 'Verlauf']];
const CAT_NAME = Object.fromEntries(CATS);
const REASON = { start: 'Startguthaben', shop: 'Shop', xp: 'Gesammelte Punkte', spiel: 'Mini-Spiel', verkauf: 'Verkauf am Markt', kauf: 'Kauf am Markt', gebot: 'Gebot (reserviert)', 'gebot-zurueck': 'Gebot zurück', admin: 'Vom Verein', geschenk: 'Geschenk', fusion: 'Fusion', duell: 'Penaltyduell', boss: 'Boss-Bär', tipp: 'Matchtag-Tipp', woche: 'Rückerstattung', aufgabe: 'Tagesaufgabe', schnellverkauf: 'Verkauf an den Verein', 'eventkarten-umtausch': 'Alte Eventkarten umgetauscht', sonstiges: 'Gutschrift' };
const GAME = { goalie: 'Goalie', slalom: 'Slalom', puzzle: 'Spieler-Puzzle', torwand: 'Torwand' };

export const coinChip = (nav) => h('button.chip.coin-chip', { onclick: () => nav('shop'), 'aria-label': 'Grizzlys-Shop' }, ico('coin'), h('span.chip-t', {}, ' ' + ((S.state && S.state.coins) || 0)));

const CAT_SUB = { theme: 'Farben der ganzen App', homebg: 'Hintergrund der Halle', cover: 'Tisch und Rahmen deines Albums', packfx: 'So knallt es beim Aufreissen', wrap: 'Deine Päckli in 3D-Folie', frame2: 'Sieht man in der Rangliste', sound: 'Andere Klänge beim Tippen', effect: 'Spur unter deinem Finger', arena: 'Deine Halle in allen 3D-Spielen', ball: 'Dein Ball in allen 3D-Spielen', intro: 'Läuft beim Start der App', music: 'Hintergrundmusik der ganzen App', item: 'Spezial-Päckli und Glücksrad' };
const LONG = { ball: 'Mit diesem Ball spielst du Penalty, Goalie, Slalom, Torwand, Penaltyduell und Boss-Bär. «In 3D» zeigt ihn dir.', arena: 'In dieser Halle spielst du alle 3D-Spiele. «In 3D» zeigt sie dir.', intro: 'Läuft statt des umblätternden Albums, wenn du die App öffnest. Tippe auf das Bild zum Ansehen.', music: 'Tippe auf das Bild zum Anhören. Ohne Kauf läuft gratis das Grizzlys-Theme.', effect: 'Erscheint, wo du hintippst. Tippe auf das Bild zum Ausprobieren.' };
const COVER = { intro: 'intro:kralle', music: 'music:neon', theme: 'theme:lava', homebg: 'homebg:aurora', cover: 'cover:gold', packfx: 'packfx:galaxie', wrap: 'wrap:diamant', frame2: 'frame2:feuer', sound: 'sound:stadion', effect: 'effect:spur', arena: 'arena:neon', ball: 'ball:gold', item: 'item:spezial' };
/** Vorschau: zeigt, was man wirklich bekommt. Antippen spielt Effekte und Klänge ab. */
function preview(it) {
  const [cat, n] = it.id.split(':'), pv = h('button.shop-pv', { 'aria-label': `Vorschau ${it.name}` });
  if (cat === 'theme') pv.append(h('div.pv-fill.pvt.pvt-' + n, {}, h('i.a'), h('i.m', {}, h('i', {}, h('b', {}, '62%')), h('i', {}, h('b', {}, '3'))), h('i.b')));
  else if (cat === 'homebg') { if (n.startsWith('live-')) { const f = h('div.pv-fill'); pv.append(f); later(pv, () => { liveBg(f, n, true); return h('i'); }); } else if (PIN[n]) { const im = h('img.pv-photo', { alt: '' }); pv.append(h('div.pv-fill.pv-room', {}, ico('camera'), im)); photoUrl(PIN[n]).then((u) => { if (u) im.src = u; else im.remove(); }); } else pv.append(h('div.pv-fill.pvh-' + n)); }
  else if (cat === 'intro') { pv.append(h('img.pv-photo', { alt: '', src: `icons/intro/${n}.webp`, loading: 'lazy' }), h('span.shop-play', {}, 'Ansehen')); pv.onclick = guard(() => playIntro(n)); }
  else if (cat === 'music') { const pl = h('span.shop-play'), dr = () => { const p = previewing() === n; pl.textContent = p ? 'Stopp' : 'Anhören'; pv.classList.toggle('playing', p); }; pv.append(h('div.pv-fill.pv-eq.pv-mu.mu-' + n, {}, Array.from({ length: 21 }, (_, i) => h('i', { style: { '--k': 16 + ((i * 31 + n.length * 17 + n.charCodeAt(0)) % 70), '--d': -(i * 0.13 % 1) + 's' } }))), pl); dr(); pv.addEventListener('mu', dr); pv.onclick = () => { previewTrack(previewing() === n ? '' : n); document.querySelectorAll('.shop-pv').forEach((x) => x.dispatchEvent(new Event('mu'))); }; }
  else if (cat === 'cover') pv.append(h('div.pv-fill.pvc-' + n, {}, h('div.minibook', {}, Array.from({ length: 12 }, () => h('i')))));
  else if (cat === 'packfx') { later(pv, () => packFxStill(n)); pv.append(h('span.shop-play', {}, 'Abspielen')); pv.onclick = () => { pv.querySelectorAll('.pv-cv').forEach((c) => c.remove()); playPackFx(n, pv); sfx('crackle'); }; }
  else if (cat === 'wrap') { const im = h('img', { alt: '' }); pv.append(h('div.pv-fill.pv-room', {}, im)); packStill('normal', 5, n).then((u) => { if (u) im.src = u; else im.replaceWith(ico('pack')); }); }
  else if (cat === 'frame2') { const a = avatar(S.state.avatar, 74); a.classList.add('pf2', 'pf2-' + n); pv.append(h('div.pv-fill.pv-room', {}, a)); }
  else if (cat === 'arena') pv.append(h('div.pv-fill.pva.pva-' + n, {}, h('i.w'), h('i.b'), h('i.f'), h('i.g')));
  else if (cat === 'ball') later(pv, () => ballStill(n));
  else if (cat === 'sound') { pv.append(h('div.pv-fill.pv-eq', {}, Array.from({ length: 15 }, (_, i) => h('i', { style: { '--k': 18 + ((i * 37 + n.length * 13) % 60) } }))), h('span.shop-play', {}, 'Anhören')); pv.onclick = () => { previewPack(n); pv.classList.add('playing'); setTimeout(() => pv.classList.remove('playing'), 1800); }; }
  else if (cat === 'effect') { later(pv, () => effectStill(n)); pv.append(h('span.shop-play', {}, 'Ausprobieren')); pv.onclick = (e) => { const r = pv.getBoundingClientRect(); effectAt(n, e.clientX || r.left + r.width / 2, e.clientY || r.top + r.height / 2); }; }
  else { const im = h('img', { alt: '' }); pv.append(h('div.pv-fill.pv-room', {}, n === 'rad' ? ico('wheel') : n === 'event' ? h('img.pv-ev', { alt: '', src: `events/${EVENT_IDS[(S.state.event || {}).id || 'weihnachten'][0]}.webp` }) : im)); if (n !== 'rad' && n !== 'event') packStill(n === 'spezial' ? 'special' : 'normal', 5, '').then((u) => { if (u) im.src = u; else im.replaceWith(ico('pack')); }); }
  if (it.price < it.full) pv.append(h('span.shop-tag', {}, 'HEUTE GÜNSTIGER'));
  if (it.until || it.stock !== null) pv.append(h('span.shop-tag.lim', {}, it.stock !== null ? `NOCH ${it.stock}` : 'BIS ' + new Date(it.until).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit' })));
  return pv;
}

const ORD = CATS.map((c) => c[0]);
const order = (d) => { d.items.sort((a, b) => ORD.indexOf(a.cat) - ORD.indexOf(b.cat)); return d; };
const later = (el, make) => { const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); requestAnimationFrame(() => el.prepend(make())); } }, { rootMargin: '200px' }); io.observe(el); };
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
    const tryB = ['theme', 'homebg', 'cover', 'effect'].includes(c) ? h('button.btn.ghost.small', { onclick: () => tryOut(it, nav) }, 'Testen') : ['arena', 'ball'].includes(c) ? h('button.btn.ghost.small', { onclick: guard(async () => { if (!canGL() || lowPower()) return toast('Dafür braucht es 3D.'); const m = await import('./games3d.js?v=1798095535'); await m.showroom(it.id, it.name); }) }, 'In 3D') : null;
    return h('div.panel.shop-item' + (act ? '.on' : mine ? '.has' : ''), { 'data-item': it.id }, preview(it),
      h('div.shop-name', {}, h('div', {}, h('b', {}, it.name), h('div.small.muted', {}, CAT_NAME[c])), act ? h('span.chip.lime', {}, 'AKTIV') : mine && !multi ? h('span.chip', {}, 'DEINS') : null),
      h('div.shop-act', {}, mine && !multi ? h('button.btn.small' + (act ? '.ghost' : ''), { onclick: guard(() => equip(c, act ? '' : it.id)) }, act ? 'Ausschalten' : 'Einschalten') : [tryB, buyB]));
  }
  function list() {
    let L = data.items.filter((i) => cat === 'alle' || cat === 'mein' ? true : i.cat === cat); if (cat === 'mein') L = L.filter((i) => has(i.id));
    if (sort === 'auf') L.sort((a, b) => a.price - b.price); if (sort === 'ab') L.sort((a, b) => b.price - a.price); if (sort === 'leist') L = L.filter((i) => i.price <= (S.state.coins || 0) && !has(i.id)).sort((a, b) => b.price - a.price);
    return L.length ? h('div.shop-grid', {}, L.map(card)) : h('div.muted', { style: { padding: '20px' } }, cat === 'mein' ? 'Du hast noch nichts gekauft.' : 'Hier ist gerade nichts dabei.');
  }
  const go = (k) => { cat = k; body.scrollTop = 0; if (k === 'verlauf') loadHist(); else render(); const on1 = body.querySelector('.shop-nav .on'); if (on1) on1.scrollIntoView({ inline: 'center', block: 'nearest' }); };
  /** Startseite des Shops: Angebot gross, Kategorien als Kacheln, etwas Passendes fürs Guthaben */
  function discover() {
    const deals = data.items.filter((i) => data.deals.includes(i.id)), top = deals[0], can = data.items.filter((i) => !has(i.id) && i.cat !== 'item' && i.price <= (S.state.coins || 0)).sort((a, b) => b.price - a.price).slice(0, 4), lim = data.items.filter((i) => (i.until || i.stock !== null) && !has(i.id));
    const tileCat = (k) => { const L = data.items.filter((i) => i.cat === k), mine = L.filter((i) => has(i.id)).length, ex = L.find((i) => i.id === COVER[k]) || L[0]; if (!ex) return null; const pv = preview({ ...ex, price: ex.full, until: null, stock: null }); pv.replaceWith(); const im = h('div.sc-pic', {}, k === 'packfx' ? packFxStill('galaxie') : k === 'effect' ? effectStill('spur') : k === 'ball' ? ballStill('gold') : null, ...pv.childNodes); im.querySelectorAll('.shop-play').forEach((x) => x.remove()); return h('button.sc-tile', { onclick: () => go(k) }, im, h('div.sc-txt', {}, h('b', {}, CAT_NAME[k]), h('small', {}, CAT_SUB[k])), h('span.sc-n', {}, k === 'item' ? '' : `${mine}/${L.length}`)); };
    return h('div.shop-disc', {},
      deals.length ? h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Heute günstiger'), h('span', {}, 'wechselt in ', h('b.sd-t', {}, fmtCountdown(msToZurichMidnight())))), h('div.sd-deals', {}, deals.map((d) => { const c = card(d); if (d === top) c.classList.add('big'); return c; }))) : null,
      h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Kategorien')), h('div.sc-grid', {}, ['intro', 'music', 'theme', 'homebg', 'packfx', 'effect', 'wrap', 'arena', 'ball', 'cover', 'frame2', 'sound', 'item'].map(tileCat))),
      lim.length ? h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Limitiert'), h('span', {}, 'Wenn weg, dann weg')), h('div.shop-grid', {}, lim.map(card))) : null,
      can.length ? h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Das kannst du dir leisten')), h('div.shop-grid', {}, can.map(card))) : null);
  }
  function render() {
    if (!data) return; const y = body.scrollTop, nx = (body.querySelector('.shop-nav') || {}).scrollLeft || 0;
    clear(body).append(
      h('div.shop-bar', {}, h('div.shop-nav', {}, CATS.map(([k, l]) => h('button' + (k === cat ? '.on' : ''), { onclick: () => go(k) }, l))), h('div.shop-purse', {}, ico('coin'), h('b', {}, String(S.state.coins || 0)), h('button', { onclick: () => nav('earn') }, 'Verdienen'))),
      data.on ? null : h('div.panel', { style: { padding: '14px' } }, 'Der Shop ist gerade geschlossen. Deine gekauften Sachen kannst du weiter benutzen.'),
      cat === 'alle' ? discover() : cat === 'verlauf' ? history() : h('div', {}, h('div.sd-h', {}, h('div', {}, h('div.display', {}, CAT_NAME[cat]), h('small.muted', {}, LONG[cat] || CAT_SUB[cat] || 'Alles, was du schon gekauft hast')), h('select.input', { 'aria-label': 'Sortieren', onchange: (e) => { sort = e.target.value; render(); } }, [['empf', 'Empfohlen'], ['auf', 'Preis: tief zuerst'], ['ab', 'Preis: hoch zuerst'], ['leist', 'Kann ich mir leisten']].map(([v, l]) => h('option', { value: v, selected: v === sort }, l)))), list()));
    body.scrollTop = y; const nv = body.querySelector('.shop-nav'); if (nv) nv.scrollLeft = nx;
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
      const got = await rpc('shop_buy', { p_item: it.id }); apply(got); sfx('win'); buzz([30, 30, 60]); sparks(innerWidth / 2, innerHeight / 3, { count: 90 });
      const c = it.id.split(':')[0]; if (c !== 'item') { apply(await rpc('shop_equip', { p_slot: c, p_item: it.id })); toast(`${it.name} gehört dir und ist eingeschaltet.`); } else if (got.rewards) rewardDialog(got, nav, 'shop'); else toast(`${it.name} ist da!`);
    } catch (e) { toast(errText(e)); }
    data = order(await rpc('shop_list').catch(() => data)); render();
  }
  async function equip(slot, id) { try { apply(await rpc('shop_equip', { p_slot: slot, p_item: id })); sfx('pop'); render(); } catch (e) { toast(errText(e)); } }
  root.append(header('Shop'), body);
  const tick = setInterval(() => { const t = body.querySelector('.sd-t'); if (t) t.textContent = fmtCountdown(msToZurichMidnight()); }, 1000); root.cleanup = () => { clearInterval(tick); previewTrack(''); };
  rpc('shop_list').then((d) => { data = order(d); render(); }).catch((e) => clear(body).append(h('div.error', {}, errText(e))));
  return root;
}
void trialId;
