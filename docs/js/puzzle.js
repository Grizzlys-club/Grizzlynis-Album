// Spieler-Puzzle: vier Spieler nebeneinander in 32 Teilen, jedes Mal eine andere Mischung. Tippen oder ziehen, um Teile zu tauschen.
import { h, sfx, buzz, sparks, sleep, toast } from './ui.js?v=1798103515';
import { ALBUM_IDS } from './data.js?v=1798103515';
import { count, meta } from './store.js?v=1798103515';
import { stickerUrl } from './images.js?v=1798103515';
import { ico } from './icons.js?v=1798103515';

const KEY = 'grz.puzzle.last', N = 4, SC = 2, RO = 4, CO = N * SC, ALL = CO * RO;
const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
/** Vier Spieler, die zuletzt nicht dran waren – zuerst aus der eigenen Sammlung */
function choose() {
  let last = []; try { last = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { /* */ } if (!Array.isArray(last)) last = [];
  const ok = ALBUM_IDS.filter((i) => { const m = meta(i); return m && m.kind === 'player' && !m.landscape && m.has_image !== false; }), own = ok.filter((i) => count(i) > 0), base = own.length >= N ? own : ok, keep = last.slice(-Math.max(0, Math.min(40, base.length - N * 2)));
  const fresh = mix(base.filter((i) => !keep.includes(i))); return { list: fresh.length >= N ? fresh : mix(base.slice()), done(ids) { try { localStorage.setItem(KEY, JSON.stringify([...last, ...ids].slice(-60))); } catch { /* */ } } };
}
/** Gibt die Punkte zurück (20 bis 100) oder null, wenn man aufhört */
export function puzzle() {
  return new Promise((done) => {
    const board = h('div.pz-board'), info = h('div.pz-info', {}, 'Lade …'), look = h('button.btn.ghost', { disabled: true, onclick: () => peek() }, ico('eye'), 'Bild zeigen'), ov = h('div.pz', { role: 'dialog', 'aria-label': 'Spieler-Puzzle' }, h('div.pz-top', {}, h('button.btn.ghost', { onclick: () => end(null) }, 'Beenden'), info, look), h('div.pz-mid', {}, board)); document.body.append(ov);
    let over = false, on = false, sel = null, moves = 0, peeks = 0, t0 = 0, iv = 0, drag = null, ids = []; const tiles = [];           // tiles[Platz] = Teil
    const end = (r) => { if (over && r === null) return; over = true; clearInterval(iv); removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', cancel); ov.remove(); done(r); };
    const put = (el, pos) => { el.pos = pos; tiles[pos] = el; el.style.gridArea = `${Math.floor(pos / CO) + 1} / ${(pos % CO) + 1}`; };
    const mark = (el) => { if (sel) sel.classList.remove('on'); sel = el; if (el) el.classList.add('on'); };
    function swap(a, b) { const p = a.pos, q = b.pos, ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect(); a.style.transform = b.style.transform = ''; put(a, q); put(b, p); for (const [e, r] of [[a, ra], [b, rb]]) { const n = e.getBoundingClientRect(); e.animate([{ transform: `translate(${r.left - n.left}px, ${r.top - n.top}px)` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2,.8,.3,1)' }); } moves++; mark(null); sfx('papier', 0.7); buzz(12); const wrong = tiles.filter((e, i) => e.want !== i); tiles.forEach((e) => e.classList.toggle('bad', wrong.length <= 3 && wrong.includes(e))); if (!wrong.length) win(); }
    async function peek(free) { if (over || (!on && !free)) return; on = false; mark(null); if (!free) peeks++; const now = tiles.slice(); now.forEach((e) => put(e, e.want)); board.classList.add('peek'); await sleep(free ? 2600 : 1800); if (over) return; board.classList.remove('peek'); now.forEach((e, i) => put(e, i)); on = true; }
    async function win() {
      on = false; over = true; clearInterval(iv); const sec = (Date.now() - t0) / 1000, sc = Math.max(20, Math.round(100 - Math.max(0, moves - 32) * 1.2 - Math.max(0, sec - 110) * 0.3 - peeks * 8)); board.classList.add('done'); sfx('win'); buzz([40, 30, 90]); const b = board.getBoundingClientRect(); sparks(b.left + b.width / 2, b.top + b.height / 2, { count: 110 }); info.textContent = `Geschafft! ${ids.map((i) => String(meta(i).caption || '')).join(', ')}`; await sleep(2300); end(sc);
    }
    const down = (e) => { const el = e.target.closest('.pz-t'); if (!on || !el || drag) return; e.preventDefault(); drag = { el, id: e.pointerId, x: e.clientX, y: e.clientY, far: false }; };
    function mv(e) { if (!drag || e.pointerId !== drag.id) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.far && Math.hypot(dx, dy) < 10) return; if (!drag.far) { drag.far = true; mark(null); drag.el.classList.add('drag'); } drag.el.style.transform = `translate(${dx}px, ${dy}px) scale(1.08)`; }
    function up(e) {
      if (!drag || e.pointerId !== drag.id) return; const { el, far } = drag; drag = null; el.classList.remove('drag');
      if (far) { el.style.pointerEvents = 'none'; const t = document.elementFromPoint(e.clientX, e.clientY), o = t && t.closest('.pz-t'); el.style.pointerEvents = ''; if (on && o && o !== el) swap(el, o); else el.style.transform = ''; return; }
      if (!on) return; if (!sel) { mark(el); sfx('pop', 0.5); buzz(8); } else if (sel === el) mark(null); else swap(sel, el);
    }
    function cancel(e) { if (drag && e.pointerId === drag.id) { drag.el.classList.remove('drag'); drag.el.style.transform = ''; drag = null; } }
    board.addEventListener('pointerdown', down); addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', cancel);
    (async () => {
      const c = choose(), urls = []; for (let k = 0; k < c.list.length && ids.length < N && !over; k += N) { const part = c.list.slice(k, k + N), u = await Promise.all(part.map((i) => stickerUrl(i, meta(i)).catch(() => null))); part.forEach((i, n) => { if (u[n] && ids.length < N) { ids.push(i); urls.push(u[n]); } }); }
      if (over) return; if (ids.length < N) { toast('Die Bilder konnten nicht geladen werden. Versuch es nochmals.'); return end(null); } c.done(ids);
      await Promise.all(urls.map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => 0); })); if (over) return;
      const els = Array.from({ length: ALL }, (_, i) => { const x = i % CO, y = Math.floor(i / CO), k = Math.floor(x / SC), e = h('div.pz-t', { style: { backgroundImage: `url("${urls[k]}")`, backgroundSize: `${SC * 100}% ${RO * 100}%`, backgroundPosition: `${(x % SC) * (100 / (SC - 1))}% ${y * (100 / (RO - 1))}%` } }); e.want = i; return e; }); board.append(...els);
      let ord; do { ord = mix(els.slice()); } while (ord.filter((e, i) => e.want === i).length > 2); ord.forEach((e, i) => put(e, i));
      info.textContent = 'Merk dir die vier Spieler!'; await peek(true); if (over) return; look.disabled = false; t0 = Date.now(); const tick = () => { info.textContent = `${Math.floor((Date.now() - t0) / 1000)} s · ${moves} ${moves === 1 ? 'Zug' : 'Züge'}`; }; tick(); iv = setInterval(tick, 300);
    })();
  });
}
