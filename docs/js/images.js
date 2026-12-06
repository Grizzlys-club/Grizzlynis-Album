// Laedt Bilder nur ueber die angemeldete Sitzung aus dem privaten Speicher.
// Es gibt keine oeffentlichen Bild-Adressen: jedes Bild wird als Blob geholt und nur im Speicher gehalten.
import { downloadImage } from './sb.js?v=1796586470';
import { SPECIAL_IDS } from './data.js?v=1796586470';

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

function rr(ctx, x, y, w, h, r, fresh = true) {
  if (fresh) ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function frame(ctx, w, h, colors, width) {
  ctx.save();
  rr(ctx, 0, 0, w, h, 18);
  rr(ctx, width, width, w - 2 * width, h - 2 * width, 10, false);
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

// Quellen wie in der App (Specials.swift): Gold aus den normalen Fotos, Fizzy aus eigenen Bildern.
const SPECIAL_SRC = {
  152: { kind: 'gold', src: 'stickers/084.jpg' },
  153: { kind: 'gold', src: 'stickers/086.jpg' },
  154: { kind: 'gold', src: 'stickers/065.jpg', crop: [95 / 471, 15 / 341, 170 / 471, 235 / 341] },
  155: { kind: 'gold', src: 'stickers/115.jpg' },
  156: { kind: 'fizzy', n: 1 },
  157: { kind: 'fizzy', n: 2 },
  158: { kind: 'fizzy', n: 3 },
  159: { kind: 'trio' },
  160: { kind: 'gold', src: 'stickers/094.jpg', crop: [172 / 471, 30 / 341, 156 / 471, 222 / 341] },
  161: { kind: 'gold', src: 'stickers/141.jpg' },
  162: { kind: 'gold', src: 'stickers/074.jpg' },
  163: { kind: 'gold', src: 'stickers/117.jpg' },
  164: { kind: 'gold', src: 'stickers/120.jpg' },
};
const FIZZY_FILES = ['jarin', 'levin', 'joris'];

async function loadPath(path) {
  const u = await imageUrl(path);
  if (!u) return null;
  try { return await loadEl(u); } catch { return null; }
}

function specialUrl(id, meta) {
  const key = 'special:' + id;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      const def = SPECIAL_SRC[id];
      if (!def) return null;
      const name = ((meta && (meta.full_name || meta.caption)) || '').toUpperCase();
      let c;
      if (def.kind === 'gold') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawGold(base, def, name);
      } else if (def.kind === 'trio') {
        c = await drawTrio();
      } else {
        c = await drawFizzyPlayer(def.n, name);
      }
      return c ? canvasUrl(c) : null;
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

const SYS = 'system-ui, -apple-system, "SF Pro Display", "Helvetica Neue", Arial, sans-serif';

// ---------------- Gold: Premium-Karte (Metallrahmen, Goldfoto, Strahlen, Glitzer, Namensplatte)
const PLAYER_CROP = [96 / 341, 26 / 471, 172 / 341, 262 / 471];   // ohne Team-Band links und ohne gedruckten Namen

/** Foto in Gold umfaerben (Verlaufs-Abbildung), mit etwas Originalfarbe fuer Leben im Gesicht. */
function goldPhoto(base, crop, w, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 2); c.height = Math.round(h * 2);
  const x = c.getContext('2d');
  const [cx, cy, cw, ch] = crop || PLAYER_CROP;
  const sx = cx * base.width, sy = cy * base.height, sw = cw * base.width, sh = ch * base.height;
  const sc = Math.max(c.width / sw, c.height / sh);
  const dw = sw * sc, dh = sh * sc;
  x.drawImage(base, sx, sy, sw, sh, (c.width - dw) / 2, (c.height - dh) * 0.25, dw, dh);
  const img = x.getImageData(0, 0, c.width, c.height), d = img.data;
  const stops = [[0, 18, 10, 2], [0.35, 92, 56, 10], [0.62, 196, 140, 38], [0.82, 246, 210, 112], [1, 255, 249, 222]];
  const lut = new Uint8ClampedArray(256 * 3);
  for (let i = 0; i < 256; i++) {
    const t = i / 255;
    let k = 0; while (k < stops.length - 2 && t > stops[k + 1][0]) k++;
    const [t0, r0, g0, b0] = stops[k], [t1, r1, g1, b1] = stops[k + 1];
    const f = Math.min(1, Math.max(0, (t - t0) / (t1 - t0)));
    lut[i * 3] = r0 + (r1 - r0) * f; lut[i * 3 + 1] = g0 + (g1 - g0) * f; lut[i * 3 + 2] = b0 + (b1 - b0) * f;
  }
  const keep = 0.3;
  for (let i = 0; i < d.length; i += 4) {
    let l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    l = Math.min(255, Math.max(0, (l - 128) * 1.12 + 132)) | 0;
    d[i] = lut[l * 3] * (1 - keep) + d[i] * keep;
    d[i + 1] = lut[l * 3 + 1] * (1 - keep) + d[i + 1] * keep;
    d[i + 2] = lut[l * 3 + 2] * (1 - keep) + d[i + 2] * keep * 0.7;
  }
  x.putImageData(img, 0, 0);
  return c;
}

function sparkle(ctx, x, y, r, a = 1) {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = a;
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.6);
  g.addColorStop(0, 'rgba(255,250,220,.9)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r * 1.6, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fffbe6';
  ctx.beginPath();
  for (let k = 0; k < 8; k++) {
    const ang = k * Math.PI / 4, rad = k % 2 === 0 ? r : r * 0.18;
    ctx.lineTo(Math.cos(ang) * rad, Math.sin(ang) * rad);
  }
  ctx.closePath(); ctx.fill();
  ctx.restore();
}

function metal(ctx, x0, y0, x1, y1) {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  [['#6e440a', 0], ['#f6dc84', 0.12], ['#b98516', 0.26], ['#fff3c0', 0.4], ['#a46c0e', 0.55], ['#f3cf68', 0.7], ['#fff8d8', 0.82], ['#7a4c0c', 1]]
    .forEach(([c, t]) => g.addColorStop(t, c));
  return g;
}

function drawGold(base, def, name) {
  const [c, ctx] = canvas(W, H);
  const F = 16;                       // Rahmenbreite
  const win = { x: F + 6, y: F + 6, w: W - 2 * F - 12, h: 356 };
  // Grund
  let g = ctx.createRadialGradient(W / 2, H * 0.35, 10, W / 2, H * 0.4, H * 0.75);
  g.addColorStop(0, '#3b2706'); g.addColorStop(1, '#050301');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Foto-Fenster
  ctx.save();
  rr(ctx, win.x, win.y, win.w, win.h + 40, 12); ctx.clip();
  // Strahlen hinter dem Foto
  ctx.save(); ctx.translate(W / 2, win.y + 120);
  for (let k = 0; k < 24; k++) {
    ctx.rotate(Math.PI / 12);
    ctx.fillStyle = k % 2 ? 'rgba(255,214,110,.10)' : 'rgba(255,240,190,.05)';
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -420); ctx.lineTo(22, -420); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  const crop = def.crop || PLAYER_CROP;
  const ph = goldPhoto(base, crop, win.w, win.h + 40);
  ctx.globalCompositeOperation = 'source-over';
  ctx.drawImage(ph, win.x, win.y, win.w, win.h + 40);
  // Glanz-Diagonalen
  ctx.globalCompositeOperation = 'screen';
  for (const [o, wdt, al] of [[-60, 70, 0.22], [40, 18, 0.18], [150, 40, 0.12]]) {
    const lg = ctx.createLinearGradient(o, 0, o + wdt + 200, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,248,215,${al})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg;
    ctx.beginPath(); ctx.moveTo(o, win.y); ctx.lineTo(o + wdt, win.y); ctx.lineTo(o + wdt + 200, win.y + win.h + 40); ctx.lineTo(o + 200, win.y + win.h + 40); ctx.closePath(); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  // Vignette und Abdunklung nach unten
  g = ctx.createLinearGradient(0, win.y + win.h - 110, 0, win.y + win.h + 40);
  g.addColorStop(0, 'rgba(8,5,1,0)'); g.addColorStop(1, 'rgba(8,5,1,.95)');
  ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h + 40);
  g = ctx.createRadialGradient(W / 2, win.y + win.h * 0.45, win.w * 0.35, W / 2, win.y + win.h * 0.45, win.w * 0.95);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.45)');
  ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h + 40);
  ctx.restore();
  // Innenkante des Fensters (gravierte Goldlinie)
  rr(ctx, win.x, win.y, win.w, win.h + 40, 12);
  ctx.lineWidth = 2; ctx.strokeStyle = metal(ctx, 0, 0, W, H); ctx.stroke();

  // Namensplatte
  const py = H - F - 86;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(F + 2, py + 14); ctx.lineTo(W / 2 - 46, py + 14); ctx.lineTo(W / 2 - 30, py); ctx.lineTo(W / 2 + 30, py); ctx.lineTo(W / 2 + 46, py + 14);
  ctx.lineTo(W - F - 2, py + 14); ctx.lineTo(W - F - 2, H - F - 2); ctx.lineTo(F + 2, H - F - 2); ctx.closePath();
  g = ctx.createLinearGradient(0, py, 0, H - F);
  g.addColorStop(0, '#1d1404'); g.addColorStop(0.5, '#0b0702'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = -4; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2.5; ctx.strokeStyle = metal(ctx, 0, py, W, py); ctx.stroke();
  ctx.restore();
  // Abzeichen in der Kerbe
  ctx.save();
  ctx.font = `900 10px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = metal(ctx, W / 2 - 30, 0, W / 2 + 30, 0); ctx.fillText('★ GOLD ★', W / 2 + 1.5, py + 9);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  // Name: gross, kursiv, Goldverlauf mit dunkler Kontur
  let px = 30;
  const nameFont = (p) => `italic 900 ${p}px "SF Pro Display Condensed", "Arial Narrow", ${SYS}`;
  ctx.font = nameFont(px);
  if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  while (px > 14 && ctx.measureText(name).width > W - 2 * F - 30) { px--; ctx.font = nameFont(px); }
  const ny = py + 44;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5; ctx.strokeStyle = '#000'; ctx.strokeText(name, W / 2, ny + 1);
  g = ctx.createLinearGradient(0, ny - px / 2, 0, ny + px / 2);
  g.addColorStop(0, '#fffbe8'); g.addColorStop(0.45, '#ffd970'); g.addColorStop(0.55, '#c98a12'); g.addColorStop(1, '#ffe7a0');
  ctx.fillStyle = g; ctx.fillText(name, W / 2, ny);
  if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
  ctx.font = `800 8.5px ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2.6px';
  ctx.fillStyle = 'rgba(255,226,150,.8)'; ctx.fillText('GOLD-KOLLEKTION · GRIZZLYS 26/27', W / 2 + 1.3, py + 70);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';

  // Metallrahmen mit Fase
  ctx.save();
  rr(ctx, 0, 0, W, H, 18); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10, false); ctx.clip('evenodd');
  ctx.fillStyle = metal(ctx, 0, 0, W, H); ctx.fillRect(0, 0, W, H);
  // feine Gravur
  ctx.globalAlpha = 0.12; ctx.strokeStyle = '#3a2404'; ctx.lineWidth = 1;
  for (let k = -H; k < W; k += 5) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + H, H); ctx.stroke(); }
  ctx.globalAlpha = 1;
  // Glanzstreifen
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (const o of [-30, 150]) { ctx.beginPath(); ctx.moveTo(o, 0); ctx.lineTo(o + 22, 0); ctx.lineTo(o + 22 + H * 0.45, H); ctx.lineTo(o + H * 0.45, H); ctx.closePath(); ctx.fill(); }
  ctx.restore();
  rr(ctx, 1, 1, W - 2, H - 2, 17); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,250,225,.9)'; ctx.stroke();
  rr(ctx, F - 1, F - 1, W - 2 * F + 2, H - 2 * F + 2, 11); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(60,36,4,.85)'; ctx.stroke();
  rr(ctx, F + 1.5, F + 1.5, W - 2 * F - 3, H - 2 * F - 3, 9); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,240,190,.55)'; ctx.stroke();
  // Diamanten in den Ecken
  for (const [x, y] of [[F / 2, F / 2], [W - F / 2, F / 2], [F / 2, H - F / 2], [W - F / 2, H - F / 2]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4);
    ctx.fillStyle = '#fff7d1'; ctx.fillRect(-4, -4, 8, 8);
    ctx.strokeStyle = '#8a5a0c'; ctx.lineWidth = 1; ctx.strokeRect(-4, -4, 8, 8);
    ctx.restore();
  }
  // Medaillon oben rechts
  const mx = W - F - 32, my = F + 32;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 10; ctx.shadowOffsetY = 3;
  ctx.beginPath(); ctx.arc(mx, my, 24, 0, Math.PI * 2); ctx.fillStyle = metal(ctx, mx - 24, my - 24, mx + 24, my + 24); ctx.fill();
  ctx.restore();
  ctx.beginPath(); ctx.arc(mx, my, 18, 0, Math.PI * 2);
  g = ctx.createRadialGradient(mx - 6, my - 6, 2, mx, my, 20); g.addColorStop(0, '#ffe9a6'); g.addColorStop(1, '#9b650c');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,248,220,.9)'; ctx.stroke();
  ctx.font = `900 22px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(80,48,4,.6)'; ctx.fillText('★', mx + 1, my + 2);
  ctx.fillStyle = '#fffdf2'; ctx.fillText('★', mx, my + 1);
  // Glitzer
  for (const [x, y, r, a] of [[42, 60, 9, 0.95], [W - 70, 120, 6, 0.8], [60, 250, 5, 0.7], [W - 48, 300, 8, 0.9], [W / 2 + 40, 48, 4, 0.7], [90, 352, 6, 0.85], [W - 30, H - 120, 5, 0.9]]) sparkle(ctx, x, y, r, a);
  return c;
}

/** Schrift so waehlen, dass der Name auf den Sticker passt (wie minimumScaleFactor). */
function fitText(ctx, s, weight, size, maxW) {
  let px = size;
  ctx.font = `${weight} ${px}px ${SYS}`;
  while (px > 12 && ctx.measureText(s).width > maxW) { px -= 1; ctx.font = `${weight} ${px}px ${SYS}`; }
}

// ---------------- Fizzy Bros (FizzyArt.swift)
const AQUA = [61, 199, 255], PINK = [255, 92, 158], ORANGE = [255, 138, 0], LEMON = [255, 224, 51];
const rgba = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

/** Gleicher Zufall wie in der App (64-Bit-LCG), damit die Blasen am selben Ort sind. */
function lcg(seed) {
  let st = BigInt(seed);
  const M = (1n << 64n) - 1n;
  return () => { st = (st * 6364136223846793005n + 1442695040888963407n) & M; return Number((st >> 33n) % 10000n) / 10000; };
}

let fizzyBgP = null;
function fizzyBackground() {
  if (!fizzyBgP) fizzyBgP = (async () => {
    const img = await loadPath('specials/fizzy_bg.jpg');
    if (!img) { fizzyBgP = null; return null; }
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const x = c.getContext('2d');
    x.filter = 'blur(1.2px)';
    x.drawImage(img, 0, 0);
    return c;
  })();
  return fizzyBgP;
}

const cutouts = new Map();
function cutout(n) {
  if (!cutouts.has(n)) cutouts.set(n, (async () => {
    const f = FIZZY_FILES[n - 1];
    return (await loadPath(`specials/fizzy_${f}_cut.webp`)) || (await loadPath(`specials/fizzy_${f}_cut.png`));
  })());
  return cutouts.get(n);
}

function drawBackground(ctx, r, centerX, bg) {
  const base = ctx.createLinearGradient(0, r.y, 0, r.y + r.h);
  base.addColorStop(0, '#fff'); base.addColorStop(0.6, rgba(AQUA, 0.55)); base.addColorStop(1, 'rgb(217,242,255)');
  ctx.fillStyle = base; ctx.fillRect(r.x, r.y, r.w, r.h);
  if (bg) {
    const pw = bg.width, ph = bg.height * 0.84;
    const srcW = pw * (r.w > r.h ? 0.62 : 0.42);
    const sx = Math.min(Math.max(0, centerX * pw - srcW / 2), pw - srcW);
    const destH = r.w * ph / srcW;
    ctx.drawImage(bg, sx, 0, srcW, ph, r.x, r.y, r.w, destH);
    const fade = ctx.createLinearGradient(0, r.y + destH - destH * 0.35, 0, r.y + destH);
    fade.addColorStop(0, rgba(AQUA, 0)); fade.addColorStop(1, 'rgb(204,237,255)');
    ctx.fillStyle = fade; ctx.fillRect(r.x, r.y + destH - destH * 0.35, r.w, r.h);
  }
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(r.x, r.y, r.w, r.h);
}

function fizzyBubbles(ctx, r, count, seed, alpha) {
  const rnd = lcg(seed * 7919 + 17);
  for (let i = 0; i < count; i++) {
    const rad = 3 + rnd() * 10;
    const bx = r.x + rnd() * r.w, by = r.y + rnd() * r.h * 0.8;
    ctx.beginPath(); ctx.arc(bx + rad, by + rad, rad, 0, Math.PI * 2);
    ctx.fillStyle = rgba(AQUA, 0.18 * alpha); ctx.fill();
    ctx.lineWidth = 1.4; ctx.strokeStyle = `rgba(255,255,255,${0.9 * alpha})`; ctx.stroke();
    ctx.beginPath(); ctx.arc(bx + rad * 0.45 + rad * 0.21, by + rad * 0.35 + rad * 0.21, rad * 0.21, 0, Math.PI * 2);
    ctx.fillStyle = `rgba(255,255,255,${0.95 * alpha})`; ctx.fill();
  }
}

function streak(ctx, r, from, to, y, height) {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r.x - 20, y + height * 0.55); ctx.lineTo(r.x + r.w + 20, y - height * 0.45);
  ctx.lineTo(r.x + r.w + 20, y + height * 0.05); ctx.lineTo(r.x - 20, y + height * 1.05); ctx.closePath();
  ctx.clip();
  const g = ctx.createLinearGradient(r.x, y, r.x + r.w, y);
  g.addColorStop(0, rgba(from, 0.85)); g.addColorStop(1, rgba(to, 0.85));
  ctx.fillStyle = g; ctx.fillRect(r.x - 20, y - height, r.w + 40, height * 3);
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(r.x - 20, y + height * 0.55); ctx.lineTo(r.x + r.w + 20, y - height * 0.45); ctx.stroke();
  ctx.restore();
}

function watermark(ctx, s, r, size) {
  ctx.save();
  ctx.translate(r.x + r.w / 2, r.y + r.h * 0.36);
  ctx.rotate(-0.2);
  ctx.font = `italic 900 ${size}px "SF Pro Display Condensed", "Arial Narrow", ${SYS}`;
  if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillText(s, 0, 0);
  ctx.lineWidth = size * 0.025; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText(s, 0, 0);
  if ('fontStretch' in ctx) ctx.fontStretch = 'normal';
  ctx.restore();
}

function drawFitted(ctx, img, rect) {
  const s = Math.min(rect.w / img.width, rect.h / img.height);
  const w = img.width * s, h = img.height * s;
  const x = rect.x + rect.w / 2 - w / 2, y = rect.y + rect.h - h;
  ctx.save();
  ctx.shadowColor = rgba(AQUA, 0.9); ctx.shadowBlur = 22 * 2;
  ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  ctx.save();
  ctx.shadowColor = '#fff'; ctx.shadowBlur = 4 * 2;
  for (let k = 0; k < 3; k++) ctx.drawImage(img, x, y, w, h);
  ctx.restore();
  ctx.drawImage(img, x, y, w, h);
}

function boxPhoto(ctx, img, rect, inset, radius) {
  ctx.save();
  const b = { x: rect.x + inset[0], y: rect.y + inset[1], w: rect.w - 2 * inset[0], h: rect.h - 2 * inset[1] };
  rr(ctx, b.x, b.y, b.w, b.h, radius); ctx.clip();
  cover(ctx, img, b.x, b.y, b.w, b.h);
  ctx.restore();
}

function wordmarkBand(ctx, r, height, title, titleSize, sub) {
  const top = r.y + r.h - height;
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(r.x, top + 10); ctx.lineTo(r.x + r.w, top - 6); ctx.lineTo(r.x + r.w, r.y + r.h); ctx.lineTo(r.x, r.y + r.h); ctx.closePath();
  ctx.shadowColor = 'rgba(0,0,0,.25)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = -6;
  ctx.fillStyle = 'rgba(255,255,255,.94)'; ctx.fill();
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = rgba(ORANGE); ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(r.x, top + 10); ctx.lineTo(r.x + r.w, top - 6); ctx.stroke();
  ctx.restore();
  const th = titleSize * 1.19, sh = 12 * 1.19;
  const total = th + sh - 6;
  const ty = r.y + r.h - height / 2 - total / 2 + 2;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `400 ${titleSize}px ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '-0.5px';
  ctx.fillStyle = '#000'; ctx.fillText(title, r.x + r.w / 2, ty + th / 2);
  ctx.font = `800 12px ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillStyle = rgba(ORANGE); ctx.fillText(sub, r.x + r.w / 2, ty + th - 6 + sh / 2);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function pill(ctx, s, x, y, color, width) {
  ctx.font = `900 11px ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1.5px';
  const w = width || ctx.measureText(s).width + 18;
  rr(ctx, x, y, w, 22, 11); ctx.fillStyle = rgba(color); ctx.fill();
  rr(ctx, x + 0.75, y + 0.75, w - 1.5, 20.5, 10.25); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.fillText(s, x + w / 2 + 0.75, y + 11.5);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

function holoFrame(ctx, w, h, width) {
  ctx.save();
  rr(ctx, 0, 0, w, h, 18); rr(ctx, width, width, w - 2 * width, h - 2 * width, 10, false);
  ctx.clip('evenodd');
  const g = ctx.createLinearGradient(0, 0, w, h);
  [ORANGE, PINK, AQUA, LEMON, ORANGE, PINK].forEach((c, i) => g.addColorStop(i / 5, rgba(c)));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let k = 0; k < 4; k++) {
    const x = k * w / 3 - 40;
    ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 26, 0); ctx.lineTo(x + 26 + h * 0.4, h); ctx.lineTo(x + h * 0.4, h); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  rr(ctx, width, width, w - 2 * width, h - 2 * width, 10);
  ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
}

async function drawFizzyPlayer(n, name) {
  const [bg, cut, photo] = await Promise.all([fizzyBackground(), cutout(n), loadPath(`specials/fizzy_${FIZZY_FILES[n - 1]}.jpg`)]);
  if (!cut && !photo) return null;
  const [c, ctx] = canvas(W, H);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
  const r = { x: 12, y: 12, w: W - 24, h: H - 24 };
  ctx.save();
  rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.clip();
  drawBackground(ctx, r, [0.31, 0.47, 0.66][n - 1], bg);
  fizzyBubbles(ctx, r, 18, n * 31, 0.7);
  streak(ctx, r, ORANGE, PINK, r.y + r.h * 0.42, 120);
  watermark(ctx, 'FIZZY', r, 120);
  const pr = { x: r.x - 30, y: r.y + 34, w: r.w + 60, h: r.h - 34 - 66 };
  if (cut) drawFitted(ctx, cut, pr);
  else boxPhoto(ctx, photo, pr, [30, 10], 14);
  fizzyBubbles(ctx, r, 7, n * 97 + 5, 0.95);
  wordmarkBand(ctx, r, 72, 'Fizzy Bros', 40, name);
  ctx.restore();
  pill(ctx, 'SPEZIAL', 24, 24, AQUA);
  pill(ctx, `${n}/3`, W - 24 - 44, 24, ORANGE, 44);
  holoFrame(ctx, W, H, 12);
  return c;
}

async function drawTrio() {
  const w = 471, h = 341;
  const [bg, ...rest] = await Promise.all([fizzyBackground(), cutout(1), cutout(2), cutout(3),
    ...FIZZY_FILES.map((f) => loadPath(`specials/fizzy_${f}.jpg`))]);
  const cuts = rest.slice(0, 3), photos = rest.slice(3);
  const [c, ctx] = canvas(w, h);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
  const r = { x: 12, y: 12, w: w - 24, h: h - 24 };
  ctx.save();
  rr(ctx, r.x, r.y, r.w, r.h, 10); ctx.clip();
  drawBackground(ctx, r, 0.5, bg);
  fizzyBubbles(ctx, r, 22, 7, 0.7);
  streak(ctx, r, PINK, ORANGE, r.y + r.h * 0.36, 100);
  watermark(ctx, 'FIZZY BROS', r, 96);
  for (const i of [0, 2, 1]) {
    const pw = i === 1 ? 230 : 200, ph = i === 1 ? 272 : 240;
    const cx = r.x + r.w * [0.2, 0.5, 0.8][i];
    const rect = { x: cx - pw / 2, y: r.y + r.h - 62 - ph, w: pw, h: ph };
    if (cuts[i]) drawFitted(ctx, cuts[i], rect);
    else if (photos[i]) boxPhoto(ctx, photos[i], rect, [26, 8], 12);
  }
  fizzyBubbles(ctx, r, 9, 99, 0.95);
  wordmarkBand(ctx, r, 64, 'Fizzy Bros', 40, 'DAS TRIO · ULTRA SELTEN');
  ctx.restore();
  pill(ctx, 'ULTRA', 24, 24, PINK);
  holoFrame(ctx, w, h, 12);
  return c;
}

// ---------------- Spezialseite im Album (SpecialPageBackground)
/** Zeichnet den Hintergrund der Spezial-Doppelseite (links Gold, rechts Fizzy Bros) wie in der App. */
export function drawSpecialPage(ctx, Wd, Hd) {
  const u = Hd / 340;   // App-Punkte -> Pixel (Album im Querformat ca. 340 pt hoch)
  const half = Wd / 2;
  // Gold
  let g = ctx.createLinearGradient(0, 0, 0, Hd);
  g.addColorStop(0, 'rgb(41,26,5)'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  g = ctx.createRadialGradient(half / 2, Hd / 2, 5 * u, half / 2, Hd / 2, 260 * u);
  g.addColorStop(0, 'rgba(255,204,77,.35)'); g.addColorStop(1, 'rgba(255,204,77,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `900 ${Math.round(22 * u)}px ui-rounded, "SF Pro Rounded", ${SYS}`;
  g = ctx.createLinearGradient(0, 14 * u, 0, 40 * u);
  g.addColorStop(0, 'rgb(255,242,179)'); g.addColorStop(1, 'rgb(255,204,77)');
  ctx.fillStyle = g; ctx.fillText('GOLD-KOLLEKTION', half / 2, 14 * u);
  ctx.font = `700 ${Math.round(9 * u)}px ui-rounded, ${SYS}`;
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText('Die seltensten Sticker der Grizzlys', half / 2, 42 * u);
  // Fizzy
  g = ctx.createLinearGradient(half, 0, Wd, Hd);
  g.addColorStop(0, 'rgb(184,230,255)'); g.addColorStop(0.5, '#fff'); g.addColorStop(1, 'rgb(158,219,255)');
  ctx.fillStyle = g; ctx.fillRect(half, 0, half, Hd);
  const rnd = lcg(42);
  for (let i = 0; i < 70; i++) {
    const rad = (2 + rnd() * 9) * u;
    const x = half + rnd() * half, y = rnd() * Hd;
    ctx.beginPath(); ctx.arc(x + rad, y + rad, rad, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(102,191,255,.25)'; ctx.fill();
    ctx.lineWidth = 1.2 * u; ctx.strokeStyle = '#fff'; ctx.stroke();
  }
  for (const [x, y, r0] of [[0.08, 0.86, 26], [0.93, 0.18, 22], [0.9, 0.9, 18]]) {
    const cx = half + x * half, cy = y * Hd, r = r0 * u;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fillStyle = 'rgb(255,140,0)'; ctx.fill();
    ctx.beginPath(); ctx.arc(cx, cy, r * 0.82, 0, Math.PI * 2); ctx.fillStyle = 'rgb(255,204,102)'; ctx.fill();
  }
  ctx.font = `400 ${Math.round(30 * u)}px ${SYS}`;
  ctx.fillStyle = '#000'; ctx.fillText('Fizzy Bros', half + half / 2, 8 * u);
  ctx.font = `900 ${Math.round(9 * u)}px ui-rounded, ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = 3 * u + 'px';
  ctx.fillStyle = 'rgb(13,102,217)'; ctx.fillText('SPEZIAL-STICKER', half + half / 2, 46 * u);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
}

/** Leeres Spezial-Feld wie in der App: gestrichelt, Symbol und Name. */
export function drawSpecialEmpty(ctx, kind, caption, X, Y, SW, SH, u) {
  const gold = kind === 'gold';
  ctx.save();
  rr(ctx, X, Y, SW, SH, 6 * u);
  ctx.fillStyle = gold ? 'rgba(0,0,0,.45)' : 'rgba(255,255,255,.55)'; ctx.fill();
  ctx.setLineDash([5 * u, 3 * u]); ctx.lineWidth = 1.5 * u;
  ctx.strokeStyle = gold ? 'rgb(255,204,77)' : 'rgb(13,128,242)'; ctx.stroke();
  ctx.setLineDash([]);
  const col = gold ? 'rgb(255,204,77)' : 'rgb(13,102,217)';
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(14 * u)}px ${SYS}`;
  ctx.fillText(gold ? '★' : '🫧', X + SW / 2, Y + SH / 2 - 6 * u);
  let px = 8 * u;
  ctx.font = `900 ${px}px ui-rounded, ${SYS}`;
  while (px > 4 && ctx.measureText(caption).width > SW - 6 * u) { px -= 0.5; ctx.font = `900 ${px}px ui-rounded, ${SYS}`; }
  ctx.fillText(caption, X + SW / 2, Y + SH / 2 + 9 * u);
  ctx.restore();
}
