import { h, modal, toast } from './ui.js?v=1798038261';
import { S, meta, count, isPasted, onGoldPage, apply, errText, tierOf } from './store.js?v=1798038261';
import { rpc } from './sb.js?v=1798038261';
import { stickerUrl, fill, pad3 } from './images.js?v=1798038261';
import { holoCard } from './holo.js?v=1798038261';
import { isShiny, SECTIONS, sectionOf, TOTAL, fxOf, isAlbum, isGoldV, GOLDV, dispNo, eventNo, isWeek, weekNo } from './data.js?v=1798038261';

/** Rahmen für aufgewertete Sticker (1 Silber, 2 Diamant) */
export const TIERS = ['', 'Silber', 'Diamant'];
export const tierMark = (t) => (t ? h('i.tr.t' + t, { title: TIERS[t] }, h('b')) : null);
/** Kurzbezeichnung unter oder auf dem Sticker */
const noOf = (id) => isGoldV(id) ? 'G' + dispNo(id - GOLDV) : isWeek(id) ? 'KW ' + weekNo(id) : eventNo(id) || (!isAlbum(id) ? 'S' + (id - 151) : String(dispNo(id)));

/** Sticker-Bildchen. opts: { count, number, onClick, height } */
export function stickerThumb(id, opts = {}) {
  const m = meta(id);
  const owned = opts.forceShow || count(id) > 0;
  const el = h('div.stk' + (m.landscape ? '.land' : '') + (owned && isShiny(m.kind) ? '.shiny' : ''), {
    onclick: opts.onClick, style: opts.height ? { height: opts.height + 'px' } : undefined,
  });
  if (owned && fxOf(id)) el.dataset.fx = fxOf(id);
  if (owned) {
    if (m.has_image === false) el.append(h('div.missing-img', {}, 'Bild folgt'));
    else el.append(fill(h('img', opts.lazy ? { alt: '', loading: 'lazy' } : { alt: '' }), stickerUrl(id, m)));
  } else {
    el.classList.add('empty');
    el.append(h('b', {}, eventNo(id) ? eventNo(id) : !isAlbum(id) ? '★' : pad3(dispNo(id))));
  }
  if (opts.number !== false) el.append(h('span.no', {}, noOf(id)));
  const tr = opts.tier !== undefined ? opts.tier : owned && !opts.forceShow ? tierOf(id) : 0; if (tr) el.append(tierMark(tr));
  if (opts.count && count(id) > 1) el.append(h('span.cnt', {}, '×' + count(id)));
  return el;
}

/** Mitgliedsnummer statt Name oder E-Mail (steht als Wasserzeichen auf grossen Stickern; der Admin kann sie zuordnen). */
export const memberNo = (id) => 'GR-' + String(id || (S.profile && S.profile.id) || '000000').replace(/-/g, '').slice(0, 6).toUpperCase();

/** Grosse Ansicht eines Stickers mit Wasserzeichen (Mitgliedsnummer des Betrachters). */
export function showSticker(id) {
  const m = meta(id);
  modal((box, close) => {
    box.style.width = 'min(720px, 100%)';
    const wm = h('div.wm');
    const who = memberNo();
    for (let i = 0; i < 40; i++) wm.append(h('span', {}, 'GRIZZLYS · ' + who));
    const big = stickerThumb(id, { number: false });
    big.style.height = 'min(62vh, 440px)';
    big.style.margin = '0 auto';
    big.append(wm);
    if (count(id) > 0) holoCard(big, fxOf(id));
    const sec = sectionOf(id);
    box.append(
      h('div', { style: { display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' } },
        big,
        h('div', { style: { flex: '1', minWidth: '180px' } },
          h('div.label', {}, isGoldV(id) ? 'Gold-Variante von Nr. ' + dispNo(id - GOLDV) : isWeek(id) ? 'Sticker der Woche · KW ' + weekNo(id) : eventNo(id) ? 'Event-Sticker ' + eventNo(id) : !isAlbum(id) ? 'Spezial-Sticker' : 'Sticker ' + dispNo(id)),
          h('div.display', { style: { fontSize: '34px', margin: '6px 0' } }, count(id) > 0 ? m.caption : '???'),
          h('div.muted', {}, sec >= 0 ? SECTIONS[sec].title : isWeek(id) ? 'Eigene Wand unter «Wochen-Sticker»' : 'Spezialseite'),
          h('div', { style: { marginTop: '14px' } }, count(id) === 0 ? 'Fehlt dir noch.' : count(id) === 1 ? 'Du hast ihn 1×.' : `Du hast ihn ${count(id)}× (${count(id) - 1} zum Tauschen).`),
          isGoldV(id) && isPasted(id) ? h('button.btn.gold.small', { style: { marginTop: '14px', display: 'block' }, onclick: async () => {
            const toPage = !onGoldPage(id);
            try { apply(await rpc('set_gold_place', { p_id: id, p_gold: toPage })); toast(toPage ? 'Auf die Gold-Seite verschoben.' : `Klebt jetzt über Nr. ${dispNo(id - GOLDV)}.`); close(); dispatchEvent(new Event('grz:album-refresh')); }
            catch (e) { toast(errText(e)); }
          } }, onGoldPage(id) ? `⇄ Über Nr. ${dispNo(id - GOLDV)} kleben` : '⇄ Auf die Gold-Seite verschieben') : null,
          count(id) > 0 ? upBox(id, close) : null,
          h('button.btn.ghost', { style: { marginTop: '14px' }, onclick: close }, 'Schliessen'))),
    );
  });
}

/** Aufwerten und Vitrine im Sticker-Fenster */
function upBox(id, close) {
  if (['oneofone', 'retired'].includes(meta(id).kind)) return null;
  const t = tierOf(id), need = (S.state.up || [3, 6])[t], extra = count(id) - 1, L = () => import('./collect.js?v=1798038261');
  return h('div.upbox', {}, h('div.up-steps', {}, ['Normal', 'Silber', 'Diamant'].map((n, i) => h('span' + (i <= t ? '.on' : '') + '.u' + i, {}, n))),
    t < 2 ? h('div', {}, h('div.up-bar', {}, h('i', { style: { width: Math.min(100, (extra / need) * 100) + '%' } })), h('small.muted', {}, extra >= need ? `${need} Doppelte ergeben ${TIERS[t + 1]}.` : `${extra} von ${need} Doppelten für ${TIERS[t + 1]}`)) : h('small.muted', {}, 'Höchste Stufe erreicht.'),
    h('div.up-act', {}, t < 2 ? h('button.btn.small', { disabled: extra < need, onclick: async () => { close(); (await L()).upgrade(id); } }, `Zu ${TIERS[t + 1]} aufwerten`) : null,
      isPasted(id) ? h('button.btn.ghost.small', { onclick: async () => { close(); (await L()).toShowcase(id); } }, (S.state.showcase || []).includes(id) ? 'Aus der Vitrine nehmen' : 'In die Vitrine') : null));
}

export function levelRing(level, progress) {
  const r = 18, c = 2 * Math.PI * r;
  const svg = `<svg viewBox="0 0 42 42"><defs><linearGradient id="lg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffcc4d"/><stop offset="1" stop-color="#ff6b00"/></linearGradient></defs>
    <circle cx="21" cy="21" r="${r}" fill="rgba(0,0,0,.55)" stroke="rgba(255,255,255,.2)" stroke-width="4"/>
    <circle cx="21" cy="21" r="${r}" fill="none" stroke="url(#lg)" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - progress)}"/></svg>`;
  const el = h('div.level');
  el.innerHTML = svg;
  el.append(h('div.in', {}, h('small', {}, 'LVL'), String(level)));
  return el;
}

let NAV = null;
export function setNav(fn) { NAV = fn; }
export function header(title, { back, right } = {}) {
  return navbar(title, back || (() => NAV && NAV('home')), right);
}

// ================================================================ TV-Design wie in der App
import { spreadUrl as _spreadUrl, fill as _fill } from './images.js?v=1798038261';

/** Hintergrund (TVBackground): Schwarz, warmes Licht, Leuchtlinien, Glut, Vignette, optional Hallenfoto. */
export function tvBackground({ photo = false, embers = true } = {}) {
  const el = h('div.tvbg');
  if (photo) el.append(_fill(h('img.photo', { alt: '' }), _spreadUrl('hall')));
  el.append(h('div.lights'));
  [['o', 'a', 18], ['c', 'b', 40], ['o', 'a', 62], ['c', 'b', 84]].forEach(([c, d, y]) =>
    el.append(h(`i.ln.${c}.${d}`, { style: { top: y + '%' } })));
  if (embers && !matchMedia('(prefers-reduced-motion: reduce)').matches) el.append(emberCanvas());
  el.append(h('div.vig'));
  return el;
}

function emberCanvas() {
  // Glut-Funken: Grösse nur bei Änderung messen (ResizeObserver), 15 Bilder pro Sekunde,
  // pausiert, wenn die App im Hintergrund ist. Spart viel Rechenzeit auf iPhone/iPad.
  const c = h('canvas.embers');
  const ctx = c.getContext('2d');
  let raf = 0, last = 0, w = 0, hh = 0;
  const fract = (v) => v - Math.floor(v);
  const ro = new ResizeObserver(([e]) => {
    w = Math.round(e.contentRect.width); hh = Math.round(e.contentRect.height);
    c.width = w; c.height = hh;
  });
  ro.observe(c);
  const P = Array.from({ length: 18 }, (_, i) => {
    const seed = i * 12.9898;
    return { seed, speed: 0.02 + (Math.sin(seed) * 0.5 + 0.5) * 0.04, off: fract(seed * 0.618), fx: fract(seed * 0.377), r: 0.9 + fract(seed * 0.91) * 1.8, gold: i % 3 === 0 };
  });
  function frame(now) {
    if (!c.isConnected) { cancelAnimationFrame(raf); ro.disconnect(); return; }
    raf = requestAnimationFrame(frame);
    if (now - last < 66 || document.hidden || !w) return;
    last = now;
    ctx.clearRect(0, 0, w, hh);
    const t = now / 1000;
    for (const p of P) {
      const phase = fract(t * p.speed + p.off);
      const x = p.fx * w + Math.sin(t * 0.5 + p.seed) * 18;
      const y = hh * (1.05 - phase * 1.15);
      const a = Math.sin(phase * Math.PI) * 0.7;
      ctx.fillStyle = p.gold ? '#f5dba8' : '#ff9e2e';
      ctx.globalAlpha = a * 0.15; ctx.beginPath(); ctx.arc(x, y, p.r * 3.5, 0, 6.283); ctx.fill();
      ctx.globalAlpha = a; ctx.beginPath(); ctx.arc(x, y, p.r, 0, 6.283); ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  raf = requestAnimationFrame(frame);
  return c;
}

/** Navigationsleiste wie in der App: «‹ Zurück», Titel in der Mitte. */
export function navbar(title, back, right) {
  return h('div.navbar', {},
    h('button.back', { onclick: back }, h('b', {}, '‹'), 'Zurück'),
    h('div.ttl', {}, title || ''),
    h('div.right', {}, right || ''));
}

/** Laufschrift mit «NEWS» wie im Sport-TV. */
export function tvTicker(text) {
  return h('div.tvticker', {}, h('span.news', {}, 'NEWS'), h('div.run', {}, h('span', {}, text)));
}

export function liveDot(text) { return h('span.live', {}, h('b'), text); }

/** Paeckli-Grafik (PackArt.swift) als SVG. */
const PACK_THEMES = {
  normal: { band: ['#ff9e2e', '#ff6b00', '#bf4000'], ring: '#ff6b00', title: 'GRIZZLYS', tag: '#c7f254', tagText: '#000' },
  gold: { band: ['#fff1a8', '#f5c542', '#a8741a'], ring: '#f5c542', title: 'GOLD', tag: '#f5c542', tagText: '#1a1205' },
  legend: { band: ['#ffb36b', '#e8501e', '#7c1a06'], ring: '#ff7a2e', title: 'LEGENDEN', tag: '#ff7a2e', tagText: '#1a0800' },
  holo: { band: ['#7af0ff', '#b98bff', '#ff8ad8'], ring: '#b98bff', title: 'HOLO', tag: '#7af0ff', tagText: '#08101a' },
  camp: { band: ['#9be07a', '#3c9a4a', '#1d5a2a'], ring: '#5cc46a', title: 'CAMP', tag: '#9be07a', tagText: '#061a0a' },
  ultra: { band: ['#e8f6ff', '#7fb6d6', '#3f6f90'], ring: '#9fd8ff', title: 'ULTRA', tag: '#bfe6ff', tagText: '#04101a' },
  special: { band: ['#ffe28a', '#ffb020', '#c46a00'], ring: '#ffc63d', title: 'SPEZIAL', tag: '#ffc63d', tagText: '#1a1000' },
};
/** Welches Päckli passt zu diesen Belohnungs-Stickern? (Gold, Legenden, Holo, Camp, Ultra, sonst Spezial) */
export function rewardTheme(cards) {
  const kinds = new Set(cards.map((c) => (meta(c.id || c) || {}).kind));
  if (kinds.size === 1) {
    const k = [...kinds][0];
    if (k === 'goldv' || k === 'gold') return 'gold';
    if (k === 'legend') return 'legend';
    if (k === 'holo') return 'holo';
    if (k === 'camp') return 'camp';
    if (k === 'oneofone') return 'ultra';
  }
  return 'special';
}

export function packArt({ torn = false, theme = 'normal', count = 5 } = {}) {
  const T = PACK_THEMES[theme] || PACK_THEMES.normal;
  const W = 220, H = 320, c = 9;
  const teeth = Math.max(6, Math.floor(W / (c * 1.4))), step = W / teeth;
  let d = `M0 ${c}`;
  for (let i = 0; i < teeth; i++) d += ` L${i * step + step / 2} 0 L${(i + 1) * step} ${c}`;
  d += ` L${W} ${H - c}`;
  for (let i = 0; i < teeth; i++) d += ` L${W - i * step - step / 2} ${H} L${W - (i + 1) * step} ${H - c}`;
  d += ' Z';
  const tearH = H * 0.12;
  let td = `M0 ${c}`;
  for (let i = 0; i < teeth; i++) td += ` L${i * step + step / 2} 0 L${(i + 1) * step} ${c}`;
  td += ` L${W} ${tearH} L0 ${tearH} Z`;
  let ribs = '';
  for (let i = 0; i < 40; i++) ribs += `<rect x="${i * 5.5}" y="0" width="1.5" height="${tearH}" fill="rgba(255,255,255,.07)"/>`;
  const id = 'p' + Math.random().toString(36).slice(2, 8);
  const svg = `<svg class="packart" viewBox="0 0 ${W} ${H}" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="${id}a" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#212129"/><stop offset="1" stop-color="#0a0a0f"/></linearGradient>
    <linearGradient id="${id}b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${T.band[0]}"/><stop offset=".5" stop-color="${T.band[1]}"/><stop offset="1" stop-color="${T.band[2]}"/></linearGradient>
    <linearGradient id="${id}c" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".3" stop-color="#fff" stop-opacity="0"/><stop offset=".55" stop-color="#fff" stop-opacity=".08"/><stop offset=".75" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#fff" stop-opacity=".18"/></linearGradient>
    <linearGradient id="${id}d" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#40404d"/><stop offset="1" stop-color="#1f1f26"/></linearGradient>
    <clipPath id="${id}k"><path d="${d}"/></clipPath>
    <clipPath id="${id}l"><circle cx="110" cy="${H * 0.36}" r="38"/></clipPath>
  </defs>
  <g class="pbody" style="transition: transform .4s .35s ease-in, opacity .4s .35s; ${torn ? 'opacity:0;transform:translateY(30px) scale(.92)' : ''}">
    <path d="${d}" fill="url(#${id}a)"/>
    <g clip-path="url(#${id}k)">
      <path d="M0 ${H * 0.5} L${W} ${H * 0.3} L${W} ${H * 0.62} L0 ${H * 0.82} Z" fill="url(#${id}b)"/>
      ${[0, 1, 2].map((i) => `<line x1="0" y1="${H * 0.88 + i * H * 0.035}" x2="${W}" y2="${H * 0.68 + i * H * 0.035}" stroke="${i === 1 ? 'rgba(199,242,84,.8)' : 'rgba(255,107,0,.6)'}" stroke-width="1.4"/>`).join('')}
    </g>
    <text x="110" y="62" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="8.5" letter-spacing="1.5" fill="rgba(255,255,255,.65)">OFFIZIELLES STICKERALBUM</text>
    <circle cx="110" cy="${H * 0.36}" r="42" fill="#fff" style="filter: drop-shadow(0 0 12px ${T.ring})"/>
    <image href="icons/icon-512.png" x="72" y="${H * 0.36 - 38}" width="76" height="76" clip-path="url(#${id}l)" preserveAspectRatio="xMidYMid slice"/>
    <circle cx="110" cy="${H * 0.36}" r="42" fill="none" stroke="${T.ring}" stroke-width="3"/>
    <text x="110" y="${H * 0.36 + 82}" text-anchor="middle" font-family="Arial Narrow, system-ui" font-style="italic" font-weight="900" font-size="${T.title.length > 7 ? 32 : 40}" fill="#fff" style="filter: drop-shadow(0 2px 4px rgba(0,0,0,.5))">${T.title}</text>
    <text x="110" y="${H * 0.36 + 100}" text-anchor="middle" font-family="Arial Narrow, system-ui" font-style="italic" font-weight="900" font-size="13" letter-spacing="2" fill="#000">${theme === 'normal' ? 'SAISON 26/27' : 'PÄCKLI · GRIZZLYS'}</text>
    <path d="M${110 - 44} ${H - 50} L${110 + 49} ${H - 50} L${110 + 44} ${H - 28} L${110 - 49} ${H - 28} Z" fill="${T.tag}"/>
    <text x="110" y="${H - 34}" text-anchor="middle" font-family="Arial Narrow, system-ui" font-style="italic" font-weight="900" font-size="12" letter-spacing="1" fill="${T.tagText}">${count} STICKER</text>
    <path d="${d}" fill="url(#${id}c)"/>
    <path d="${d}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="1"/>
  </g>
  <g class="ptear" style="transform-origin: 0 0; transition: transform .6s ease-out, opacity .6s; ${torn ? 'opacity:0;transform:translate(90px,-110px) rotate(32deg)' : ''}">
    <path d="${td}" fill="url(#${id}d)"/>
    ${ribs}
    <line x1="8" y1="${tearH}" x2="${W - 8}" y2="${tearH}" stroke="#ff6b00" stroke-width="1.5" stroke-dasharray="5 4"/>
    <text x="110" y="${tearH - 6}" text-anchor="middle" font-family="system-ui" font-weight="800" font-size="7" letter-spacing="1.5" fill="rgba(255,255,255,.55)">HIER AUFREISSEN</text>
  </g>
</svg>`;
  const wrap = h('div.packart-wrap');
  wrap.innerHTML = svg;   // nur feste Werte, keine Daten
  wrap.tear = () => {
    const b = wrap.querySelector('.pbody'), t = wrap.querySelector('.ptear');
    t.style.opacity = '0'; t.style.transform = 'translate(90px,-110px) rotate(32deg)';
    b.style.opacity = '0'; b.style.transform = 'translateY(30px) scale(.92)';
  };
  return wrap;
}

/** Fortschrittsring (Album-Seitenleiste). */
export function progressRing(value, size = 62, stroke = 5, label) {
  const r = size / 2 - stroke, c = 2 * Math.PI * r;
  const el = h('div.ring', { style: { width: size + 'px', height: size + 'px' } });
  el.innerHTML = `<svg viewBox="0 0 ${size} ${size}"><circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="rgba(255,255,255,.12)" stroke-width="${stroke}"/>
    <circle cx="${size / 2}" cy="${size / 2}" r="${r}" fill="none" stroke="#ff6b00" stroke-linecap="round" stroke-width="${stroke}" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - Math.max(0, Math.min(1, value)))}"/></svg>`;
  el.append(h('span', {}, label));
  return el;
}

/** Kurze Erklärung beim ersten Öffnen eines Bereichs (danach nie wieder). */
export function firstTip(key, icon, title, lines) {
  const k = 'grz.tip.' + key;
  try {
    if (location.hostname === '127.0.0.1' && !localStorage.getItem('grz.tiptest')) return;   // lokale Tests: nur auf Wunsch
    if (localStorage.getItem(k)) return; localStorage.setItem(k, '1');
  } catch { return; }
  setTimeout(() => modal((box, close) => {
    box.classList.add('tip-box');
    box.append(h('div.tip-ic', {}, icon), h('div.display', { style: { fontSize: '24px' } }, title),
      h('ul.tip-list', {}, lines.map((l) => h('li', {}, l))),
      h('button.btn', { onclick: close }, 'Alles klar!'));
  }), 450);
}
