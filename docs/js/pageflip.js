// Realistisches Umblaettern: die Seite wird als Bild der Doppelseite gezeichnet (schnell) und in
// schmale Streifen geteilt, die sich nacheinander drehen -> das Papier biegt sich wie im echten Heft.
import { SPREADS, SPREAD_ASPECT, isShiny } from './data.js?v=1796584093';
import { meta, isPasted, count } from './store.js?v=1796584093';
import { spreadUrl, stickerUrl } from './images.js?v=1796584093';

const cache = new Map();   // Schluessel -> Promise<objectURL>
const STRIPS = 12;

function loadImg(url) {
  return new Promise((res) => {
    if (!url) return res(null);
    const i = new Image();
    i.onload = () => res(i);
    i.onerror = () => res(null);
    i.src = url;
  });
}

function keyOf(i) {
  const sp = SPREADS[i];
  return i + ':' + sp.slots.map(([id]) => (isPasted(id) ? 'p' : count(id) > 0 ? 'w' : '-')).join('');
}

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

function coverDraw(ctx, img, x, y, w, h) {
  const s = Math.max(w / img.width, h / img.height);
  const dw = img.width * s, dh = img.height * s;
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
  ctx.restore();
}

/** Zeichnet eine Doppelseite mit eingeklebten Stickern als Bild. */
export function spreadBitmap(i, width) {
  const key = keyOf(i) + '@' + width;
  if (cache.has(key)) return cache.get(key);
  const p = (async () => {
    const sp = SPREADS[i];
    const W = Math.round(width), H = Math.round(width / SPREAD_ASPECT);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    if (sp.kind === 'special') {
      let g = ctx.createRadialGradient(W * 0.2, H * 0.3, 10, W * 0.25, H * 0.4, W * 0.4);
      g.addColorStop(0, '#4a3510'); g.addColorStop(1, '#120c02');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W / 2, H);
      g = ctx.createLinearGradient(W / 2, 0, W, H);
      g.addColorStop(0, '#ff8a00'); g.addColorStop(0.45, '#ff5c9e'); g.addColorStop(1, '#3dc7ff');
      ctx.fillStyle = g; ctx.fillRect(W / 2, 0, W / 2, H);
      ctx.textAlign = 'center';
      ctx.font = `italic 900 ${Math.round(H * 0.06)}px system-ui, sans-serif`;
      ctx.fillStyle = '#ffdb6b'; ctx.fillText('GOLD-KOLLEKTION', W * 0.25, H * 0.12);
      ctx.fillStyle = '#fff'; ctx.fillText('FIZZY BROS', W * 0.75, H * 0.12);
    } else {
      const bg = await loadImg(await spreadUrl(sp.image));
      ctx.fillStyle = '#0a0806'; ctx.fillRect(0, 0, W, H);
      if (bg) {
        if (sp.kind === 'cover') ctx.drawImage(bg, W / 2, 0, W / 2, H);
        else if (sp.kind === 'back') ctx.drawImage(bg, 0, 0, W / 2, H);
        else ctx.drawImage(bg, 0, 0, W, H);
      }
    }
    for (const [id, x, y, w, h] of sp.slots) {
      const X = x * W, Y = y * H, SW = w * W, SH = h * H;
      if (isPasted(id)) {
        const img = await loadImg(await stickerUrl(id, meta(id)));
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 6; ctx.shadowOffsetY = 2;
        ctx.fillStyle = '#111'; ctx.fillRect(X, Y, SW, SH);
        ctx.restore();
        if (img) coverDraw(ctx, img, X, Y, SW, SH);
        if (isShiny(meta(id).kind)) {
          const g = ctx.createLinearGradient(X, Y, X + SW, Y + SH);
          g.addColorStop(0.3, 'rgba(255,255,255,0)'); g.addColorStop(0.5, 'rgba(255,255,255,.28)'); g.addColorStop(0.7, 'rgba(255,255,255,0)');
          ctx.fillStyle = g; ctx.fillRect(X, Y, SW, SH);
        }
      } else if (count(id) > 0) {
        ctx.save(); ctx.strokeStyle = '#ff6b00'; ctx.lineWidth = Math.max(2, W / 400);
        ctx.fillStyle = 'rgba(255,107,0,.18)'; rr(ctx, X, Y, SW, SH, 4); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (sp.kind === 'special') {
        ctx.save(); ctx.setLineDash([6, 5]); ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2;
        rr(ctx, X, Y, SW, SH, 6); ctx.stroke(); ctx.restore();
      }
    }
    // Heftmitte
    const g = ctx.createLinearGradient(W * 0.475, 0, W * 0.525, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    if (sp.kind === 'spread' || sp.kind === 'special') { ctx.fillStyle = g; ctx.fillRect(W * 0.475, 0, W * 0.05, H); }
    return new Promise((res) => c.toBlob((b) => res(b ? URL.createObjectURL(b) : null), 'image/jpeg', 0.86));
  })();
  cache.set(key, p);
  // alten Stand derselben Seite vergessen
  for (const k of [...cache.keys()]) if (k !== key && k.startsWith(i + ':') && k.endsWith('@' + width)) { cache.get(k).then((u) => u && URL.revokeObjectURL(u)); cache.delete(k); }
  return p;
}

export function preload(i, width) {
  if (i >= 0 && i < SPREADS.length) spreadBitmap(i, width);
}

/**
 * Baut ein biegsames Blatt. dir > 0: rechte Seite wird nach links umgeblaettert, sonst umgekehrt.
 * Liefert { el, set(progress 0..1) }.
 */
export async function buildLeaf(W, H, dir, fromIdx, toIdx) {
  const [frontUrl, backUrl] = await Promise.all([spreadBitmap(fromIdx, bmpWidth(W)), spreadBitmap(toIdx, bmpWidth(W))]);
  const half = W / 2, sw = half / STRIPS;
  const el = document.createElement('div');
  el.className = 'curl';
  Object.assign(el.style, { left: dir > 0 ? half + 'px' : '0px', width: half + 'px', height: H + 'px' });
  const strips = [];
  let parent = el;
  for (let i = 0; i < STRIPS; i++) {
    const s = document.createElement('div');
    s.className = 'strip';
    // Streifen i: Abstand von der Heftmitte
    const fromSpine = i * sw;
    Object.assign(s.style, {
      width: sw + 1 + 'px', height: H + 'px',
      left: i === 0 ? (dir > 0 ? '0px' : half - sw + 'px') : (dir > 0 ? sw + 'px' : -sw + 'px'),
      transformOrigin: dir > 0 ? 'left center' : 'right center',
    });
    const front = document.createElement('div');
    front.className = 'sface';
    const back = document.createElement('div');
    back.className = 'sface back';
    const fx = dir > 0 ? half + fromSpine : half - fromSpine - sw;   // x im aktuellen Bild
    const bx = dir > 0 ? half - fromSpine - sw : half + fromSpine;   // x im Zielbild (gespiegelt)
    Object.assign(front.style, { backgroundImage: `url(${frontUrl})`, backgroundSize: `${W}px ${H}px`, backgroundPosition: `${-fx}px 0` });
    Object.assign(back.style, { backgroundImage: `url(${backUrl})`, backgroundSize: `${W}px ${H}px`, backgroundPosition: `${-bx}px 0` });
    const shadeF = document.createElement('i'); shadeF.className = 'sshade';
    const shadeB = document.createElement('i'); shadeB.className = 'sshade';
    front.append(shadeF); back.append(shadeB);
    s.append(front, back);
    parent.append(s);
    strips.push({ s, shadeF, shadeB });
    parent = s;
  }
  const cast = document.createElement('div');
  cast.className = 'cast';
  Object.assign(cast.style, { height: H + 'px',
    background: `linear-gradient(${dir > 0 ? 90 : 270}deg, rgba(0,0,0,.6), rgba(0,0,0,0))` });

  function set(p) {
    p = Math.max(0, Math.min(1, p));
    const sign = dir > 0 ? -1 : 1;
    const base = 180 * p;
    const curl = Math.sin(p * Math.PI) * 55;          // so stark biegt sich das Papier
    let prev = 0;
    for (let i = 0; i < STRIPS; i++) {
      const t = i / (STRIPS - 1);
      const a = Math.min(180, base + curl * Math.pow(t, 1.6) * (p < 0.5 ? 1 : (1 - p) * 2 + 0.25));
      const d = a - prev; prev = a;
      strips[i].s.style.transform = `rotateY(${sign * d}deg)`;
      const lit = Math.cos((a * Math.PI) / 180);
      strips[i].shadeF.style.opacity = String(Math.max(0, (1 - lit) * 0.45));
      strips[i].shadeB.style.opacity = String(Math.max(0, (1 + lit) * 0.35));
    }
    const lift = Math.sin(p * Math.PI);
    el.style.transform = `translateZ(${lift * 18}px)`;
    const cw = half * (0.12 + lift * 0.55);
    cast.style.opacity = String(lift * 0.9);
    cast.style.width = cw + 'px';
    cast.style.left = (dir > 0 ? half : half - cw) + 'px';
  }
  set(0);
  return { el, cast, set };
}

export function bmpWidth(W) {
  return Math.min(2200, Math.round(W * Math.min(2, window.devicePixelRatio || 1)));
}
