// Laedt Bilder nur ueber die angemeldete Sitzung aus dem privaten Speicher.
// Es gibt keine oeffentlichen Bild-Adressen: jedes Bild wird als Blob geholt und nur im Speicher gehalten.
import { downloadImage } from './sb.js?v=1796584093';
import { SPECIAL_IDS } from './data.js?v=1796584093';

const cache = new Map();   // Pfad -> Promise<objectURL|null>
let active = 0;
const queue = [];

function pump() {
  while (active < 6 && queue.length) {
    const job = queue.shift();
    active++;
    job().finally(() => { active--; pump(); });
  }
}

export function imageUrl(path) {
  if (!cache.has(path)) {
    cache.set(path, new Promise((resolve) => {
      queue.push(async () => {
        try { resolve(URL.createObjectURL(await downloadImage(path))); }
        catch { cache.delete(path); resolve(null); }
      });
      pump();
    }));
  }
  return cache.get(path);
}

export function clearImages() {
  for (const p of cache.values()) p.then((u) => u && URL.revokeObjectURL(u));
  cache.clear();
}

export const pad3 = (n) => String(n).padStart(3, '0');

export function stickerUrl(id, meta) {
  if (SPECIAL_IDS.includes(id)) return specialUrl(id, meta);
  if (meta && meta.has_image === false) return Promise.resolve(null);
  return imageUrl(`stickers/${pad3(id)}.jpg`);
}

export const spreadUrl = (name) => imageUrl(`spreads/${name}.jpg`);

/** Setzt ein Bild auf ein <img>, sobald es geladen ist. */
export function fill(img, promise) {
  img.draggable = false;
  promise.then((u) => { if (u) { img.src = u; img.classList.add('ready'); } else img.classList.add('missing'); });
  return img;
}

// ------------------------------------------------------------ Spezial-Sticker zeichnen
const W = 341, H = 471;

function loadEl(url) {
  return new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
}

function cover(ctx, img, x, y, w, h, sx = 0, sy = 0, sw = img.width, sh = img.height) {
  const s = Math.max(w / sw, h / sh);
  const dw = sw * s, dh = sh * s;
  ctx.drawImage(img, sx, sy, sw, sh, x + (w - dw) / 2, y + (h - dh) * 0.3, dw, dh);
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function frame(ctx, w, h, colors, width) {
  ctx.save();
  rr(ctx, 0, 0, w, h, 18);
  rr(ctx, width, width, w - 2 * width, h - 2 * width, 10);
  ctx.clip('evenodd');
  const g = ctx.createLinearGradient(0, 0, w, h);
  colors.forEach((c, i) => g.addColorStop(i / (colors.length - 1), c));
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  ctx.restore();
}

function text(ctx, s, font, color, x, y, spacing = 0, shadow = true) {
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = spacing + 'px';
  if (shadow) { ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(s, x + 1.5, y + 2); }
  ctx.fillStyle = color;
  ctx.fillText(s, x, y);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function canvasUrl(c) {
  return new Promise((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.9));
}

const SPECIAL_SRC = {
  152: { kind: 'gold', src: 'stickers/084.jpg' },
  153: { kind: 'gold', src: 'stickers/086.jpg' },
  154: { kind: 'gold', src: 'stickers/065.jpg', crop: [95 / 471, 15 / 341, 170 / 471, 235 / 341] },
  155: { kind: 'gold', src: 'stickers/115.jpg' },
  156: { kind: 'fizzy', src: 'specials/fizzy_jarin.jpg' },
  157: { kind: 'fizzy', src: 'specials/fizzy_levin.jpg' },
  158: { kind: 'fizzy', src: 'specials/fizzy_joris.jpg' },
  159: { kind: 'trio', src: 'specials/fizzy_bg.jpg' },
};

function specialUrl(id, meta) {
  const key = 'special:' + id;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const def = SPECIAL_SRC[id];
      const baseUrl = await imageUrl(def.src);
      if (!baseUrl) return null;
      const base = await loadEl(baseUrl);
      const name = (meta && meta.caption ? meta.caption : '').toUpperCase();
      return canvasUrl(def.kind === 'gold' ? drawGold(base, def, name) : def.kind === 'trio' ? drawTrio(base) : drawFizzy(base, id, name));
    })().catch(() => { cache.delete(key); return null; }));
  }
  return cache.get(key);
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w * 2; c.height = h * 2;
  const ctx = c.getContext('2d');
  ctx.scale(2, 2);
  return [c, ctx];
}

function drawGold(base, def, name) {
  const [c, ctx] = canvas(W, H);
  const g1 = '#ffdb6b', g2 = '#c78c1f', g3 = '#fff5bf';
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  rr(ctx, 14, 14, W - 28, H - 28, 10); ctx.clip();
  if (def.crop) {
    const [cx, cy, cw, ch] = def.crop;
    cover(ctx, base, 14, 14, W - 28, H - 28, cx * base.width, cy * base.height, cw * base.width, ch * base.height);
  } else cover(ctx, base, 14, 14, W - 28, H - 28);
  ctx.globalCompositeOperation = 'color';
  ctx.fillStyle = 'rgba(199,140,31,.55)'; ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.globalCompositeOperation = 'soft-light';
  const lg = ctx.createLinearGradient(0, 0, W, H);
  lg.addColorStop(0, 'rgba(255,245,191,.9)'); lg.addColorStop(0.5, 'rgba(199,140,31,.2)'); lg.addColorStop(1, 'rgba(255,219,107,.8)');
  ctx.fillStyle = lg; ctx.fillRect(14, 14, W - 28, H - 28);
  ctx.globalCompositeOperation = 'source-over';
  const band = ctx.createLinearGradient(0, H - 106, 0, H - 14);
  band.addColorStop(0, 'rgba(0,0,0,0)'); band.addColorStop(1, 'rgba(0,0,0,.9)');
  ctx.fillStyle = band; ctx.fillRect(14, H - 106, W - 28, 92);
  ctx.restore();
  frame(ctx, W, H, [g3, g1, g2, g1, g3], 14);
  text(ctx, 'GOLD', '900 15px system-ui, sans-serif', g1, W / 2, H - 84, 6);
  text(ctx, name, '900 25px system-ui, sans-serif', '#fff', W / 2, H - 56);
  text(ctx, 'GRIZZLYS 2026/27', '800 10px system-ui, sans-serif', g3, W / 2, H - 32, 3, false);
  const bg = ctx.createLinearGradient(W - 74, 24, W - 24, 74);
  bg.addColorStop(0, g3); bg.addColorStop(1, g2);
  ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(W - 49, 49, 25, 0, Math.PI * 2); ctx.fill();
  text(ctx, '★', '900 28px system-ui, sans-serif', '#fff', W - 49, 50);
  return c;
}

function bubbles(ctx, seed, x, y, w, h, n) {
  let s = seed * 7919 + 17;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < n; i++) {
    const r = 3 + rnd() * 11, bx = x + rnd() * w, by = y + rnd() * h * 0.75;
    ctx.beginPath(); ctx.arc(bx + r, by + r, r, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
    ctx.lineWidth = 1.6; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx + r * 0.7, by + r * 0.6, r * 0.22, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fill();
  }
}

function slice(ctx, x, y, r) {
  ctx.fillStyle = '#ff8a00'; ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffc759'; ctx.beginPath(); ctx.arc(x, y, r - 5, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 2;
  for (let k = 0; k < 8; k++) {
    const a = k * Math.PI / 4;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * (r - 5), y + Math.sin(a) * (r - 5)); ctx.stroke();
  }
}

function drawFizzy(base, id, name) {
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#063'; ctx.fillRect(0, 0, W, H);
  ctx.save();
  rr(ctx, 13, 13, W - 26, H - 26, 10); ctx.clip();
  cover(ctx, base, 13, 13, W - 26, H - 26);
  bubbles(ctx, id, 13, 13, W - 26, H - 26, 26);
  const band = ctx.createLinearGradient(0, H - 117, 0, H - 13);
  band.addColorStop(0, 'rgba(61,199,255,0)'); band.addColorStop(0.35, 'rgba(61,199,255,.95)'); band.addColorStop(1, '#0d66d9');
  ctx.fillStyle = band; ctx.fillRect(13, H - 117, W - 26, 104);
  ctx.restore();
  frame(ctx, W, H, ['#ff8a00', '#ff5c9e', '#3dc7ff', '#ffe033', '#ff8a00'], 13);
  text(ctx, 'FIZZY BROS', 'italic 900 30px system-ui, sans-serif', '#fff', W / 2, H - 66, 1);
  text(ctx, name, '800 16px system-ui, sans-serif', '#ffe033', W / 2, H - 36, 2);
  slice(ctx, 47, 47, 23);
  return c;
}

function drawTrio(base) {
  const w = 471, h = 341;
  const [c, ctx] = canvas(w, h);
  ctx.save();
  rr(ctx, 13, 13, w - 26, h - 26, 10); ctx.clip();
  cover(ctx, base, 13, 13, w - 26, h - 26);
  bubbles(ctx, 159, 13, 13, w - 26, h - 26, 30);
  const band = ctx.createLinearGradient(0, h - 100, 0, h - 13);
  band.addColorStop(0, 'rgba(255,92,158,0)'); band.addColorStop(1, 'rgba(255,92,158,.95)');
  ctx.fillStyle = band; ctx.fillRect(13, h - 100, w - 26, 87);
  ctx.restore();
  frame(ctx, w, h, ['#ffe033', '#ff8a00', '#ff5c9e', '#3dc7ff', '#ffe033'], 13);
  text(ctx, 'FIZZY BROS', 'italic 900 38px system-ui, sans-serif', '#fff', w / 2, h - 62, 1);
  text(ctx, 'DAS TRIO · SUPER SELTEN', '800 14px system-ui, sans-serif', '#ffe033', w / 2, h - 32, 3);
  slice(ctx, 50, 50, 24); slice(ctx, w - 50, 50, 24);
  return c;
}
