import { h, modal } from './ui.js?v=1796570244';
import { S, meta, count } from './store.js?v=1796570244';
import { stickerUrl, fill, pad3 } from './images.js?v=1796570244';
import { isShiny, SECTIONS, sectionOf, TOTAL } from './data.js?v=1796570244';

/** Sticker-Bildchen. opts: { count, number, onClick, height } */
export function stickerThumb(id, opts = {}) {
  const m = meta(id);
  const owned = opts.forceShow || count(id) > 0;
  const el = h('div.stk' + (m.landscape ? '.land' : '') + (owned && isShiny(m.kind) ? '.shiny' : ''), {
    onclick: opts.onClick, style: opts.height ? { height: opts.height + 'px' } : undefined,
  });
  if (owned) {
    if (m.has_image === false) el.append(h('div.missing-img', {}, 'Bild folgt'));
    else el.append(fill(h('img', { alt: '' }), stickerUrl(id, m)));
  } else {
    el.classList.add('empty');
    el.append(h('b', {}, id > TOTAL ? '★' : pad3(id)));
  }
  if (opts.number !== false) el.append(h('span.no', {}, id > TOTAL ? 'S' + (id - TOTAL) : String(id)));
  if (opts.count && count(id) > 1) el.append(h('span.cnt', {}, '×' + count(id)));
  return el;
}

/** Grosse Ansicht eines Stickers mit Wasserzeichen (Name des Betrachters). */
export function showSticker(id) {
  const m = meta(id);
  modal((box, close) => {
    box.style.width = 'min(720px, 100%)';
    const wm = h('div.wm');
    const who = (S.profile && (S.profile.display_name || S.profile.email)) || '';
    for (let i = 0; i < 40; i++) wm.append(h('span', {}, 'GRIZZLYS · ' + who));
    const big = stickerThumb(id, { number: false });
    big.style.height = 'min(62vh, 440px)';
    big.style.margin = '0 auto';
    big.append(wm);
    const sec = sectionOf(id);
    box.append(
      h('div', { style: { display: 'flex', gap: '20px', alignItems: 'center', flexWrap: 'wrap' } },
        big,
        h('div', { style: { flex: '1', minWidth: '180px' } },
          h('div.label', {}, id > TOTAL ? 'Spezial-Sticker' : 'Sticker ' + id),
          h('div.display', { style: { fontSize: '34px', margin: '6px 0' } }, count(id) > 0 ? m.caption : '???'),
          h('div.muted', {}, sec >= 0 ? SECTIONS[sec].title : 'Spezialseite'),
          h('div', { style: { marginTop: '14px' } }, count(id) === 0 ? 'Fehlt dir noch.' : count(id) === 1 ? 'Du hast ihn 1×.' : `Du hast ihn ${count(id)}× (${count(id) - 1} zum Tauschen).`),
          h('button.btn.ghost', { style: { marginTop: '18px' }, onclick: close }, 'Schliessen'))),
    );
  });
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

export function header(title, { back, right } = {}) {
  return h('div.topbar', {},
    back ? h('button.iconbtn', { onclick: back, 'aria-label': 'Zurück' }, '‹') : null,
    h('h2.display.title', {}, title),
    h('div.spacer'),
    right || null);
}
