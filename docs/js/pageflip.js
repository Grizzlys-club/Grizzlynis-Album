// Realistisches Umblaettern: die Seite wird als Bild der Doppelseite gezeichnet (schnell) und in
// schmale Streifen geteilt, die sich nacheinander drehen -> das Papier biegt sich wie im echten Heft.
import { isGoldV, isHolo, REMOVED_IDS, GOLD_FREE, GOLDV_IDS, SPREADS, SPREAD_ASPECT, isShiny, isDrawnPage } from './data.js?v=1798722646';
import { S, meta, isPasted, count, onGoldPage } from './store.js?v=1798722646';
import { lowPower } from './gl.js?v=1798722646';
import { loadEl, spreadUrl, stickerUrl, drawPageBg, drawPageEmpty, drawTeamPage, bgKey, teamBg, teamArtReady, fontsReady } from './images.js?v=1798722646';

const cache = new Map();   // Schluessel -> Promise<{ bmp, url }>; bmp = fertig dekodiertes Bild für die Grafikkarte
const KEEP = 5;
const STRIPS = 12;

const loadImg = (url) => (url ? loadEl(url).catch(() => null) : Promise.resolve(null));

/** Genau die Felder, die auch die echte Seite zeigt: Gold und Holo liegen nur oben drauf, wenn man sie hat */
function slotsOf(i) {
  const sp = SPREADS[i], L = sp.slots.filter(([id]) => (isGoldV(id) ? S.meta.has(id) && count(id) > 0 && !onGoldPage(id) : isHolo(id) ? count(id) > 0 : true));
  if (sp.kind === 'special') GOLDV_IDS.filter((id) => count(id) > 0 && onGoldPage(id)).slice(0, GOLD_FREE.length).forEach((id, k) => L.push([id, ...GOLD_FREE[k]]));
  return L;
}
function keyOf(i) {
  return SPREADS[i].n + ':' + slotsOf(i).map(([id]) => (isGoldV(id) ? id : '') + (isPasted(id) ? 'p' : count(id) > 0 ? 'w' : '-')).join('');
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
  if (cache.has(key)) { const v = cache.get(key); cache.delete(key); cache.set(key, v); return v; }
  const p = (async () => {
    const sp = SPREADS[i];
    const W = Math.round(width), H = Math.round(width / SPREAD_ASPECT);
    const c = document.createElement('canvas');
    c.width = W; c.height = H;
    const ctx = c.getContext('2d');
    if (String(sp.kind).startsWith('team:')) {
      const [photo] = await Promise.all([teamBg(sp.kind.slice(5).split(':')[0]), teamArtReady(), fontsReady]);
      drawTeamPage(sp.kind.slice(5), ctx, W, H, photo);
    } else if (isDrawnPage(sp.kind)) {
      const k = bgKey(sp.kind), [img] = await Promise.all([k ? teamBg(k) : null, fontsReady]); drawPageBg(sp.kind, ctx, W, H, img);
    } else {
      const bg = await loadImg(await spreadUrl(sp.image));
      ctx.fillStyle = '#0a0806'; ctx.fillRect(0, 0, W, H);
      if (bg) {
        if (sp.kind === 'cover') ctx.drawImage(bg, W / 2, 0, W / 2, H);
        else if (sp.kind === 'back') ctx.drawImage(bg, 0, 0, W / 2, H);
        else ctx.drawImage(bg, 0, 0, W, H);
      }
    }
    const L = slotsOf(i), pics = new Map(await Promise.all(L.filter(([id]) => isPasted(id)).map(async ([id]) => [id, await loadImg(await stickerUrl(id, meta(id)))]))); let n = 0;
    for (const [id, x, y, w, h] of L) {
      if (++n % 9 === 0) await new Promise((r) => setTimeout(r));          // in Häppchen zeichnen
      const X = x * W, Y = y * H, SW = w * W, SH = h * H;
      if (isPasted(id)) {
        const img = pics.get(id);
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
      } else if (REMOVED_IDS.includes(id)) {
        ctx.fillStyle = 'rgba(12,10,10,.72)'; rr(ctx, X, Y, SW, SH, 4); ctx.fill();
      } else if (count(id) > 0) {
        if (isDrawnPage(sp.kind) && !isGoldV(id) && !isHolo(id)) drawPageEmpty(sp.kind, meta(id), X, Y, SW, SH, H / 340)(ctx);
        ctx.save(); ctx.strokeStyle = '#ff6b00'; ctx.lineWidth = Math.max(2, W / 400);
        ctx.fillStyle = 'rgba(255,107,0,.18)'; rr(ctx, X, Y, SW, SH, 4); ctx.fill(); ctx.stroke(); ctx.restore();
      } else if (isDrawnPage(sp.kind)) {
        drawPageEmpty(sp.kind, meta(id), X, Y, SW, SH, H / 340)(ctx);
      }
    }
    // Heftmitte
    const g = ctx.createLinearGradient(W * 0.475, 0, W * 0.525, 0);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(0.5, 'rgba(0,0,0,.38)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    if (sp.kind === 'spread' || isDrawnPage(sp.kind)) { ctx.fillStyle = g; ctx.fillRect(W * 0.475, 0, W * 0.05, H); }
    if (!self.createImageBitmap) return { bmp: c }; const bmp = await createImageBitmap(c).catch(() => null); if (!bmp) return { bmp: c }; c.width = c.height = 0; return { bmp };
  })();
  cache.set(key, p);
  for (const k of [...cache.keys()]) if (k !== key && ((k.startsWith(SPREADS[i].n + ':') && k.endsWith('@' + width)) || cache.size > KEEP)) { const o = cache.get(k); cache.delete(k); o.then((b) => { if (gl && gl.tex) { const t = gl.tex.get(b.bmp); if (t) { gl.g.deleteTexture(t); gl.tex.delete(b.bmp); } } if (b.bmp.close) b.bmp.close(); if (b.url) b.url.then((u) => URL.revokeObjectURL(u)); }).catch(() => 0); }
  return p;
}
/** Bild-Adresse (nur für die einfache Variante ohne WebGL) */
const urlOf = (b) => { if (!b.url) b.url = new Promise((ok) => { const c = document.createElement('canvas'); c.width = b.bmp.width; c.height = b.bmp.height; c.getContext('2d').drawImage(b.bmp, 0, 0); c.toBlob((x) => ok(x ? URL.createObjectURL(x) : null), 'image/jpeg', 0.86); }); return b.url; };

/** Nachbarseiten in Ruhe vorbereiten: zeichnen und gleich auf die Grafikkarte laden */
export async function preload(list, width) {
  for (const i of list) { if (i < 0 || i >= SPREADS.length) continue; const b = await spreadBitmap(i, width); if (!lowPower() && glInit()) { await new Promise((r) => setTimeout(r, 30)); texture(b.bmp); } }
}

/** Blatt als echtes 3D-Papier (WebGL): gebogen, leicht schräg wie von Hand geführt, mit Licht, Glanz und Rückseite. */
let gl = null;
const VS = `attribute vec3 p;attribute vec3 n;attribute vec2 u;uniform vec4 v;uniform float d;varying vec2 t;varying vec3 m;varying float z;void main(){t=u;m=n;z=p.z;float w=1.-p.z/d;gl_Position=vec4((p.xy-v.xy)*v.zw,p.z*-.0002,w);}`;
const FS = `precision mediump float;uniform sampler2D a,b;uniform float half_,dir;varying vec2 t;varying vec3 m;varying float z;void main(){vec3 n=normalize(m);bool f=gl_FrontFacing;vec2 q=f?vec2(dir>0.?.5+t.x*.5:.5-t.x*.5,t.y):vec2(dir>0.?.5-t.x*.5:.5+t.x*.5,t.y);vec3 c=f?texture2D(a,q).rgb:texture2D(b,q).rgb;if(!f)n=-n;vec3 l=normalize(vec3(-.35,.35,1.));float k=dot(n,l)/l.z;float s=pow(max(0.,dot(n,normalize(l+vec3(0.,0.,1.)))),26.);float bend=1.-abs(n.z);c*=.42+.58*clamp(k,0.,1.18);c+=vec3(1.,.97,.9)*s*.16*smoothstep(.02,.3,bend);gl_FragColor=vec4(c,1.);}`;
function glInit() {
  if (gl) return gl.lost ? null : gl;
  const c = document.createElement('canvas'), g = c.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false }); if (!g) { gl = { lost: true }; return null; }
  const sh = (ty, s) => { const o = g.createShader(ty); g.shaderSource(o, s); g.compileShader(o); return o; }, P = g.createProgram(); g.attachShader(P, sh(g.VERTEX_SHADER, VS)); g.attachShader(P, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) { gl = { lost: true }; return null; }
  g.useProgram(P); const NX = 44, NY = 14, idx = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const a = j * (NX + 1) + i, b2 = a + NX + 1; idx.push(a, a + 1, b2, a + 1, b2 + 1, b2); }
  const vb = g.createBuffer(), ib = g.createBuffer(); g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ib); g.bufferData(g.ELEMENT_ARRAY_BUFFER, new Uint16Array(idx), g.STATIC_DRAW); g.bindBuffer(g.ARRAY_BUFFER, vb);
  [['p', 3, 0], ['n', 3, 12], ['u', 2, 24]].forEach(([k, s, o]) => { const l = g.getAttribLocation(P, k); g.enableVertexAttribArray(l); g.vertexAttribPointer(l, s, g.FLOAT, false, 32, o); });
  g.enable(g.DEPTH_TEST); g.enable(g.CULL_FACE); g.disable(g.CULL_FACE); const U = (n) => g.getUniformLocation(P, n);
  gl = { c, g, NX, NY, cnt: idx.length, buf: new Float32Array((NX + 1) * (NY + 1) * 8), v: U('v'), d: U('d'), dir: U('dir'), tex: new Map(), lost: false }; g.uniform1i(U('a'), 0); g.uniform1i(U('b'), 1);
  c.addEventListener('webglcontextlost', () => { gl.lost = true; }); return gl;
}
function texture(bmp) {
  const G = gl, { g } = G; let t = G.tex.get(bmp); if (t) return t; t = g.createTexture(); g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_FLIP_Y_WEBGL, false);
  try { g.texImage2D(g.TEXTURE_2D, 0, g.RGB, g.RGB, g.UNSIGNED_BYTE, bmp); } catch { g.deleteTexture(t); return null; }
  for (const [a, b] of [[g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR], [g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE], [g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE]]) g.texParameteri(g.TEXTURE_2D, a, b); G.tex.set(bmp, t); return t;
}
async function glLeaf(W, H, dir, fBmp, bBmp) {
  const G = glInit(); if (!G) return null; const { g, c, NX, NY, buf } = G, T = [texture(fBmp), texture(bBmp)]; if (!T[0] || !T[1]) return null; T.forEach((t, k) => { g.activeTexture(g.TEXTURE0 + k); g.bindTexture(g.TEXTURE_2D, t); });
  const half = W / 2, mx = W * 0.06, my = H * 0.16, cw = W + 2 * mx, ch = H + 2 * my, r = Math.min(1.75, devicePixelRatio || 1), pw = Math.round(cw * r), ph = Math.round(ch * r); if (c.width !== pw || c.height !== ph) { c.width = pw; c.height = ph; } g.viewport(0, 0, pw, ph);
  Object.assign(c.style, { position: 'absolute', left: -mx + 'px', top: -my + 'px', width: cw + 'px', height: ch + 'px', zIndex: 20, pointerEvents: 'none' }); g.uniform4f(G.v, 0, 0, 2 / cw, 2 / ch); g.uniform1f(G.d, W * 1.9); g.uniform1f(G.dir, dir);
  const cast = document.createElement('div'); cast.className = 'cast'; Object.assign(cast.style, { height: H + 'px', background: `linear-gradient(${dir > 0 ? 90 : 270}deg, rgba(0,0,0,.62), rgba(0,0,0,.25) 40%, rgba(0,0,0,0))` });
  const S = NX + 1, px = new Float32Array(S * (NY + 1)), pz = new Float32Array(S * (NY + 1));
  function set(p) {
    p = Math.max(0, Math.min(1, p)); const lift = Math.sin(p * Math.PI), ds = half / NX;
    for (let j = 0; j <= NY; j++) {
      const v = j / NY, q = Math.max(0, Math.min(1, p + (v - 0.5) * -0.17 * lift)), base = Math.PI * q, bend = Math.sin(q * Math.PI) * 1.25 * (q < 0.5 ? 1 : 0.85); let x = 0, z = 0;
      for (let i = 0; i <= NX; i++) { const s = i / NX, k = j * S + i; px[k] = x; pz[k] = z; let a = base - bend * Math.pow(1 - s, 1.4) * 0.75 + bend * 0.55 * Math.sin(s * Math.PI * 0.9) * (q < 0.5 ? -0.55 : 0.5); a = Math.max(0, Math.min(Math.PI, a)); x += Math.cos(a) * ds; z += Math.sin(a) * ds; }
    }
    let o = 0; for (let j = 0; j <= NY; j++) for (let i = 0; i <= NX; i++) { const k = j * S + i, i0 = Math.max(0, i - 1), i1 = Math.min(NX, i + 1), j0 = Math.max(0, j - 1), j1 = Math.min(NY, j + 1), tx = px[j * S + i1] - px[j * S + i0], tz = pz[j * S + i1] - pz[j * S + i0], vy = -(j1 - j0) * (H / NY), vx = px[j1 * S + i] - px[j0 * S + i], vz = pz[j1 * S + i] - pz[j0 * S + i]; let nx = -tz * vy, ny = -(tx * vz - tz * vx), nz = tx * vy; const l = -1 / (Math.hypot(nx, ny, nz) || 1); nx *= l; ny *= l; nz *= l; buf[o++] = px[k] * dir; buf[o++] = H / 2 - (j / NY) * H; buf[o++] = pz[k]; buf[o++] = nx * dir; buf[o++] = ny; buf[o++] = nz; buf[o++] = i / NX; buf[o++] = j / NY; }
    g.bufferData(g.ARRAY_BUFFER, buf, g.DYNAMIC_DRAW); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT); g.frontFace(dir > 0 ? g.CW : g.CCW); g.drawElements(g.TRIANGLES, G.cnt, g.UNSIGNED_SHORT, 0);
    const shW = half * (0.1 + lift * 0.75), over = p > 0.5; cast.style.opacity = String(lift * 0.95); cast.style.width = shW + 'px'; cast.style.left = ((dir > 0) !== over ? half : half - shW) + 'px'; cast.style.transform = over ? 'scaleX(-1)' : '';
  }
  set(0); return { el: c, cast, set };
}

/**
 * Baut ein biegsames Blatt. dir > 0: rechte Seite wird nach links umgeblaettert, sonst umgekehrt.
 * Liefert { el, set(progress 0..1) }.
 */
export async function buildLeaf(W, H, dir, fromIdx, toIdx) {
  const [A, B] = await Promise.all([spreadBitmap(fromIdx, bmpWidth(W)), spreadBitmap(toIdx, bmpWidth(W))]);
  if (!lowPower()) { const leaf = await glLeaf(W, H, dir, A.bmp, B.bmp).catch(() => null); if (leaf) return leaf; }
  const [frontUrl, backUrl] = await Promise.all([urlOf(A), urlOf(B)]);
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
  return Math.min(1800, Math.round(W * Math.min(1.75, window.devicePixelRatio || 1)));
}
