// Marktplatz: Doppelte für Grizzlys-Coins verkaufen, kaufen und ersteigern.
// Reservieren, Bezahlen und Übergeben passiert nur auf dem Server – jeder Sticker wechselt genau einmal den Besitzer.
import { h, clear, toast, sfx, buzz, confirmBox, guard, modal, sparks } from './ui.js?v=1798053086';
import { rpc } from './sb.js?v=1798053086';
import { S, apply, meta, count, errText } from './store.js?v=1798053086';
import { stickerThumb, header, firstTip } from './components.js?v=1798053086';
import { holoCard } from './holo.js?v=1798053086';
import { quickPrice, quickList } from './earn.js?v=1798053086';
import { fxOf, SECTIONS, SPREADS, isAlbum, isGoldV, GOLDV, dispNo, eventNo, ONE_OF_ONE } from './data.js?v=1798053086';
import { ico } from './icons.js?v=1798053086';

export const label = (id) => isGoldV(id) ? `Gold ${dispNo(id - GOLDV)}` : eventNo(id) ? eventNo(id) : isAlbum(id) ? `Nr. ${dispNo(id)}` : 'Spezial';
const nm = (id) => meta(id).caption || (isGoldV(id) ? meta(id - GOLDV).caption : '') || 'Sticker';
const RAR = [['', 'Alle Arten'], ['normal', 'Normale'], ['gold', 'Gold'], ['holo', 'Holo'], ['legend', 'Legenden'], ['camp', 'Trainingscamp'], ['event', 'Event-Sticker']];
const rar = (id) => { const k = meta(id).kind; return k === 'goldv' || k === 'gold' ? 'gold' : ['holo', 'legend', 'camp', 'event'].includes(k) ? k : 'normal'; };
const PAGE = new Map(); for (const sp of SPREADS) for (const s of sp.slots || []) if (sp.section >= 0 && !PAGE.has(s[0])) PAGE.set(s[0], sp.section);
const teamOf = (id) => PAGE.get(isGoldV(id) ? id - GOLDV : id);
const left = (iso) => { const s = Math.max(0, (new Date(iso) - Date.now()) / 1000); return s <= 0 ? 'läuft ab' : s < 90 ? `${Math.ceil(s)} s` : s < 5400 ? `${Math.round(s / 60)} Min.` : s < 172800 ? `${Math.round(s / 3600)} Std.` : `${Math.round(s / 86400)} Tage`; };
const big = (id, hh) => Math.min(meta(id).landscape ? 190 : hh, innerHeight * 0.62);
const HOLO = (el, id) => { holoCard(el, fxOf(id)); return el; };
const C = (n) => [ico('coin'), ` ${n}`];

export function marketScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.market', {}, h('div.muted', {}, 'Lade …'));
  const purse = h('span.purse'); let d = null, tab = 'kaufen', f = { q: '', rar: '', team: '', miss: false, mode: '', sort: 'ende' }, busy = false;
  const take = (r) => { d = r; if (r.state) apply(r.state); };
  async function load() { try { take(await rpc('market_state')); render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  const act = async (fn, args, ok, snd = 'pop') => { if (busy) return false; busy = true; try { take(await rpc(fn, args)); sfx(snd); if (ok) toast(ok); render(); return true; } catch (e) { toast(errText(e)); load(); return false; } finally { busy = false; } };

  function card(l) {
    const own = count(l.sticker) > 0, auk = l.mode === 'auktion', now = l.bid || l.price, soon = new Date(l.ends) - Date.now() < 36e5;
    return h('div.panel.mk-card' + (l.leading ? '.lead' : ''), { 'data-id': l.id },
      h('button.mk-pic', { onclick: () => detail(l), 'aria-label': `${label(l.sticker)} ansehen` }, stickerThumb(l.sticker, { forceShow: true, height: meta(l.sticker).landscape ? 74 : 138, number: false }), own ? null : h('span.mk-new', {}, 'FEHLT DIR')),
      h('div.mk-inf', {}, h('b.ellip', {}, nm(l.sticker)), h('div.small.muted', {}, `${label(l.sticker)} · ${l.mine ? 'dein Angebot' : l.seller || 'Mitglied'}`),
        h('div.mk-price', {}, C(now), h('small', {}, auk ? (l.bids ? `${l.bids} ${l.bids === 1 ? 'Gebot' : 'Gebote'}` : 'Startpreis') : 'Festpreis')),
        h('div.small' + (soon ? '.mk-soon' : '.muted'), {}, `noch ${left(l.ends)}`)),
      h('div.mk-act', {}, h('button.mk-star' + (l.watch ? '.on' : ''), { 'aria-label': 'Beobachten', onclick: guard(async () => { try { l.watch = await rpc('market_watch_toggle', { p_id: l.id }); sfx('tick'); render(); } catch (e) { toast(errText(e)); } }) }, ico('star')),
        l.mine ? h('button.btn.ghost.small', { disabled: l.bids > 0, onclick: guard(() => cancel(l)) }, l.bids ? 'Hat Gebot' : 'Zurückziehen')
          : auk ? h('button.btn.small', { disabled: l.leading, onclick: () => bid(l) }, l.leading ? 'Du führst' : 'Bieten')
            : h('button.btn.gold.small', { disabled: (S.state.coins || 0) < l.price, onclick: guard(() => buy(l)) }, 'Kaufen')));
  }
  const cancel = async (l) => { if (await confirmBox('Angebot zurückziehen?', `${nm(l.sticker)} kommt zurück in deine Sammlung.`, 'Zurückziehen')) await act('market_cancel', { p_id: l.id }, 'Zurückgezogen'); };
  const buy = async (l) => { if (await confirmBox(`${nm(l.sticker)} kaufen?`, `Du bezahlst ${l.price} Coins und hast danach noch ${(S.state.coins || 0) - l.price}.`, `Für ${l.price} kaufen`)) if (await act('market_buy', { p_id: l.id }, 'Gekauft! Der Sticker ist in deiner Sammlung.', 'win')) buzz([30, 30, 60]); };
  function bid(l) {
    const min = l.bid ? l.bid + Math.max(1, Math.ceil(l.bid * 0.05)) : l.price;
    modal((box, close) => {
      const inp = h('input.input', { type: 'number', min, value: min, inputmode: 'numeric' });
      box.append(h('h2.display.title', {}, 'Mitbieten'), h('p', {}, `${nm(l.sticker)} (${label(l.sticker)})`), h('p.muted.small', {}, `Mindestens ${min} Coins. Dein Gebot wird sofort reserviert. Wirst du überboten, bekommst du alles zurück.`),
        h('label.field', {}, h('span', {}, `Dein Gebot (du hast ${S.state.coins || 0})`), inp), h('div.shop-act', {}, [min, Math.ceil(min * 1.25), Math.ceil(min * 1.6)].map((v) => h('button.btn.ghost.small', { onclick: () => { inp.value = v; } }, String(v)))),
        h('div.mk-foot', {}, h('button.btn.ghost', { onclick: close }, 'Abbrechen'), h('button.btn', { onclick: guard(async () => { const n = Math.floor(Number(inp.value)); if (!(n >= min)) return toast(`Mindestens ${min} Coins`); if (await act('market_bid', { p_id: l.id, p_amount: n }, 'Du führst!')) close(); }) }, 'Gebot abgeben')));
    });
  }
  async function detail(l) {
    let p = []; try { p = await rpc('market_prices', { p_sticker: l.sticker }); } catch { /* */ }
    modal((box, close) => { box.classList.add('mk-detail'); box.append(h('div', {}, stickerThumb(l.sticker, { forceShow: true, height: big(l.sticker, 300) })), h('div', {}, h('div.label', {}, label(l.sticker)), h('h2.display.title', {}, nm(l.sticker)),
      h('p', {}, count(l.sticker) ? `Du hast ihn ${count(l.sticker)}×.` : 'Den hast du noch nicht.'), h('div.label', {}, 'PREISVERLAUF'), chart(p), h('div.mk-foot', {}, h('button.btn.ghost', { onclick: close }, 'Schliessen')))); });
  }
  function filters(list) {
    const q = f.q.trim().toLowerCase(), num = q.replace(/^(nr\.?|gold|#)\s*/, '');
    return list.filter((l) => (!q || nm(l.sticker).toLowerCase().includes(q) || (/^\d+$/.test(num) && dispNo(isGoldV(l.sticker) ? l.sticker - GOLDV : l.sticker) === +num && (!q.startsWith('gold') || isGoldV(l.sticker))) || eventNo(l.sticker).toLowerCase() === q)
      && (!f.rar || rar(l.sticker) === f.rar) && (f.team === '' || teamOf(l.sticker) === +f.team) && (!f.miss || count(l.sticker) === 0) && (!f.mode || l.mode === f.mode))
      .sort((a, b) => f.sort === 'auf' ? (a.bid || a.price) - (b.bid || b.price) : f.sort === 'ab' ? (b.bid || b.price) - (a.bid || a.price) : f.sort === 'neu' ? new Date(b.at) - new Date(a.at) : new Date(a.ends) - new Date(b.ends));
  }
  const grid = h('div.mk-grid');
  function drawGrid(src, empty) { const L = filters(src); clear(grid).append(...(L.length ? L.map(card) : [h('div.muted', { style: { padding: '24px 4px' } }, empty)])); }
  function filterBar(src, empty) {
    const sel = (k, opts) => h('select.input', { 'aria-label': opts[0][1], onchange: (e) => { f[k] = e.target.value; drawGrid(src, empty); } }, opts.map(([v, l]) => h('option', { value: v, selected: String(f[k]) === String(v) }, l)));
    return h('div.mk-filter', {}, h('input.input', { placeholder: 'Nummer oder Name', value: f.q, oninput: (e) => { f.q = e.target.value; drawGrid(src, empty); } }), sel('team', [['', 'Alle Teams'], ...SECTIONS.map((s, i) => [i, s.title]).filter(([i]) => [...PAGE.values()].includes(i))]), sel('rar', RAR), sel('mode', [['', 'Alles'], ['fix', 'Festpreis'], ['auktion', 'Auktionen']]), sel('sort', [['ende', 'Läuft bald ab'], ['neu', 'Neuste'], ['auf', 'Preis: tief zuerst'], ['ab', 'Preis: hoch zuerst']]),
      h('label.mk-check', {}, h('input', { type: 'checkbox', checked: f.miss, onchange: (e) => { f.miss = e.target.checked; drawGrid(src, empty); } }), 'Nur was mir fehlt'));
  }
  // ---------------------------------------------------------------- Verkaufen
  function sellView() {
    const dbl = [...S.counts].filter(([id, v]) => v.c > 1 && id !== ONE_OF_ONE && meta(id).kind !== 'retired').map(([id]) => id).sort((a, b) => quickPrice(b) - quickPrice(a) || a - b), mine = d.open.filter((l) => l.mine), tot = quickList().reduce((a, [id, n]) => a + quickPrice(id) * n, 0);
    return h('div.mk-sell', {}, dbl.length ? h('button.mk-quick', { onclick: () => nav('quick') }, ico('recycle'), h('div.grow', {}, h('b', {}, 'Viele auf einmal verkaufen'), h('small', {}, `Der Verein nimmt sie sofort. Alle zusammen: ${tot} Coins`)), h('span', { 'aria-hidden': 'true' }, '›')) : null,
      mine.length ? [h('div.sd-h', {}, h('div.display', {}, 'Deine Angebote'), h('span', {}, `${mine.length} von ${d.limit}`)), h('div.mk-grid', {}, mine.map(card))] : null,
      h('div.sd-h', {}, h('div.display', {}, 'Was willst du verkaufen?'), h('span', {}, `${dbl.length} Doppelte`)), dbl.length ? h('div.mk-dbl', {}, dbl.map((id) => h('button', { onclick: () => sell(id, dbl), 'aria-label': `${nm(id)} verkaufen` }, stickerThumb(id, { forceShow: true, height: 128, lazy: true }), h('small', {}, `${count(id) - 1}× übrig`)))) : h('div.panel.pl-info', {}, 'Du hast gerade keine Doppelten. Einen Sticker behältst du immer selbst.'));
  }
  /** Verkaufstheke: Sticker im Rampenlicht, drei Wege, Preis mit Vorschlägen, dann knallt das Preisschild drauf */
  async function sell(id, all = [id]) {
    let prices = []; try { prices = await rpc('market_prices', { p_sticker: id }); } catch { /* */ }
    const clampP = (n) => Math.max(d.min, Math.min(d.max, Math.round(n))), avg = prices.length ? prices.slice(-8).reduce((a, x) => a + x.price, 0) / Math.min(8, prices.length) : null, fair = clampP(avg || { gold: 300, holo: 250, legend: 500, event: 150, camp: 120 }[rar(id)] || 40), qp = quickPrice(id), full = d.open.filter((l) => l.mine).length >= d.limit || !d.on, can = qp > 0 && (S.state.quickLeft ?? 1) > 0;
    let mode = full ? 'sofort' : 'fix', hours = 24, price = fair, done = false;
    const ov = h('div.ms', { role: 'dialog', 'aria-label': `${nm(id)} verkaufen` }), close = () => { ov.remove(); document.removeEventListener('keydown', esc); }, esc = (e) => { if (e.key === 'Escape') close(); }; document.addEventListener('keydown', esc);
    const thumb = HOLO(stickerThumb(id, { forceShow: true, height: big(id, 330) }), id), tag = h('div.ms-tag', {}, h('b'), h('small', {}, 'COINS')), stage = h('div.ms-stage', {}, h('div.ms-light'), h('div.ms-card' + (meta(id).landscape ? '.land' : ''), {}, thumb, tag), h('div.ms-name', {}, h('b', {}, nm(id)), h('span', {}, `${label(id)} · ${count(id) - 1}× übrig`)));
    const modes = h('div.ms-modes'), opt = h('div.ms-opt'), get = h('b.display'), hint = h('small'), ok = h('button.btn.gold.ms-ok', { onclick: guard(() => go()) });
    const step = (n) => (n < 50 ? 5 : n < 200 ? 10 : n < 1000 ? 25 : 100), inp = h('input.input', { type: 'number', inputmode: 'numeric', min: d.min, max: d.max, 'aria-label': 'Preis', oninput: () => { price = Math.floor(+inp.value || 0); live(); } });
    const setP = (n) => { price = clampP(n); inp.value = price; sfx('tick', 0.4); live(); };
    function live() {
      const v = mode === 'sofort' ? qp : Math.max(0, price - Math.ceil(price * d.fee / 100)); get.textContent = `${mode === 'auktion' ? 'ab ' : ''}${v}`; tag.firstChild.textContent = String(mode === 'sofort' ? qp : price); tag.classList.remove('bump'); void tag.offsetWidth; tag.classList.add('bump');
      hint.textContent = mode === 'sofort' ? 'Sofort, ohne Warten' : `Nach ${d.fee} % Gebühr`; ok.textContent = mode === 'sofort' ? 'Jetzt verkaufen' : mode === 'fix' ? 'Ins Schaufenster' : 'Auktion starten'; ok.disabled = mode === 'sofort' ? !can : full || !(price >= d.min && price <= d.max);
      opt.querySelectorAll('.ms-sug button').forEach((b) => b.classList.toggle('on', +b.dataset.p === price));
    }
    function draw() {
      const M = [['sofort', 'bolt', 'Sofort', `${qp} Coins vom Verein`, can], ['fix', 'coin', 'Festpreis', 'Du bestimmst den Preis', !full], ['auktion', 'flame', 'Auktion', 'Wer bietet am meisten?', !full]];
      clear(modes).append(...M.map(([k, i, t, s, on]) => h('button' + (k === mode ? '.on' : ''), { disabled: !on, 'aria-pressed': String(k === mode), onclick: () => { mode = k; sfx('pop', 0.5); draw(); } }, ico(i), h('b', {}, t), h('small', {}, on ? s : k === 'sofort' ? 'Heute nicht mehr' : !d.on ? 'Markt geschlossen' : 'Alle Plätze belegt'))));
      if (mode === 'sofort') clear(opt).append(h('p.ms-note', {}, 'Der Verein nimmt deinen Doppelten zurück und bezahlt sofort. Auf dem Markt bekommst du oft mehr, musst aber warten.'));
      else {
        inp.value = price; const sug = [['Schnell weg', clampP(fair * 0.7)], ['Fair', fair], ['Mutig', clampP(fair * 1.5)]];
        clear(opt).append(h('div.ms-price', {}, h('button', { 'aria-label': 'Weniger', onclick: () => setP(price - step(price - 1)) }, '−'), h('label', {}, h('small', {}, mode === 'fix' ? 'Preis' : 'Startpreis'), inp), h('button', { 'aria-label': 'Mehr', onclick: () => setP(price + step(price)) }, '+')),
          h('div.ms-sug', {}, sug.map(([t, p]) => h('button', { 'data-p': p, onclick: () => setP(p) }, h('b', {}, String(p)), h('small', {}, t)))), h('div.seg.ms-dur', {}, [[6, '6 Std.'], [24, '1 Tag'], [72, '3 Tage']].map(([k, l]) => h('button' + (k === hours ? '.on' : ''), { onclick: () => { hours = k; draw(); } }, l))), prices.length ? chart(prices) : h('small.muted', {}, 'Noch nie verkauft. Du bestimmst den ersten Preis.'));
      }
      live();
    }
    async function go() {
      if (done || busy) return; busy = done = true; let r; const sofort = mode === 'sofort';
      try { r = sofort ? await rpc('quick_sell', { p_ids: [id] }) : await rpc('market_sell', { p_sticker: id, p_mode: mode, p_price: price, p_hours: hours }); } catch (e) { busy = done = false; toast(errText(e)); return; }
      if (sofort) apply(r); else take(r); busy = false; ov.classList.add('sold'); sfx('pfosten', 0.7); buzz([40, 30, 80]); await new Promise((q) => setTimeout(q, 420));
      sfx(sofort ? 'muenze' : 'win'); const b = stage.getBoundingClientRect(); sparks(b.left + b.width / 2, b.top + b.height / 2, { count: sofort ? 90 : 60 }); const rest = all.filter((x) => count(x) > 1), nx = rest[(rest.indexOf(id) + 1) % Math.max(1, rest.length)] || rest[0];
      ov.querySelector('.ms-panel').replaceChildren(h('div.ms-end', {}, h('div.display', {}, sofort ? 'Verkauft' : mode === 'fix' ? 'Im Schaufenster' : 'Auktion läuft'), h('div.ms-get', {}, sofort ? [ico('coin'), h('b.display', {}, `+${qp}`)] : h('span', {}, mode === 'fix' ? `Sobald jemand kauft, bekommst du ${Math.max(0, price - Math.ceil(price * d.fee / 100))} Coins.` : 'Wir melden dir, wenn sie vorbei ist.')), nx !== undefined && nx !== id ? h('button.btn.gold', { onclick: () => { close(); sell(nx, all); } }, 'Nächsten verkaufen') : null, h('button.btn.ghost', { onclick: close }, 'Fertig'))); render();
    }
    ov.append(h('button.ms-x', { 'aria-label': 'Schliessen', onclick: close }, ico('cross')), stage, h('div.ms-panel', {}, h('div.ms-scroll', {}, modes, opt), h('div.ms-foot', {}, h('div.ms-get', {}, h('span', {}, 'Du bekommst'), h('div', {}, ico('coin'), get), hint), ok))); draw(); document.body.append(ov); sfx('shine', 0.4);
  }
  function histView() {
    const st = (l) => l.status === 'verkauft' ? (l.bought ? 'Gekauft' : 'Verkauft') : l.status === 'zurueck' ? 'Zurückgezogen' : 'Nicht verkauft';
    return d.history.length ? h('div.hist', {}, d.history.map((l) => h('div', {}, h('div', {}, h('b', {}, `${st(l)}: ${nm(l.sticker)}`), h('div.small.muted', {}, `${label(l.sticker)} · ${new Date(l.closed).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' })}`)), l.sold ? h('span.' + (l.bought ? 'minus' : 'plus'), {}, (l.bought ? '−' : '+') + (l.bought ? l.sold : l.sold - Math.ceil(l.sold * d.fee / 100))) : h('span.muted', {}, '–'), h('span')))) : h('div.muted', { style: { padding: '20px 4px' } }, 'Noch keine Käufe oder Verkäufe.');
  }
  function render() {
    if (!d) return; const y = body.scrollTop, others = d.open.filter((l) => !l.mine), watch = d.open.filter((l) => l.watch || l.leading), T = [['kaufen', `Kaufen (${others.length})`], ['verkaufen', 'Verkaufen'], ['merk', `Beobachtet (${watch.length})`], ['verlauf', 'Verlauf']];
    purse.replaceChildren(ico('coin'), h('b', {}, String(S.state.coins || 0)));
    clear(body).append(d.on ? null : h('div.panel', { style: { padding: '14px' } }, 'Der Marktplatz ist gerade geschlossen. Laufende Auktionen werden noch fertig abgewickelt.'),
      h('div.seg', {}, T.map(([k, l]) => h('button' + (k === tab ? '.on' : ''), { onclick: () => { tab = k; body.scrollTop = 0; render(); } }, l))));
    if (tab === 'kaufen' || tab === 'merk') { const src = tab === 'merk' ? watch : others, e = tab === 'merk' ? 'Tippe bei einem Angebot auf den Stern, dann findest du es hier.' : others.length ? 'Nichts passt zu deiner Suche.' : 'Gerade bietet niemand etwas an. Stell doch selbst einen Doppelten ein.'; body.append(filterBar(src, e), grid); drawGrid(src, e); }
    else body.append(tab === 'verkaufen' ? sellView() : histView());
    body.scrollTop = y;
  }
  root.append(header('Marktplatz', { right: purse }), body); load();
  firstTip('market', '🪙', 'Marktplatz', ['Verkaufe Doppelte zum Festpreis oder als Auktion.', 'Den letzten Sticker behältst du immer – verkaufen geht nur, was du doppelt hast.', 'Bei Auktionen wird dein Gebot reserviert und kommt zurück, wenn dich jemand überbietet.']);
  const t = setInterval(() => { if (!document.hidden && !document.querySelector('.modal, .ms') && !busy && !body.contains(document.activeElement)) load(); }, 20000); root.cleanup = () => clearInterval(t);
  return root;
}
/** Kleine Preiskurve der letzten Verkäufe. */
export function chart(p) {
  if (!p.length) return h('div.small.muted', {}, 'Noch nie verkauft – du bestimmst den ersten Preis.');
  const W = 300, H = 90, v = p.map((x) => x.price), lo = Math.min(...v), hi = Math.max(...v), y = (n) => H - 16 - ((n - lo) / Math.max(1, hi - lo)) * (H - 34), xx = (i) => p.length < 2 ? W / 2 : 10 + i * (W - 20) / (p.length - 1), N = 'http://www.w3.org/2000/svg', s = document.createElementNS(N, 'svg'); s.setAttribute('viewBox', `0 0 ${W} ${H}`); s.setAttribute('class', 'mk-chart'); s.setAttribute('role', 'img'); s.setAttribute('aria-label', `Letzte ${p.length} Verkäufe, zwischen ${lo} und ${hi} Coins`);
  const el = (t, a, txt) => { const e = document.createElementNS(N, t); for (const k in a) e.setAttribute(k, a[k]); if (txt) e.textContent = txt; s.append(e); };
  el('polyline', { points: v.map((n, i) => `${xx(i)},${y(n)}`).join(' '), class: 'l' }); v.forEach((n, i) => el('circle', { cx: xx(i), cy: y(n), r: i === v.length - 1 ? 4.5 : 2.6 })); el('text', { x: 4, y: 11 }, `Höchster ${hi}`); el('text', { x: W - 4, y: 11, 'text-anchor': 'end' }, `Zuletzt ${v[v.length - 1]}`); el('text', { x: 4, y: H - 2 }, `Tiefster ${lo}`);
  return s;
}
