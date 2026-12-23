// Album wie ein echtes Heft: Doppelseiten aus dem gedruckten Album, Umblaettern mit dem Finger,
// oben bzw. rechts der Stapel «zum Einkleben». Antippen -> Album blaettert hin, Sticker fliegt ins Feld.
import { h, clear, sfx, buzz, sleep, toast, modal } from './ui.js?v=1798044513';
import { EVENT_IDS, SPREADS, SPREAD_ASPECT, SECTIONS, spreadOf, isShiny, isDrawnPage, isHolo, TOTAL, fxOf, isGoldV, REMOVED_IDS, GOLDV, GOLD_FREE, GOLDV_IDS, dispNo } from './data.js?v=1798044513';
import { S, meta, count, isPasted, trayIds, pastedCount, fieldCount, FIELD_TOTAL, paste, pasteDeferred, onChange, errText, onGoldPage, apply, tierOf } from './store.js?v=1798044513';
import { spreadUrl, stickerUrl, fill, drawPageBg, drawPageEmpty, bgKey, teamBg, teamBgNow, fontsLoaded, drawTeamPage, fontsReady, teamArtReady, teamArtDone } from './images.js?v=1798044513';
import { rpc } from './sb.js?v=1798044513';
import { buildLeaf, preload, bmpWidth } from './pageflip.js?v=1798044513';
import { stickerThumb, showSticker, progressRing, firstTip, tierMark } from './components.js?v=1798044513';

let cur = (() => { try { return +localStorage.getItem('grz.album.page') || 0; } catch { return 0; } })();
let lastDrag = 0;
export function openAt(i) { cur = Math.max(0, Math.min(SPREADS.length - 1, i)); }
function remember() { try { localStorage.setItem('grz.album.page', String(cur)); } catch { /* */ } }

function buildSpread(i) {
  const sp = SPREADS[i];
  const el = h('div.spread' + (sp.kind === 'cover' ? '.cover-only' : sp.kind === 'back' ? '.back-only' : ''));
  if (isDrawnPage(sp.kind)) {
    el.append(specialBg(sp));
  } else {
    el.append(fill(h('img.bg', { alt: '' }), spreadUrl(sp.image)));
  }
  el.append(h('div.gutter'));
  for (const [id, x, y, w, hh] of sp.slots) {
    if (isGoldV(id) && !S.meta.has(id)) continue;          // keine Gold-Variante (z. B. Teamfoto)
    if (isGoldV(id) && !isPasted(id) && count(id) === 0) continue;   // Gold-Feld nur zeigen, wenn man ihn hat
    if (isGoldV(id) && onGoldPage(id)) continue;                     // liegt auf der Gold-Seite
    const slot = h('div.slot', { 'data-id': id, style: { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' } });
    if (REMOVED_IDS.includes(id)) {                                  // entfernter Sticker: Feld mit Club-Logo belegt
      slot.classList.add('retired');
      slot.append(h('img', { src: 'icons/icon-192.png', alt: '' }), h('span', {}, 'GRIZZLYS'));
    } else if (isPasted(id)) {
      const m = meta(id);
      if (isHolo(id) || isGoldV(id)) slot.classList.add('holo-over');
      if (m.has_image === false) slot.append(h('div.missing-img', {}, 'Bild folgt'));
      else slot.append(fill(h('img.stk-img', { alt: '' }), stickerUrl(id, m)));
      if (isShiny(m.kind)) slot.classList.add('shiny');
      if (fxOf(id)) slot.dataset.fx = fxOf(id);
      if (tierOf(id)) slot.append(tierMark(tierOf(id)));
      slot.style.pointerEvents = 'auto';
      slot.addEventListener('click', (e) => { e.stopPropagation(); if (Date.now() - lastDrag > 350) showSticker(id); });
    } else if (count(id) > 0) {
      slot.classList.add('pending');
    }
    el.append(slot);
  }
  if (sp.kind === 'special') goldPageSlots().forEach((slot) => el.append(slot));
  return el;
}

/** Gold-Varianten, die auf der Gold-Seite liegen (in fester Reihenfolge auf die 12 freien Felder). */
export function goldPageIds() { return GOLDV_IDS.filter((id) => count(id) > 0 && onGoldPage(id)).slice(0, GOLD_FREE.length); }
function goldPageSlots() {
  return goldPageIds().map((id, i) => {
    const [x, y, w, hh] = GOLD_FREE[i];
    const slot = h('div.slot', { 'data-id': id, style: { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' } });
    if (REMOVED_IDS.includes(id)) {                                  // entfernter Sticker: Feld mit Club-Logo belegt
      slot.classList.add('retired');
      slot.append(h('img', { src: 'icons/icon-192.png', alt: '' }), h('span', {}, 'GRIZZLYS'));
    } else if (isPasted(id)) {
      const m = meta(id);
      slot.append(fill(h('img.stk-img', { alt: '' }), stickerUrl(id, m)));
      slot.classList.add('shiny'); slot.dataset.fx = 'gold';
      slot.style.pointerEvents = 'auto';
      slot.addEventListener('click', (e) => { e.stopPropagation(); showSticker(id); });
    } else slot.classList.add('pending');
    return slot;
  });
}
const SPECIAL_SPREAD = SPREADS.findIndex((x) => x.kind === 'special');
/** Wo kommt dieser Sticker hin? Gold auf der Gold-Seite -> Spezial-Doppelseite. */
export function targetSpread(id) { return isGoldV(id) && onGoldPage(id) ? SPECIAL_SPREAD : spreadOf(id); }
async function setGoldPlace(id, gold) {
  const v = S.counts.get(id); if (v) v.g = gold;          // sofort lokal, Server bestätigt
  try { apply(await rpc('set_gold_place', { p_id: id, p_gold: gold })); return true; }
  catch (e) { if (v) v.g = !gold; toast(errText(e)); return false; }
}
/** Fragt bei Gold-Varianten: über den normalen Sticker oder auf die Gold-Seite? */
function askGoldPlace(id) {
  const base = id - GOLDV, free = GOLD_FREE.length - goldPageIds().length;
  return new Promise((res) => modal((box, close) => {
    box.classList.add('goldplace-box');
    box.append(h('div.display', { style: { fontSize: '24px' } }, '⭐ WOHIN KLEBEN?'),
      h('small.muted', {}, `Gold-Variante von Nr. ${dispNo(base)} · ${meta(id).caption || ''}`),
      h('div.goldplace-opts', {},
        h('button.btn.gold', { onclick: () => { close(); res('over'); } }, h('b', {}, `Über Nr. ${dispNo(base)}`), h('small', {}, isPasted(base) ? 'deckt den normalen Sticker ab' : 'füllt das Feld golden')),
        h('button.btn', { disabled: free <= 0, onclick: () => { close(); res('page'); } }, h('b', {}, 'Auf die Gold-Seite'), h('small', {}, free > 0 ? `noch ${free} von ${GOLD_FREE.length} Feldern frei` : 'Gold-Seite ist voll'))),
      h('button.btn.ghost.small', { onclick: () => { close(); res(null); } }, 'Abbrechen'));
  }, { closable: false }));
}

/** Hintergrund der Spezialseite inkl. leerer Felder (wie in der App), als Bild.
 *  Fertig gezeichnete Seiten werden zwischengespeichert: beim Blättern wird nur noch kopiert (kein Ruckeln). */
const pageCache = new Map();
function specialBg(sp) {
  const Wd = 1600, Hd = Math.round(1600 / SPREAD_ASPECT);
  const c = h('canvas.bg', { width: Wd, height: Hd });
  c.style.cssText = 'position:absolute;inset:0;width:100%;height:100%';
  const ctx = c.getContext('2d');
  const key = sp.kind + '|' + sp.slots.length + '|' + S.meta.size;
  const done = pageCache.get(key);
  if (done) { ctx.drawImage(done, 0, 0); return c; }
  const u = Hd / 340;
  const paint = (cx, img) => {
    if (String(sp.kind).startsWith('team:')) drawTeamPage(sp.kind.slice(5), cx, Wd, Hd, img); else drawPageBg(sp.kind, cx, Wd, Hd, img);
    for (const [id, x, y, w, hh] of sp.slots) {
      if (isGoldV(id) || isHolo(id)) continue;      // Overlays haben kein eigenes leeres Feld
      drawPageEmpty(sp.kind, meta(id), x * Wd, y * Hd, w * Wd, hh * Hd, u)(cx);
    }
  };
  const team = bgKey(sp.kind);
  if (team && teamBgNow(team) !== undefined && fontsLoaded() && teamArtDone()) {
    // vorgeladen: sofort fertig zeichnen
    paint(ctx, teamBgNow(team));
    if (S.meta.size) { const off = document.createElement('canvas'); off.width = Wd; off.height = Hd; off.getContext('2d').drawImage(c, 0, 0); pageCache.set(key, off); }
  } else if (team) {
    // erst fertig zeichnen (Foto + Schrift geladen), dann einblenden – keine springenden Zahlen
    ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, Wd, Hd);
    Promise.all([teamBg(team), fontsReady, teamArtReady()]).then(([img]) => {
      const off = document.createElement('canvas'); off.width = Wd; off.height = Hd;
      paint(off.getContext('2d'), img);
      if (S.meta.size) pageCache.set(key, off);
      ctx.drawImage(off, 0, 0);
    });
  } else {
    paint(ctx);
    if (S.meta.size) { const off = document.createElement('canvas'); off.width = Wd; off.height = Hd; off.getContext('2d').drawImage(c, 0, 0); pageCache.set(key, off); }
  }
  return c;
}

export function albumScreen(nav) {
  const root = h('div.screen');
  teamArtReady(); teamBg("u18"); teamBg("herren"); if (S.state.event && EVENT_IDS[S.state.event.id]) teamBg('ev_' + S.state.event.id);                   // Hallenfotos vorladen (kein Flackern beim Umblättern)
  firstTip('album', '📒', 'Dein Album', [
    'Wische oder tippe auf die Pfeile, um umzublättern.',
    'Rechts liegen deine neuen Sticker: antippen, und er fliegt an seinen Platz. «Alle» klebt alles auf einmal ein.',
    'Gold-Sticker kannst du über den normalen Sticker kleben oder auf die Gold-Seite.',
    'Die Prozent zeigen, wie viele Felder im ganzen Album schon voll sind.']);
  const wrap = h('div.album-wrap');
  const book = h('div.book');
  const base = h('div.page-layer');
  book.append(base);
  const left = h('div.album-side.left');
  const right = h('div.album-side.right');
  wrap.append(book, left, right);
  root.append(wrap);
  let trayEl = null;
  let busy = false;
  let W = 0, H = 0, side = 96;

  function layout() {
    side = innerWidth < 700 ? 74 : 96;
    root.style.setProperty('--side', side + 'px');
    const availW = innerWidth - 2 * side - 8, availH = innerHeight - 16;
    W = Math.min(availW, availH * SPREAD_ASPECT);
    H = W / SPREAD_ASPECT;
    book.style.width = W + 'px';
    book.style.height = H + 'px';
  }

  function renderBase() {
    clear(base);
    base.append(buildSpread(cur));
  }

  function renderSides() {
    const sp = SPREADS[cur];
    const pct = fieldCount() / FIELD_TOTAL;
    const tray = trayIds();
    clear(left).append(
      h('button.circle-btn', { onclick: () => nav('home'), 'aria-label': 'Zurück' }, '‹'),
      h('div', { style: { display: 'flex', flexDirection: 'column', alignItems: 'center' } },
        progressRing(pct, 62, 5, Math.round(pct * 100) + '%'),
        h('div.cnt', {}, `${fieldCount()}/${FIELD_TOTAL}`)),
      h('div', {}, h('div.tname', { style: { fontSize: sp.title.length > 16 ? '10px' : sp.title.length > 9 ? '12px' : '' } }, sp.title.toUpperCase()), h('div.pg', {}, `${cur + 1} / ${SPREADS.length}`)),
      h('button.circle-btn', { onclick: () => flip(-1), disabled: cur === 0, 'aria-label': 'Zurückblättern' }, '‹'));
    clear(right).append(
      h('button.chip', { onclick: chooseSection, style: { fontSize: '11px' } }, '☰ INHALT'),
      tray.length ? h('button.stack', { onclick: toggleTray }, h('b', {}, String(tray.length)), 'ZUM', h('br'), 'EINKLEBEN') : h('div'),
      tray.length ? h('button.btn.small', { onclick: pasteAll }, 'Alle') : h('div'),
      h('button.circle-btn', { onclick: () => flip(1), disabled: cur === SPREADS.length - 1, 'aria-label': 'Weiterblättern' }, '›'));
  }

  function chooseSection() {
    import('./ui.js?v=1798044513').then(({ modal }) => modal((box, close) => {
      box.classList.add('toc');
      const group = (i) => SPREADS[i].section >= 0 ? 'Teams' : ['camp', 'special', 'legends'].includes(SPREADS[i].kind) ? 'Spezial' : String(SPREADS[i].kind).startsWith('ev:') ? 'Events' : 'Album';
      const groups = [];
      SPREADS.forEach((sp, i) => { const g = group(i); let G = groups.find((x) => x.name === g); if (!G) groups.push(G = { name: g, items: [] }); G.items.push(i); });
      box.append(h('h2.display.title', {}, 'INHALT'),
        h('div.toc-groups', {}, groups.map((G) => h('div.toc-group', {}, h('div.label', {}, G.name.toUpperCase()),
          h('div.toc-grid', {}, G.items.map((i) => {
            const sp = SPREADS[i], n = sp.slots.length, have = sp.slots.filter((t) => isPasted(t[0])).length;
            return h('button.toc-item' + (i === cur ? '.on' : '') + (n && have === n ? '.full' : ''), { onclick: () => { close(); jump(i); } },
              h('b', {}, sp.title), n ? h('div.toc-bar', {}, h('i', { style: { width: Math.round(have / n * 100) + '%' } })) : null,
              h('small', {}, n ? `${have}/${n}` : 'Seite ' + (i + 1)));
          }))))));
    }));
  }

  // ---------------------------------------------------------- Umblaettern (Papier biegt sich)
  function prepareBase(dir, target) {
    clear(base);
    const a = buildSpread(dir > 0 ? cur : target);
    const b = buildSpread(dir > 0 ? target : cur);
    a.classList.add('clip-left');
    b.classList.add('clip-right');
    base.append(a, b);
  }

  async function makeLeaf(dir, target) {
    const leaf = await buildLeaf(W, H, dir, cur, target);
    return leaf;
  }

  function attach(leaf, dir, target) {
    prepareBase(dir, target);
    book.append(leaf.cast, leaf.el);
  }
  function detach(leaf) { leaf.el.remove(); leaf.cast.remove(); }

  function animateLeaf(leaf, from, to, ms) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      (function step(now) {
        const k = Math.min(1, (now - t0) / ms);
        const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
        leaf.set(from + (to - from) * e);
        if (k < 1) requestAnimationFrame(step); else resolve();
      })(t0);
    });
  }

  function prefetch() {
    const bw = bmpWidth(W);
    preload(cur, bw); preload(cur + 1, bw); preload(cur - 1, bw);
  }

  async function flip(dir, ms = 820) {
    const target = cur + dir;
    if (busy || target < 0 || target >= SPREADS.length) return;
    busy = true;
    hideTray();
    const leaf = await makeLeaf(dir, target);
    attach(leaf, dir, target);
    sfx('flip', 0.6);
    await animateLeaf(leaf, 0, 1, ms);
    detach(leaf);
    cur = target; remember();
    renderBase();
    renderSides();
    busy = false;
    prefetch();
  }

  async function jump(target, quick = false) {
    if (target === cur || busy) return;
    const dir = target > cur ? 1 : -1;
    if (!quick && Math.abs(target - cur) === 1) return flip(dir);
    busy = true;
    sfx('flip', 0.5);
    base.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished.then(() => {});
    await sleep(150);
    cur = target; remember();
    renderBase();
    base.animate([{ opacity: 0, transform: `translateX(${dir * 30}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
    renderSides();
    await sleep(260);
    busy = false;
  }

  // ---------------------------------------------------------- Zoomen mit zwei Fingern
  // Zwei Finger auseinander = hineinzoomen (bis 4x), der Punkt zwischen den Fingern bleibt unter den Fingern.
  // Loslassen = weich zurück auf normal. Auf dem Laptop geht dasselbe mit dem Trackpad (Pinch) oder Ctrl + Mausrad.
  const touches = new Map();
  let pinch = null, zoomBack = 0;
  const ZMAX = 4;
  function zoomApply(s, tx, ty, smooth) {
    book.style.transition = smooth ? 'transform .32s cubic-bezier(.2,.8,.3,1)' : 'none';
    book.style.transformOrigin = '0 0';
    book.style.transform = s <= 1.001 ? '' : `translate(${tx}px, ${ty}px) scale(${s})`;
    root.classList.toggle('zoomed', s > 1.001);
  }
  function zoomReset() {
    if (!book.style.transform) { root.classList.remove('zoomed'); return; }
    zoomApply(1, 0, 0, true);
    setTimeout(() => { if (!pinch) book.style.transition = ''; }, 340);
  }
  function pinchStart() {
    const [a, b] = [...touches.values()];
    // Basis: Buch ohne Zoom
    book.style.transform = ''; book.style.transition = 'none';
    const r = book.getBoundingClientRect();
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    pinch = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, left: r.left, top: r.top, px: mx - r.left, py: my - r.top, s: 1 };
  }
  function pinchMove() {
    const [a, b] = [...touches.values()];
    const d = Math.hypot(a.x - b.x, a.y - b.y);
    const s = Math.max(1, Math.min(ZMAX, d / pinch.d0));
    const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
    pinch.s = s;
    zoomApply(s, mx - pinch.left - pinch.px * s, my - pinch.top - pinch.py * s, false);
  }
  book.addEventListener('pointerdown', (e) => {
    if (e.pointerType !== 'touch') return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (touches.size === 2 && !(drag && drag.started)) {
      drag = null;                                       // kein Umblättern während dem Zoomen
      for (const id of touches.keys()) { try { book.setPointerCapture(id); } catch { /* */ } }
      pinchStart();
    }
  }, true);
  book.addEventListener('pointermove', (e) => {
    if (!touches.has(e.pointerId)) return;
    touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinch && touches.size >= 2) pinchMove();
  }, true);
  const pinchEnd = (e) => {
    touches.delete(e.pointerId);
    if (pinch && touches.size < 2) { pinch = null; lastDrag = Date.now(); zoomReset(); }
  };
  book.addEventListener('pointerup', pinchEnd, true);
  book.addEventListener('pointercancel', pinchEnd, true);
  // iPhone/iPad: eigenes Safari-Zoomen verhindern (sonst zoomt die ganze Seite)
  const noGesture = (e) => { if (root.isConnected) e.preventDefault(); };
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, noGesture, { passive: false });
  root.cleanupZoom = () => { for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.removeEventListener(ev, noGesture); };

  // Ziehen mit dem Finger: die Ecke folgt dem Finger
  let drag = null;
  book.addEventListener('pointerdown', (e) => {
    if (busy || pinch || touches.size > 1 || e.target.closest('.slot.pending')) return;
    drag = { x: e.clientX, y: e.clientY, started: false, id: e.pointerId, p: 0 };
  });
  book.addEventListener('pointermove', async (e) => {
    if (pinch) return;
    if (!drag || drag.id !== e.pointerId) return;
    const dx = e.clientX - drag.x;
    if (!drag.started) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - drag.y)) return;
      const dir = dx < 0 ? 1 : -1;
      const target = cur + dir;
      if (target < 0 || target >= SPREADS.length) { drag = null; return; }
      book.setPointerCapture(e.pointerId);
      busy = true;
      hideTray();
      drag.started = true; drag.dir = dir; drag.target = target;
      const d = drag;
      d.leafP = makeLeaf(dir, target).then((leaf) => { d.leaf = leaf; attach(leaf, dir, target); leaf.set(d.p); return leaf; });
      sfx('flip', 0.4);
    }
    drag.p = Math.max(0, Math.min(1, (-dx * drag.dir) / (W * 0.75)));
    if (drag.leaf) drag.leaf.set(drag.p);
  });
  const end = async () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.started) return;
    lastDrag = Date.now();
    const leaf = await d.leafP;
    const done = d.p > 0.33;
    await animateLeaf(leaf, d.p, done ? 1 : 0, done ? 520 : 300);
    detach(leaf);
    if (done) { cur = d.target; remember(); }
    renderBase();
    renderSides();
    busy = false;
    prefetch();
  };
  book.addEventListener('pointerup', end);
  book.addEventListener('pointercancel', end);
  // Antippen am linken/rechten Rand blättert (nicht auf einem Sticker)
  book.addEventListener('click', (e) => {
    if (busy || Date.now() - lastDrag < 350 || e.target.closest('.slot')) return;
    const r = book.getBoundingClientRect(), fx = (e.clientX - r.left) / r.width;
    if (fx < 0.12) flip(-1); else if (fx > 0.88) flip(1);
  });
  const onKey = (e) => { if (!root.isConnected) return document.removeEventListener('keydown', onKey); if (e.key === 'ArrowRight') flip(1); else if (e.key === 'ArrowLeft') flip(-1); };
  document.addEventListener('keydown', onKey);
  let wheelAcc = 0, wheelT = 0;
  let wz = null;
  book.addEventListener('wheel', (e) => {
    if (e.ctrlKey) {                                     // Trackpad-Pinch / Ctrl + Mausrad: zoomen, danach zurück
      e.preventDefault();
      if (!wz) { book.style.transform = ''; const r = book.getBoundingClientRect(); wz = { s: 1, left: r.left, top: r.top, px: e.clientX - r.left, py: e.clientY - r.top }; }
      wz.s = Math.max(1, Math.min(ZMAX, wz.s * Math.exp(-e.deltaY * 0.01)));
      zoomApply(wz.s, e.clientX - wz.left - wz.px * wz.s, e.clientY - wz.top - wz.py * wz.s, false);
      clearTimeout(zoomBack);
      zoomBack = setTimeout(() => { wz = null; zoomReset(); }, 650);
      return;
    }
    if (Math.abs(e.deltaX) < Math.abs(e.deltaY)) return;
    e.preventDefault();
    if (performance.now() - wheelT > 400) wheelAcc = 0;
    wheelT = performance.now(); wheelAcc += e.deltaX;
    if (Math.abs(wheelAcc) > 80) { flip(wheelAcc > 0 ? 1 : -1); wheelAcc = -1e9 * Math.sign(wheelAcc); }
  }, { passive: false });

  // ---------------------------------------------------------- Einkleben
  function hideTray() { if (trayEl) { trayEl.remove(); trayEl = null; } }
  function toggleTray() {
    if (trayEl) return hideTray();
    const ids = trayIds();
    if (!ids.length) { toast('Nichts zum Einkleben. Öffne ein Päckli!'); return; }
    trayEl = h('div.tray', {}, ids.map((id) => {
      const t = stickerThumb(id, { height: 92 });
      t.addEventListener('click', () => stickOne(id, t));
      return t;
    }));
    wrap.append(trayEl);
  }

  async function goTo(id) {
    const target = targetSpread(id);
    if (target < 0) return null;
    if (target !== cur) await jump(target);
    return book.querySelector(`.slot[data-id="${id}"]`);
  }

  async function fly(id, fromEl, slot, ms = 640) {
    const r0 = fromEl.getBoundingClientRect();
    const r1 = slot.getBoundingClientRect();
    const url = await stickerUrl(id, meta(id));
    const img = h('img.flyer', { src: url || '', style: { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' } });
    document.body.append(img);
    const dx = r1.left - r0.left, dy = r1.top - r0.top, sx = r1.width / r0.width, sy = r1.height / r0.height;
    sfx('papier', 0.5);
    await img.animate([
      { transform: 'perspective(900px) translate(0,0) rotate(-8deg) scale(1)', filter: 'drop-shadow(0 4px 6px rgba(0,0,0,.4))' },
      { transform: `perspective(900px) translate(${dx * 0.55}px, ${dy * 0.55 - 70}px) rotate(5deg) rotateX(18deg) scale(${(1 + sx) / 2 * 1.25})`, filter: 'drop-shadow(0 34px 26px rgba(0,0,0,.45))', offset: 0.5 },
      { transform: `perspective(900px) translate(${dx}px, ${dy - 8}px) rotateX(-34deg) scale(${sx * 1.06}, ${sy * 1.06})`, filter: 'drop-shadow(0 14px 12px rgba(0,0,0,.5))', offset: 0.82 },
      { transform: `perspective(900px) translate(${dx}px, ${dy}px) rotateX(0) scale(${sx}, ${sy})`, filter: 'drop-shadow(0 1px 1px rgba(0,0,0,.4))' },
    ], { duration: ms, easing: 'cubic-bezier(.35,.05,.35,1)' }).finished;
    img.remove();
  }

  function landInSlot(id, slot, sound = true) {
    const m = meta(id);
    slot.classList.remove('pending');
    if (m.has_image === false) slot.append(h('div.missing-img', {}, 'Bild folgt'));
    else slot.append(fill(h('img.stk-img', { alt: '' }), stickerUrl(id, m)));
    if (isShiny(m.kind)) slot.classList.add('shiny');
    if (fxOf(id)) slot.dataset.fx = fxOf(id);
    slot.classList.add('hit');
    slot.append(h('i.press')); setTimeout(() => { const p = slot.querySelector('.press'); if (p) p.remove(); }, 900);
    if (sound) { sfx('paste', 0.7); buzz(15); }
  }

  async function stickOne(id, fromEl) {
    if (busy) return;
    const fromRect = fromEl.getBoundingClientRect();
    const ghost = fromEl.cloneNode(true);
    hideTray();
    if (isGoldV(id)) {
      const where = await askGoldPlace(id);
      if (!where) return;
      if (!(await setGoldPlace(id, where === 'page'))) return;
      if (targetSpread(id) === cur) renderBase();
    }
    const slot = await goTo(id);
    if (!slot) return;
    // Platzhalter an der alten Position als Startpunkt
    Object.assign(ghost.style, { position: 'fixed', left: fromRect.left + 'px', top: fromRect.top + 'px', width: fromRect.width + 'px', height: fromRect.height + 'px', opacity: 0 });
    document.body.append(ghost);
    busy = true;
    await fly(id, ghost, slot);
    ghost.remove();
    landInSlot(id, slot);
    busy = false;
    try { await paste([id]); } catch (e) { toast(errText(e)); }
    renderSides();
  }

  // Alle einkleben: pro Doppelseite nur EIN schneller Seitenwechsel, dann fliegen alle Sticker
  // dieser Seite gleichzeitig (leicht versetzt) rein. Kein Ruckeln, auch bei vielen Stickern.
  async function pasteAll() {
    const ids = trayIds();
    if (!ids.length || busy) return;
    hideTray();
    // Gold-Varianten: zuerst auf die Gold-Seite (nichts wird überklebt), wenn sie voll ist über den normalen
    for (const id of ids.filter((x) => isGoldV(x) && !onGoldPage(x))) {
      if (goldPageIds().length < GOLD_FREE.length) await setGoldPlace(id, true);
    }
    if (ids.some(isGoldV) && targetSpread(ids[0]) === cur) renderBase();
    const stackEl = right.querySelector('.stack') || right;
    const groups = new Map();
    for (const id of ids) { const sp = targetSpread(id); if (sp < 0) continue; if (!groups.has(sp)) groups.set(sp, []); groups.get(sp).push(id); }
    const order = [...groups.keys()].sort((a, b) => a - b);
    const save = pasteDeferred(ids);   // Server laeuft parallel zur Animation
    const many = ids.length > 40;
    for (const sp of order) {
      if (sp !== cur) await jump(sp, true);
      busy = true;
      const list = groups.get(sp);
      await Promise.all(list.map(async (id, k) => {
        await sleep(k * (many ? 25 : 70));
        const slot = book.querySelector(`.slot[data-id="${id}"]`);
        if (!slot) return;
        if (!many) await fly(id, stackEl, slot, 340);
        landInSlot(id, slot, k % 3 === 0);
      }));
      busy = false;
      await sleep(many ? 120 : 260);
    }
    try { await save.commit(); } catch (e) { toast(errText(e)); }
    renderSides();
    sfx('win', 0.6);
    toast(`${ids.length} Sticker eingeklebt!`);
  }

  // Leeres Feld mit wartendem Sticker antippen -> direkt einkleben
  book.addEventListener('click', async (e) => {
    const slot = e.target.closest('.slot.pending');
    if (!slot || busy) return;
    const id = +slot.dataset.id;
    landInSlot(id, slot);
    try { await paste([id]); } catch (err) { toast(errText(err)); }
    renderSides();
  });

  const onResize = () => layout();
  addEventListener('resize', onResize);
  const off = onChange(() => { if (!busy) renderSides(); });
  const onMoved = () => { if (!busy) { renderBase(); renderSides(); } };   // Gold-Sticker verschoben
  addEventListener('grz:album-refresh', onMoved);
  root.cleanup = () => { removeEventListener('resize', onResize); removeEventListener('grz:album-refresh', onMoved); off(); hideTray(); root.cleanupZoom(); };
  root.api = { pasteAll, toggleTray };

  layout();
  renderBase();
  renderSides();
  setTimeout(prefetch, 600);
  return root;
}
