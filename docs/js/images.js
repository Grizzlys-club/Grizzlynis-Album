// Laedt Bilder nur ueber die angemeldete Sitzung aus dem privaten Speicher.
// Es gibt keine oeffentlichen Bild-Adressen: jedes Bild wird als Blob geholt und nur im Speicher gehalten.
import { downloadImage } from './sb.js?v=1797433635';
import { BONUS_IDS, HOLO_BASE, SECTIONS, sectionOf, EVENT_PLAYERS, EVENT_IDS, EVENT_TITLES, CAMP_IDS, ALBUM_IDS, GOLDV, GOLD_FREE, TEAM_PHOTO_SRC } from './data.js?v=1797433635';
import { drawCard, drawCamp } from './cards.js?v=1797433635';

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
  if (BONUS_IDS.includes(id)) return specialUrl(id, meta);
  if (id >= 301 && id <= 399) return teamUrl(id, meta);
  if (meta && meta.has_image === false) return Promise.resolve(null);
  return imageUrl(`stickers/${pad3(id)}.jpg`);
}

export const spreadUrl = (name) => imageUrl(`spreads/${name}.jpg`);

/** Setzt ein Bild auf ein <img>, sobald es geladen ist. */
export function fill(img, promise) {
  img.draggable = false;
  img.decoding = 'async';   // Dekodieren blockiert die Anzeige nicht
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

function canvasUrl(c, type = 'image/jpeg') {
  // WebP behält die Transparenz der Kartenform (Safari liefert dafür automatisch PNG)
  return new Promise((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : null), type, 0.92));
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
  176: { kind: 'oneofone', src: 'stickers/022.jpg', crop: [84 / 471, 40 / 341, 136 / 471, 188 / 341] },
  190: { kind: 'legend', src: 'specials/legend_kim.jpg' },
  191: { kind: 'legend', src: 'specials/legend_sandro.jpg' },
  192: { kind: 'legend', src: 'specials/legend_severin.jpg' },
  193: { kind: 'legend', src: 'specials/legend_philippe.jpg' },
  194: { kind: 'legend', src: 'specials/legend_leonard.jpg' },
  195: { kind: 'legend', src: 'specials/legend_louis.jpg' },
  196: { kind: 'legend', src: 'specials/legend_nicola.jpg' },
  197: { kind: 'legend', src: 'specials/legend_joel.jpg' },
  198: { kind: 'legend', src: 'specials/legend_paul.jpg' },
  180: { kind: 'event', ev: 'weihnachten', n: 0 }, 181: { kind: 'event', ev: 'weihnachten', n: 1, team: 151 }, 182: { kind: 'event', ev: 'weihnachten', n: 2 },
  183: { kind: 'event', ev: 'ostern', n: 0 }, 184: { kind: 'event', ev: 'ostern', n: 1, team: 150 }, 185: { kind: 'event', ev: 'ostern', n: 2 },
  200: { kind: 'event', ev: 'fasnacht', n: 0 }, 201: { kind: 'event', ev: 'fasnacht', n: 1, team: 150 }, 202: { kind: 'event', ev: 'fasnacht', n: 2 },
  203: { kind: 'event', ev: 'turnier', n: 0 }, 204: { kind: 'event', ev: 'turnier', n: 1, team: 151 }, 205: { kind: 'event', ev: 'turnier', n: 2 },
  206: { kind: 'event', ev: 'sommer', n: 0 }, 207: { kind: 'event', ev: 'sommer', n: 1, team: 150 }, 208: { kind: 'event', ev: 'sommer', n: 2 },
};
for (const [ev, list] of Object.entries(EVENT_PLAYERS)) list.forEach(([id, base], i) => { SPECIAL_SRC[id] = { kind: 'evplayer', ev, base, n: i + 1, of: list.length, src: `stickers/${String(base).padStart(3, '0')}.jpg` }; });
CAMP_IDS.forEach((id, i) => { SPECIAL_SRC[id] = { kind: 'camp', n: i + 1, src: `camp/${id}.jpg` }; });
for (const [h, b] of Object.entries(HOLO_BASE)) SPECIAL_SRC[h] = { kind: 'holo', src: `stickers/${String(b).padStart(3, '0')}.jpg`, base: b };
// Gold-Varianten: aus dem normalen Foto (gedrucktes Album) bzw. dem RudelCheck-Porträt (U18/Herren)
// Fotobereich eines gedruckten Stickers (ohne Streifen/Wappen links und ohne Namensfeld unten)
const PRINTED_PHOTO = [92 / 341, 0, 249 / 341, 372 / 471];
for (const b of ALBUM_IDS) SPECIAL_SRC[b + GOLDV] = b <= 151
  ? { kind: 'goldv', base: b, src: `stickers/${String(b).padStart(3, '0')}.jpg` }
  : b === 301 ? { kind: 'goldv', base: b, pair: ['rc2/301a.jpg', 'rc2/301b.jpg'] }
  : TEAM_PHOTO_SRC[b] && TEAM_PHOTO_SRC[b].printed ? { kind: 'goldv', base: b, src: `stickers/${String(TEAM_PHOTO_SRC[b].printed).padStart(3, '0')}.jpg`, crop: PRINTED_PHOTO }
  : TEAM_PHOTO_SRC[b] && TEAM_PHOTO_SRC[b].rc ? { kind: 'goldv', base: b, src: `rc2/${TEAM_PHOTO_SRC[b].rc}.jpg`, crop: [0.15, 0.02, 0.7, 0.98] }
  : { kind: 'goldv', base: b, src: `rc2/${b}.jpg`, crop: [0.15, 0.02, 0.7, 0.98] };
// Raphael Moor (ultra-selten, etwa 1 von 2000 Päckli): Porträt aus RudelCheck, eigenes Design
SPECIAL_SRC[176] = { kind: 'ultra176', src: 'rc2/raphael.jpg' };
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
      // Neues Design: freigestellte Person in eigener Welt (falls der Freisteller schon da ist)
      const NEW = { gold: 'gold', legend: 'legend', oneofone: 'ultra', evplayer: def.ev };
      if (NEW[def.kind]) {
        const cut = await loadPath(`cut/${id}.webp`);
        if (cut) {
          const full = ((meta && (meta.full_name || meta.caption)) || '').trim();
          const parts = full.split(/\s+/);
          const baseNo = def.base || (def.src ? parseInt(def.src.replace(/\D/g, ''), 10) : 0);
          const sec = baseNo && baseNo <= 151 ? SECTIONS[sectionOf(baseNo)] : null;
          const team = def.kind === 'oneofone' ? 'Trainer' : def.kind === 'legend' ? '' : (sec ? sec.title : '');
          c = drawCard(NEW[def.kind], cut, { name: parts[0] || '', last: parts.slice(1).join(' '), team });
          return canvasUrl(c, 'image/webp');
        }
      }
      if (def.kind === 'ultra176') {
        const base = await loadPath(def.src);
        if (!base) return null;
        return canvasUrl(drawRaphael(base));
      }
      if (def.kind === 'goldv' && def.pair) {
        const [a, b] = await Promise.all(def.pair.map(loadPath));
        if (!a || !b) return null;
        return canvasUrl(drawGoldLand(pairPhoto(a, b, 443, 245), name));
      }
      if (def.kind === 'goldv') {
        const base = await loadPath(def.src);
        if (!base) return null;
        const land = meta && meta.landscape;
        return canvasUrl(land ? drawGoldLand(base, name) : drawGold(base, def, name));
      }
      if (def.kind === 'camp') {
        const base = await loadPath(def.src);
        if (!base) return null;
        return canvasUrl(drawCamp(base, (meta && meta.caption) || 'Trainingscamp', def.n, CAMP_IDS.length));
      }
      if (def.kind === 'gold') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawGold(base, def, name);
      } else if (def.kind === 'holo') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawHolo(base, def);
      } else if (def.kind === 'legend') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawLegend(base, id, name);
      } else if (def.kind === 'oneofone') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawOneOfOne(base, def, name);
      } else if (def.kind === 'evplayer') {
        const base = await loadPath(def.src);
        if (!base) return null;
        c = drawEventPlayer(base, def, name);
      } else if (def.kind === 'event') {
        c = await drawEvent(def, (meta && meta.caption) || '');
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
  // Gold: Strahlen, Goldstaub, Krone
  let g = ctx.createRadialGradient(half / 2, Hd * 0.52, 10 * u, half / 2, Hd * 0.52, half * 0.95);
  g.addColorStop(0, '#6b4700'); g.addColorStop(1, '#0b0600'); ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  ctx.save(); ctx.beginPath(); ctx.rect(0, 0, half, Hd); ctx.clip(); ctx.translate(half / 2, Hd * 0.52);
  for (let i = 0; i < 48; i++) { ctx.rotate(Math.PI / 24); ctx.fillStyle = i % 2 ? 'rgba(255,210,90,.13)' : 'rgba(255,210,90,.03)'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-30 * u, -Wd); ctx.lineTo(30 * u, -Wd); ctx.fill(); }
  ctx.restore();
  const gr = lcg(9);
  for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,${200 + gr() * 55 | 0},120,${.2 + gr() * .7})`; ctx.beginPath(); ctx.arc(gr() * half, gr() * Hd, (0.4 + gr() * 1.4) * u, 0, 7); ctx.fill(); }
  ctx.save(); ctx.translate(half / 2, 24 * u); ctx.scale(u * 0.32, u * 0.32);
  g = ctx.createLinearGradient(-60, -40, 60, 40); ['#fff6cc', '#ffcf40', '#a8700f', '#ffe680'].forEach((c2, i, a) => g.addColorStop(i / (a.length - 1), c2));
  ctx.fillStyle = g; ctx.shadowColor = '#ffcc33'; ctx.shadowBlur = 30; ctx.beginPath(); ctx.moveTo(-62, 30); ctx.lineTo(-72, -28); ctx.lineTo(-34, 2); ctx.lineTo(0, -40); ctx.lineTo(34, 2); ctx.lineTo(72, -28); ctx.lineTo(62, 30); ctx.closePath(); ctx.fill(); ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `italic 900 ${Math.round(24 * u)}px "Arial Narrow", ${SYS}`;
  g = ctx.createLinearGradient(0, 36 * u, 0, 62 * u); g.addColorStop(0, '#fff6cc'); g.addColorStop(1, '#ffcf40');
  ctx.shadowColor = '#ffb300'; ctx.shadowBlur = 16 * u; ctx.fillStyle = g; ctx.fillText('GOLD-SEITE', half / 2, 36 * u); ctx.shadowBlur = 0;
  ctx.font = `800 ${Math.round(6.5 * u)}px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = 2 * u + 'px';
  ctx.fillStyle = 'rgba(255,236,170,.85)'; ctx.fillText('JEDER SPIELER KANN IN GOLD KOMMEN', half / 2, 62 * u); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Erklärung + 12 freie Gold-Felder
  ctx.textAlign = 'center'; ctx.textBaseline = 'top'; ctx.fillStyle = 'rgba(255,240,200,.9)';
  ctx.font = `700 ${Math.round(6.5 * u)}px ${SYS}`;
  ctx.fillText('Hier oder direkt über den normalen Sticker kleben', half / 2, 74 * u, half * 0.88);
  for (const [x, y, w2, h2] of GOLD_FREE) {
    const X = x * Wd, Y = y * Hd, SW = w2 * Wd, SH = h2 * Hd;
    ctx.save(); rr(ctx, X, Y, SW, SH, 6 * u); ctx.fillStyle = 'rgba(0,0,0,.42)'; ctx.fill();
    ctx.setLineDash([5 * u, 3 * u]); ctx.lineWidth = 1.5 * u; ctx.strokeStyle = 'rgb(255,204,77)'; ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = 'rgba(255,204,77,.8)'; ctx.font = `700 ${Math.round(14 * u)}px ${SYS}`; ctx.textBaseline = 'middle';
    ctx.fillText('★', X + SW / 2, Y + SH / 2 - 4 * u);
    ctx.font = `900 ${Math.round(5.5 * u)}px ${SYS}`; ctx.fillText('GOLD', X + SW / 2, Y + SH / 2 + 10 * u);
    ctx.restore();
  }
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
  ctx.fillText(gold ? '★' : '◆', X + SW / 2, Y + SH / 2 - 6 * u);
  let px = 8 * u;
  ctx.font = `900 ${px}px ui-rounded, ${SYS}`;
  while (px > 4 && ctx.measureText(caption).width > SW - 6 * u) { px -= 0.5; ctx.font = `900 ${px}px ui-rounded, ${SYS}`; }
  ctx.fillText(caption, X + SW / 2, Y + SH / 2 + 9 * u);
  ctx.restore();
}

// =====================================================================
//  Extras: Holo, Legende, 1 von 1, Events
// =====================================================================
function rand(seed) { return lcg(seed * 7919 + 17); }
const sleep0 = () => Promise.resolve();

function star4(ctx, x, y, r, color) {
  ctx.save(); ctx.translate(x, y); ctx.fillStyle = color; ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr2 = k % 2 ? r * 0.2 : r; ctx.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); }
  ctx.closePath(); ctx.fill(); ctx.restore();
}

// ---------------- Holo-Teamfoto (quer): Regenbogenfolie ueber dem echten Teamfoto
function drawHolo(base, def) {
  const w = 471, h = 341;
  const [c, ctx] = canvas(w, h);
  const F = 12;
  ctx.fillStyle = '#0b0d12'; ctx.fillRect(0, 0, w, h);
  ctx.save(); rr(ctx, F, F, w - 2 * F, h - 2 * F, 10); ctx.clip();
  cover(ctx, base, F, F, w - 2 * F, h - 2 * F);
  // Regenbogen-Folie
  ctx.globalCompositeOperation = 'overlay';
  let g = ctx.createLinearGradient(0, 0, w, h);
  ['#ff3cac', '#ffcc33', '#4dffb8', '#33ccff', '#9b5cff', '#ff3cac', '#ffcc33'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.globalAlpha = 0.75; ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'color-dodge'; ctx.globalAlpha = 0.25;
  for (let k = -4; k < 10; k++) {
    const x = k * 60;
    const lg = ctx.createLinearGradient(x, 0, x + 60, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, k % 2 ? '#7df9ff' : '#ff9cf0'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 60, 0); ctx.lineTo(x + 60 + h * 0.5, h); ctx.lineTo(x + h * 0.5, h); ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'screen';
  const r = rand(def.base);
  for (let i = 0; i < 40; i++) star4(ctx, r() * w, r() * h, 2 + r() * 6, `rgba(255,255,255,${0.35 + r() * 0.6})`);
  ctx.globalCompositeOperation = 'source-over';
  g = ctx.createLinearGradient(0, h - 90, 0, h);
  g.addColorStop(0, 'rgba(10,12,20,0)'); g.addColorStop(1, 'rgba(10,12,20,.85)');
  ctx.fillStyle = g; ctx.fillRect(0, h - 90, w, 90);
  ctx.restore();
  // Chrom-Rahmen mit Regenbogenkante
  ctx.save(); rr(ctx, 0, 0, w, h, 16); rr(ctx, F, F, w - 2 * F, h - 2 * F, 10, false); ctx.clip('evenodd');
  g = ctx.createLinearGradient(0, 0, w, h);
  ['#e8ecf5', '#9aa3b5', '#ffffff', '#7d8597', '#f2f5ff', '#a7b0c4'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = 0.8;
  g = ctx.createLinearGradient(0, h, w, 0);
  ['#ff3cac', '#ffcc33', '#4dffb8', '#33ccff', '#9b5cff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
  ctx.restore();
  rr(ctx, F - 1, F - 1, w - 2 * F + 2, h - 2 * F + 2, 11); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.stroke();
  // Abzeichen und Titel
  ctx.save();
  g = ctx.createLinearGradient(24, 24, 110, 24);
  ['#ff3cac', '#ffcc33', '#4dffb8', '#33ccff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  rr(ctx, 24, 24, 78, 24, 12); ctx.fillStyle = g; ctx.fill();
  ctx.font = `900 13px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillText('HOLO', 64, 37);
  ctx.restore();
  const sec = SECTIONS[sectionOf(def.base)];
  const title = def.base === 150 ? 'TEAM U18' : def.base === 151 ? 'TEAM HERREN' : (sec ? sec.title.toUpperCase() : 'TEAMFOTO');
  ctx.save();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `800 9px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.fillText(`HOLO · ${title} · GRIZZLYS 26/27`, w / 2, h - 22);
  ctx.restore();
  return c;
}

// ---------------- Legende: dunkles Metall, Orange-Plasma, Neonrand, grosser LEGENDE-Schriftzug
function drawLegend(base, id, name) {
  const [c, ctx] = canvas(W, H);
  const F = 14;
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#16100c'); g.addColorStop(1, '#030303');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10); ctx.clip();
  // Plasma
  g = ctx.createRadialGradient(W * 0.55, H * 0.32, 10, W * 0.55, H * 0.35, H * 0.55);
  g.addColorStop(0, 'rgba(255,140,30,.95)'); g.addColorStop(0.35, 'rgba(255,70,0,.55)'); g.addColorStop(1, 'rgba(30,8,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Speed-Lines
  ctx.save(); ctx.translate(W / 2, H * 0.35); ctx.rotate(-0.28);
  const r = rand(id);
  for (let i = 0; i < 26; i++) {
    const y = (r() - 0.5) * H * 1.3, len = 80 + r() * 260, x = (r() - 0.5) * W * 1.4;
    ctx.fillStyle = `rgba(255,${150 + r() * 80 | 0},60,${0.08 + r() * 0.18})`; ctx.fillRect(x, y, len, 1 + r() * 3);
  }
  ctx.restore();
  // Foto: freigestellter Eindruck durch weiche Maske + Orange-Kante
  const pw = W - 2 * F, ph = 360;
  const tmp = document.createElement('canvas'); tmp.width = pw * 2; tmp.height = ph * 2;
  const t = tmp.getContext('2d'); t.scale(2, 2);
  cover(t, base, 0, 0, pw, ph);
  t.globalCompositeOperation = 'saturation'; t.fillStyle = 'rgba(0,0,0,.25)'; t.fillRect(0, 0, pw, ph);
  t.globalCompositeOperation = 'soft-light'; t.fillStyle = 'rgba(255,120,40,.35)'; t.fillRect(0, 0, pw, ph);
  t.globalCompositeOperation = 'destination-in';
  const m = t.createRadialGradient(pw / 2, ph * 0.42, pw * 0.25, pw / 2, ph * 0.5, pw * 0.7);
  m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.75, 'rgba(0,0,0,.85)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  t.fillStyle = m; t.fillRect(0, 0, pw, ph);
  ctx.drawImage(tmp, F, F + 26, pw, ph);
  // LEGENDE senkrecht
  ctx.save(); ctx.translate(F + 22, H * 0.47); ctx.rotate(-Math.PI / 2);
  ctx.font = `italic 900 54px "Arial Narrow", ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.lineWidth = 1.4; ctx.strokeStyle = 'rgba(255,170,90,.8)'; ctx.strokeText('LEGENDE', 0, 0);
  ctx.fillStyle = 'rgba(255,120,30,.12)'; ctx.fillText('LEGENDE', 0, 0);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  // unten dunkel
  g = ctx.createLinearGradient(0, H - 170, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.55, 'rgba(0,0,0,.85)'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, H - 170, W, 170);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 30; i++) { ctx.fillStyle = `rgba(255,${120 + r() * 100 | 0},40,${0.3 + r() * 0.6})`; ctx.beginPath(); ctx.arc(F + r() * pw, F + r() * (H - 2 * F), 0.6 + r() * 1.8, 0, 7); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // Name
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let px = 32; const nf = (p) => `italic 900 ${p}px "Arial Narrow", ${SYS}`;
  ctx.font = nf(px); while (px > 14 && ctx.measureText(name).width > W - 60) { px--; ctx.font = nf(px); }
  ctx.shadowColor = 'rgba(255,100,0,.9)'; ctx.shadowBlur = 18;
  ctx.fillStyle = '#fff'; ctx.fillText(name, W / 2, H - 78);
  ctx.shadowColor = 'transparent';
  g = ctx.createLinearGradient(W / 2 - 90, 0, W / 2 + 90, 0);
  g.addColorStop(0, 'rgba(255,107,0,0)'); g.addColorStop(0.5, '#ff6b00'); g.addColorStop(1, 'rgba(255,107,0,0)');
  ctx.fillStyle = g; ctx.fillRect(W / 2 - 100, H - 58, 200, 3);
  ctx.font = `800 10px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillStyle = '#ffb36b'; ctx.fillText('GRIZZLYS LEGENDE', W / 2 + 2, H - 40);
  ctx.restore();
  // Rahmen: Gunmetal + Neonlinie + Ecken
  ctx.save(); rr(ctx, 0, 0, W, H, 18); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10, false); ctx.clip('evenodd');
  g = ctx.createLinearGradient(0, 0, W, H);
  ['#3a3d44', '#15171b', '#5a5e66', '#121316', '#44474e'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  ctx.save(); rr(ctx, F - 1, F - 1, W - 2 * F + 2, H - 2 * F + 2, 11);
  ctx.shadowColor = '#ff6b00'; ctx.shadowBlur = 12; ctx.lineWidth = 2; ctx.strokeStyle = '#ff7a1a'; ctx.stroke(); ctx.restore();
  ctx.save(); ctx.strokeStyle = '#ffb36b'; ctx.lineWidth = 3;
  for (const [x, y, dx, dy] of [[F + 6, F + 6, 1, 1], [W - F - 6, F + 6, -1, 1], [F + 6, H - F - 6, 1, -1], [W - F - 6, H - F - 6, -1, -1]]) {
    ctx.beginPath(); ctx.moveTo(x, y + dy * 22); ctx.lineTo(x, y); ctx.lineTo(x + dx * 22, y); ctx.stroke();
  }
  ctx.restore();
  // Abzeichen oben rechts: Flamme
  ctx.save(); const bx = W - F - 34, by = F + 34;
  ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(bx + Math.cos(a) * 22, by + Math.sin(a) * 22); } ctx.closePath();
  g = ctx.createLinearGradient(bx, by - 22, bx, by + 22); g.addColorStop(0, '#ff9e2e'); g.addColorStop(1, '#b83d00');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = 1.5; ctx.strokeStyle = '#ffd9b0'; ctx.stroke();
  ctx.font = `900 20px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('★', bx, by + 1);
  ctx.restore();
  return c;
}

// ---------------- 1 von 1: Obsidian, Diamant-Rahmen, Scheinwerfer, riesiges 1/1
function drawOneOfOne(base, def, name) {
  const [c, ctx] = canvas(W, H);
  const F = 15;
  ctx.fillStyle = '#020204'; ctx.fillRect(0, 0, W, H);
  ctx.save(); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10); ctx.clip();
  // Sternenfeld + Prismen
  const r = rand(1);
  for (let i = 0; i < 140; i++) { ctx.fillStyle = `rgba(255,255,255,${r() * 0.7})`; ctx.fillRect(r() * W, r() * H, 1, 1); }
  for (const [x, col] of [[60, 'rgba(120,220,255,.25)'], [200, 'rgba(255,120,220,.22)'], [290, 'rgba(255,230,140,.2)']]) {
    const g = ctx.createLinearGradient(x, 0, x + 120, H);
    g.addColorStop(0, col); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 30, 0); ctx.lineTo(x + 150, H); ctx.lineTo(x + 70, H); ctx.closePath(); ctx.fill();
  }
  // Scheinwerfer
  let g = ctx.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.4, H * 0.48);
  g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Foto in Schwarzweiss mit hohem Kontrast
  const pw = W - 2 * F, ph = 340;
  const tmp = document.createElement('canvas'); tmp.width = pw * 2; tmp.height = ph * 2;
  const t = tmp.getContext('2d'); t.scale(2, 2);
  const [cx, cy, cw, ch] = def.crop;
  const sx = cx * base.width, sy = cy * base.height, sw = cw * base.width, sh = ch * base.height;
  const sc = Math.max(pw / sw, ph / sh);
  t.drawImage(base, sx, sy, sw, sh, (pw - sw * sc) / 2, (ph - sh * sc) * 0.2, sw * sc, sh * sc);
  const img = t.getImageData(0, 0, tmp.width, tmp.height), d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    let l = 0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2];
    l = Math.max(0, Math.min(255, (l - 128) * 1.35 + 128));
    d[i] = l * 1.02; d[i + 1] = l; d[i + 2] = l * 1.06;
  }
  t.putImageData(img, 0, 0);
  t.globalCompositeOperation = 'destination-in';
  const m = t.createRadialGradient(pw / 2, ph * 0.42, pw * 0.25, pw / 2, ph * 0.5, pw * 0.72);
  m.addColorStop(0, '#000'); m.addColorStop(0.7, 'rgba(0,0,0,.9)'); m.addColorStop(1, 'rgba(0,0,0,0)');
  t.fillStyle = m; t.fillRect(0, 0, pw, ph);
  ctx.drawImage(tmp, F, F + 20, pw, ph);
  g = ctx.createLinearGradient(0, H - 190, 0, H);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.9)'); g.addColorStop(1, '#000');
  ctx.fillStyle = g; ctx.fillRect(0, H - 190, W, 190);
  ctx.restore();
  // riesiges 1/1 in Chrom
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 900 88px "Arial Narrow", ${SYS}`;
  g = ctx.createLinearGradient(0, H - 160, 0, H - 80);
  ['#ffffff', '#9fb4c8', '#ffffff', '#6d7f92', '#e8f6ff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.shadowColor = 'rgba(140,220,255,.8)'; ctx.shadowBlur = 24;
  ctx.fillStyle = g; ctx.fillText('1/1', W / 2, H - 84);
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 1.2; ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.strokeText('1/1', W / 2, H - 84);
  let px = 24; const nf = (p) => `900 ${p}px ${SYS}`;
  ctx.font = nf(px); while (px > 12 && ctx.measureText(name).width > W - 60) { px--; ctx.font = nf(px); }
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px';
  ctx.fillStyle = '#fff'; ctx.fillText(name, W / 2, H - 56);
  ctx.font = `800 9px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  g = ctx.createLinearGradient(W / 2 - 100, 0, W / 2 + 100, 0);
  ['#7df9ff', '#ff9cf0', '#ffe08a', '#7df9ff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillText('DER CHEF DER GRIZZLYS · №001/001', W / 2 + 2, H - 36);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  // Diamant-Rahmen (irisierend)
  ctx.save(); rr(ctx, 0, 0, W, H, 18); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10, false); ctx.clip('evenodd');
  g = ctx.createLinearGradient(0, 0, W, H);
  ['#ffffff', '#b8e9ff', '#ffc8f2', '#fff3c2', '#c9f7ff', '#ffffff', '#d9c8ff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(80,90,120,.35)'; ctx.lineWidth = 1;
  for (let k = -H; k < W + H; k += 12) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k - H, H); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + H, H); ctx.stroke(); }
  ctx.restore();
  rr(ctx, F - 1, F - 1, W - 2 * F + 2, H - 2 * F + 2, 11); ctx.lineWidth = 2; ctx.strokeStyle = '#1a1d26'; ctx.stroke();
  rr(ctx, 1, 1, W - 2, H - 2, 17); ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.stroke();
  // Krone
  ctx.save(); ctx.translate(W / 2, F + 34);
  ctx.beginPath(); ctx.moveTo(-26, 12); ctx.lineTo(-30, -12); ctx.lineTo(-14, 0); ctx.lineTo(0, -18); ctx.lineTo(14, 0); ctx.lineTo(30, -12); ctx.lineTo(26, 12); ctx.closePath();
  g = ctx.createLinearGradient(0, -18, 0, 12); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#9fb4c8');
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(140,220,255,.9)'; ctx.shadowBlur = 16; ctx.fill();
  ctx.restore();
  for (const [x, y, rr3] of [[40, 70, 8], [W - 46, 110, 6], [W - 60, 300, 7], [52, 320, 5]]) star4(ctx, x, y, rr3, 'rgba(255,255,255,.95)');
  return c;
}

// ---------------- Event-Sticker
let logoP = null;
function clubLogo() {
  if (!logoP) logoP = new Promise((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = 'icons/icon-512.png'; });
  return logoP;
}
const EVT = {
  weihnachten: { bg: ['#06122b', '#0d2a5c'], accent: '#e8f3ff', glow: 'rgba(160,210,255,.9)', title: 'WEIHNACHTEN', label: 'WEIHNACHTS-EDITION' },
  ostern: { bg: ['#c9f2d6', '#fff4c2'], accent: '#2f7a45', glow: 'rgba(255,220,120,.9)', title: 'OSTERN', label: 'OSTER-EDITION' },
  finale: { bg: ['#0a0a0a', '#2a1d05'], accent: '#ffd970', glow: 'rgba(255,210,110,.95)', title: 'SAISONFINALE', label: 'FINAL-EDITION' },
  fasnacht: { bg: ['#2b0a3d', '#6b1a5a'], accent: '#ffe14d', glow: 'rgba(255,90,200,.9)', title: 'FASNACHT', label: 'FASNACHTS-EDITION' },
  turnier: { bg: ['#03203a', '#0b4f7a'], accent: '#9fe8ff', glow: 'rgba(120,220,255,.9)', title: 'GRIZZLYS-TURNIER', label: 'TURNIER-EDITION' },
  sommer: { bg: ['#ffb347', '#ff5f6d'], accent: '#fff6d6', glow: 'rgba(255,230,140,.95)', title: 'SOMMER', label: 'SOMMER-EDITION' },
};
const FRAME = {
  weihnachten: ['#d6202c', '#ffffff', '#1f8a4c', '#ffffff', '#d6202c'], ostern: ['#ff8fb1', '#ffd166', '#7fd1ff', '#9be37f', '#c59bff'],
  finale: ['#fff3c2', '#ffcc33', '#a8700f', '#ffe57a', '#fff3c2'], fasnacht: ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff'],
  turnier: ['#e9fbff', '#5fd0ff', '#1a6fb0', '#9fe8ff', '#e9fbff'], sommer: ['#fff36b', '#ff9a3d', '#ff4d6d', '#3de0ff', '#fff36b'],
};
async function drawEvent(def, caption) {
  const e = EVT[def.ev];
  const [c, ctx] = canvas(W, H);
  const F = 13;
  let g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, e.bg[0]); g.addColorStop(1, e.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10); ctx.clip();
  const r = rand(def.n + def.ev.length * 7);
  // Deko im Hintergrund
  if (def.ev === 'weihnachten') {
    for (let i = 0; i < 90; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.7})`; ctx.beginPath(); ctx.arc(r() * W, r() * H, 0.6 + r() * 2.6, 0, 7); ctx.fill(); }
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.beginPath(); ctx.moveTo(0, H - 80);
    for (let x = 0; x <= W; x += 20) ctx.quadraticCurveTo(x + 10, H - 92 - r() * 10, x + 20, H - 80);
    ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.closePath(); ctx.fill();
  } else if (def.ev === 'ostern') {
    const cols = ['#ff8fb1', '#7fd1ff', '#ffd166', '#9be37f', '#c59bff'];
    for (let i = 0; i < 14; i++) { ctx.save(); ctx.translate(r() * W, r() * H); ctx.rotate((r() - 0.5) * 0.8); ctx.fillStyle = cols[i % 5]; ctx.globalAlpha = 0.45; ctx.beginPath(); ctx.ellipse(0, 0, 10, 14, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#7fcf8f'; ctx.fillRect(0, H - 70, W, 70);
  } else if (def.ev === 'fasnacht') {
    const cols = ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff', '#ff7a2e'];
    for (let i = 0; i < 160; i++) { ctx.fillStyle = cols[i % 6]; ctx.globalAlpha = 0.55 + r() * 0.45; ctx.beginPath(); ctx.arc(r() * W, r() * H, 2 + r() * 3.5, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 0.5; ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) { ctx.strokeStyle = cols[i % 6]; ctx.beginPath(); let x = r() * W, y = r() * H; ctx.moveTo(x, y); for (let k = 0; k < 6; k++) { x += 14; y += (k % 2 ? 12 : -12); ctx.lineTo(x, y); } ctx.stroke(); }
    ctx.globalAlpha = 1;
  } else if (def.ev === 'turnier') {
    ctx.strokeStyle = 'rgba(255,255,255,.18)'; ctx.lineWidth = 3;
    ctx.strokeRect(30, 40, W - 60, H - 80); ctx.beginPath(); ctx.moveTo(30, H / 2); ctx.lineTo(W - 30, H / 2); ctx.stroke();
    ctx.beginPath(); ctx.arc(W / 2, H / 2, 46, 0, 7); ctx.stroke();
    for (let i = 0; i < 6; i++) { g = ctx.createRadialGradient(r() * W, -20, 2, r() * W, -20, 200); g.addColorStop(0, 'rgba(200,240,255,.35)'); g.addColorStop(1, 'rgba(200,240,255,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  } else if (def.ev === 'sommer') {
    g = ctx.createRadialGradient(W * 0.78, 90, 5, W * 0.78, 90, 120); g.addColorStop(0, 'rgba(255,250,200,1)'); g.addColorStop(0.35, 'rgba(255,230,120,.8)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = '#2bb7d6'; ctx.beginPath(); ctx.moveTo(0, H - 95); for (let x = 0; x <= W; x += 24) ctx.quadraticCurveTo(x + 12, H - 108, x + 24, H - 95); ctx.lineTo(W, H); ctx.lineTo(0, H); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(0, H - 88); for (let x = 0; x <= W; x += 24) ctx.quadraticCurveTo(x + 12, H - 98, x + 24, H - 88); ctx.lineTo(W, H - 82); ctx.lineTo(0, H - 82); ctx.fill();
  } else {
    const cols = ['#ffd970', '#ff6b00', '#ffffff', '#ffb347'];
    for (let i = 0; i < 120; i++) { ctx.save(); ctx.translate(r() * W, r() * H); ctx.rotate(r() * 6); ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.5 + r() * 0.5; ctx.fillRect(-3, -1.5, 6, 3); ctx.restore(); }
    g = ctx.createRadialGradient(W / 2, H * 0.4, 5, W / 2, H * 0.4, H * 0.5);
    g.addColorStop(0, 'rgba(255,200,90,.45)'); g.addColorStop(1, 'rgba(255,200,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // Motiv
  if (def.team) {
    const team = await loadPath(`stickers/${def.team}.jpg`);
    if (team) {
      ctx.save(); const x = 34, y = 70, w = W - 68, h = 210;
      ctx.translate(W / 2, y + h / 2); ctx.rotate(-0.04); ctx.translate(-W / 2, -(y + h / 2));
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 16; ctx.fillStyle = '#fff'; ctx.fillRect(x - 8, y - 8, w + 16, h + 34);
      ctx.shadowColor = 'transparent'; cover(ctx, team, x, y, w, h);
      ctx.restore();
    }
  } else if (def.n === 0) {
    const logo = await clubLogo();
    if (logo) {
      ctx.save(); ctx.shadowColor = e.glow; ctx.shadowBlur = 40;
      rr(ctx, W / 2 - 95, 80, 190, 190, 42); ctx.clip(); ctx.drawImage(logo, W / 2 - 95, 80, 190, 190); ctx.restore();
    }
    if (def.ev === 'weihnachten') {   // Weihnachtsmuetze
      ctx.save(); ctx.translate(W / 2 + 40, 92); ctx.rotate(0.35);
      ctx.fillStyle = '#d6202c'; ctx.beginPath(); ctx.moveTo(-50, 20); ctx.quadraticCurveTo(-10, -60, 50, -40); ctx.quadraticCurveTo(30, -10, 40, 20); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#fff'; rr(ctx, -56, 12, 104, 20, 10); ctx.fill(); ctx.beginPath(); ctx.arc(52, -40, 11, 0, 7); ctx.fill();
      ctx.restore();
    } else if (def.ev === 'ostern') {    // Hasenohren
      ctx.save(); ctx.fillStyle = '#fff';
      for (const s2 of [-1, 1]) { ctx.save(); ctx.translate(W / 2 + s2 * 38, 92); ctx.rotate(s2 * 0.25); ctx.beginPath(); ctx.ellipse(0, -40, 18, 50, 0, 0, 7); ctx.fill(); ctx.fillStyle = '#ffb3c8'; ctx.beginPath(); ctx.ellipse(0, -40, 9, 36, 0, 0, 7); ctx.fill(); ctx.restore(); }
      ctx.restore();
    } else if (def.ev === 'fasnacht') {   // Narrenkappe
      ctx.save(); ctx.translate(W / 2, 92);
      const caps = ['#ff3db8', '#ffe14d', '#3dd6ff'];
      [-1, 0, 1].forEach((k, i) => { ctx.save(); ctx.rotate(k * 0.55); ctx.fillStyle = caps[i]; ctx.beginPath(); ctx.moveTo(-26, 10); ctx.quadraticCurveTo(0, -40, 8, -70); ctx.quadraticCurveTo(14, -30, 26, 10); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#ffe14d'; ctx.beginPath(); ctx.arc(8, -72, 9, 0, 7); ctx.fill(); ctx.restore(); });
      ctx.fillStyle = '#b44dff'; rr(ctx, -60, 2, 120, 18, 9); ctx.fill(); ctx.restore();
    } else if (def.ev === 'turnier') {    // Turnier-Banner
      ctx.save(); ctx.fillStyle = '#ff6b00'; ctx.beginPath(); ctx.moveTo(W / 2 - 120, 54); ctx.lineTo(W / 2 + 120, 54); ctx.lineTo(W / 2 + 104, 76); ctx.lineTo(W / 2 + 120, 98); ctx.lineTo(W / 2 - 120, 98); ctx.lineTo(W / 2 - 104, 76); ctx.closePath(); ctx.fill();
      ctx.font = `italic 900 20px "Arial Narrow", ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff'; ctx.fillText('TURNIER 2027', W / 2, 77); ctx.restore();
    } else if (def.ev === 'sommer') {     // Sonnenbrille
      ctx.save(); ctx.translate(W / 2, 175); ctx.fillStyle = '#111'; ctx.strokeStyle = '#111'; ctx.lineWidth = 6;
      for (const s2 of [-1, 1]) { rr(ctx, s2 * 50 - 38, -20, 76, 42, 16); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-12, -8); ctx.quadraticCurveTo(0, -16, 12, -8); ctx.stroke();
      ctx.fillStyle = 'rgba(120,220,255,.5)'; for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s2 * 50 - 14, -8, 12, 5, -0.4, 0, 7); ctx.fill(); }
      ctx.restore();
    } else {                              // Lorbeer-Sterne
      for (let k = 0; k < 7; k++) star4(ctx, W / 2 - 90 + k * 30, 70, 9, '#ffd970');
    }
  } else {
    // Spezial-Motiv: Kugel / goldenes Ei / Pokal
    ctx.save(); ctx.translate(W / 2, 185);
    ctx.shadowColor = e.glow; ctx.shadowBlur = 40;
    if (def.ev === 'weihnachten') {
      g = ctx.createRadialGradient(-25, -30, 5, 0, 0, 90); g.addColorStop(0, '#ff9aa2'); g.addColorStop(0.5, '#d6202c'); g.addColorStop(1, '#5a0710');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 85, 0, 7); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = '#ffd970'; ctx.fillRect(-18, -100, 36, 20);
      ctx.strokeStyle = 'rgba(255,215,120,.8)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(0, 0, 85, 22, 0, 0, 7); ctx.stroke();
    } else if (def.ev === 'ostern') {
      g = ctx.createLinearGradient(-60, -90, 60, 90); ['#fff6c8', '#ffcc33', '#b8860b', '#ffe57a'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
      ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(0, 0, 68, 92, 0, 0, 7); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
      for (const yy of [-30, 0, 30]) { ctx.beginPath(); ctx.moveTo(-60, yy); for (let x = -60; x <= 60; x += 12) ctx.lineTo(x, yy + ((x / 12) % 2 ? -6 : 6)); ctx.stroke(); }
    } else if (def.ev === 'fasnacht') {   // Guggen-Maske
      g = ctx.createLinearGradient(-90, -60, 90, 60); ['#ff3db8', '#b44dff', '#3dd6ff'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-95, -30); ctx.quadraticCurveTo(-60, -70, 0, -40); ctx.quadraticCurveTo(60, -70, 95, -30); ctx.quadraticCurveTo(90, 40, 30, 45); ctx.quadraticCurveTo(0, 20, -30, 45); ctx.quadraticCurveTo(-90, 40, -95, -30); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.fillStyle = '#1a0526';
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.ellipse(s2 * 42, -5, 24, 15, s2 * 0.25, 0, 7); ctx.fill(); }
      ctx.strokeStyle = '#ffe14d'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(-95, -30); ctx.quadraticCurveTo(-60, -70, 0, -40); ctx.quadraticCurveTo(60, -70, 95, -30); ctx.stroke();
      const fe = ['#ffe14d', '#7cff6b', '#ff7a2e']; fe.forEach((col, i) => { ctx.save(); ctx.rotate(-0.5 + i * 0.5); ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, -95, 10, 36, 0, 0, 7); ctx.fill(); ctx.restore(); });
    } else if (def.ev === 'turnier') {    // Medaille
      ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#ff6b00'; ctx.beginPath(); ctx.moveTo(-40, -110); ctx.lineTo(-10, -110); ctx.lineTo(10, -20); ctx.lineTo(-20, -20); ctx.fill();
      ctx.fillStyle = '#1a6fb0'; ctx.beginPath(); ctx.moveTo(40, -110); ctx.lineTo(10, -110); ctx.lineTo(-10, -20); ctx.lineTo(20, -20); ctx.fill();
      ctx.shadowColor = e.glow; ctx.shadowBlur = 40;
      g = ctx.createLinearGradient(-60, -10, 60, 110); ['#fff6c8', '#ffcc33', '#a8700f', '#ffe57a'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 40, 62, 0, 7); ctx.fill();
      ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(120,70,0,.6)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 40, 48, 0, 7); ctx.stroke();
      ctx.font = `italic 900 44px "Arial Narrow", ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = 'rgba(120,70,0,.85)'; ctx.fillText('1', 0, 42);
    } else if (def.ev === 'sommer') {     // Glace-Pokal
      ctx.shadowColor = 'transparent';
      g = ctx.createLinearGradient(-40, 0, 40, 0); g.addColorStop(0, '#c98a3e'); g.addColorStop(1, '#e8b66b'); ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-48, -10); ctx.lineTo(48, -10); ctx.lineTo(0, 100); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(120,70,20,.45)'; ctx.lineWidth = 2;
      for (let k = -40; k <= 40; k += 16) { ctx.beginPath(); ctx.moveTo(k, -10); ctx.lineTo(k / 2 + 20, 60); ctx.stroke(); ctx.beginPath(); ctx.moveTo(k, -10); ctx.lineTo(k / 2 - 20, 60); ctx.stroke(); }
      ctx.shadowColor = e.glow; ctx.shadowBlur = 30;
      [['#ff9ec7', -24, -24], ['#fff1b8', 24, -24], ['#8fe3ff', 0, -62]].forEach(([col, x, y]) => { ctx.fillStyle = col; ctx.beginPath(); ctx.arc(x, y, 34, 0, 7); ctx.fill(); });
      ctx.shadowColor = 'transparent'; ctx.fillStyle = '#d6202c'; ctx.beginPath(); ctx.arc(6, -100, 10, 0, 7); ctx.fill();
    } else {
      g = ctx.createLinearGradient(-60, -90, 60, 90); ['#fff6c8', '#ffcc33', '#a8700f', '#ffe57a'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(-60, -80); ctx.lineTo(60, -80); ctx.quadraticCurveTo(60, 10, 10, 30); ctx.lineTo(10, 60); ctx.lineTo(40, 80); ctx.lineTo(-40, 80); ctx.lineTo(-10, 60); ctx.lineTo(-10, 30); ctx.quadraticCurveTo(-60, 10, -60, -80); ctx.fill();
      ctx.lineWidth = 8; ctx.strokeStyle = g;
      for (const s2 of [-1, 1]) { ctx.beginPath(); ctx.arc(s2 * 62, -45, 24, s2 > 0 ? -1.6 : 1.6 + Math.PI, s2 > 0 ? 1.6 : -1.6 + Math.PI, s2 < 0); ctx.stroke(); }
    }
    ctx.restore();
  }
  ctx.restore();
  // Titelband
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  g = ctx.createLinearGradient(0, H - 110, 0, H - F);
  g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,.75)');
  ctx.fillStyle = g; ctx.fillRect(F, H - 110, W - 2 * F, 110 - F);
  ctx.font = `italic 900 30px "Arial Narrow", ${SYS}`; ctx.fillStyle = '#fff';
  ctx.shadowColor = e.glow; ctx.shadowBlur = 14;
  let px = 30; while (px > 14 && ctx.measureText(caption.toUpperCase()).width > W - 50) { px--; ctx.font = `italic 900 ${px}px "Arial Narrow", ${SYS}`; }
  ctx.fillText(caption.toUpperCase(), W / 2, H - 62);
  ctx.shadowColor = 'transparent';
  ctx.font = `800 9px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.fillStyle = def.ev === 'ostern' || def.ev === 'sommer' ? '#fff' : e.accent; ctx.fillText(`${e.label} · GRIZZLYS 26/27`, W / 2 + 1.5, H - 36);
  ctx.restore();
  // Rahmen
  ctx.save(); rr(ctx, 0, 0, W, H, 18); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10, false); ctx.clip('evenodd');
  const fc = FRAME[def.ev];
  g = ctx.createLinearGradient(0, 0, W, H); fc.forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  rr(ctx, F - 1, F - 1, W - 2 * F + 2, H - 2 * F + 2, 11); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
  // Event-Abzeichen
  ctx.save(); rr(ctx, 24, 24, 96, 22, 11); ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fill();
  ctx.font = `900 10px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; ctx.fillText('EVENT', 72, 36); ctx.restore();
  return c;
}

// ---------------- Albumseiten fuer Legenden und Events
export function drawLegendsPage(ctx, Wd, Hd) {
  const u = Hd / 340, half = Wd / 2, r = rand(7);
  // links: Legenden – Galaxie mit violetten Flammen
  let g = ctx.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, '#170638'); g.addColorStop(.6, '#2a0b5e'); g.addColorStop(1, '#06010f');
  ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  for (let i = 0; i < 6; i++) { g = ctx.createRadialGradient(r() * half, r() * Hd * .7, 0, r() * half, r() * Hd * .7, 140 * u); g.addColorStop(0, ['rgba(180,90,255,.3)', 'rgba(60,140,255,.2)', 'rgba(255,80,200,.2)'][i % 3]); g.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd); }
  for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${r()})`; ctx.beginPath(); ctx.arc(r() * half, r() * Hd, r() * 1.2 * u, 0, 7); ctx.fill(); }
  ctx.save(); ctx.globalCompositeOperation = 'screen';
  for (let i = 0; i < 30; i++) { const fx = r() * half, fh = (60 + r() * 120) * u; g = ctx.createLinearGradient(0, Hd, 0, Hd - fh); g.addColorStop(0, 'rgba(160,80,255,.5)'); g.addColorStop(.6, 'rgba(255,120,220,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(fx - 18 * u, Hd); ctx.quadraticCurveTo(fx - 10 * u, Hd - fh * .6, fx, Hd - fh); ctx.quadraticCurveTo(fx + 12 * u, Hd - fh * .5, fx + 18 * u, Hd); ctx.fill(); }
  ctx.restore();
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `italic 900 ${Math.round(26 * u)}px "Arial Narrow", ${SYS}`;
  ctx.shadowColor = '#b57bff'; ctx.shadowBlur = 18 * u; ctx.fillStyle = '#fff'; ctx.fillText('LEGENDEN', half / 2, 14 * u); ctx.shadowBlur = 0;
  ctx.font = `800 ${Math.round(6.5 * u)}px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = 2 * u + 'px';
  ctx.fillStyle = '#ffd970'; ctx.fillText('★ TRAINER UND EHEMALIGE DER GRIZZLYS ★', half / 2, 44 * u); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // rechts: Raphael Moor – Obsidian, Prisma-Splitter, «1/2000»
  ctx.save(); ctx.beginPath(); ctx.rect(half, 0, half, Hd); ctx.clip();
  ctx.fillStyle = '#030306'; ctx.fillRect(half, 0, half, Hd);
  const IR = ['#ff6ad5', '#c774e8', '#94d0ff', '#8affc1', '#fff38a', '#ff9a8b'];
  for (let i = 0; i < 30; i++) { ctx.globalAlpha = .12 + r() * .2; ctx.fillStyle = IR[i % 6]; ctx.beginPath(); const cx = half + r() * half, cy = r() * Hd; ctx.moveTo(cx, cy); ctx.lineTo(cx + (r() - .5) * 200 * u, cy + (r() - .5) * 200 * u); ctx.lineTo(cx + (r() - .5) * 200 * u, cy + (r() - .5) * 200 * u); ctx.fill(); }
  ctx.globalAlpha = 1; ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = .8 * u;
  for (let i = 0; i < 14; i++) { ctx.beginPath(); let px = half * 1.5, py = Hd * .5; ctx.moveTo(px, py); for (let k = 0; k < 4; k++) { px += (r() - .5) * 140 * u; py += (r() - .5) * 140 * u; ctx.lineTo(px, py); } ctx.stroke(); }
  g = ctx.createRadialGradient(half * 1.5, Hd * .5, 0, half * 1.5, Hd * .5, 160 * u); g.addColorStop(0, 'rgba(200,170,255,.35)'); g.addColorStop(1, 'rgba(200,170,255,0)'); ctx.fillStyle = g; ctx.fillRect(half, 0, half, Hd);
  ctx.font = `italic 900 ${Math.round(58 * u)}px "Arial Narrow", ${SYS}`; ctx.textAlign = 'center';
  g = ctx.createLinearGradient(half, 0, Wd, 0); IR.forEach((c2, i) => g.addColorStop(i / 5, c2)); ctx.globalAlpha = .18; ctx.fillStyle = g; ctx.fillText('1/2000', half * 1.5, Hd * .74); ctx.globalAlpha = 1;
  ctx.font = `italic 900 ${Math.round(22 * u)}px "Arial Narrow", ${SYS}`; ctx.fillStyle = g; ctx.shadowColor = '#fff'; ctx.shadowBlur = 10 * u; ctx.fillText('ULTRA-SELTEN', half * 1.5, 14 * u); ctx.shadowBlur = 0;
  ctx.font = `800 ${Math.round(6.5 * u)}px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = 2 * u + 'px';
  ctx.fillStyle = 'rgba(255,255,255,.8)'; ctx.fillText('NUR ETWA 1 VON 2000 PÄCKLI', half * 1.5, 40 * u); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
}

export function drawEventsPage(ctx, Wd, Hd) {
  const u = Hd / 340, half = Wd / 2;
  let g = ctx.createLinearGradient(0, 0, 0, Hd);
  g.addColorStop(0, '#06122b'); g.addColorStop(1, '#0d2a5c');
  ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  const r = rand(9);
  for (let i = 0; i < 160; i++) { ctx.fillStyle = `rgba(255,255,255,${0.3 + r() * 0.6})`; ctx.beginPath(); ctx.arc(r() * half, r() * Hd, (0.6 + r() * 2) * u, 0, 7); ctx.fill(); }
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `italic 900 ${Math.round(24 * u)}px "Arial Narrow", ${SYS}`; ctx.fillStyle = '#e8f3ff';
  ctx.fillText('WEIHNACHTEN', half / 2, 30 * u);
  ctx.font = `700 ${Math.round(9 * u)}px ${SYS}`; ctx.fillStyle = 'rgba(255,255,255,.75)';
  ctx.fillText('Nur im Dezember in den Päckli', half / 2, 60 * u);
  g = ctx.createLinearGradient(half, 0, half, Hd * 0.5);
  g.addColorStop(0, '#c9f2d6'); g.addColorStop(1, '#fff4c2'); ctx.fillStyle = g; ctx.fillRect(half, 0, half, Hd * 0.5);
  g = ctx.createLinearGradient(half, Hd * 0.5, half, Hd);
  g.addColorStop(0, '#2a1d05'); g.addColorStop(1, '#0a0a0a'); ctx.fillStyle = g; ctx.fillRect(half, Hd * 0.5, half, Hd * 0.5);
  ctx.font = `italic 900 ${Math.round(16 * u)}px "Arial Narrow", ${SYS}`;
  ctx.fillStyle = '#2f7a45'; ctx.fillText('OSTERN', half * 1.5, 8 * u);
  ctx.fillStyle = '#ffd970'; ctx.fillText('SAISONFINALE', half * 1.5, Hd * 0.5 + 12 * u);
}

export function drawEventsPage2(ctx, Wd, Hd) {
  const u = Hd / 340, half = Wd / 2;
  let g = ctx.createLinearGradient(0, 0, 0, Hd);
  g.addColorStop(0, '#2b0a3d'); g.addColorStop(1, '#6b1a5a');
  ctx.fillStyle = g; ctx.fillRect(0, 0, half, Hd);
  const r = rand(21), cols = ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff'];
  for (let i = 0; i < 180; i++) { ctx.fillStyle = cols[i % 5]; ctx.globalAlpha = 0.35 + r() * 0.5; ctx.beginPath(); ctx.arc(r() * half, r() * Hd, (1 + r() * 2.4) * u, 0, 7); ctx.fill(); }
  ctx.globalAlpha = 1;
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `italic 900 ${Math.round(24 * u)}px "Arial Narrow", ${SYS}`; ctx.fillStyle = '#ffe14d';
  ctx.fillText('FASNACHT', half / 2, 30 * u);
  ctx.font = `700 ${Math.round(9 * u)}px ${SYS}`; ctx.fillStyle = 'rgba(255,255,255,.8)';
  ctx.fillText('Nur während der Fasnacht in den Päckli', half / 2, 60 * u);
  g = ctx.createLinearGradient(half, 0, half, Hd * 0.5);
  g.addColorStop(0, '#03203a'); g.addColorStop(1, '#0b4f7a'); ctx.fillStyle = g; ctx.fillRect(half, 0, half, Hd * 0.5);
  g = ctx.createLinearGradient(half, Hd * 0.5, half, Hd);
  g.addColorStop(0, '#ffb347'); g.addColorStop(1, '#ff5f6d'); ctx.fillStyle = g; ctx.fillRect(half, Hd * 0.5, half, Hd * 0.5);
  ctx.font = `italic 900 ${Math.round(16 * u)}px "Arial Narrow", ${SYS}`;
  ctx.fillStyle = '#9fe8ff'; ctx.fillText('GRIZZLYS-TURNIER', half * 1.5, 8 * u);
  ctx.fillStyle = '#fff6d6'; ctx.fillText('SOMMER', half * 1.5, Hd * 0.5 + 12 * u);
}

// ---------------- Spieler-Event-Sticker: echtes Spielerfoto in Event-Gestaltung mit Folien-Glanz
function eventPhoto(base, w, h, ev) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 2); c.height = Math.round(h * 2);
  const x = c.getContext('2d');
  const [cx, cy, cw, ch] = PLAYER_CROP;
  const sx = cx * base.width, sy = cy * base.height, sw = cw * base.width, sh = ch * base.height;
  const sc = Math.max(c.width / sw, c.height / sh), dw = sw * sc, dh = sh * sc;
  x.filter = { weihnachten: 'saturate(1.1) contrast(1.06)', ostern: 'saturate(1.15) brightness(1.06)', finale: 'sepia(.35) saturate(1.3) contrast(1.1)',
    fasnacht: 'saturate(1.35) contrast(1.05)', turnier: 'saturate(.9) contrast(1.12) hue-rotate(-8deg)', sommer: 'saturate(1.25) brightness(1.05)' }[ev] || 'none';
  x.drawImage(base, sx, sy, sw, sh, (c.width - dw) / 2, (c.height - dh) * 0.25, dw, dh);
  x.filter = 'none';
  // Farbstimmung
  x.globalCompositeOperation = 'soft-light';
  const tint = { weihnachten: ['#9fd0ff', '#ff6b6b'], ostern: ['#ffe9a8', '#b8f0c8'], finale: ['#ffd970', '#8a5a00'], fasnacht: ['#ff3db8', '#3dd6ff'], turnier: ['#9fe8ff', '#0b4f7a'], sommer: ['#fff36b', '#ff5f6d'] }[ev];
  const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, tint[0]); g.addColorStop(1, tint[1]);
  x.fillStyle = g; x.globalAlpha = 0.55; x.fillRect(0, 0, c.width, c.height);
  x.globalAlpha = 1; x.globalCompositeOperation = 'source-over';
  return c;
}

function bulb(ctx, x, y, col, r = 6) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3.2);
  g.addColorStop(0, col); g.addColorStop(0.3, col + 'aa'); g.addColorStop(1, col + '00');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, r * 3.2, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.globalAlpha = 0.85; ctx.beginPath(); ctx.ellipse(x, y + 1, r * 0.55, r * 0.8, 0, 0, 7); ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(x, y + 1, r * 0.8, r * 1.1, 0, 0, 7); ctx.globalAlpha = 0.75; ctx.fill(); ctx.globalAlpha = 1;
  ctx.fillStyle = '#3a3a3a'; ctx.fillRect(x - r * 0.45, y - r * 1.35, r * 0.9, r * 0.6);
}
function holly(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  for (const a of [-0.6, 0.6]) {
    ctx.save(); ctx.rotate(a); ctx.fillStyle = '#1f8a4c'; ctx.beginPath(); ctx.moveTo(0, 0);
    for (let k = 0; k <= 6; k++) ctx.lineTo(-34 + k * 3 + (k % 2 ? 4 : 0), -6 - k * 4 + (k % 2 ? -5 : 0));
    ctx.quadraticCurveTo(-6, -40, 0, 0); ctx.fill();
    ctx.strokeStyle = '#0f5a2e'; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -20); ctx.stroke(); ctx.restore();
  }
  for (const [bx, by] of [[0, -4], [7, 2], [-7, 3]]) { const g = ctx.createRadialGradient(bx - 2, by - 2, 0, bx, by, 6); g.addColorStop(0, '#ff8a8a'); g.addColorStop(1, '#b3001b'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, 5.5, 0, 7); ctx.fill(); }
  ctx.restore();
}
function santaHat(ctx, x, y, s, rot) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s);
  ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 8;
  const g = ctx.createLinearGradient(-40, -60, 40, 20); g.addColorStop(0, '#ff4d5a'); g.addColorStop(1, '#9e0014');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(-44, 14); ctx.quadraticCurveTo(-24, -58, 34, -52); ctx.quadraticCurveTo(52, -48, 58, -22); ctx.quadraticCurveTo(28, -34, 36, 14); ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.fillStyle = '#fff';
  rr(ctx, -50, 6, 94, 20, 10); ctx.fill();
  ctx.beginPath(); ctx.arc(60, -20, 11, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(200,220,240,.6)'; for (let k = 0; k < 8; k++) { ctx.beginPath(); ctx.arc(-44 + k * 12, 16, 3, 0, 7); ctx.fill(); }
  ctx.restore();
}

function drawEventPlayer(base, def, name) {
  const e = EVT[def.ev], ev = def.ev;
  const [c, ctx] = canvas(W, H);
  const F = 14, r = rand(def.base * 3 + def.n);
  // Grund
  let g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, e.bg[0]); g.addColorStop(1, e.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const win = { x: F + 8, y: F + 8, w: W - 2 * F - 16, h: 330 };
  // Foto
  ctx.save(); rr(ctx, win.x, win.y, win.w, win.h, 12); ctx.clip();
  ctx.drawImage(eventPhoto(base, win.w, win.h, ev), win.x, win.y, win.w, win.h);
  // Event-Effekte im Bild
  if (ev === 'weihnachten') {
    g = ctx.createRadialGradient(W / 2, win.y + win.h * 0.45, win.h * 0.3, W / 2, win.y + win.h * 0.45, win.h * 0.75);
    g.addColorStop(0, 'rgba(200,230,255,0)'); g.addColorStop(1, 'rgba(200,230,255,.55)'); ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h);
    for (let i = 0; i < 160 && i >= 0; i++) {   // Schnee nur am Rand, nicht im Gesicht
      const x = win.x + r() * win.w, y = win.y + r() * win.h, dx = (x - W / 2) / (win.w * 0.36), dy = (y - (win.y + win.h * 0.42)) / (win.h * 0.36);
      if (dx * dx + dy * dy < 1) continue;
      const rad = 0.8 + r() * 2.6; ctx.fillStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    }
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(win.x, win.y + win.h - 26);
    for (let x = 0; x <= win.w; x += 26) ctx.quadraticCurveTo(win.x + x + 13, win.y + win.h - 40 - r() * 10, win.x + x + 26, win.y + win.h - 26);
    ctx.lineTo(win.x + win.w, win.y + win.h); ctx.lineTo(win.x, win.y + win.h); ctx.fill();
    // Lichterkette
    ctx.strokeStyle = '#1b2a1b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(win.x - 4, win.y + 10); ctx.quadraticCurveTo(W / 2, win.y + 52, win.x + win.w + 4, win.y + 10); ctx.stroke();
    const cols = ['#ff3b3b', '#ffd23b', '#3bd16f', '#3bb5ff', '#ff6be0'];
    for (let k = 0; k < 9; k++) { const t = (k + 0.5) / 9, x = win.x - 4 + t * (win.w + 8), y = win.y + 10 + 2 * t * (1 - t) * 42 + 7; bulb(ctx, x, y, cols[(k + def.n) % 5], 5); }
    holly(ctx, win.x + 26, win.y + win.h - 22, 0.9, 0.3);
  } else if (ev === 'ostern') {
    g = ctx.createRadialGradient(W / 2, win.y + win.h * 0.4, win.h * 0.3, W / 2, win.y + win.h * 0.4, win.h * 0.8);
    g.addColorStop(0, 'rgba(255,250,220,0)'); g.addColorStop(1, 'rgba(255,240,200,.6)'); ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.fillStyle = '#6fcf7f'; for (let x = win.x; x < win.x + win.w; x += 5) { ctx.beginPath(); ctx.moveTo(x, win.y + win.h); ctx.lineTo(x + 2.5, win.y + win.h - 18 - r() * 16); ctx.lineTo(x + 5, win.y + win.h); ctx.fill(); }
    const cols = ['#ff8fb1', '#7fd1ff', '#ffd166', '#c59bff'];
    [[win.x + 30, 0.3], [win.x + win.w - 34, -0.25], [win.x + win.w - 64, 0.1]].forEach(([x, rot], i) => { ctx.save(); ctx.translate(x, win.y + win.h - 22); ctx.rotate(rot);
      ctx.fillStyle = cols[(i + def.n) % 4]; ctx.beginPath(); ctx.ellipse(0, 0, 15, 20, 0, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(-14, -2); for (let k = -14; k <= 14; k += 5) ctx.lineTo(k, -2 + ((k / 5) % 2 ? -4 : 4)); ctx.stroke(); ctx.restore(); });
  } else if (ev === 'finale') {
    ctx.globalCompositeOperation = 'screen';
    for (const [x0, a] of [[W * 0.2, 0.25], [W * 0.8, 0.2]]) { g = ctx.createLinearGradient(x0, win.y, W / 2, win.y + win.h); g.addColorStop(0, `rgba(255,230,150,${a})`); g.addColorStop(1, 'rgba(255,230,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - 20, win.y); ctx.lineTo(x0 + 20, win.y); ctx.lineTo(W / 2 + 90, win.y + win.h); ctx.lineTo(W / 2 - 90, win.y + win.h); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    const cols = ['#ffd970', '#fff3c2', '#ffb347', '#ffffff'];
    for (let i = 0; i < 70; i++) { ctx.save(); ctx.translate(win.x + r() * win.w, win.y + r() * win.h * 0.7); ctx.rotate(r() * 6); ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.6 + r() * 0.4; ctx.fillRect(-4, -1.5, 8, 3); ctx.restore(); }
  } else if (ev === 'fasnacht') {
    const cols = ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff', '#ff7a2e'];
    for (let i = 0; i < 90; i++) { ctx.fillStyle = cols[i % 6]; ctx.globalAlpha = 0.75; ctx.beginPath(); ctx.arc(win.x + r() * win.w, win.y + r() * win.h, 2 + r() * 3, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.lineWidth = 4; ctx.lineCap = 'round';
    for (let i = 0; i < 5; i++) { ctx.strokeStyle = cols[(i + def.n) % 6]; ctx.beginPath(); let x = win.x + r() * win.w, y = win.y - 5; ctx.moveTo(x, y);
      for (let k = 0; k < 8; k++) { x += (k % 2 ? 10 : -10); y += 12; ctx.quadraticCurveTo(x + (k % 2 ? 14 : -14), y - 6, x, y); } ctx.stroke(); }
  } else if (ev === 'turnier') {
    g = ctx.createLinearGradient(0, win.y + win.h * 0.55, 0, win.y + win.h); g.addColorStop(0, 'rgba(3,32,58,0)'); g.addColorStop(1, 'rgba(3,32,58,.75)');
    ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h);
    ctx.globalCompositeOperation = 'screen';
    for (const x0 of [win.x + 10, win.x + win.w - 10]) { g = ctx.createRadialGradient(x0, win.y + 8, 0, x0, win.y + 8, 110); g.addColorStop(0, 'rgba(220,245,255,.9)'); g.addColorStop(0.2, 'rgba(160,220,255,.35)'); g.addColorStop(1, 'rgba(160,220,255,0)'); ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h); star4(ctx, x0, win.y + 8, 22, 'rgba(255,255,255,.9)'); }
    ctx.globalCompositeOperation = 'source-over';
  } else if (ev === 'sommer') {
    ctx.globalCompositeOperation = 'screen';
    g = ctx.createRadialGradient(win.x + win.w - 30, win.y + 30, 0, win.x + win.w - 30, win.y + 30, 160); g.addColorStop(0, 'rgba(255,250,210,1)'); g.addColorStop(0.25, 'rgba(255,220,120,.6)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h);
    for (const [t, rad] of [[0.35, 10], [0.55, 18], [0.72, 7]]) { ctx.fillStyle = 'rgba(255,200,120,.35)'; ctx.beginPath(); ctx.arc(win.x + win.w - 30 - t * 200, win.y + 30 + t * 190, rad, 0, 7); ctx.fill(); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = 'rgba(43,183,214,.9)'; ctx.beginPath(); ctx.moveTo(win.x, win.y + win.h - 24);
    for (let x = 0; x <= win.w; x += 22) ctx.quadraticCurveTo(win.x + x + 11, win.y + win.h - 36, win.x + x + 22, win.y + win.h - 24);
    ctx.lineTo(win.x + win.w, win.y + win.h); ctx.lineTo(win.x, win.y + win.h); ctx.fill();
  }
  // Folien-Glanz (macht den Sticker «speziell»)
  ctx.globalCompositeOperation = 'overlay';
  g = ctx.createLinearGradient(0, 0, W, H);
  ['#ff6ad5', '#c774e8', '#94d0ff', '#8affc1', '#fff38a', '#ff9a8b', '#ff6ad5'].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.globalAlpha = 0.22; ctx.fillStyle = g; ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = 1;
  for (const [o, wdt, al] of [[-80, 60, 0.18], [60, 16, 0.16], [170, 34, 0.1]]) {
    const lg = ctx.createLinearGradient(o, 0, o + wdt + 200, 0); lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, `rgba(255,255,255,${al})`); lg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(o, win.y); ctx.lineTo(o + wdt, win.y); ctx.lineTo(o + wdt + 200, win.y + win.h); ctx.lineTo(o + 200, win.y + win.h); ctx.fill();
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.restore();
  // Namensplatte
  const ny = win.y + win.h - 6;
  ctx.save();
  g = ctx.createLinearGradient(0, ny, 0, H - F); g.addColorStop(0, 'rgba(0,0,0,.55)'); g.addColorStop(1, 'rgba(0,0,0,.85)');
  ctx.fillStyle = g; rr(ctx, F + 4, ny, W - 2 * F - 8, H - F - ny - 4, 10); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 900 30px "Arial Narrow", ${SYS}`; ctx.fillStyle = '#fff'; ctx.shadowColor = e.glow; ctx.shadowBlur = 14;
  const nm = (name || 'GRIZZLY').toUpperCase();
  let px = 30; while (px > 14 && ctx.measureText(nm).width > W - 60) { px--; ctx.font = `italic 900 ${px}px "Arial Narrow", ${SYS}`; }
  ctx.fillText(nm, W / 2, ny + 38);
  ctx.shadowColor = 'transparent';
  ctx.font = `800 9px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  const sec = SECTIONS[sectionOf(def.base)];
  ctx.fillStyle = e.accent === '#2f7a45' ? '#c9f2d6' : e.accent;
  ctx.fillText(`${e.label}${sec ? ' · ' + sec.title.toUpperCase() : ''}`, W / 2 + 1.5, ny + 68);
  ctx.restore();
  // Rahmen
  ctx.save(); rr(ctx, 0, 0, W, H, 18); rr(ctx, F, F, W - 2 * F, H - 2 * F, 10, false); ctx.clip('evenodd');
  if (ev === 'weihnachten') {   // Zuckerstangen-Rahmen
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#d6202c';
    for (let k = -H; k < W + H; k += 22) { ctx.beginPath(); ctx.moveTo(k, 0); ctx.lineTo(k + 11, 0); ctx.lineTo(k + 11 + H, H); ctx.lineTo(k + H, H); ctx.fill(); }
  } else {
    g = ctx.createLinearGradient(0, 0, W, H); FRAME[ev].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  g = ctx.createLinearGradient(0, 0, W, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.restore();
  rr(ctx, F - 1, F - 1, W - 2 * F + 2, H - 2 * F + 2, 11); ctx.lineWidth = 1.5; ctx.strokeStyle = '#fff'; ctx.stroke();
  // Abzeichen
  ctx.save(); rr(ctx, 24, 24, 112, 22, 11); ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fill();
  ctx.font = `900 10px ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '2px'; ctx.fillText('★ SPIELER-EVENT', 80, 36); ctx.restore();
  ctx.save(); ctx.translate(W - 46, 46);
  g = ctx.createLinearGradient(-20, -20, 20, 20); FRAME[ev].forEach((col, i, a) => g.addColorStop(i / (a.length - 1), col));
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 8; ctx.beginPath(); ctx.arc(0, 0, 21, 0, 7); ctx.fill();
  ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(0,0,0,.75)'; ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `900 13px ${SYS}`; ctx.fillText(String(def.n).padStart(2, '0'), 0, -3);
  ctx.font = `800 7px ${SYS}`; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('/' + def.of, 0, 9); ctx.restore();
  if (ev === 'weihnachten') { santaHat(ctx, W - 50, 22, 0.42, 0.35); holly(ctx, W - 24, H - 22, 0.7, -0.5); }
  // Glitzer
  for (let i = 0; i < 7; i++) { const side = i % 2 ? 1 : -1; sparkle(ctx, W / 2 + side * (95 + r() * 50), F + 20 + r() * 300, 3 + r() * 5, 0.5 + r() * 0.5); }
  return c;
}

// ---------------- Albumseite pro Event
export function drawEventSpread(ev, ctx, Wd, Hd) {
  const u = Hd / 340, half = Wd / 2, e = EVT[ev], r = rand(ev.length * 13);
  let g = ctx.createLinearGradient(0, 0, 0, Hd); g.addColorStop(0, e.bg[0]); g.addColorStop(1, e.bg[1]);
  ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd);
  // Deko
  if (ev === 'weihnachten') {
    for (let i = 0; i < 260; i++) { ctx.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; ctx.beginPath(); ctx.arc(r() * Wd, r() * Hd, (0.5 + r() * 1.8) * u, 0, 7); ctx.fill(); }
    ctx.strokeStyle = '#1b2a1b'; ctx.lineWidth = 1.2 * u; ctx.beginPath(); ctx.moveTo(0, 6 * u); ctx.quadraticCurveTo(half / 2, 34 * u, half, 6 * u); ctx.stroke();
    const cols = ['#ff3b3b', '#ffd23b', '#3bd16f', '#3bb5ff', '#ff6be0'];
    for (let k = 0; k < 12; k++) { const t = (k + 0.5) / 12, x = t * half, y = 6 * u + 2 * t * (1 - t) * 28 * u + 4 * u; bulb(ctx, x, y, cols[k % 5], 3 * u); }
    ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.beginPath(); ctx.moveTo(0, Hd - 26 * u);
    for (let x = 0; x <= Wd; x += 30 * u) ctx.quadraticCurveTo(x + 15 * u, Hd - (34 + r() * 8) * u, x + 30 * u, Hd - 26 * u);
    ctx.lineTo(Wd, Hd); ctx.lineTo(0, Hd); ctx.fill();
    holly(ctx, 30 * u, Hd - 22 * u, 0.8 * u, 0.3); holly(ctx, Wd - 26 * u, Hd - 16 * u, 0.7 * u, -0.3);
  } else if (ev === 'fasnacht') {
    const cols = ['#ff3db8', '#ffe14d', '#3dd6ff', '#7cff6b', '#b44dff'];
    for (let i = 0; i < 320; i++) { ctx.fillStyle = cols[i % 5]; ctx.globalAlpha = 0.3 + r() * 0.5; ctx.beginPath(); ctx.arc(r() * Wd, r() * Hd, (1 + r() * 2.2) * u, 0, 7); ctx.fill(); }
    ctx.globalAlpha = 1;
  } else if (ev === 'turnier') {
    ctx.strokeStyle = 'rgba(255,255,255,.14)'; ctx.lineWidth = 2 * u; ctx.strokeRect(16 * u, 16 * u, Wd - 32 * u, Hd - 32 * u);
    ctx.beginPath(); ctx.moveTo(half, 16 * u); ctx.lineTo(half, Hd - 16 * u); ctx.stroke(); ctx.beginPath(); ctx.arc(half, Hd / 2, 40 * u, 0, 7); ctx.stroke();
  } else if (ev === 'ostern') {
    const cols = ['#ff8fb1', '#7fd1ff', '#ffd166', '#9be37f', '#c59bff'];
    for (let i = 0; i < 40; i++) { ctx.save(); ctx.translate(r() * Wd, r() * Hd); ctx.rotate((r() - 0.5)); ctx.fillStyle = cols[i % 5]; ctx.globalAlpha = 0.3; ctx.beginPath(); ctx.ellipse(0, 0, 7 * u, 10 * u, 0, 0, 7); ctx.fill(); ctx.restore(); }
    ctx.fillStyle = '#7fcf8f'; ctx.fillRect(0, Hd - 18 * u, Wd, 18 * u);
  } else if (ev === 'finale') {
    const cols = ['#ffd970', '#ff6b00', '#ffffff', '#ffb347'];
    for (let i = 0; i < 300; i++) { ctx.save(); ctx.translate(r() * Wd, r() * Hd); ctx.rotate(r() * 6); ctx.fillStyle = cols[i % 4]; ctx.globalAlpha = 0.3 + r() * 0.5; ctx.fillRect(-2.5 * u, -1 * u, 5 * u, 2 * u); ctx.restore(); }
  } else if (ev === 'sommer') {
    g = ctx.createRadialGradient(Wd * 0.88, 40 * u, 0, Wd * 0.88, 40 * u, 160 * u); g.addColorStop(0, 'rgba(255,250,210,.95)'); g.addColorStop(1, 'rgba(255,220,120,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, Wd, Hd);
    ctx.fillStyle = '#2bb7d6'; ctx.beginPath(); ctx.moveTo(0, Hd - 22 * u); for (let x = 0; x <= Wd; x += 24 * u) ctx.quadraticCurveTo(x + 12 * u, Hd - 32 * u, x + 24 * u, Hd - 22 * u); ctx.lineTo(Wd, Hd); ctx.lineTo(0, Hd); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Titel links
  ctx.textAlign = 'center'; ctx.textBaseline = 'top';
  ctx.font = `italic 900 ${Math.round(28 * u)}px "Arial Narrow", ${SYS}`;
  ctx.shadowColor = e.glow; ctx.shadowBlur = 14 * u; ctx.fillStyle = ev === 'ostern' ? '#2f7a45' : '#fff';
  ctx.fillText(EVENT_TITLES[ev].toUpperCase(), half / 2, 44 * u);
  ctx.shadowColor = 'transparent';
  ctx.font = `800 ${Math.round(8.5 * u)}px ${SYS}`; ctx.fillStyle = ev === 'ostern' ? '#2f7a45' : 'rgba(255,255,255,.85)';
  ctx.fillText('Nur während des Events in den Päckli', half / 2, 80 * u);
  ctx.font = `800 ${Math.round(7 * u)}px ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = `${2 * u}px`;
  ctx.fillText(`${EVENT_IDS[ev].length} STICKER ZUM SAMMELN`, half / 2, 96 * u);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Titel rechts
  ctx.font = `italic 900 ${Math.round(13 * u)}px "Arial Narrow", ${SYS}`; ctx.fillStyle = ev === 'ostern' ? '#2f7a45' : e.accent;
  ctx.fillText('★ SPIELER-EDITION ★', half * 1.5, (EVENT_PLAYERS[ev].length > 6 ? 9 : 38) * u);
  // Falz-Schatten
  g = ctx.createLinearGradient(half - 14 * u, 0, half + 14 * u, 0); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.35)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(half - 14 * u, 0, 28 * u, Hd);
}

/** Leeres Feld auf den Extra-Seiten */
export function drawExtraEmpty(ctx, kind, caption, X, Y, SW, SH, u) {
  const col = kind === 'legend' ? 'rgb(255,140,40)' : kind === 'oneofone' ? 'rgb(190,235,255)' : kind === 'event' ? 'rgb(255,255,255)' : 'rgb(255,204,77)';
  ctx.save();
  rr(ctx, X, Y, SW, SH, 6 * u); ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fill();
  ctx.setLineDash([5 * u, 3 * u]); ctx.lineWidth = 1.5 * u; ctx.strokeStyle = col; ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = col; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 ${Math.round((kind === 'oneofone' ? 30 : 14) * u)}px ${SYS}`;
  ctx.fillText(kind === 'oneofone' ? '◆' : kind === 'legend' ? '★' : '✦', X + SW / 2, Y + SH / 2 - 6 * u);
  let px = 8 * u; ctx.font = `900 ${px}px ${SYS}`;
  while (px > 4 && ctx.measureText(caption).width > SW - 6 * u) { px -= 0.5; ctx.font = `900 ${px}px ${SYS}`; }
  ctx.fillText(caption, X + SW / 2, Y + SH / 2 + (kind === 'oneofone' ? 26 : 9) * u);
  ctx.restore();
}

/** Hintergrund einer gezeichneten Albumseite (Spezial, Legenden, Events). */
export function drawPageBg(kind, ctx, Wd, Hd) {
  if (String(kind).startsWith('team:')) drawTeamPage(kind.slice(5), ctx, Wd, Hd);
  else if (kind === 'legends') drawLegendsPage(ctx, Wd, Hd);
  else if (kind === 'events') drawEventsPage(ctx, Wd, Hd);
  else if (kind === 'events2') drawEventsPage2(ctx, Wd, Hd);
  else if (String(kind).startsWith('ev:')) drawEventSpread(kind.slice(3), ctx, Wd, Hd);
  else drawSpecialPage(ctx, Wd, Hd);
}
/** Leeres Feld auf einer gezeichneten Albumseite. */
export function drawPageEmpty(pageKind, m, X, Y, SW, SH, u) {
  if (String(pageKind).startsWith('team:')) return (ctx) => drawTeamEmpty(ctx, m, X, Y, SW, SH, u);
  return (ctx) => (pageKind === 'special' ? drawSpecialEmpty(ctx, m.kind, m.caption, X, Y, SW, SH, u) : drawExtraEmpty(ctx, m.kind, m.caption, X, Y, SW, SH, u));
}


// =====================================================================
//  U18 und Herren: Sticker mit orangem Rand (ohne Dorf-Wappen), Seiten, leere Felder
// =====================================================================
/** Gedruckte Nummer oben rechts übermalen (Hintergrundfarbe daneben), damit nur das Foto bleibt. */
function maskPrintedNumber(img) {
  const w = img.naturalWidth || img.width, h = img.naturalHeight || img.height, sx = w / 341, sy = h / 471;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const x = c.getContext('2d'); x.drawImage(img, 0, 0);
  const p = x.getImageData(Math.round(246 * sx), Math.round(52 * sy), 1, 1).data;
  const q = x.getImageData(Math.round(330 * sx), Math.round(52 * sy), 1, 1).data;
  const g = x.createLinearGradient(254 * sx, 0, 324 * sx, 0);
  g.addColorStop(0, `rgb(${p[0]},${p[1]},${p[2]})`); g.addColorStop(1, `rgb(${q[0]},${q[1]},${q[2]})`);
  x.fillStyle = g; x.fillRect(254 * sx, 22 * sy, 70 * sx, 60 * sy);
  // Kanten weich überblenden, damit kein Viereck sichtbar bleibt
  const t = document.createElement('canvas'); t.width = w; t.height = h; t.getContext('2d').drawImage(c, 0, 0);
  x.save(); x.filter = `blur(${Math.round(7 * sx)}px)`;
  x.drawImage(t, 240 * sx, 10 * sy, 100 * sx, 86 * sy, 240 * sx, 10 * sy, 100 * sx, 86 * sy); x.restore();
  return c;
}

/** Wartet, bis die schmale Album-Schrift geladen ist (sonst zeichnet die Leinwand mit Ersatzschrift). */
export const fontsReady = (typeof document !== 'undefined' && document.fonts)
  ? Promise.all(['800 20px GrzCond', '600 20px GrzCond', '20px GrzNum'].map((f) => document.fonts.load(f))).catch(() => null)
  : Promise.resolve();

function teamUrl(id, meta) {
  const key = 'team:' + id;
  if (!cache.has(key)) {
    cache.set(key, (async () => {
      if (meta && meta.has_image === false) return null;
      await fontsReady;
      if (id === 301) {                                  // U18-Trainerkarte: zwei Trainer, quer
        const [a, b] = await Promise.all([loadPath('rc2/301a.jpg'), loadPath('rc2/301b.jpg')]);
        if (!a || !b) return null;
        return canvasUrl(drawTeamCoachLand(a, b, id, meta));
      }
      const src = TEAM_PHOTO_SRC[id];
      if (src && src.printed) {                          // U16-Foto vom gedruckten Sticker, als U18-Sticker
        const img = await loadPath(`stickers/${String(src.printed).padStart(3, '0')}.jpg`);
        return img ? canvasUrl(drawTeamSticker(maskPrintedNumber(img), id, meta, PRINTED_PHOTO)) : null;
      }
      const img = await loadPath(`rc2/${src && src.rc ? src.rc : id}.jpg`);
      if (!img) return null;
      return canvasUrl(drawTeamSticker(img, id, meta));
    })().catch(() => { cache.delete(key); return null; }));
  }
  return cache.get(key);
}

function drawTeamSticker(img, id, meta, crop) {
  // Aufbau wie die gedruckten Schwerzi-Sticker (341 x 471): oranger Streifen links mit Teamname,
  // Foto rechts davon, weisses Nummernfeld oben rechts, oranges Namensfeld unten mit Pinselstrichen.
  const [c, ctx] = canvas(W, H);
  const OR = 'rgb(232,98,28)', DARK = 'rgb(190,62,14)', BAND = 72, PH = 374;
  ctx.fillStyle = OR; ctx.fillRect(0, 0, W, H);
  // Foto (Kopf oben, Bildmitte)
  const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
  const [qx, qy, qw, qh] = crop || [0, 0, 1, 1];
  const sx0 = qx * sw, sy0 = qy * sh, sw0 = qw * sw, sh0 = qh * sh;
  const dw = W - BAND, dh = PH, want = dw / dh;
  let cw = sw0, ch = sw0 / want; if (ch > sh0) { ch = sh0; cw = sh0 * want; }
  ctx.drawImage(img, sx0 + (sw0 - cw) / 2, sy0 + Math.max(0, Math.min(sh0 - ch, sh0 * 0.02)), cw, ch, BAND, 0, dw, dh);
  // orange Pinselstriche hinter/über dem Fotohintergrund (oben rechts, wie gedruckt)
  ctx.save(); ctx.globalAlpha = 0.2; ctx.fillStyle = OR;
  for (const [x, y, w2] of [[250, 60, 170], [300, 150, 150], [205, 20, 110], [320, 250, 90]]) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(-1.0); ctx.fillRect(-w2 / 2, -10, w2, 20); ctx.restore();
  }
  ctx.restore();
  // Streifen links und Namensfeld unten, darin dunklere Pinselspuren
  ctx.fillStyle = OR; ctx.fillRect(0, 0, BAND, H); ctx.fillRect(0, PH, W, H - PH);
  ctx.save(); ctx.fillStyle = DARK; ctx.globalAlpha = 0.55;
  const rnd = lcg(id * 31 + 7);
  for (let k = 0; k < 10; k++) { ctx.save(); ctx.translate(rnd() * W, PH + 10 + rnd() * 90); ctx.rotate(-0.6); ctx.fillRect(-70, -2, 140 + rnd() * 90, 3 + rnd() * 6); ctx.restore(); }
  for (let k = 0; k < 7; k++) { ctx.save(); ctx.translate(rnd() * BAND, 300 + rnd() * 80); ctx.rotate(-0.6); ctx.fillRect(-40, -2, 80 + rnd() * 40, 3 + rnd() * 5); ctx.restore(); }
  ctx.restore();
  let g = ctx.createLinearGradient(BAND, 0, BAND + 8, 0); g.addColorStop(0, 'rgba(0,0,0,.22)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(BAND, 0, 8, PH);
  // Teamname senkrecht (schwarz, von unten nach oben, im oberen Teil des Streifens wie gedruckt)
  const team = (id <= 320 ? 'U18 GROSSFELD' : 'HERREN') + (id === 321 ? ' · TRAINER' : '');
  ctx.save(); ctx.translate(BAND / 2 + 1, 292); ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#16110c';
  let tp = 27; const tf = (p) => `800 ${p}px GrzCond, "Arial Narrow", ${SYS}`;
  ctx.font = tf(tp); if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  while (tp > 15 && ctx.measureText(team).width > 250) { tp--; ctx.font = tf(tp); }
  ctx.fillText(team, 0, 0);
  ctx.restore();
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Nummernfeld oben rechts
  ctx.fillStyle = '#fff'; rr(ctx, 272, 33, 36, 37, 4); ctx.fill();
  ctx.lineWidth = 2.2; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `700 ${String(id).length > 2 ? 15 : 18}px ${SYS}`; ctx.fillText(String(id), 290, 52);
  // Name: Vorname gross, Nachname klein (schwarz, schmal)
  const full = ((meta && (meta.full_name || meta.caption)) || '').trim();
  const parts = full.split(/\s+/), first = (parts[0] || '').toUpperCase(), last = parts.slice(1).join(' ').toUpperCase();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#16110c';
  let px = 46; const nf = (p) => `800 ${p}px GrzCond, "Arial Narrow", ${SYS}`;
  ctx.font = nf(px); if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  while (px > 22 && ctx.measureText(first).width > W - 82 - 16) { px--; ctx.font = nf(px); }
  ctx.fillText(first, 81, 412);
  ctx.font = `600 17px GrzCond, "Arial Narrow", ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  let lt = last; while (lt.length > 3 && ctx.measureText(lt).width > W - 98) lt = lt.slice(0, -2) + '…';
  ctx.fillText(lt, 82, 438);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  return c;
}

function drawGoldLand(base, name) {
  const LW = 471, LH = 341;
  const [c, ctx] = canvas(LW, LH);
  const F = 14;
  ctx.fillStyle = metal(ctx, 0, 0, LW, LH); rr(ctx, 0, 0, LW, LH, 14); ctx.fill();
  const win = { x: F, y: F, w: LW - 2 * F, h: LH - 2 * F - 34 };
  ctx.save(); rr(ctx, win.x, win.y, win.w, win.h, 8); ctx.clip();
  ctx.drawImage(goldPhoto(base, [0, 0, 1, 1], win.w, win.h), win.x, win.y, win.w, win.h);
  ctx.globalCompositeOperation = 'screen';
  const lg = ctx.createLinearGradient(0, 0, LW, LH);
  lg.addColorStop(0.3, 'rgba(255,255,255,0)'); lg.addColorStop(0.45, 'rgba(255,248,215,.28)'); lg.addColorStop(0.6, 'rgba(255,255,255,0)');
  ctx.fillStyle = lg; ctx.fillRect(win.x, win.y, win.w, win.h);
  ctx.restore();
  ctx.fillStyle = '#0b0702'; rr(ctx, F, LH - F - 30, LW - 2 * F, 28, 6); ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `italic 900 15px "Arial Narrow", ${SYS}`;
  ctx.fillStyle = metal(ctx, 0, 0, LW, 0);
  let t = '★ GOLD · ' + (name || 'TRAINER') + ' ★';
  while (ctx.measureText(t).width > LW - 2 * F - 16 && t.length > 12) t = t.slice(0, -4) + '… ★';
  ctx.fillText(t, LW / 2, LH - F - 16);
  return c;
}

/** Hintergrundfoto der U18- bzw. Herren-Seite (privat gespeichert). */
const TEAM_BG_FOCUS = { u18: 0.27, herren: 0.42 };
export function teamBg(team) {
  const key = 'teambg:' + team;
  if (!cache.has(key)) cache.set(key, loadPath(`rc2/bg_${team}.jpg`).catch(() => null));
  return cache.get(key);
}

/** U18-/Herren-Seite wie die gedruckten Seiten: Hallenfoto randlos, oranger Kasten oben links mit
 *  senkrechtem Teamnamen, orange Balken oben links und unten rechts. */
export function drawTeamPage(kind, ctx, Wd, Hd, photo) {
  const [team, cont] = String(kind).split(':');
  const OR = 'rgb(232,98,28)';
  ctx.fillStyle = '#2a2622'; ctx.fillRect(0, 0, Wd, Hd);
  if (photo) {
    const sw = photo.naturalWidth || photo.width, sh = photo.naturalHeight || photo.height;
    const want = Wd / Hd; let cw = sw, ch = sw / want; if (ch > sh) { ch = sh; cw = sh * want; }
    const cx = (sw - cw) / 2, cy = Math.max(0, Math.min(sh - ch, sh * (TEAM_BG_FOCUS[team] || 0.4) - ch / 2));
    ctx.drawImage(photo, cx, cy, cw, ch, 0, 0, Wd, Hd);
    ctx.fillStyle = 'rgba(0,0,0,.08)'; ctx.fillRect(0, 0, Wd, Hd);
  }
  const u = Wd / 1654;                                   // Massstab der gedruckten Vorlage
  // Balken oben links und unten rechts (mit schräger Kante)
  ctx.fillStyle = OR;
  ctx.beginPath(); ctx.moveTo(0, 12 * u); ctx.lineTo(790 * u, 12 * u); ctx.lineTo(772 * u, 30 * u); ctx.lineTo(0, 30 * u); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(872 * u, Hd - 30 * u); ctx.lineTo(Wd, Hd - 30 * u); ctx.lineTo(Wd, Hd - 12 * u); ctx.lineTo(854 * u, Hd - 12 * u); ctx.closePath(); ctx.fill();
  if (cont) {                                            // Fortsetzungsseite: Foto, Balken und kleiner Titel
    ctx.save(); ctx.fillStyle = OR; rr(ctx, 38 * u, 46 * u, 300 * u, 56 * u, 10 * u); ctx.fill();
    ctx.fillStyle = '#16110c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.font = `800 ${Math.round(30 * u)}px GrzCond, "Arial Narrow", ${SYS}`;
    ctx.fillText((team === 'u18' ? 'U18 GROSSFELD' : 'HERREN') + ' · FORTSETZUNG', 56 * u, 75 * u, 270 * u);
    ctx.restore();
    return;
  }
  // Kasten oben links
  const bx = 38 * u, by = 46 * u, bw = 752 * u, bh = 352 * u, band = 60 * u;
  ctx.save(); rr(ctx, bx, by, bw, bh, 14 * u); ctx.clip();
  ctx.fillStyle = 'rgba(232,98,28,.86)'; ctx.fillRect(bx, by, bw, bh);
  // schwarze Pinselstriche diagonal
  ctx.fillStyle = 'rgba(20,14,10,.92)';
  const rnd = lcg(team === 'u18' ? 18 : 42);
  for (const [x0, w0] of [[300, 110], [430, 70], [520, 150], [690, 60]]) {
    ctx.beginPath();
    const x = bx + x0 * u, w = w0 * u;
    ctx.moveTo(x + 120 * u, by); ctx.lineTo(x + 120 * u + w, by);
    for (let k = 0; k <= 8; k++) { const t = k / 8; ctx.lineTo(x + w - t * 260 * u + (rnd() - 0.5) * 14 * u, by + t * bh); }
    ctx.lineTo(x - 140 * u, by + bh);
    for (let k = 8; k >= 0; k--) { const t = k / 8; ctx.lineTo(x - t * 260 * u + 120 * u + (rnd() - 0.5) * 18 * u, by + t * bh); }
    ctx.closePath(); ctx.fill();
  }
  for (let k = 0; k < 40; k++) {                         // Spritzer
    ctx.beginPath(); ctx.arc(bx + (250 + rnd() * 500) * u, by + rnd() * bh, (1 + rnd() * 4) * u, 0, 7); ctx.fill();
  }
  // Band links mit senkrechtem Teamnamen (schwarz, wie gedruckt)
  ctx.fillStyle = 'rgb(222,84,22)'; ctx.fillRect(bx, by, band, bh);
  ctx.restore();
  ctx.save(); ctx.translate(bx + band / 2 + 1, by + bh - 50 * u); ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#1a1510';
  ctx.font = `800 ${Math.round(30 * u)}px GrzCond, "Arial Narrow", ${SYS}`;
  if ('letterSpacing' in ctx) ctx.letterSpacing = 1.5 * u + 'px';
  ctx.fillText(team === 'u18' ? 'U18 GROSSFELD' : 'HERREN', 0, 0);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  ctx.restore();
  // Club-Zeichen an der Stelle, wo bei den anderen Teams das Teamlogo klebt
  const lx = 162 * u, ly = 85 * u, lw = 205 * u, lh = 283 * u;
  ctx.save(); rr(ctx, lx, ly, lw, lh, 8 * u); ctx.fillStyle = 'rgba(20,14,10,.55)'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#fff';
  ctx.font = `italic 900 ${Math.round(54 * u)}px "Arial Narrow", ${SYS}`;
  ctx.fillText('GRIZZLYS', lx + lw / 2, ly + lh * 0.42, lw - 20 * u);
  ctx.fillStyle = OR; ctx.font = `900 ${Math.round(25 * u)}px "Arial Narrow", ${SYS}`;
  ctx.fillText(team === 'u18' ? 'U18 · GROSSFELD' : 'HERREN · GROSSFELD', lx + lw / 2, ly + lh * 0.58, lw - 20 * u);
  ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.font = `700 ${Math.round(15 * u)}px ${SYS}`;
  ctx.fillText('SAISON 2026/27', lx + lw / 2, ly + lh * 0.72);
  ctx.restore();
}

/** Leeres Feld wie gedruckt: halbdurchsichtig, gestrichelter Rand, grosse Nummer, oranger Namensbalken. */
function drawTeamEmpty(ctx, m, X, Y, SW, SH, u) {
  const k = SW / (SW > SH ? 292 : 205);                 // Massstab eines gedruckten Feldes
  ctx.save();
  rr(ctx, X, Y, SW, SH, 7 * k); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
  ctx.lineWidth = 2 * k; ctx.strokeStyle = 'rgba(232,98,28,.55)'; ctx.stroke();
  // gestrichelte Linie innen (oben und an den Seiten)
  const barH = SH * 0.18, ins = 9 * k;
  ctx.setLineDash([12 * k, 8 * k]); ctx.lineWidth = 1.8 * k; ctx.strokeStyle = 'rgba(255,255,255,.9)';
  ctx.beginPath(); ctx.moveTo(X + ins, Y + SH - barH - 4 * k); ctx.lineTo(X + ins, Y + ins); ctx.lineTo(X + SW - ins, Y + ins); ctx.lineTo(X + SW - ins, Y + SH - barH - 4 * k); ctx.stroke();
  ctx.setLineDash([]);
  // grosse Nummer: weiss mit oranger Kontur
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  let fs = (SW > SH ? 105 : 112) * k;
  const num = String(m.id), nf = (p) => `400 ${p}px GrzNum, GrzCond, "Arial Narrow", ${SYS}`;
  ctx.font = nf(fs); if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  while (fs > 10 && ctx.measureText(num).width > SW - 30 * k) { fs -= 2; ctx.font = nf(fs); }
  const ny = Y + (SH - barH) * 0.42;
  ctx.lineJoin = 'round'; ctx.lineWidth = 7 * k; ctx.strokeStyle = 'rgb(200,80,20)'; ctx.strokeText(num, X + SW / 2, ny);
  ctx.fillStyle = '#fff'; ctx.fillText(num, X + SW / 2, ny);
  // oranger Namensbalken unten
  ctx.save(); rr(ctx, X, Y, SW, SH, 7 * k); ctx.clip();
  ctx.fillStyle = 'rgb(232,98,28)'; ctx.fillRect(X, Y + SH - barH, SW, barH); ctx.restore();
  const cap = m.kind === 'teamPhoto' ? 'Teamfoto' : (m.caption || '');
  let px = 25 * k; const cf = (p) => `800 ${p}px GrzCond, "Arial Narrow", ${SYS}`;
  ctx.font = cf(px); while (px > 6 && ctx.measureText(cap).width > SW - 14 * k) { px -= 0.5; ctx.font = cf(px); }
  ctx.fillStyle = '#1a1510'; ctx.fillText(cap, X + SW / 2, Y + SH - barH / 2 + 1 * k);
  ctx.restore();
}


/** Zwei Porträts nebeneinander (für quere Trainerkarten). */
function pairPhoto(a, b, w, h) {
  const [c, ctx] = canvas(w, h);
  const half = w / 2;
  for (const [img, x] of [[a, 0], [b, half]]) {
    const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height;
    const want = half / h; let cw = sw, ch = sw / want; if (ch > sh) { ch = sh; cw = sh * want; }
    ctx.drawImage(img, (sw - cw) / 2, Math.max(0, Math.min(sh - ch, sh * 0.02)), cw, ch, x, 0, half, h);
  }
  ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.fillRect(half - 1.5, 0, 3, h);
  return c;
}

/** U18-Trainerkarte quer: gleicher Stil wie die Spieler (oranger Rand, Name unten), zwei Trainer. */
function drawTeamCoachLand(a, b, id, meta) {
  const LW = H, LH = W;                       // quer: 471 x 341
  const [c, ctx] = canvas(LW, LH);
  const OR = 'rgb(234,81,31)', BAND = 60, PH = 245;
  ctx.fillStyle = OR; ctx.fillRect(0, 0, LW, LH);
  ctx.drawImage(pairPhoto(a, b, LW - BAND, PH), BAND, 0, LW - BAND, PH);
  ctx.save(); ctx.globalAlpha = 0.22; ctx.fillStyle = 'rgb(150,45,10)';
  const rnd = lcg(id * 17 + 3);
  for (let k = 0; k < 8; k++) { ctx.save(); ctx.translate(rnd() * LW, PH + 15 + rnd() * 70); ctx.rotate(-0.5); ctx.fillRect(-60, -3, 120 + rnd() * 80, 4 + rnd() * 5); ctx.restore(); }
  ctx.restore();
  let g = ctx.createLinearGradient(BAND, 0, BAND + 10, 0); g.addColorStop(0, 'rgba(0,0,0,.25)'); g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(BAND, 0, 10, PH);
  // Band links: U18 · TRAINER
  ctx.save(); ctx.translate(BAND / 2 + 8, PH - 10); ctx.rotate(-Math.PI / 2);
  ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = '#111';
  ctx.font = `900 24px "Arial Narrow", ${SYS}`; if ('fontStretch' in ctx) ctx.fontStretch = 'condensed';
  ctx.fillText('U18 · TRAINER', 0, 0); ctx.restore();
  // Nummer
  ctx.fillStyle = '#fff'; rr(ctx, LW - 62, 16, 44, 34, 7); ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = '#111'; ctx.stroke();
  ctx.fillStyle = '#111'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = `700 16px ${SYS}`; ctx.fillText(String(id), LW - 40, 33.5);
  // Namen unter dem jeweiligen Foto
  const names = ((meta && (meta.full_name || meta.caption)) || '').split('/').map((x) => x.trim());
  const colW = (LW - BAND) / 2;
  names.slice(0, 2).forEach((full, i) => {
    const parts = full.split(/\s+/), first = (parts[0] || '').toUpperCase(), last = parts.slice(1).join(' ').toUpperCase();
    const x = BAND + i * colW + 12;
    ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#111';
    let px = 38; const nf = (p) => `900 ${p}px "Arial Narrow", ${SYS}`; ctx.font = nf(px);
    while (px > 18 && ctx.measureText(first).width > colW - 20) { px--; ctx.font = nf(px); }
    ctx.fillText(first, x, PH + 44);
    ctx.font = `600 13px ${SYS}`; ctx.fillText(last, x + 1, PH + 70);
  });
  return c;
}

/** Raphael Moor ultra-selten: schwarzes Chrom, Lichtstrahlen, Stempel «1 : 2000». */
function drawRaphael(img) {
  const [c, ctx] = canvas(W, H);
  // Grund: tiefschwarz mit eisblauem Kern
  let g = ctx.createRadialGradient(W / 2, H * 0.36, 10, W / 2, H * 0.4, H * 0.75);
  g.addColorStop(0, '#2b4a66'); g.addColorStop(0.35, '#0e1824'); g.addColorStop(1, '#030407');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // Strahlen
  ctx.save(); ctx.translate(W / 2, H * 0.36); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 28; i++) {
    ctx.rotate(Math.PI * 2 / 28);
    const rg = ctx.createLinearGradient(0, 0, 0, -H); rg.addColorStop(0, i % 2 ? 'rgba(150,220,255,.20)' : 'rgba(255,200,120,.14)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rg; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-14, -H); ctx.lineTo(14, -H); ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  // riesiges Diamant-Zeichen im Hintergrund
  ctx.save(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.globalAlpha = 0.12;
  ctx.font = `900 230px ${SYS}`; ctx.fillStyle = '#bfe9ff'; ctx.fillText('◆', W / 2, H * 0.38); ctx.restore();
  // Porträt im Sechseck mit Glow
  const R = 118, cx = W / 2, cy = H * 0.39;
  const hex = () => { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = Math.PI / 6 + k * Math.PI / 3; ctx.lineTo(cx + R * Math.cos(a), cy + R * Math.sin(a)); } ctx.closePath(); };
  ctx.save(); ctx.shadowColor = 'rgba(140,215,255,.95)'; ctx.shadowBlur = 34; hex(); ctx.fillStyle = '#0a121b'; ctx.fill(); ctx.restore();
  ctx.save(); hex(); ctx.clip();
  const sw = img.naturalWidth || img.width, sh = img.naturalHeight || img.height, s0 = Math.min(sw, sh);
  ctx.filter = 'contrast(1.12) saturate(1.08)';
  ctx.drawImage(img, (sw - s0) / 2, Math.max(0, (sh - s0) * 0.1), s0, s0, cx - R * 1.02, cy - R * 1.12, R * 2.04, R * 2.04);
  ctx.filter = 'none';
  g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0.35, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(200,240,255,.22)'); g.addColorStop(0.65, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.fillRect(cx - R, cy - R, 2 * R, 2 * R);
  ctx.restore();
  // Chromrahmen ums Sechseck
  g = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
  g.addColorStop(0, '#f4fbff'); g.addColorStop(0.3, '#7fb6d6'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.7, '#5d8fb0'); g.addColorStop(1, '#e8f6ff');
  ctx.lineWidth = 7; ctx.strokeStyle = g; hex(); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,190,90,.9)'; ctx.save(); ctx.translate(cx, cy); ctx.scale(1.06, 1.06); ctx.translate(-cx, -cy); hex(); ctx.stroke(); ctx.restore();
  // Funken
  const rnd = lcg(176);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 70; k++) { const x = rnd() * W, y = rnd() * H * 0.75, r = 0.6 + rnd() * 1.8; if (Math.hypot(x - cx, y - cy) < R + 6) continue; ctx.fillStyle = `rgba(${rnd() > 0.5 ? '190,235,255' : '255,210,140'},${0.4 + rnd() * 0.6})`; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); }
  ctx.restore();
  // Name
  ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  ctx.font = `italic 900 20px "Arial Narrow", ${SYS}`; if ('letterSpacing' in ctx) ctx.letterSpacing = '6px';
  ctx.fillStyle = '#9fd8ff'; ctx.fillText('RAPHAEL', W / 2 + 3, H - 118);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '1px';
  ctx.font = `italic 900 62px "Arial Narrow", ${SYS}`;
  g = ctx.createLinearGradient(0, H - 170, 0, H - 60); g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#bfe6ff'); g.addColorStop(0.55, '#6a9ec2'); g.addColorStop(1, '#eaf7ff');
  ctx.fillStyle = g; ctx.shadowColor = 'rgba(120,200,255,.8)'; ctx.shadowBlur = 16; ctx.fillText('MOOR', W / 2, H - 66); ctx.shadowBlur = 0;
  if ('letterSpacing' in ctx) ctx.letterSpacing = '3px';
  ctx.font = `800 11px ${SYS}`; ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.fillText('HERREN · TRAINER · GRIZZLYS', W / 2 + 1, H - 44);
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Serienstempel oben
  ctx.save(); ctx.translate(W - 64, 52); ctx.rotate(-0.18);
  ctx.fillStyle = '#ffb648'; rr(ctx, -50, -20, 100, 40, 8); ctx.fill();
  ctx.fillStyle = '#120a00'; ctx.font = `italic 900 22px "Arial Narrow", ${SYS}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('1 : 2000', 0, 1);
  ctx.restore();
  ctx.textAlign = 'left'; ctx.font = `italic 900 19px "Arial Narrow", ${SYS}`; ctx.fillStyle = '#9fd8ff'; if ('letterSpacing' in ctx) ctx.letterSpacing = '4px';
  ctx.fillText('ULTRA', 22, 40); if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
  // Aussenrahmen Chrom
  g = ctx.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#eaf7ff'); g.addColorStop(0.25, '#5d8fb0'); g.addColorStop(0.5, '#ffffff'); g.addColorStop(0.75, '#3f6f90'); g.addColorStop(1, '#dff3ff');
  ctx.lineWidth = 10; ctx.strokeStyle = g; rr(ctx, 5, 5, W - 10, H - 10, 16); ctx.stroke();
  ctx.lineWidth = 1.5; ctx.strokeStyle = 'rgba(255,180,80,.8)'; rr(ctx, 13, 13, W - 26, H - 26, 11); ctx.stroke();
  return c;
}
