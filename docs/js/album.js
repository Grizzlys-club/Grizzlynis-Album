// Album wie ein echtes Heft: Doppelseiten aus dem gedruckten Album, Umblaettern mit dem Finger,
// oben bzw. rechts der Stapel «zum Einkleben». Antippen -> Album blaettert hin, Sticker fliegt ins Feld.
import { h, clear, sfx, buzz, sleep, toast } from './ui.js?v=1796570964';
import { SPREADS, SPREAD_ASPECT, SECTIONS, spreadOf, isShiny, TOTAL } from './data.js?v=1796570964';
import { S, meta, count, isPasted, trayIds, pastedCount, paste, onChange, errText } from './store.js?v=1796570964';
import { spreadUrl, stickerUrl, fill } from './images.js?v=1796570964';
import { stickerThumb, showSticker } from './components.js?v=1796570964';

let cur = 0;
let lastDrag = 0;
export function openAt(i) { cur = Math.max(0, Math.min(SPREADS.length - 1, i)); }

function buildSpread(i) {
  const sp = SPREADS[i];
  const el = h('div.spread' + (sp.kind === 'cover' ? '.cover-only' : sp.kind === 'back' ? '.back-only' : ''));
  if (sp.kind === 'special') {
    el.append(h('div.special-bg', {},
      h('div.gold', {}, h('div.label', {}, 'Spezial'), h('h3.display', { style: { color: '#ffdb6b' } }, 'Gold-Kollektion')),
      h('div.fizzy', {}, h('div.label', { style: { color: '#fff' } }, 'Spezial'), h('h3.display', {}, 'Fizzy Bros'))));
  } else {
    el.append(fill(h('img.bg', { alt: '' }), spreadUrl(sp.image)));
  }
  el.append(h('div.gutter'));
  for (const [id, x, y, w, hh] of sp.slots) {
    const slot = h('div.slot', { 'data-id': id, style: { left: x * 100 + '%', top: y * 100 + '%', width: w * 100 + '%', height: hh * 100 + '%' } });
    if (isPasted(id)) {
      const m = meta(id);
      if (m.has_image === false) slot.append(h('div.missing-img', {}, 'Bild folgt'));
      else slot.append(fill(h('img.stk-img', { alt: '' }), stickerUrl(id, m)));
      if (isShiny(m.kind)) slot.classList.add('shiny');
      slot.style.pointerEvents = 'auto';
      slot.addEventListener('click', (e) => { e.stopPropagation(); if (Date.now() - lastDrag > 350) showSticker(id); });
    } else if (count(id) > 0) {
      slot.classList.add('pending');
    } else if (sp.kind === 'special') {
      slot.append(h('div.special-empty', { style: { inset: 0 } }, '★'));
    }
    el.append(slot);
  }
  return el;
}

export function albumScreen(nav) {
  const root = h('div.screen');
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
    const pct = Math.round((pastedCount() / TOTAL) * 100);
    const tray = trayIds();
    clear(left).append(
      h('button.iconbtn', { onclick: () => nav('home'), 'aria-label': 'Zurück' }, '‹'),
      h('div', { style: { textAlign: 'center' } },
        h('div.display.pct.num', {}, pct + '%'),
        h('div.small.muted', {}, `${pastedCount()}/${TOTAL}`)),
      h('div.tname', {}, sp.title, h('div.muted', { style: { marginTop: '4px' } }, `${cur + 1}/${SPREADS.length}`)),
      h('button.arrow', { onclick: () => flip(-1), disabled: cur === 0, 'aria-label': 'Zurückblättern' }, '‹'));
    clear(right).append(
      h('button.btn.ghost.small', { onclick: chooseSection }, 'TEAMS'),
      h('button.stack' + (tray.length ? '' : '.empty'), { onclick: toggleTray },
        h('b', {}, String(tray.length)), 'ZUM', h('br'), 'EINKLEBEN'),
      tray.length ? h('button.btn.small', { onclick: pasteAll }, 'ALLE') : h('div'),
      h('button.arrow', { onclick: () => flip(1), disabled: cur === SPREADS.length - 1, 'aria-label': 'Weiterblättern' }, '›'));
  }

  function chooseSection() {
    import('./ui.js?v=1796570964').then(({ modal }) => modal((box, close) => {
      box.append(h('h2.display.title', {}, 'Springe zu'), h('div.list', { style: { marginTop: '12px' } },
        SPREADS.map((sp, i) => h('button.row', { onclick: () => { close(); jump(i); } },
          h('div.grow', {}, sp.title), h('span.muted.small', {}, sp.slots.length ? `${sp.slots.filter((s) => isPasted(s[0])).length}/${sp.slots.length}` : '')))));
    }));
  }

  // ---------------------------------------------------------- Umblaettern
  function makeLeaf(dir, target) {
    const leaf = h('div.leaf');
    const front = h('div.face.front', {}, buildSpread(cur));
    const back = h('div.face.back', {}, buildSpread(target));
    front.firstChild.classList.add(dir > 0 ? 'clip-right' : 'clip-left');
    back.firstChild.classList.add(dir > 0 ? 'clip-left' : 'clip-right');
    const shade = h('div.shade', { style: { background: `linear-gradient(${dir > 0 ? 270 : 90}deg, rgba(0,0,0,.45), transparent 50%)` } });
    front.append(shade);
    leaf.append(front, back);
    return { leaf, shade };
  }

  function prepareBase(dir, target) {
    clear(base);
    const a = buildSpread(dir > 0 ? cur : target);
    const b = buildSpread(dir > 0 ? target : cur);
    a.classList.add('clip-left');
    b.classList.add('clip-right');
    base.append(a, b);
  }

  function animateLeaf(leaf, shade, from, to, ms) {
    return new Promise((resolve) => {
      const t0 = performance.now();
      (function step(now) {
        const k = Math.min(1, (now - t0) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        const a = from + (to - from) * e;
        leaf.style.transform = `rotateY(${a}deg)`;
        shade.style.opacity = String(Math.min(1, Math.abs(Math.sin((a * Math.PI) / 180)) * 1.2));
        if (k < 1) requestAnimationFrame(step); else resolve();
      })(t0);
    });
  }

  async function flip(dir, ms = 650) {
    const target = cur + dir;
    if (busy || target < 0 || target >= SPREADS.length) return;
    busy = true;
    hideTray();
    prepareBase(dir, target);
    const { leaf, shade } = makeLeaf(dir, target);
    book.append(leaf);
    sfx('flip', 0.6);
    await animateLeaf(leaf, shade, 0, dir > 0 ? -180 : 180, ms);
    leaf.remove();
    cur = target;
    renderBase();
    renderSides();
    busy = false;
  }

  async function jump(target) {
    if (target === cur || busy) return;
    const dir = target > cur ? 1 : -1;
    if (Math.abs(target - cur) === 1) return flip(dir);
    busy = true;
    sfx('flip', 0.5);
    base.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160 }).finished.then(() => {});
    await sleep(150);
    cur = target;
    renderBase();
    base.animate([{ opacity: 0, transform: `translateX(${dir * 30}px)` }, { opacity: 1, transform: 'none' }], { duration: 260, easing: 'ease-out' });
    renderSides();
    await sleep(260);
    busy = false;
  }

  // Ziehen mit dem Finger
  let drag = null;
  book.addEventListener('pointerdown', (e) => {
    if (busy || e.target.closest('.slot.pending')) return;
    drag = { x: e.clientX, y: e.clientY, started: false, id: e.pointerId };
  });
  book.addEventListener('pointermove', (e) => {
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
      prepareBase(dir, target);
      const parts = makeLeaf(dir, target);
      book.append(parts.leaf);
      drag = { ...drag, started: true, dir, target, ...parts };
    }
    const k = Math.max(0, Math.min(1, (-dx * drag.dir) / (W * 0.7)));
    const a = drag.dir > 0 ? -180 * k : 180 * k;
    drag.angle = a;
    drag.leaf.style.transform = `rotateY(${a}deg)`;
    drag.shade.style.opacity = String(Math.min(1, Math.abs(Math.sin((a * Math.PI) / 180)) * 1.2));
  });
  const end = async () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.started) return;
    lastDrag = Date.now();
    const done = Math.abs(d.angle || 0) > 60;
    sfx('flip', 0.5);
    await animateLeaf(d.leaf, d.shade, d.angle || 0, done ? (d.dir > 0 ? -180 : 180) : 0, 280);
    d.leaf.remove();
    if (done) cur = d.target;
    renderBase();
    renderSides();
    busy = false;
  };
  book.addEventListener('pointerup', end);
  book.addEventListener('pointercancel', end);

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
    const target = spreadOf(id);
    if (target < 0) return null;
    if (target !== cur) await jump(target);
    return book.querySelector(`.slot[data-id="${id}"]`);
  }

  async function fly(id, fromEl, slot, ms = 520) {
    const r0 = fromEl.getBoundingClientRect();
    const r1 = slot.getBoundingClientRect();
    const url = await stickerUrl(id, meta(id));
    const img = h('img.flyer', { src: url || '', style: { left: r0.left + 'px', top: r0.top + 'px', width: r0.width + 'px', height: r0.height + 'px' } });
    document.body.append(img);
    await img.animate([
      { transform: 'translate(0,0) rotate(-8deg) scale(1)' },
      { transform: `translate(${(r1.left - r0.left) * 0.5}px, ${(r1.top - r0.top) * 0.5 - 60}px) rotate(6deg) scale(1.25)`, offset: 0.55 },
      { transform: `translate(${r1.left - r0.left}px, ${r1.top - r0.top}px) scale(${r1.width / r0.width}, ${r1.height / r0.height})` },
    ], { duration: ms, easing: 'cubic-bezier(.3,.1,.3,1)' }).finished;
    img.remove();
  }

  function landInSlot(id, slot) {
    const m = meta(id);
    slot.classList.remove('pending');
    if (m.has_image === false) slot.append(h('div.missing-img', {}, 'Bild folgt'));
    else slot.append(fill(h('img.stk-img', { alt: '' }), stickerUrl(id, m)));
    if (isShiny(m.kind)) slot.classList.add('shiny');
    slot.classList.add('hit');
    sfx('paste', 0.7);
    buzz(15);
  }

  async function stickOne(id, fromEl) {
    if (busy) return;
    const fromRect = fromEl.getBoundingClientRect();
    const ghost = fromEl.cloneNode(true);
    hideTray();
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

  async function pasteAll() {
    const ids = trayIds();
    if (!ids.length || busy) return;
    hideTray();
    const stackEl = right.querySelector('.stack');
    for (const id of ids) {
      const slot = await goTo(id);
      if (!slot) continue;
      busy = true;
      await fly(id, stackEl, slot, 300);
      landInSlot(id, slot);
      busy = false;
      await sleep(60);
    }
    try { await paste(ids); } catch (e) { toast(errText(e)); }
    renderSides();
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
  root.cleanup = () => { removeEventListener('resize', onResize); off(); hideTray(); };
  root.api = { pasteAll, toggleTray };

  layout();
  renderBase();
  renderSides();
  return root;
}
