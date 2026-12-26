// Das 3D-Päckli: Folienbeutel mit Knittern, Prägung und Spiegelung. Oben aufreissen (Finger/Maus wischen),
// der Streifen rollt sich ab, Folienfetzen fliegen, Licht je nach Seltenheit, dann steigen die Karten heraus.
import { h, sfx, buzz, sleep } from './ui.js?v=1798286819';
import { stage3d, canvasTex, canGL, lowPower, three } from './gl.js?v=1798286819';

const img = (u) => new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; });
let art = null;
const loadArt = () => (art = art || Promise.all([img('icons/grizzlys-badge.png'), img('icons/team-brush.png'), document.fonts.load('800 20px GrzCond').catch(() => null)]));

// Gestaltung je Päckli-Sorte (Grundfarbe, zweite Farbe, Pinsel, Schrift, Metall, Rauheit, Schimmer)
const LOOK = {
  normal: { a: '#f05a14', b: '#c23c16', ink: '#0d0b0b', text: '#ffffff', t: 'GRIZZLYS', metal: 0.5, rough: 0.3 },
  gold: { a: '#f0b632', b: '#a86d0c', ink: '#1a1003', text: '#fff6d2', t: 'GOLD', metal: 1, rough: 0.2 },
  legend: { a: '#8a1c06', b: '#2b0803', ink: '#ff7a1e', text: '#ffd9a8', t: 'LEGENDEN', metal: 0.85, rough: 0.27 },
  holo: { a: '#c9d6ff', b: '#8fb0f0', ink: '#1a1840', text: '#ffffff', t: 'HOLO', metal: 1, rough: 0.16, irid: 1 },
  camp: { a: '#2f8f4a', b: '#145228', ink: '#06180b', text: '#f0ffe0', t: 'CAMP', metal: 0.6, rough: 0.32 },
  ultra: { a: '#d8ecf8', b: '#7ea8c4', ink: '#0c1a26', text: '#ffffff', t: 'ULTRA', metal: 1, rough: 0.12, irid: 0.8 },
  special: { a: '#191517', b: '#0a0809', ink: '#ffb52e', text: '#ffe2a0', t: 'SPEZIAL', metal: 0.9, rough: 0.25 },
};
// Gekaufte Verpackungen (nur fürs normale Päckli)
const WRAP = {
  carbon: { a: '#23262a', b: '#0e1012', ink: '#ff6b00', text: '#ffffff', metal: 0.75, rough: 0.34, pat: 'carbon' },
  eis: { a: '#9fdcf5', b: '#3e8fc0', ink: '#ffffff', text: '#06253a', metal: 0.8, rough: 0.14, pat: 'eis' },
  retro: { a: '#e9c98d', b: '#c06a2c', ink: '#5a2411', text: '#5a2411', metal: 0.12, rough: 0.72, pat: 'retro' },
  lava: { a: '#3a0a02', b: '#120201', ink: '#ff4a0a', text: '#ffd08a', metal: 0.8, rough: 0.3 },
  camo: { a: '#5a6340', b: '#2c3320', ink: '#14170d', text: '#f4f1dc', metal: 0.35, rough: 0.5, pat: 'camo' },
  toxic: { a: '#1b2a06', b: '#070c02', ink: '#a6ff1f', text: '#ffffff', metal: 0.85, rough: 0.22, pat: 'toxic' },
  galaxie: { a: '#2a1266', b: '#070318', ink: '#ff6bd6', text: '#ffffff', metal: 0.95, rough: 0.16, irid: 0.7, pat: 'galaxie' },
  royal: { a: '#12307e', b: '#050d2c', ink: '#ffcf4d', text: '#ffffff', metal: 1, rough: 0.15, pat: 'royal' },
  neon: { a: '#1a0630', b: '#06010f', ink: '#ff2bd6', text: '#5ff4ff', metal: 0.85, rough: 0.2 },
  holo: { a: '#dfe6ff', b: '#a9c4ff', ink: '#5a35c8', text: '#ffffff', metal: 1, rough: 0.12, irid: 1, pat: 'diamant' },
  gold: { a: '#ffd25a', b: '#b87a10', ink: '#1c1204', text: '#ffffff', metal: 1, rough: 0.13 },
  diamant: { a: '#eef6ff', b: '#b7cfe6', ink: '#0b0f16', text: '#ffffff', metal: 1, rough: 0.07, irid: 1, pat: 'diamant' },
};
/** Schwarz oder Weiss, je nachdem was auf dieser Farbe besser lesbar ist */
const onCol = (c) => { const n = parseInt(c.slice(1), 16), l = [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * l[0] + 0.7152 * l[1] + 0.0722 * l[2] > 0.3 ? '#14100e' : '#ffffff'; };
export const GLOW = { normal: '#ff9a3d', gold: '#ffd65a', legend: '#ff5a1e', holo: '#a9c8ff', camp: '#9dff9a', ultra: '#bfe9ff', special: '#ffc23d' };
const lookOf = (theme, w = document.documentElement.dataset.wrap) => { return theme === 'normal' && w && WRAP[w] ? { ...LOOK.normal, ...WRAP[w] } : LOOK[theme] || LOOK.normal; };

const W = 2.1, H = 3.15, TY = H / 2 - 0.42;      // Masse und Höhe der Aufreisslinie
async function drawFront(L, count, back) {
  const [badge, brush] = await loadArt();
  const c = document.createElement('canvas'); c.width = 704; c.height = 1056; const x = c.getContext('2d'), CW = 704, CH = 1056;
  const g = x.createLinearGradient(0, 0, CW, CH); g.addColorStop(0, L.a); g.addColorStop(0.62, L.a); g.addColorStop(1, L.b); x.fillStyle = g; x.fillRect(0, 0, CW, CH);
  if (L.pat === 'carbon') { for (let j = 0; j < CH; j += 16) for (let i = 0; i < CW; i += 16) { x.fillStyle = ((i + j) / 16) % 2 ? 'rgba(255,255,255,.055)' : 'rgba(0,0,0,.28)'; x.fillRect(i, j, 16, 16); x.fillStyle = 'rgba(255,255,255,.05)'; x.fillRect(i, j, 16, 5); } }
  if (L.pat === 'retro') { ['#c8461c', '#e07a24', '#f0b040', '#3f7a70'].forEach((k, i) => { x.fillStyle = k; x.fillRect(0, 620 + i * 44, CW, 44); }); }
  if (L.pat === 'eis' || L.pat === 'diamant') { x.save(); let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647); for (let i = 0; i < 90; i++) { x.fillStyle = `rgba(255,255,255,${0.05 + r() * 0.22})`; const px = r() * CW, py = r() * CH, q = 40 + r() * 130; x.beginPath(); x.moveTo(px, py); x.lineTo(px + q, py + q * (r() - 0.3)); x.lineTo(px + q * r(), py + q); x.closePath(); x.fill(); } x.restore(); }
  { let q = 11; const r = () => ((q = (q * 16807) % 2147483647) / 2147483647);
    if (L.pat === 'camo') for (let i = 0; i < 70; i++) { x.fillStyle = ['#2f3a1f', '#8a8a5c', '#1a1d12', '#6d7548'][i % 4]; const px = r() * CW, py = r() * CH; x.beginPath(); for (let k = 0; k < 5; k++) x.ellipse(px + (r() - 0.5) * 110, py + (r() - 0.5) * 80, 24 + r() * 52, 16 + r() * 34, r() * 3, 0, 7); x.fill(); }
    if (L.pat === 'toxic') for (let i = 0; i < 46; i++) { const px = r() * CW, py = r() * CH, k = 8 + r() * 44, g2 = x.createRadialGradient(px - k * 0.3, py - k * 0.3, 0, px, py, k); g2.addColorStop(0, 'rgba(230,255,140,.95)'); g2.addColorStop(0.5, 'rgba(150,240,20,.5)'); g2.addColorStop(1, 'rgba(90,180,0,.12)'); x.fillStyle = g2; x.beginPath(); x.arc(px, py, k, 0, 7); x.fill(); }
    if (L.pat === 'galaxie') { for (const [px, py, k, c] of [[180, 260, 420, '255,70,200'], [560, 700, 460, '60,120,255'], [380, 940, 320, '255,140,60']]) { const g2 = x.createRadialGradient(px, py, 0, px, py, k); g2.addColorStop(0, `rgba(${c},.65)`); g2.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g2; x.fillRect(0, 0, CW, CH); } for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,255,255,${0.35 + r() * 0.65})`; x.beginPath(); x.arc(r() * CW, r() * CH, 0.8 + r() * 2.6, 0, 7); x.fill(); } }
    if (L.pat === 'royal') { x.strokeStyle = 'rgba(255,207,77,.38)'; x.lineWidth = 3; for (let j = -12; j < 26; j++) { x.beginPath(); x.moveTo(j * 64, 0); x.lineTo(j * 64 + CH * 0.6, CH); x.moveTo(j * 64, 0); x.lineTo(j * 64 - CH * 0.6, CH); x.stroke(); } } }
  const tint = (col) => { const b = document.createElement('canvas'); b.width = brush.width; b.height = brush.height; const y = b.getContext('2d'); y.drawImage(brush, 0, 0); y.globalCompositeOperation = 'source-in'; y.fillStyle = col; y.fillRect(0, 0, b.width, b.height); return b; };
  if (brush && L.pat !== 'retro') { const b = tint(L.ink); x.save(); x.globalAlpha = 0.95; x.translate(CW / 2, 640); x.rotate(-0.08); x.drawImage(b, -620, -300, 1300, 610); x.globalAlpha = 0.55; x.drawImage(b, -700, 120, 1100, 480); x.restore(); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic';
  if (back) {
    x.fillStyle = L.text; x.font = '800 54px GrzCond, sans-serif'; x.fillText('UNIHOCKEY AM GREIFENSEE', CW / 2, 300, 600); x.font = '600 34px GrzCond, sans-serif'; x.fillText('Offizielles Stickeralbum 2026/2027', CW / 2, 360, 600); if (badge) x.drawImage(badge, CW / 2 - 110, 430, 220, 220);
  } else {
    if (badge) { x.save(); x.shadowColor = 'rgba(0,0,0,.55)'; x.shadowBlur = 34; x.shadowOffsetY = 12; x.drawImage(badge, CW / 2 - 205, 208, 410, 410); x.restore(); }
    let px = 196; x.font = `800 ${px}px GrzCond, sans-serif`; while (x.measureText(L.t).width > 610) { px -= 4; x.font = `800 ${px}px GrzCond, sans-serif`; }
    x.save(); x.shadowColor = 'rgba(0,0,0,.5)'; x.shadowBlur = 12; x.shadowOffsetY = 5; x.lineJoin = 'round'; x.lineWidth = 16; x.strokeStyle = onCol(L.text) === '#ffffff' ? 'rgba(255,255,255,.75)' : 'rgba(12,9,8,.82)'; x.strokeText(L.t, CW / 2, 792); x.fillStyle = L.text; x.fillText(L.t, CW / 2, 792); x.restore();
    x.fillStyle = L.text; x.font = '600 40px GrzCond, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '5px'; x.lineWidth = 8; x.strokeStyle = onCol(L.text) === '#ffffff' ? 'rgba(255,255,255,.7)' : 'rgba(12,9,8,.75)'; x.strokeText('STICKERALBUM 2026/2027', CW / 2 + 2, 846, 600); x.fillText('STICKERALBUM 2026/2027', CW / 2 + 2, 846, 600);
    x.font = '800 44px GrzCond, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '3px'; const lb = `${count} STICKER`, lw = x.measureText(lb).width + 54;
    x.fillStyle = L.text; x.fillRect(CW / 2 - lw / 2, 886, lw, 62); x.fillStyle = onCol(L.text); x.fillText(lb, CW / 2 + 2, 932);
  }
  // Schweissnähte oben und unten + Aufreisslinie
  for (const y0 of [0, CH - 78]) { x.fillStyle = 'rgba(0,0,0,.3)'; x.fillRect(0, y0, CW, 78); for (let i = 0; i < CW; i += 11) { x.fillStyle = 'rgba(255,255,255,.2)'; x.fillRect(i, y0, 4, 78); } }
  x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 4; x.setLineDash([18, 13]); const ty = ((H / 2 - TY) / H) * CH; x.beginPath(); x.moveTo(20, ty); x.lineTo(CW - 20, ty); x.stroke();
  return c;
}
// Knitter-Normalmap der Folie: gerichtete Falten zu den Nähten + feines Knittern
let crease = null;
function creaseCanvas() {
  if (crease) return crease;
  const n = 256, hgt = new Float32Array(n * n); let s = 11; const r = () => ((s = (s * 48271) % 2147483647) / 2147483647);
  for (let k = 0; k < 46; k++) { const a = r() * Math.PI, ox = r() * n, oy = r() * n, w = 2 + r() * 9, amp = (r() - 0.5) * 1.6, ca = Math.cos(a), sa = Math.sin(a), L = 30 + r() * 90; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const dx = x - ox, dy = y - oy, u = dx * ca + dy * sa, v = -dx * sa + dy * ca; if (Math.abs(v) < w * 3 && Math.abs(u) < L) hgt[y * n + x] += amp * Math.exp(-(v * v) / (w * w)) * (1 - Math.abs(u) / L); } }
  for (let k = 0; k < 40; k++) { const top = k % 2, ox = r() * n, w = 1.5 + r() * 4, amp = (r() - 0.4) * 1.5, len = 30 + r() * 60; for (let y = 0; y < len; y++) for (let d = -12; d <= 12; d++) { const x = Math.round(ox + d + (y * (ox - n / 2)) / 400), yy = top ? y : n - 1 - y; if (x >= 0 && x < n) hgt[yy * n + x] += amp * Math.exp(-(d * d) / (w * w)) * (1 - y / len); } }
  const c = document.createElement('canvas'); c.width = c.height = n; const x = c.getContext('2d'), im = x.createImageData(n, n);
  for (let y = 0; y < n; y++) for (let q = 0; q < n; q++) { const at = (a, b) => hgt[((b + n) % n) * n + ((a + n) % n)], nx = (at(q - 1, y) - at(q + 1, y)) * 2.4, ny = (at(q, y - 1) - at(q, y + 1)) * 2.4, l = 1 / Math.hypot(nx, ny, 1), i = (y * n + q) * 4; im.data[i] = (nx * l * 0.5 + 0.5) * 255; im.data[i + 1] = (ny * l * 0.5 + 0.5) * 255; im.data[i + 2] = l * 255; im.data[i + 3] = 255; }
  x.putImageData(im, 0, 0); return (crease = c);
}
const jag = (x) => 0.022 * Math.sin(x * 23) + 0.016 * Math.sin(x * 61 + 1.3) + 0.01 * Math.sin(x * 137);
const puff = (x, y) => { const u = Math.abs(x) / (W / 2), v = Math.abs(y) / (H / 2); return 0.2 * Math.pow(Math.max(0, 1 - Math.pow(u, 3.2)), 0.75) * Math.pow(Math.max(0, 1 - Math.pow(v, 5)), 0.8) + 0.006; };

/** Baut das Päckli: Körper (vorne/hinten) und Aufreissstreifen (vorne/hinten) als eigene Netze. */
async function build(THREE, theme, count, wrap) {
  const L = lookOf(theme, wrap), nm = new THREE.CanvasTexture(creaseCanvas());
  const mk = (tex) => new THREE.MeshPhysicalMaterial({ map: tex, metalness: L.metal, roughness: L.rough, normalMap: nm, normalScale: new THREE.Vector2(0.55, 0.55), clearcoat: 0.5, clearcoatRoughness: 0.22, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.16, envMapIntensity: 1.15, iridescence: L.irid || 0, iridescenceIOR: 1.7, iridescenceThicknessRange: [120, 620], side: THREE.DoubleSide });
  const f = mk(canvasTex(THREE, await drawFront(L, count))), b = mk(canvasTex(THREE, await drawFront(L, count, true)));
  const sheet = (y0, y1, side, sx, sy) => {
    const g = new THREE.BufferGeometry(), P = [], U = [], I = [];
    for (let j = 0; j <= sy; j++) for (let i = 0; i <= sx; i++) { const x = -W / 2 + (W * i) / sx; let y = y0 + ((y1 - y0) * j) / sy; if (Math.abs(y - TY) < 1e-4) y += jag(x); P.push(x, y, side * puff(x, y)); U.push(side > 0 ? i / sx : 1 - i / sx, (y + H / 2) / H); }
    for (let j = 0; j < sy; j++) for (let i = 0; i < sx; i++) { const a = j * (sx + 1) + i, c = a + sx + 1; if (side > 0) I.push(a, a + 1, c, a + 1, c + 1, c); else I.push(a, c, a + 1, a + 1, c, c + 1); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
  };
  const pack = new THREE.Group(), body = new THREE.Group(), strip = new THREE.Group(); pack.add(body, strip);
  for (const [s, m] of [[1, f], [-1, b]]) { const o = new THREE.Mesh(sheet(-H / 2, TY, s, 36, 46), m); o.castShadow = true; body.add(o); const t = new THREE.Mesh(sheet(TY, H / 2, s, 56, 8), m); t.castShadow = true; t.userData.base = t.geometry.attributes.position.array.slice(); strip.add(t); }
  return { pack, body, strip, L };
}

/** Standbild des 3D-Päckli: liegt fertig gerendert in icons/packs (tools/packbilder.py macht sie neu). */
export async function packStill(theme = 'normal', count = 5, wrap = document.documentElement.dataset.wrap || '') {
  return `icons/packs/${theme === 'normal' && WRAP[wrap] ? 'wrap-' + wrap : LOOK[theme] ? theme : 'normal'}.webp`;
}
/** Standbild des 3D-Päckli (für Startseite, Shop und Päckli-Ansicht); wird pro Sorte zwischengespeichert. */
const stills = new Map();
export async function renderStill(theme = 'normal', count = 5, wrap = document.documentElement.dataset.wrap || '') {
  if (!canGL()) return null;
  const key = theme + '|' + count + '|' + (theme === 'normal' ? wrap : '');
  if (!stills.has(key)) {
    stills.set(key, (async () => {
      const host = h('div', { style: { position: 'fixed', left: '-2000px', top: '0', width: '330px', height: '480px' } }); document.body.append(host);
      try {
        const st = await stage3d(host, { fov: 26, shadows: false }); st.renderer.setPixelRatio(1.6); st.renderer.setSize(330, 480, false);
        const { pack } = await build(st.THREE, theme, count, wrap); pack.rotation.set(0.04, -0.3, 0.03); st.scene.add(pack);
        const l = new st.THREE.DirectionalLight(0xffffff, 1.6); l.position.set(-2, 3, 5); st.scene.add(l); st.camera.position.set(0, 0, 7.6);
        st.renderer.render(st.scene, st.camera);
        const blob = await new Promise((ok) => st.canvas.toBlob(ok, 'image/webp', 0.92)); st.dispose(); return URL.createObjectURL(blob);
      } catch { return null; } finally { host.remove(); }
    })());
  }
  return stills.get(key);
}

/** Öffnet das Päckli in 3D. Auflösung sobald die Karten heraussteigen. Gibt false zurück, wenn 3D nicht geht. */
export async function openPack3d({ theme = 'normal', count = 5, rarity = theme, auto = false, fxColors = null } = {}) {
  if (!canGL() || lowPower()) return false;
  const ov = h('div.p3d'), hint = h('div.p3d-hint', {}, h('i.p3d-finger'), h('b', {}, 'Oben aufreissen'), h('span', {}, 'Mit dem Finger über die Linie wischen')), skip = h('button.btn.ghost.small.p3d-skip', {}, 'Überspringen');
  ov.append(hint, skip); document.body.append(ov);
  let st;
  try { st = await stage3d(ov, { fov: 30 }); } catch { ov.remove(); return false; }
  const { THREE, scene, camera } = st;
  const { pack, body, strip, L } = await build(THREE, theme, count);
  scene.add(pack);
  const glowCol = new THREE.Color(GLOW[rarity] || GLOW.normal), rare = rarity !== 'normal';
  const key = new THREE.SpotLight(0xfff0dd, 130, 30, 0.5, 0.6, 1.8); key.position.set(-3, 6, 7); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -0.0006; key.shadow.radius = 5; scene.add(key, key.target);
  const rim = new THREE.PointLight(0xff6b00, 26, 14); rim.position.set(3.4, 0.5, -2); scene.add(rim);
  const inner = new THREE.PointLight(glowCol, 0, 9); inner.position.set(0, TY - 0.1, 0.35); scene.add(inner);
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(40, 24), new THREE.ShadowMaterial({ opacity: 0.5 })); wall.position.z = -1.1; wall.receiveShadow = true; scene.add(wall);
  // weicher Lichtpunkt als Textur
  const dot = document.createElement('canvas'); dot.width = dot.height = 128; { const x = dot.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, '#fff'); g.addColorStop(0.25, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); }
  const dotT = canvasTex(THREE, dot);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotT, color: glowCol, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false })); halo.position.set(0, TY, -0.4); halo.scale.set(3, 1.4, 1); scene.add(halo);
  const beams = new THREE.Group(); beams.position.set(0, TY - 0.1, -0.2); scene.add(beams);
  { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.05, 0, 0, 0.05, 0, 0, 0.55, 5, 0, -0.55, 5, 0], 3)); g.setAttribute('color', new THREE.Float32BufferAttribute([1, 1, 1, 1, 1, 1, 0, 0, 0, 0, 0, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    for (let i = 0; i < (rare ? 11 : 6); i++) { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: glowCol, vertexColors: true, blending: THREE.AdditiveBlending, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); m.rotation.z = (i / (rare ? 10 : 5) - 0.5) * 2.1; m.userData.w = 0.6 + Math.random(); beams.add(m); } }
  // Folienfetzen
  const N = 90, bitG = new THREE.PlaneGeometry(0.07, 0.045), bits = new THREE.InstancedMesh(bitG, new THREE.MeshStandardMaterial({ color: new THREE.Color(L.a), metalness: 0.9, roughness: 0.22, side: THREE.DoubleSide }), N); bits.frustumCulled = false; scene.add(bits);
  const B = Array.from({ length: N }, () => ({ on: false, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Euler(), w: new THREE.Vector3(), s: 1 })), M = new THREE.Object3D(); let bi = 0;
  const cols = (fxColors || ['#ffffff', L.a, L.b]).map((c) => new THREE.Color(c)); for (let i = 0; i < N; i++) bits.setColorAt(i, cols[i % cols.length]);
  const spawn = (x, y, n, pow) => { for (let i = 0; i < n; i++) { const b = B[bi++ % N]; b.on = true; b.p.set(x + (Math.random() - 0.5) * 0.1, y, 0.1 + Math.random() * 0.2); b.v.set((Math.random() - 0.5) * pow, Math.random() * pow * 0.9 + 0.5, Math.random() * pow * 0.5); b.r.set(Math.random() * 6, Math.random() * 6, 0); b.w.set((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18, (Math.random() - 0.5) * 18); b.s = 0.6 + Math.random() * 1.3; } };
  // Karten im Innern
  const cards = new THREE.Group(); scene.add(cards);
  { const [badge] = await loadArt(); const c = document.createElement('canvas'); c.width = 256; c.height = 354; const x = c.getContext('2d'); const g = x.createLinearGradient(0, 0, 256, 354); g.addColorStop(0, '#ee5a1a'); g.addColorStop(1, '#a83412'); x.fillStyle = g; x.fillRect(0, 0, 256, 354); x.strokeStyle = '#fff'; x.lineWidth = 8; x.strokeRect(8, 8, 240, 338); if (badge) x.drawImage(badge, 48, 97, 160, 160); const t = canvasTex(THREE, c);
    for (let i = 0; i < Math.min(5, count); i++) { const m = new THREE.Mesh(new THREE.BoxGeometry(1.62, 2.24, 0.012), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.15 })); m.position.z = (i - 2) * 0.03; m.castShadow = true; cards.add(m); } }
  cards.visible = false;

  let p = 0, target = 0, phase = 'in', t0 = 0, tilt = { x: 0, y: 0 }, tiltT = { x: 0, y: 0 }, sx = null, dirS = 1, lastSnd = 0, resolve;
  const done = new Promise((ok) => { resolve = ok; });
  const fit = (w, hh) => { const a = w / hh; camera.position.set(0, 0.1, a < 0.8 ? 10.6 : 8.4); };
  st.onresize = fit; fit(ov.clientWidth, ov.clientHeight);
  const curl = () => {                                    // Streifen ab der Rissstelle nach oben/hinten wegrollen
    const tx = -W / 2 + W * p * 1.02;
    for (const m of strip.children) {
      const a = m.geometry.attributes.position, b = m.userData.base;
      for (let i = 0; i < b.length; i += 3) {
        const x = dirS > 0 ? b[i] : -b[i], y = b[i + 1], z = b[i + 2], d = Math.max(0, tx - x);
        if (d <= 0) { a.array[i] = b[i]; a.array[i + 1] = y; a.array[i + 2] = z; continue; }
        const R = 0.42, th = Math.min(d / R, 3.6), nx = tx - Math.sin(th) * R - Math.max(0, d - 3.6 * R) * 0.4, off = (1 - Math.cos(th)) * R;
        a.array[i] = dirS > 0 ? nx : -nx; a.array[i + 1] = y + off * 0.62 + d * 0.1; a.array[i + 2] = z + off * 0.85;
      }
      a.needsUpdate = true; m.geometry.computeVertexNormals();
    }
  };
  const V = new THREE.Vector3();
  const toX = (e) => { const r = st.canvas.getBoundingClientRect(); V.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1, 0.5).unproject(camera).sub(camera.position); const k = -camera.position.z / V.z; return { x: camera.position.x + V.x * k, y: camera.position.y + V.y * k }; };
  ov.addEventListener('pointerdown', (e) => { if (phase !== 'ready' || e.target === skip) return; const q = toX(e); if (q.y > TY - 0.75 && q.y < H / 2 + 0.6 && Math.abs(q.x) < W / 2 + 0.7) { if (p < 0.02) dirS = q.x > 0.35 ? -1 : 1; sx = q.x; } });
  ov.addEventListener('pointermove', (e) => {
    tiltT.x = ((e.clientY / innerHeight) - 0.5) * 0.35; tiltT.y = ((e.clientX / innerWidth) - 0.5) * 0.7;
    if (sx === null || phase !== 'ready') return;
    const q = toX(e), np = Math.min(1, Math.max(0, (dirS > 0 ? q.x + W / 2 : W / 2 - q.x) / W));
    if (np > target) target = np;
  });
  const up = () => { if (sx === null) return; sx = null; if (phase === 'ready' && target > 0.55) target = 1; };
  ov.addEventListener('pointerup', up); ov.addEventListener('pointercancel', up);
  const tap = () => { if (phase === 'ready') { target = 1; } };   // Tippen genügt auch (barrierefrei)
  ov.addEventListener('click', (e) => { if (e.target !== skip && p < 0.05 && target < 0.05) tap(); });
  let quick = false; skip.addEventListener('click', () => { quick = true; finish(); });
  addEventListener('keydown', onKey); function onKey(e) { if (e.key === 'Escape') { quick = true; finish(); } else if (e.key === 'Enter' || e.key === ' ') tap(); }
  let ended = false;
  function finish() { if (ended) return; ended = true; removeEventListener('keydown', onKey); ov.classList.add('out'); setTimeout(() => { st.dispose(); ov.remove(); }, quick ? 120 : 360); resolve(true); }

  let sv = null; pack.position.y = -6; st.renderer.compile(scene, camera);
  if (auto) setTimeout(() => { target = 1; }, 900);
  st.run((dt, t) => {
    if (!t0) t0 = t; const e = t - t0;
    tilt.x += (tiltT.x - tilt.x) * 0.08; tilt.y += (tiltT.y - tilt.y) * 0.08;
    if (phase === 'in') { const k = Math.min(1, e / 0.75), q = 1 - Math.pow(1 - k, 3); pack.position.y = -6 + 6 * q; pack.rotation.y = (1 - q) * 5; if (k >= 1) { phase = 'ready'; hint.classList.add('on'); } }
    if (phase === 'ready') {
      pack.position.y = Math.sin(e * 1.6) * 0.045; pack.rotation.set(tilt.x + Math.sin(e * 1.1) * 0.02, tilt.y + Math.sin(e * 0.8) * 0.07, 0);
      const old = p; p += Math.min(dt * 2.6, Math.max(0, target - p) * Math.min(1, dt * 16)); if (target >= 1 && target - p < 0.02) p = 1;
      if (p - old > 0.0008) { hint.classList.remove('on'); curl(); const x = (dirS > 0 ? 1 : -1) * (-W / 2 + W * p); spawn(x, TY + pack.position.y, Math.random() < 0.6 ? 1 : 2, 2.6); if (t - lastSnd > 0.075) { lastSnd = t; sfx('crackle', 0.55 + Math.random() * 0.3); buzz(6); } }
      inner.intensity = p * p * 22; halo.material.opacity = p * 0.75; halo.scale.x = 0.4 + p * 3; halo.position.x = (dirS > 0 ? -1 : 1) * (W / 2) * (1 - p);
      if (p >= 1) { phase = 'burst'; t0 = t; sv = { v: new THREE.Vector3(dirS * 3.4, 4.6, 2.4), w: new THREE.Vector3(5, dirS * -7, dirS * -6) }; spawn(0, TY, 40, 6); sfx('rip'); buzz([30, 30, 80]); cards.visible = true; }
    }
    if (phase === 'burst') {
      sv.v.y -= 11 * dt; strip.position.addScaledVector(sv.v, dt); strip.rotation.x += sv.w.x * dt; strip.rotation.z += sv.w.z * dt;
      const k = Math.min(1, e / 1.15), up2 = Math.pow(Math.min(1, e / 0.95), 0.6);
      inner.intensity = 24 + Math.sin(e * 3) * 6 + (rare ? 50 : 14) * (1 - k); halo.material.opacity = 0.95; halo.scale.set(3.6 + e * 3.5, 1.6 + e * 2.6, 1);
      beams.children.forEach((b) => { b.material.opacity = Math.min(1, e * 3) * (rare ? 0.5 : 0.3) * (0.6 + 0.4 * Math.sin(t * 5 * b.userData.w)); b.scale.y = 0.4 + up2 * b.userData.w; });
      cards.children.forEach((c, i) => { const f = i - (cards.children.length - 1) / 2; c.position.set(f * 0.34 * k, -0.35 + 1.75 * up2 - Math.abs(f) * 0.07 * k, 0.02 + i * 0.03 + k * 0.5); c.rotation.z = -f * 0.13 * k; });
      body.position.y = -Math.pow(k, 2.2) * 3.4; body.rotation.x = -k * 0.25; camera.position.z -= dt * 1.1;
      if (e > 1.3) { phase = 'end'; finish(); }
    }
    for (let i = 0; i < N; i++) { const b = B[i]; if (b.on) { b.v.y -= 6.5 * dt; b.v.multiplyScalar(1 - 1.1 * dt); b.p.addScaledVector(b.v, dt); b.r.x += b.w.x * dt; b.r.y += b.w.y * dt; if (b.p.y < -5) b.on = false; } M.position.copy(b.p); M.rotation.copy(b.r); M.scale.setScalar(b.on ? b.s : 0); M.updateMatrix(); bits.setMatrixAt(i, M.matrix); } bits.instanceMatrix.needsUpdate = true;
  });
  ov.classList.add('on');
  return done;
}
export const buildPack = (THREE) => build(THREE, 'normal', 5);
/** Rückseite einer Karte als Textur (für das Intro «Päckli-Explosion») */
export async function cardTex(THREE) { const [badge] = await loadArt(), c = document.createElement('canvas'); c.width = 256; c.height = 354; const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 256, 354); g.addColorStop(0, '#ff7a1e'); g.addColorStop(1, '#a83412'); x.fillStyle = g; x.fillRect(0, 0, 256, 354); x.strokeStyle = '#fff'; x.lineWidth = 9; x.strokeRect(8, 8, 240, 338); if (badge) x.drawImage(badge, 44, 93, 168, 168); return canvasTex(THREE, c); }
export const warmPack = () => { if (canGL() && !lowPower()) three().then(loadArt).catch(() => {}); };
void sleep;
