// 3D-Spiele in der Grizzlys-Halle: Penalty, Goalie-Training, Slalom-Lauf, Torwand.
// Modelle (Maskottchen-Goalie, Ball, Stock, Tor) sind eigene Modelle aus Blender, liegen in models/*.bin.
import { h, sfx, buzz, sleep, toast, inGame } from './ui.js?v=1798286819';
import { stage3d, canvasTex } from './gl.js?v=1798286819';
import { BALL_COL, BALL_TRAIL, setTrial } from './looks.js?v=1798286819';
import { stickColors } from './sticks.js?v=1798286819';
import { bear, goalCol, myLook } from './outfit.js?v=1798286819';
import { jubel } from './fx2d.js?v=1798286819';
import { duck } from './music.js?v=1798286819';

// ---------------------------------------------------------------- Modelle laden
const files = new Map();
const file = (n) => { if (!files.has(n)) files.set(n, fetch(`models/${n}.bin`).then((r) => { if (!r.ok) throw new Error('modell'); return r.arrayBuffer(); }).catch((e) => { files.delete(n); throw e; })); return files.get(n); };
export async function model(THREE, name, recolor) {
  const bl = name === 'ball' && !recolor && BALL_COL[document.documentElement.dataset.ball]; if (bl) recolor = (c) => c.set(bl); if (name === 'tor' && !recolor) recolor = goalCol();
  if (name === 'stock' && !recolor) { const C = stickColors(); recolor = (c, m) => { const [r, g, b] = m.c, i = r > 0.85 && g < 0.2 ? 0 : g > 0.85 && r < 0.2 ? 1 : b > 0.85 && r < 0.2 ? 2 : r > 0.85 && g > 0.85 && b < 0.2 ? 3 : -1; if (i >= 0) c.set(C[i]); }; }
  const buf = await file(name), dv = new DataView(buf), hl = dv.getUint32(4, true), head = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 8, hl))), o = 8 + hl;
  const root = new THREE.Group(), sets = new Map(); root.parts = {};
  // Teile mit gleichem Material werden zusammengefasst: viel weniger Zeichenaufrufe, läuft auch auf dem Handy ruhig
  for (const m of head) {
    const c = new THREE.Color().setRGB(...m.c); if (recolor && recolor(c, m) === false) continue; const key = [m.g, c.getHexString(), m.r, m.m].join();
    if (!root.parts[m.g]) { const p = root.parts[m.g] = new THREE.Group(); p.position.set(...m.piv); root.add(p); }
    if (!sets.has(key)) sets.set(key, { c, m, L: [] }); sets.get(key).L.push(m);
  }
  for (const { c, m, L } of sets.values()) {
    const N = L.reduce((x, q) => x + q.p[1], 0), I = L.reduce((x, q) => x + q.i[1], 0), P = new Float32Array(N * 3), R = new Int8Array(N * 3), X = N > 65535 ? new Uint32Array(I) : new Uint16Array(I); let v = 0, i = 0;
    for (const q of L) {
      const src = new Int16Array(buf, o + q.p[0], q.p[1] * 3), k = q.s / 32767, ix = q.i[2] ? new Uint32Array(buf, o + q.i[0], q.i[1]) : new Uint16Array(buf, o + q.i[0], q.i[1]);
      for (let j = 0; j < src.length; j++) P[v * 3 + j] = src[j] * k; R.set(new Int8Array(buf, o + q.n, q.p[1] * 3), v * 3); for (let j = 0; j < ix.length; j++) X[i + j] = ix[j] + v; v += q.p[1]; i += ix.length;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(R, 3, true)); g.setIndex(new THREE.BufferAttribute(X, 1));
    const me = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: c, roughness: m.r, metalness: m.m, envMapIntensity: name === 'stock' ? 1 : 0.55, side: name === 'stock' ? THREE.DoubleSide : THREE.FrontSide })); me.castShadow = true; root.parts[m.g].add(me);
  }
  const tr = name === 'ball' && BALL_TRAIL[document.documentElement.dataset.ball]; if (tr) trail(THREE, root, tr);
  return root;
}
/** Leuchtspur hinter dem Ball: läuft von selbst mit, sobald der Ball in einer Szene ist */
function trail(THREE, ball, [c1, c2]) {
  const N = 26, cv = document.createElement('canvas'); cv.width = cv.height = 64; const x = cv.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, '#fff'); g.addColorStop(0.3, 'rgba(255,255,255,.6)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv), a = new THREE.Color(c1), b = new THREE.Color(c2), S = Array.from({ length: N }, (_, i) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: a.clone().lerp(b, i / N), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })); return s; }), P = new THREE.Vector3(); let on = null, k = 0; const me = Object.values(ball.parts)[0].children[0]; if (!me) return;
  // Weg der letzten halben Sekunde merken und die Lichtpunkte gleichmässig darauf verteilen, unabhängig von der Bildrate
  const H = []; me.onBeforeRender = (r, scene) => { const now = performance.now(); ball.getWorldPosition(P); if (on !== scene) { on = scene; H.length = 0; for (const s of S) scene.add(s); } if (H.length && H[0].t === now) return; if (H.length && P.distanceTo(H[0].p) > 3.5) H.length = 0; H.unshift({ t: now, p: P.clone() }); while (H.length > 2 && now - H[H.length - 2].t > 460) H.pop(); const d = H.length > 1 ? H[0].p.distanceTo(H[1].p) / Math.max(8, H[0].t - H[1].t) * 1000 : 0; k += (Math.min(1, d / 3) - k) * 0.25; const R0 = ball.scale.x * 3.1; let j = 0; S.forEach((s, i) => { const q = i / N, t = now - q * 430; while (j < H.length - 2 && H[j + 1].t > t) j++; const a0 = H[j], b0 = H[j + 1] || a0, f = a0.t === b0.t ? 0 : Math.max(0, Math.min(1, (a0.t - t) / (a0.t - b0.t))); s.position.lerpVectors(a0.p, b0.p, f); s.scale.setScalar(R0 * (1 - q * 0.8)); s.material.opacity = (0.04 + 0.25 * k) * (1 - q); }); };
}
/** Ansicht aus dem Shop: Arena mit springendem Ball, zum Anschauen vor dem Kauf */
export async function showroom(id, label) {
  const [cat, nm] = id.split(':'); setTrial(id); let quit; const gone = new Promise((ok) => { quit = ok; }), f = frame(label, () => quit()); let st;
  const isBall = cat === 'ball', me = ['helm', 'brille', 'trikot', 'umhang', 'nummer'].includes(cat), jub = cat === 'jubel';
  try { st = await hall(f.host); const { THREE, scene, camera } = st, [b, goal, g] = await Promise.all([model(THREE, 'ball'), model(THREE, 'tor'), bear(THREE, model)]); goal.scale.setScalar(1.25); goal.position.z = -0.6; g.scale.setScalar(0.72); g.position.set(0, 0, me ? 1.4 : 0.1); b.scale.setScalar(isBall ? 0.3 : 0.19); scene.add(goal, g, b); f.sub.textContent = { ball: 'So sieht dein Ball in allen 3D-Spielen aus', arena: 'So sieht deine Halle in allen 3D-Spielen aus', jubel: 'Das passiert, wenn du ein Tor schiesst', tor: 'So sieht dein Tor in allen 3D-Spielen aus' }[cat] || 'So sieht dein Bär aus. Im Penaltyduell sehen ihn auch die anderen.'; await st.warm(); f.ready(); let t0 = 0, last = -9;
    st.run((dt, t) => {
      if (!t0) t0 = t; const e = t - t0, tv = Math.min(0.445, 0.62 / camera.aspect), n = (camera.aspect < 0.9 ? 1.5 : 1) * 0.445 / tv, fv = Math.atan(tv) * 360 / Math.PI; if (Math.abs(camera.fov - fv) > 0.01) { camera.fov = fv; camera.updateProjectionMatrix(); } st.crowd(t, dt); st.fx(dt); if (e % 4 < dt) st.cheer(0.8); pose(g, t);
      if (jub) { const q = e % 3.6; b.visible = q < 1.1; const k = Math.min(1, Math.max(0, q - 0.4) / 0.5); b.position.set(-1.1 * k, 0.17 + 1.35 * k, 5 - 5.4 * k); if (q >= 0.9 && e - last > 2) { last = e; st.cheer(1); sfx('jubel', 0.7); st.pop(b.position, 30); jubel(nm, f.host, { bear: g }); } }
      else { b.position.set(Math.sin(e * 1.9) * (isBall ? 1.9 : 2.3), 0.3 + Math.abs(Math.sin(e * 3.1)) * 1.7, (isBall ? 3.4 : 2.6) + Math.cos(e * 1.9) * 1.1); b.rotation.x += dt * 7; b.rotation.y += dt * 3; if (me || cat === 'tor') b.visible = false; }
      if (me) { const back = ['umhang', 'nummer'].includes(cat); g.rotation.y = back ? e * 0.9 : Math.sin(e * 0.8) * 0.8; const d = 5.2 * n; camera.position.set(0, 1.5, 1.4 + d); camera.lookAt(0, 1.15, 1.4); }
      else { const a = Math.sin(e * 0.32) * (jub ? 0.2 : 0.55), d = (isBall || jub || cat === 'tor' ? 9 : 10.5) * n; camera.position.set(Math.sin(a) * d, (isBall || jub ? 2.1 : 2.8) + Math.sin(e * 0.4) * 0.4, Math.cos(a) * d); camera.lookAt(0, isBall || jub || cat === 'tor' ? 1.1 : 2, 0.5); }
    });
    await gone;
  } catch (e) { console.warn(e); toast('3D geht auf diesem Gerät leider nicht.'); }
  setTrial(null); f.close(); if (st) setTimeout(() => st.dispose(), 280);
}

// ---------------------------------------------------------------- Halle
// Linien auf durchsichtigem Grund, darunter echtes Parkett (Textur aus dem three.js-Projekt, MIT)
function linesCanvas() {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 2048; const x = c.getContext('2d');
  x.lineWidth = 8; x.strokeStyle = '#1c4fa8'; x.strokeRect(120, 60, 784, 900); x.strokeStyle = '#c22f1f'; x.beginPath(); x.arc(512, 1300, 210, 0, 7); x.stroke(); x.beginPath(); x.moveTo(0, 1300); x.lineTo(1024, 1300); x.stroke();
  x.strokeStyle = '#141414'; x.lineWidth = 7; x.strokeRect(330, 205, 364, 270); x.strokeRect(420, 235, 184, 120); return c;
}
function boardCanvas() {
  const c = document.createElement('canvas'); c.width = 2048; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#f2f2ef'; x.fillRect(0, 0, 2048, 128); x.fillStyle = '#111'; x.fillRect(0, 0, 2048, 14);
  x.font = '800 74px GrzCond, sans-serif'; x.textBaseline = 'middle'; for (let i = 0; i < 4; i++) { x.fillStyle = i % 2 ? '#111' : '#eb511d'; x.fillText(i % 2 ? 'UNIHOCKEY AM GREIFENSEE' : 'GRIZZLYS', 40 + i * 512 + (i % 2 ? -80 : 60), 74, 440); } return c;
}
// Arenen aus dem Shop: Boden, Luft, Licht, Bande und Publikum in eigenen Farben
const ARENA = {
  nacht: { bg: '#05070f', floor: 0x8fa4c8, sun: 0xcfe0ff, sunK: 1.15, hemi: 0x28406e, crowd: ['#23335c', '#ff6b00', '#1a1f2c', '#dfe6f5'], edge: '#3f7bff' },
  eis: { bg: '#0a1a26', floor: 0xcdefff, sun: 0xeafaff, sunK: 1.05, hemi: 0x6fb8dd, crowd: ['#9fdcf5', '#ffffff', '#2c6b8f', '#dff6ff'], edge: '#59c8ff' },
  lava: { bg: '#1c0502', floor: 0x9a4a32, sun: 0xffb27a, sunK: 1.25, hemi: 0x8a1c06, crowd: ['#ff4a12', '#2b0803', '#ffb347', '#8a1c06'], edge: '#ff3a00' },
  neon: { bg: '#0a0216', floor: 0x7a5ab8, sun: 0xf0c8ff, sunK: 1.0, hemi: 0x5a18a0, crowd: ['#ff2bd6', '#29f0ff', '#2a1050', '#c7f254'], edge: '#ff2bd6' },
  dschungel: { bg: '#04120a', floor: 0xb7a26a, sun: 0xe6ffc8, sunK: 1.1, hemi: 0x2f7a3a, crowd: ['#2f8f4a', '#ffcc4d', '#14401f', '#ff8a1f'], edge: '#5dff7a', extra: 'dschungel' },
  playoff: { bg: '#0a0406', floor: 0xffd2a8, sun: 0xfff0dc, sunK: 1.25, hemi: 0x5a2410, crowd: ['#ff6b00', '#ffffff', '#ff6b00', '#111114'], edge: '#ff6b00', extra: 'playoff' },
  weltall: { bg: '#02020a', floor: 0x6f7fc4, sun: 0xdfe6ff, sunK: 1.05, hemi: 0x3a2f8a, crowd: ['#7a5cff', '#6fe8ff', '#1a1640', '#ff7be0'], edge: '#7a5cff', extra: 'weltall' },
  gold: { bg: '#120c02', floor: 0xffd98a, sun: 0xfff0c0, sunK: 1.2, hemi: 0x7a5410, crowd: ['#ffcc4d', '#ffffff', '#5d3f02', '#ff6b00'], edge: '#ffcc4d' },
};
// Besondere Kulissen der neuen Arenen
const EXTRA = {
  weltall(THREE, scene) {
    const N = 700, p = new Float32Array(N * 3), c = new Float32Array(N * 3), q = new THREE.Color(); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, u = Math.random() * 0.95 + 0.02, r = 46, s = Math.sqrt(1 - u * u); p.set([Math.cos(a) * s * r, u * r, Math.sin(a) * s * r], i * 3); q.set(['#ffffff', '#cfd8ff', '#ffd9a8', '#c9a8ff'][i % 4]); c.set([q.r, q.g, q.b], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); scene.add(new THREE.Points(g, new THREE.PointsMaterial({ size: 0.24, vertexColors: true, fog: false })));
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d'); for (let y = 0; y < 128; y++) { x.fillStyle = `hsl(${22 + Math.sin(y * 0.17) * 14},${70 + Math.sin(y * 0.4) * 14}%,${46 + Math.sin(y * 0.29) * 13}%)`; x.fillRect(0, y, 256, 1); } const pl = new THREE.Mesh(new THREE.SphereGeometry(5.4, 40, 28), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, cv), fog: false })); pl.position.set(-13, 15, -30); pl.rotation.z = 0.4; const ring = new THREE.Mesh(new THREE.RingGeometry(7, 10.4, 64), new THREE.MeshBasicMaterial({ color: 0xffc98a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, fog: false })); ring.position.copy(pl.position); ring.rotation.set(1.2, 0.35, 0); scene.add(pl, ring); return (t) => { pl.rotation.y = t * 0.06; };
  },
  dschungel(THREE, scene) {
    const leaf = new THREE.ConeGeometry(0.55, 2.7, 4); leaf.translate(0, 1.35, 0); const L = new THREE.InstancedMesh(leaf, new THREE.MeshStandardMaterial({ color: 0x2f9a48, roughness: 0.8, flatShading: true }), 154), D = new THREE.Object3D(); let i = 0; for (let k = 0; k < 22; k++) { const s = k < 12 ? [(k - 5.5) * 1.75, 3.4 + (k % 3) * 0.5, -9.1] : [(k % 2 ? 1 : -1) * 11.6, 3 + (k % 3) * 0.5, -5 + (k - 12) * 1.7]; for (let j = 0; j < 7; j++) { D.position.set(...s); D.rotation.set(0.95 + (j % 2) * 0.35, 0, 0); D.rotation.order = 'YXZ'; D.rotation.y = j / 7 * 6.283 + k; D.scale.setScalar(0.85 + (k % 4) * 0.13); D.updateMatrix(); L.setMatrixAt(i, D.matrix); L.setColorAt(i++, new THREE.Color().setHSL(0.31 + (k % 5) * 0.018, 0.55, 0.3 + (j % 3) * 0.06)); } const st = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.22, 4, 7), new THREE.MeshStandardMaterial({ color: 0x5a3d20, roughness: 0.9 })); st.position.set(s[0], s[1] - 2, s[2]); scene.add(st); } L.frustumCulled = false; scene.add(L);
    const F = new THREE.InstancedMesh(new THREE.SphereGeometry(0.035, 6, 5), new THREE.MeshBasicMaterial({ color: 0xe6ff7a }), 46), P = Array.from({ length: 46 }, () => [Math.random() * 16 - 8, 0.8 + Math.random() * 4, Math.random() * 12 - 4, Math.random() * 6]); F.frustumCulled = false; scene.add(F); return (t) => { P.forEach((p, k) => { D.position.set(p[0] + Math.sin(t * 0.5 + p[3]) * 0.8, p[1] + Math.sin(t * 0.9 + p[3] * 2) * 0.4, p[2]); D.rotation.set(0, 0, 0); D.scale.setScalar(0.5 + 0.5 * Math.sin(t * 2.2 + p[3] * 3)); D.updateMatrix(); F.setMatrixAt(k, D.matrix); }); F.instanceMatrix.needsUpdate = true; };
  },
  playoff(THREE, scene) {
    const g = new THREE.CylinderGeometry(0.05, 0.95, 12, 18, 1, true); g.translate(0, -6, 0); const L = Array.from({ length: 6 }, (_, i) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: i % 2 ? 0xffffff : 0xff6b00, transparent: true, opacity: 0.13, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set((i - 2.5) * 3, 8.4, -2.5); scene.add(m); return m; });
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 160; const x = cv.getContext('2d'); x.fillStyle = '#0c0c0f'; x.fillRect(0, 0, 1024, 160); x.fillStyle = '#ff6b00'; x.font = '800 128px GrzCond, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('PLAYOFF-FINAL', 512, 86, 980); const b = new THREE.Mesh(new THREE.PlaneGeometry(9.6, 1.5), new THREE.MeshBasicMaterial({ map: canvasTex(THREE, cv), fog: false })); b.position.set(0, 5.1, -8.4); scene.add(b); return (t) => L.forEach((m, i) => { m.rotation.set(Math.sin(t * 0.55 + i * 1.3) * 0.35 - 0.25, 0, Math.cos(t * 0.45 + i * 1.9) * 0.5); });
  },
};
export async function hall(host, { fov = 48 } = {}) {
  const st = await stage3d(host, { fov, alpha: false, bg: '#0d0a0b', max: 2 }); const { THREE, scene } = st;
  await document.fonts.load('800 20px GrzCond').catch(() => 0);
  scene.fog = new THREE.Fog(0x0d0a0b, 20, 48); scene.environmentIntensity = 0.5; st.renderer.toneMappingExposure = 1; const A = ARENA[document.documentElement.dataset.arena]; if (A) { scene.background = new THREE.Color(A.bg); scene.fog.color.set(A.bg); }
  const tl = new THREE.TextureLoader(), wood = (n, srgb) => tl.loadAsync(`models/holz_${n}.jpg`).then((t) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(5, 10); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t; });
  const [wd, wb, wr] = await Promise.all([wood('diffuse', true), wood('bump'), wood('roughness')]);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 40), new THREE.MeshStandardMaterial({ map: wd, bumpMap: wb, bumpScale: 0.6, roughnessMap: wr, roughness: 0.75, color: 0xffe2c0, envMapIntensity: 0.9 })); floor.rotation.x = -Math.PI / 2; floor.position.z = 14.5; floor.receiveShadow = true; scene.add(floor);
  const lines = new THREE.Mesh(new THREE.PlaneGeometry(20, 40), new THREE.MeshStandardMaterial({ map: canvasTex(THREE, linesCanvas()), transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); lines.rotation.x = -Math.PI / 2; lines.position.set(0, 0.002, 14.5); lines.receiveShadow = true; scene.add(lines);
  const bt = canvasTex(THREE, boardCanvas()), bm = new THREE.MeshStandardMaterial({ map: bt, roughness: 0.4 });
  const wall = (w, x, z, ry) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.75, 0.08), bm); m.position.set(x, 0.375, z); m.rotation.y = ry; m.castShadow = m.receiveShadow = true; scene.add(m); };
  wall(17, 0, -3.6, 0); wall(38, -8.6, 15.2, Math.PI / 2); wall(38, 8.6, 15.2, -Math.PI / 2);
  // Zuschauer: viele kleine Figuren auf Tribünen
  const N = 260, body = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.2, 0.34, 3, 8), new THREE.MeshStandardMaterial({ roughness: 0.9 }), N), heads = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.8 }), N), D = new THREE.Object3D(), pp = [], U = { uT: { value: 0 }, uC: { value: 0 } };
  const C = A ? [0, 1, 2, 3, 0, 2].map((i) => A.crowd[i]) : ['#eb511d', '#17171a', '#eb511d', '#e9e9e6', '#2b2b30', '#f3a12a'], K = ['#e6b999', '#c98f68', '#8a5a3c', '#f0cbb0'];
  for (let i = 0; i < N; i++) { const row = i % 5, k = Math.floor(i / 5), side = k < 30 ? 0 : k % 2 ? 1 : 2, q = (k < 30 ? k - 14.5 : (k - 30) / 2) * 0.58 + (row % 2) * 0.25, d = row * 0.75; const p = side === 0 ? [q, 0.95 + row * 0.48, -4.6 - d] : [side === 1 ? -9.7 - d : 9.7 + d, 0.95 + row * 0.48, -2 + q * 1.4]; pp.push([...p, Math.random() * 6, 1.5 + Math.random() * 2]); body.setColorAt(i, new THREE.Color(C[(i * 7) % 6])); heads.setColorAt(i, new THREE.Color(K[(i * 5) % 4])); }
  { // Das Hüpfen rechnet die Grafikkarte, nicht das Handy
    const ph = new Float32Array(N * 2); pp.forEach((p, i) => { ph[i * 2] = p[3]; ph[i * 2 + 1] = p[4]; D.position.set(p[0], p[1], p[2]); D.updateMatrix(); body.setMatrixAt(i, D.matrix); D.position.y += 0.48; D.updateMatrix(); heads.setMatrixAt(i, D.matrix); });
    for (const m of [body, heads]) { m.geometry.setAttribute('ph', new THREE.InstancedBufferAttribute(ph, 2)); m.frustumCulled = false; m.material.onBeforeCompile = (q) => { Object.assign(q.uniforms, U); q.vertexShader = 'attribute vec2 ph; uniform float uT; uniform float uC;\n' + q.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed.y += abs(sin(uT * ph.y + ph.x)) * (0.03 + uC * 0.34);'); }; }
  }
  scene.add(body, heads);
  for (let r = 0; r < 5; r++) { const m = new THREE.Mesh(new THREE.BoxGeometry(20 + r * 2, 0.48, 0.76), new THREE.MeshStandardMaterial({ color: 0x1c1a1c, roughness: 0.9 })); m.position.set(0, 0.42 + r * 0.48, -4.6 - r * 0.75); scene.add(m); }
  scene.add(new THREE.HemisphereLight(0xfff1e0, 0x40210f, 0.7));
  const sun = new THREE.SpotLight(0xfff4e4, 420, 40, 0.62, 0.7, 1.6); sun.position.set(-4, 11, 9); sun.target.position.set(0, 0, 0.5); sun.castShadow = true; sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -0.0005; sun.shadow.radius = 4; scene.add(sun, sun.target);
  if (A) { floor.material.color.set(A.floor); sun.color.set(A.sun); sun.intensity *= A.sunK; scene.children.forEach((o) => { if (o.isHemisphereLight) { o.color.set(A.hemi).lerp(new THREE.Color('#ffffff'), 0.45); o.intensity = 0.8; } }); const em = new THREE.MeshBasicMaterial({ color: A.edge }); for (const [w, x, z, r] of [[17, 0, -3.55, 0], [38, -8.55, 15.2, Math.PI / 2], [38, 8.55, 15.2, Math.PI / 2]]) { const m = new THREE.Mesh(new THREE.BoxGeometry(w, 0.05, 0.1), em); m.position.set(x, 0.79, z); m.rotation.y = r; scene.add(m); } }
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff6e2 }); for (let i = 0; i < 3; i++) for (const x of [-5, 0, 5]) { const m = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 0.5), lamp); m.position.set(x, 8.2, -2 + i * 8); scene.add(m); }
  const anim = A && A.extra ? EXTRA[A.extra](THREE, scene) : null;
  let cheer = 0;
  st.cheer = (v) => { cheer = Math.max(cheer, v); };
  st.crowd = (t, dt) => { cheer = Math.max(0, cheer - dt * 0.45); U.uC.value = cheer; U.uT.value += dt * (1 + cheer * 2); if (anim) anim(U.uT.value); };
  // Netz-/Funkenpartikel
  const pn = 70, parts = new THREE.InstancedMesh(new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: 0xffffff }), pn), P = Array.from({ length: pn }, () => ({ l: 0, p: new THREE.Vector3(), v: new THREE.Vector3() })); parts.frustumCulled = false; scene.add(parts); let pi = 0;
  st.pop = (pos, n, col = '#ffcc4d', pow = 4) => { live = true; for (let i = 0; i < n; i++) { const q = P[pi]; parts.setColorAt(pi, new THREE.Color(i % 3 ? col : '#ffffff')); pi = (pi + 1) % pn; q.l = 0.6 + Math.random() * 0.5; q.p.copy(pos); q.v.set((Math.random() - 0.5) * pow, Math.random() * pow, (Math.random() - 0.2) * pow); } if (parts.instanceColor) parts.instanceColor.needsUpdate = true; };
  let live = true; st.fx = (dt) => { if (!live) return; live = false; for (let i = 0; i < pn; i++) { const q = P[i]; if (q.l > 0) { live = true; q.l -= dt; q.v.y -= 7 * dt; q.p.addScaledVector(q.v, dt); } D.position.copy(q.p); D.scale.setScalar(q.l > 0 ? q.l * 1.6 : 0); D.updateMatrix(); parts.setMatrixAt(i, D.matrix); } D.scale.setScalar(1); parts.instanceMatrix.needsUpdate = true; };
  return st;
}
/** Goalie-Haltung: x seitlich, lean/dive -1..1, reach wie weit die Arme gehen */
export function pose(g, t, { dive = 0, up = 0, idle = 1, happy = 0, sad = 0 } = {}) {
  const P = g.parts, b = Math.sin(t * 5) * 0.03 * idle, a = Math.abs(dive);
  if (g.dance > performance.now()) {   // Torjubel «Tanzender Bär»
    const s = Math.sin(t * 8.5), c = Math.cos(t * 8.5); g.rotation.z = s * 0.1; g.position.y = Math.abs(c) * 0.16; P.torso.position.y = 1; P.torso.rotation.z = s * 0.14; P.head.position.y = 2.05; P.head.rotation.set(0, s * 0.3, -s * 0.2); P.armL.position.y = P.armR.position.y = 1.8; P.armL.rotation.set(0, 0, -1.5 - s * 0.9); P.armR.rotation.set(0, 0, 1.5 - s * 0.9); P.legL.rotation.z = Math.max(0, s) * -0.45; P.legR.rotation.z = Math.max(0, -s) * 0.45; return;
  }
  if (g.dance) { g.dance = 0; g.position.y = 0; P.head.rotation.x = 0; }
  P.torso.position.y = 1 + b - a * 0.12; P.head.position.y = 2.05 + b - a * 0.12; g.rotation.z = -dive * 0.95;
  P.torso.rotation.z = -dive * 0.12; P.head.rotation.z = dive * 0.3; P.head.rotation.y = Math.sin(t * 1.3) * 0.12 * idle;
  P.armL.position.y = P.armR.position.y = 1.8 + b - a * 0.12;
  const open = 0.15 + Math.sin(t * 5 + 1) * 0.06 * idle;
  P.armL.rotation.set(0, 0, dive < -0.1 ? -1.1 - up * 0.5 : -open - up * 1.9); P.armR.rotation.set(0, 0, dive > 0.1 ? 1.1 + up * 0.5 : open + up * 1.9);
  P.legL.rotation.z = dive > 0 ? -a * 0.3 : -a * 0.55; P.legR.rotation.z = dive > 0 ? a * 0.55 : a * 0.3;
  if (g.mood || happy > 0.01 || sad > 0.01) {   // Jubeln: hüpfen und winken. Niedergeschlagen: Kopf und Arme hängen
    g.mood = happy > 0.01 || sad > 0.01; const hop = Math.abs(Math.sin(t * 7.5)) * happy, w = Math.sin(t * 15) * 0.22 * happy, shake = Math.sin(t * 3.2) * 0.3 * sad;
    g.position.y = hop * 0.34 - sad * 0.1; P.armL.rotation.z += (-2.45 + w - P.armL.rotation.z) * happy; P.armR.rotation.z += (2.45 + w - P.armR.rotation.z) * happy; P.armL.rotation.z += (-0.04 - P.armL.rotation.z) * sad; P.armR.rotation.z += (0.04 - P.armR.rotation.z) * sad;
    P.armL.rotation.x = P.armR.rotation.x = -0.35 * sad; P.torso.rotation.x = 0.22 * sad; P.head.rotation.x = 0.55 * sad - 0.18 * happy; P.head.rotation.y += shake; P.head.position.y -= 0.13 * sad; P.head.position.z = 0.16 * sad; P.armL.position.y -= 0.12 * sad; P.armR.position.y -= 0.12 * sad; P.armL.position.z = P.armR.position.z = 0.1 * sad;
  }
}
/** Stimmung weich ein- und ausblenden: 1 = freut sich, -1 = enttäuscht, 0 = normal */
export function moods() { let v = 0, wait = 0; return (to, dt) => { wait = to ? wait + dt : 0; const z = wait > 0.3 ? to : 0; v += (z - v) * Math.min(1, dt * 7); return { happy: Math.max(0, v), sad: Math.max(0, -v) }; }; }
/** Der Torschütze läuft nach dem Tor ins Bild und jubelt, auf der Seite ohne Ball */
export function scorer(b) {
  let on = false, side = 1, x = 0, k = 0; b.visible = false;
  return { go(ballX) { on = true; side = ballX < -0.2 ? 1 : -1; x = side * 5.2; k = 0; b.visible = true; b.rotation.y = 0; }, stop() { on = false; b.visible = false; b.dance = 0; }, step(dt, t) { if (!on) return; x += (side * 2.15 - x) * Math.min(1, dt * 6); k = Math.min(1, k + dt * 3); b.position.x = x; b.position.z = 2; b.rotation.y = -side * 0.3; pose(b, t, { idle: 1, happy: k }); } };
}
/** Vollbild-Rahmen mit Anzeige oben, Meldung in der Mitte und Beenden-Knopf */
export function frame(title, onQuit) {
  const score = h('div.display.g3-score', {}, ''), sub = h('div.g3-sub', {}, ''), big = h('div.pen-big'), tip = h('div.g3-tip'), host = h('div.g3-host'), bar = h('div.g3-bar', {}, h('i'));
  const ov = h('div.g3', {}, host, h('div.g3-top', {}, h('div', {}, h('div.display.g3-title', {}, title), sub), score, h('button.btn.ghost.small', { onclick: () => onQuit() }, 'Beenden')), bar, big, tip, h('div.g3-load', {}, h('div.display', {}, 'Halle wird vorbereitet')));
  document.body.append(ov); const unduck = duck();
  const word = (w, good) => { big.textContent = w; big.className = 'pen-big ' + (good ? 'good' : 'bad'); void big.offsetWidth; big.classList.add('on'); };
  return { ov, host, score, sub, tip, bar: bar.firstChild, word, ready() { ov.classList.add('ready'); inGame(); }, close() { unduck(); ov.classList.add('out'); inGame(); setTimeout(() => ov.remove(), 260); } };
}
const tapWait = (el, text) => new Promise((ok) => { const b = h('div.g3-start', {}, h('div.g3-card', {}, ...text, h('button.btn', { onclick: () => { b.remove(); ok(); } }, 'Los!'))); el.append(b); });
export const rnd = (a, b) => a + Math.random() * (b - a);

/** Schuss mit dem Finger. Der Ball fliegt dorthin, wohin gewischt wird; das Tempo der letzten Zehntelsekunde ist die Härte.
 *  Kurze Wischer werden in ihrer Richtung verlängert. Wer den Finger zu früh aufsetzt, verliert den Schuss nicht. */
function flick(st, host, B0, z, can, shoot, tip) {
  let id = null, P = [];
  const add = (e) => P.push({ x: e.clientX, y: e.clientY, t: performance.now() });
  const down = (e) => { if (id !== null && performance.now() - P[P.length - 1].t < 1500) return; id = e.pointerId; P = []; add(e); };
  const move = (e) => { if (e.pointerId === id) { add(e); if (P.length > 240) P.splice(1, 120); } };
  const up = (e) => {
    if (e.pointerId !== id) return; id = null; if (e.type === 'pointerup') add(e); if (!can()) return;
    const a = P[0], b = P[P.length - 1], dx = b.x - a.x, dy = a.y - b.y, s = Math.min(innerWidth, innerHeight); if (dy < Math.max(14, Math.abs(dx) * 0.12)) { tip('Nach oben wischen'); return; }
    let i = P.length - 2; while (i > 0 && b.t - P[i].t < 110) i--; const c = P[i], q = Math.min(1.3, Math.hypot(b.x - c.x, b.y - c.y) / Math.max(16, b.t - c.t) / s * 1000 / 3.2);
    const o = st.px(B0), near = Math.hypot(a.x - o[0], a.y - o[1]) < s * 0.32, end = near ? [b.x, b.y] : [o[0] + dx, o[1] - dy]; let to = st.ray(end[0], end[1], z);
    if (!(to.y > 0.32)) { const [, hy] = st.px(to.clone().set(0, 0.45 + 0.95 * Math.min(1, q), z)), k = (o[1] - hy) / dy; to = st.ray(o[0] + dx * k, hy, z); }
    const m = P[Math.floor(P.length / 2)]; shoot(to.x, to.y, q, ((m.x - a.x) - dx * ((a.y - m.y) / dy)) / s * 5);
  };
  host.addEventListener('pointerdown', down); addEventListener('pointermove', move); addEventListener('pointerup', up); addEventListener('pointercancel', up);
  return { busy: () => id !== null && P.length > 1 && performance.now() - P[P.length - 1].t < 400, off() { removeEventListener('pointermove', move); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); } };
}

export async function begin(title, text) {
  let quit = null; const gone = new Promise((ok) => { quit = ok; });
  const f = frame(title, () => quit('ende'));
  let st; try { st = await hall(f.host); } catch (e) { f.close(); toast('3D geht auf diesem Gerät leider nicht.'); throw e; }
  return { f, st, gone, quit, start: async () => { await st.warm(); f.ready(); const r = await Promise.race([tapWait(f.ov, text), gone]); if (r === 'ende') throw new Error('ende'); }, end: async () => { await sleep(150); f.close(); setTimeout(() => st.dispose(), 280); } };
}

// ================================================================ Penalty: wischen = schiessen
export async function penalty3d() {
  const G = await begin('Penalty', [h('div.display', {}, 'Penalty'), h('p', {}, 'Wisch vom Ball Richtung Tor. Richtung = Ecke, Tempo = Härte. Der Grizzly liest deinen Schuss: Wer immer gleich schiesst, wird gehalten.')]);
  const { f, st } = G, { THREE, scene, camera } = st;
  const [g, mate, ball, goal, stick] = await Promise.all([bear(THREE, model, {}, '#1459c9'), bear(THREE, model), model(THREE, 'ball'), model(THREE, 'tor'), model(THREE, 'stock')]);
  goal.scale.setScalar(1.25); goal.position.z = -0.6; scene.add(goal); g.scale.setScalar(0.72); g.position.set(0, 0, 0.1); scene.add(g); ball.scale.setScalar(0.17); scene.add(ball); stick.scale.setScalar(0.4); scene.add(stick);
  const party = scorer(mate); mate.scale.setScalar(0.72); scene.add(mate);
  const GW = 1.85, GH = 2.0, B0 = new THREE.Vector3(0, 0.17, 5);
  let shots = 0, goals = 0, phase = 'warte', kx = 0, kv = 1.2, clock = 0, t0 = 0, from = null, to = new THREE.Vector3(), dur = 0.5, dive = 0, diveT = 0, up = 0, upT = 0, kT = 0, react = 0, res = null, curve = 0; const hist = [];
  st.onresize = () => st.lens([0, 1.95, 9.6], [0, 0.92, 0], 37, 2.5); st.size();
  const dots = () => { f.score.textContent = `${goals} : ${shots - goals}`; f.sub.textContent = `Schuss ${Math.min(5, shots + 1)} von 5`; }; dots();
  const reset = () => { phase = 'ziel'; clock = 5 - shots * 0.35; ball.position.copy(B0); dive = diveT = up = upT = 0; party.stop(); kv = (1.1 + shots * 0.28) * (Math.random() < 0.5 ? -1 : 1); f.tip.textContent = shots === 4 ? 'Letzter Schuss!' : 'Wisch zum Tor'; };
  // Über das Tor hinaus gewischt zählt nur wenig: der Finger rutscht beim schnellen Schuss immer etwas weiter
  const A = flick(st, f.host, B0, -0.35, () => phase === 'ziel', (x, y, q, c) => { curve = Math.max(-0.9, Math.min(0.9, c)); shoot(Math.sign(x) * (Math.abs(x) > 1.6 ? 1.6 + (Math.abs(x) - 1.6) * 0.45 : Math.abs(x)), y > 1.7 ? 1.7 + (y - 1.7) * 0.25 : Math.max(0.2, y), q); }, (t) => { f.tip.textContent = t; });
  function shoot(tx, ty, q) {
    phase = 'flug'; t0 = 0; from = B0.clone(); to.set(tx + rnd(-0.05, 0.05) * (1 + q), ty + rnd(-0.05, 0.05), -0.35); dur = 0.86 - Math.min(1, q) * 0.44; sfx('schuss', 0.9); buzz(25); clock = 9;
    const same = hist.filter((x) => Math.sign(x) === Math.sign(tx) && Math.abs(x) > 0.5).length; hist.push(tx);
    // Reaktion: weicher Schuss = Zeit genug; gleiche Ecke = er ahnt es
    const good = Math.min(0.93, 0.5 + shots * 0.05 + same * 0.14 - Math.max(0, q - 0.45) * 0.42), sees = Math.random() < good;
    react = sees ? rnd(0.06, 0.16) : rnd(0.12, 0.3); const side = sees ? Math.sign(tx - kx) : (Math.random() < 0.35 ? 0 : -Math.sign(tx - kx)); const far = Math.min(1, Math.abs(tx - kx) / 1.3);
    diveT = side * (far > 0.28 ? Math.max(0.35, far) : 0); upT = sees && ty > 1.05 ? 1 : 0; kT = kx + side * Math.min(0.9, Math.abs(tx - kx) * 0.62) * (sees ? 1 : 0.8);
    const inside = Math.abs(to.x) < GW && to.y < GH, post = !inside && Math.abs(to.x) < GW + 0.2 && to.y < GH + 0.2;
    const reach = 0.98 - Math.max(0, dur < 0.5 ? (0.5 - dur) * 1.7 : 0) - (ty > 1.45 ? 0.16 : 0), dist = Math.abs(to.x - kT);
    res = inside ? (sees && dist < reach) || Math.hypot(to.x - kT, (to.y - 0.9) * 0.7) < 0.42 ? 'save' : 'goal' : post ? 'post' : 'miss';
  }
  const mood = moods(); let over; const fin = new Promise((ok) => { over = ok; });
  async function verdict() {
    phase = 'ende'; const w = { goal: ['TOOOR', 1], save: ['GEHALTEN', 0], post: ['PFOSTEN', 0], miss: [to.y > GH ? 'DRÜBER' : 'DANEBEN', 0], late: ['ZU SPÄT', 0] }[res]; if (w[1]) goals++; shots++; dots(); f.word(res === 'goal' && dur < 0.5 ? 'TRAUMTOR' : w[0], w[1]);
    if (w[1]) { st.cheer(1); sfx('jubel'); buzz([40, 30, 90]); st.pop(ball.position, 40); party.go(to.x); jubel(myLook().jubel, f.host, { bear: mate }); } else sfx(res === 'post' ? 'pfosten' : res === 'save' ? 'paste' : 'tick', 0.9);
    await sleep(w[1] ? 2100 : 1450); if (shots >= 5) over(goals); else reset();
  }
  st.run((dt, t) => {
    st.crowd(t, dt); st.fx(dt);
    if (phase === 'ziel') { clock -= dt; f.bar.style.transform = `scaleX(${Math.max(0, clock / 5)})`; kx += kv * dt; if (Math.random() < 0.012) kv = -kv; if (Math.abs(kx) > 0.95) { kx = Math.sign(kx) * 0.95; kv = -kv; } g.position.x = kx; stick.position.set(0.36, 0.25, 5.1); stick.rotation.set(0.5, 0.2, -0.75 + Math.sin(t * 3) * 0.05); if (clock <= 0 && !(A.busy() && clock > -1)) { res = 'late'; verdict(); } }
    if (phase === 'flug') {
      t0 += dt; const k = Math.min(1, t0 / dur); ball.position.lerpVectors(from, to, k); ball.position.x += Math.sin(k * Math.PI) * curve; ball.position.y = B0.y + (to.y - B0.y) * k + Math.sin(k * Math.PI) * 0.28; ball.rotation.x -= dt * 26; stick.rotation.z = -0.75 + Math.min(1, t0 * 7) * 1.0;
      if (t0 > react) { dive += (diveT - dive) * Math.min(1, dt * 11); up += (upT - up) * Math.min(1, dt * 12); g.position.x += (kT - g.position.x) * Math.min(1, dt * 9); }
      if (res === 'save' && k > 0.93) { from = ball.position.clone(); verdict(); t0 = 0; } else if (k >= 1) { verdict(); t0 = 0; }
    }
    if (phase === 'ende' && res !== 'late') { t0 += dt; if (res === 'goal') { ball.position.z = Math.max(-1.25, ball.position.z - dt * 5 * Math.exp(-t0 * 4)); ball.position.y = Math.max(0.17, ball.position.y - dt * 3.2 * t0 * 2); goal.scale.z = 1.25 * (1 + Math.sin(t0 * 26) * 0.09 * Math.exp(-t0 * 5)); } else if (res === 'miss') { ball.position.z -= dt * 7; if (ball.position.z < -3.4) ball.position.z = -3.4; ball.position.y = Math.max(0.17, ball.position.y - dt * 2); } else { ball.position.z += dt * 5 * Math.exp(-t0); ball.position.x += dt * (ball.position.x >= 0 ? 2.6 : -2.6); ball.position.y = Math.max(0.17, ball.position.y - dt * 3 * t0 * 2); } }
    const M = mood(phase === 'ende' ? res === 'goal' ? -1 : 1 : 0, dt); if (phase === 'ende' && t0 > 0.35) { dive -= dive * Math.min(1, dt * 7); up -= up * Math.min(1, dt * 7); }
    party.step(dt, t); pose(g, t, { dive, up, idle: phase === 'ziel' ? 1 : 0.2, ...M });
  });
  try { await G.start(); reset(); const r = await Promise.race([fin, G.gone]); return r === 'ende' ? null : r; } catch { return null; } finally { A.off(); G.end(); }
}

// ================================================================ Goalie-Training: du steuerst den Grizzly
export async function goalie3d() {
  const G = await begin('Goalie-Training', [h('div.display', {}, 'Goalie-Training'), h('p', {}, 'Du bist der Goalie! Zieh den Grizzly mit dem Finger vor den Ball. 20 Schüsse, die immer schneller werden. Gehalten = 2 Punkte.')]);
  const { f, st } = G, { THREE, scene, camera } = st; const [g, goal, b0] = await Promise.all([bear(THREE, model), model(THREE, 'tor'), model(THREE, 'ball', (c) => c.set('#ff7a1e'))]);
  goal.scale.setScalar(1.25); goal.position.z = -0.75; scene.add(goal); g.scale.setScalar(0.72); scene.add(g);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.16, 0.23, 28), new THREE.MeshBasicMaterial({ color: 0xff6b00, transparent: true, depthTest: false })); ring.renderOrder = 5; scene.add(ring);
  st.onresize = () => st.lens([0, 2.1, 6.6], [0, 0.95, 0], 46, 2.5); st.size();
  let tx = 0, ty = 0.9, n = 0, saves = 0, wait = 1, live = [], on = false, over, lx = 0; const fin = new Promise((ok) => { over = ok; });
  const move = (e) => { const p = st.ray(e.clientX, e.clientY, 0); tx = Math.max(-1.9, Math.min(1.9, p.x)); ty = Math.max(0.2, Math.min(2.1, p.y)); };
  f.host.addEventListener('pointermove', move); f.host.addEventListener('pointerdown', move);
  const show = () => { f.score.textContent = String(saves * 2); f.sub.textContent = `Schuss ${Math.min(20, n)} von 20`; }; show();
  st.run((dt, t) => {
    st.crowd(t, dt); st.fx(dt); lx += (tx - lx) * Math.min(1, dt * 15); g.position.x = lx; const lean = Math.max(-1, Math.min(1, (tx - lx) * 1.7)); pose(g, t, { dive: lean * 0.7, up: Math.max(0, (ty - 1) / 1.1), idle: 0.5 });
    if (!on) return; f.bar.style.transform = `scaleX(${1 - n / 20})`; wait -= dt;
    if (wait <= 0 && n < 20) { n++; const m = b0.clone(); m.scale.setScalar(0.17); const a = new THREE.Vector3(rnd(-5, 5), 0.3, rnd(9, 12)), z = new THREE.Vector3(rnd(-1.6, 1.6), rnd(0.25, 1.85), 0.1); m.position.copy(a); scene.add(m); live.push({ m, a, z, t: 0, d: Math.max(0.62, 1.5 - n * 0.043) }); wait = Math.max(0.55, 1.45 - n * 0.042); sfx('schuss', 0.5); show(); }
    const nx = live.reduce((q, b) => (!q || b.d - b.t < q.d - q.t ? b : q), null); ring.visible = !!nx; if (nx) { ring.position.set(nx.z.x, nx.z.y, 0.5); const k = 1 - nx.t / nx.d; ring.scale.setScalar(0.9 + k * 2.2); ring.material.opacity = 1 - k * 0.75; }
    live = live.filter((b) => { b.t += dt; const k = b.t / b.d; b.m.position.lerpVectors(b.a, b.z, k); b.m.position.y += Math.sin(k * Math.PI) * 0.5; b.m.rotation.x -= dt * 22; if (k < 1) return true;
      const hit = Math.abs(b.z.x - lx) < 0.62 && Math.abs(b.z.y - Math.max(0.55, Math.min(1.55, ty))) < 0.95; if (hit) { saves++; st.pop(b.z, 14, '#ff8a3d', 3); sfx('paste', 0.8); buzz(18); if (saves % 5 === 0) { f.word(`${saves} GEHALTEN`, 1); st.cheer(0.8); sfx('jubel', 0.6); } } else { sfx('tick', 0.7); buzz(50); } scene.remove(b.m); show(); return false; });
    if (n >= 20 && !live.length) { on = false; over(saves * 2); }
  });
  try { await G.start(); on = true; const r = await Promise.race([fin, G.gone]); if (r === 'ende') return null; f.word(`${saves} VON 20`, saves > 11); st.cheer(1); sfx('fanfare'); await sleep(1300); return r; } catch { return null; } finally { G.end(); }
}

// ================================================================ Slalom: mit dem Ball durch die Hütchen
export async function slalom3d() {
  const G = await begin('Slalom-Lauf', [h('div.display', {}, 'Slalom-Lauf'), h('p', {}, 'Führ den Ball durch die Halle: links und rechts ziehen, Münzen sammeln, Hütchen ausweichen. Es wird immer schneller!')]);
  const { f, st } = G, { THREE, scene, camera } = st; const [ball, stick] = await Promise.all([model(THREE, 'ball'), model(THREE, 'stock')]); ball.scale.setScalar(0.2); stick.scale.setScalar(0.5); scene.add(ball, stick); scene.fog.near = 17; scene.fog.far = 38;
  st.onresize = () => st.lens([0, 2.5, 11.4], [0, -0.1, 4.6], 50, 3.9, [0, 0.5, 7.6]); st.size();
  const cone = new THREE.LatheGeometry([[0, 0.62], [0.05, 0.62], [0.2, 0.06], [0.32, 0.05], [0.32, 0], [0, 0]].map((p) => new THREE.Vector2(...p)), 24), cm = new THREE.MeshStandardMaterial({ color: 0xeb511d, roughness: 0.5 }), band = new THREE.CylinderGeometry(0.105, 0.135, 0.13, 24, 1, true), wm = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5 }), coin = new THREE.CylinderGeometry(0.26, 0.26, 0.06, 28), gm = new THREE.MeshStandardMaterial({ color: 0xffb52e, metalness: 0.45, roughness: 0.28, emissive: 0x7a4300, emissiveIntensity: 0.7 });
  { const p = new THREE.Group(); for (const [a, b] of [[cone, cm], [band, wm], [coin, gm]]) { const m = new THREE.Mesh(a, b); m.castShadow = true; p.add(m); } p.visible = false; scene.add(p); }   // schon beim Laden vorbereiten, sonst stockt das erste Hütchen
  let objs = [], x = 0, tx = 0, on = false, time = 0, pts = 0, lives = 3, next = 0, inv = 0, over; const fin = new Promise((ok) => { over = ok; }); const DUR = 45;
  const mv = (e) => { const p = new THREE.Vector3(1, 0.2, 7.6).project(camera); tx = Math.max(-3.4, Math.min(3.4, st.ndc(e.clientX, e.clientY)[0] / p.x)); }; f.host.addEventListener('pointermove', mv); f.host.addEventListener('pointerdown', mv); const key = (e) => { if (e.key === 'ArrowLeft') tx = Math.max(-3.4, tx - 0.9); if (e.key === 'ArrowRight') tx = Math.min(3.4, tx + 0.9); }; addEventListener('keydown', key);
  const show = () => { f.score.textContent = String(pts); f.sub.textContent = '♥'.repeat(lives) + '♡'.repeat(3 - lives); }; show();
  st.run((dt, t) => {
    st.crowd(t, dt); st.fx(dt); x += (tx - x) * Math.min(1, dt * 9); ball.position.set(x, 0.2, 7.6); stick.position.set(x + 0.4, 0.3, 7.75); stick.rotation.set(-0.45, 0, 0.35 + Math.sin(t * 9) * 0.07 - (tx - x) * 0.12); ball.visible = inv <= 0 || Math.sin(t * 40) > 0; inv -= dt; if (!on) return;
    time += dt; const v = 7.5 + time * 0.2; ball.rotation.x -= dt * v * 2.4; ball.rotation.z -= (tx - x) * dt * 3; f.bar.style.transform = `scaleX(${Math.max(0, 1 - time / DUR)})`; next -= dt * v;
    if (next <= 0) { next = Math.max(3.1, 5 - time * 0.035); const lane = [-3, -1.5, 0, 1.5, 3], free = Math.floor(Math.random() * 5), hard = Math.min(4, 2 + Math.floor(time / 14)); lane.sort(() => Math.random() - 0.5); let c = 0; lane.forEach((lx, i) => { const k = Math.abs(lx - [-3, -1.5, 0, 1.5, 3][free]) < 0.1; if (k) { const m = new THREE.Mesh(coin, gm); m.rotation.x = Math.PI / 2; m.castShadow = true; m.position.set(lx, 0.45, -3); scene.add(m); objs.push({ m, c: 1 }); } else if (c < hard) { c++; const g2 = new THREE.Group(), a = new THREE.Mesh(cone, cm), b = new THREE.Mesh(band, wm); a.castShadow = true; b.position.y = 0.33; g2.add(a, b); g2.position.set(lx, 0, -3 - (i % 2) * 0.5); scene.add(g2); objs.push({ m: g2, c: 0 }); } }); }
    objs = objs.filter((o) => { o.m.position.z += v * dt; if (o.c) o.m.rotation.z += dt * 4; const dz = Math.abs(o.m.position.z - 7.6), dx = Math.abs(o.m.position.x - x);
      if (dz < 0.38 && dx < (o.c ? 0.55 : 0.4)) { if (o.c) { pts = Math.min(60, pts + 2); sfx('muenze', 0.7); st.pop(o.m.position, 9, '#ffcc4d', 3); buzz(10); show(); scene.remove(o.m); return false; } if (inv <= 0) { lives--; inv = 1.2; sfx('pfosten', 0.7); buzz([60, 30, 60]); f.word('AUTSCH', 0); show(); if (lives <= 0) { on = false; over(pts); } } }
      if (o.m.position.z > camera.position.z) { scene.remove(o.m); return false; } return true; });
    if (on && time >= DUR) { on = false; over(Math.min(60, pts + lives * 3)); }
  });
  try { await G.start(); on = true; const r = await Promise.race([fin, G.gone]); if (r === 'ende') return null; f.word(`${r} PUNKTE`, r > 25); st.cheer(1); sfx('fanfare'); await sleep(1300); return r; } catch { return null; } finally { removeEventListener('keydown', key); G.end(); }
}

// ================================================================ Torwand: bewegte Löcher treffen
export async function torwand3d() {
  const G = await begin('Torwand', [h('div.display', {}, 'Torwand'), h('p', {}, 'Sechs Bälle, eine Torwand. Wisch den Ball ins leuchtende Loch – es wandert! Volltreffer = 5 Punkte.')]);
  const { f, st } = G, { THREE, scene, camera } = st; const [ball, stick] = await Promise.all([model(THREE, 'ball'), model(THREE, 'stock')]); ball.scale.setScalar(0.17); stick.scale.setScalar(0.4); scene.add(ball, stick);
  const holes = [[-1.35, 1.6], [1.35, 1.6], [-1.35, 0.55], [1.35, 0.55], [0, 1.1]], R = 0.37; const c = document.createElement('canvas'); c.width = 1024; c.height = 576; { const x = c.getContext('2d'), k = 1024 / 4; x.fillStyle = '#eb511d'; x.fillRect(0, 0, 1024, 576); x.fillStyle = '#141113'; for (let i = -3; i < 8; i++) { x.beginPath(); x.moveTo(i * 180, 576); x.lineTo(i * 180 + 330, 0); x.lineTo(i * 180 + 390, 0); x.lineTo(i * 180 + 60, 576); x.fill(); } x.fillStyle = '#fff'; x.font = '800 66px GrzCond, sans-serif'; x.textAlign = 'center'; x.fillText('GRIZZLYS TORWAND', 512, 70); for (const [hx, hy] of holes) { x.beginPath(); x.arc((hx + 2) * k, 576 - hy * k, (R + 0.07) * k, 0, 7); x.fillStyle = '#fff'; x.fill(); } }
  const sh = new THREE.Shape(); sh.moveTo(-2, 0); sh.lineTo(2, 0); sh.lineTo(2, 2.25); sh.lineTo(-2, 2.25); for (const [hx, hy] of holes) { const p = new THREE.Path(); p.absarc(hx, hy, R, 0, Math.PI * 2, true); sh.holes.push(p); }
  const wg = new THREE.ExtrudeGeometry(sh, { depth: 0.1, bevelEnabled: false, curveSegments: 32 }), uv = wg.attributes.uv, ps = wg.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, (ps.getX(i) + 2) / 4, ps.getY(i) / 2.25); const wallM = new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ map: canvasTex(THREE, c), roughness: 0.5 })); wallM.castShadow = wallM.receiveShadow = true; scene.add(wallM);
  const glow = new THREE.Mesh(new THREE.TorusGeometry(R + 0.05, 0.05, 12, 48), new THREE.MeshBasicMaterial({ color: 0xc7f254 })); glow.position.z = 0.13; scene.add(glow); const B0 = new THREE.Vector3(0, 0.17, 4.9);
  st.onresize = () => st.lens([0, 1.9, 9.4], [0, 0.95, 0], 37, 2.4); st.size();
  let shot = 0, pts = 0, tgt = 0, phase = '', t0 = 0, dur = 0.6, to = new THREE.Vector3(), res = 0, hop = 0, over; const fin = new Promise((ok) => { over = ok; });
  const show = () => { f.score.textContent = String(pts); f.sub.textContent = `Ball ${Math.min(6, shot + 1)} von 6`; }; show(); const reset = () => { phase = 'ziel'; ball.position.copy(B0); f.tip.textContent = 'Wisch zum leuchtenden Loch'; };
  const A = flick(st, f.host, B0, 0.1, () => phase === 'ziel', (x, y, q) => { const [hx, hy] = holes[tgt], pull = Math.hypot(x - hx, y - hy) < 0.55 ? 0.35 : 0; to.set(x + (hx - x) * pull + rnd(-0.05, 0.05), Math.max(0.2, y + (hy - y) * pull + rnd(-0.05, 0.05)), 0.05); dur = 0.85 - Math.min(1, q) * 0.42; phase = 'flug'; t0 = 0; sfx('schuss'); buzz(20); }, (t) => { f.tip.textContent = t; });
  const judge = async () => { phase = 'ende'; t0 = 0; const i = holes.findIndex(([x, y]) => Math.hypot(to.x - x, to.y - y) < R - 0.06); res = i === tgt ? 2 : i >= 0 ? 1 : 0; pts += [0, 2, 5][res]; shot++; show(); f.word(['DANEBEN', 'DRIN +2', 'VOLLTREFFER +5'][res], res > 0); if (res) { sfx('jubel', res === 2 ? 0.9 : 0.5); st.cheer(res / 2); st.pop(to, res * 18, '#c7f254'); buzz([30, 30, 60]); if (res === 2) jubel(myLook().jubel, f.host); } else sfx('pfosten', 0.7); await sleep(1250); tgt = (tgt + 1 + Math.floor(Math.random() * 4)) % 5; if (shot >= 6) over(pts); else reset(); };
  st.run((dt, t) => { st.crowd(t, dt); st.fx(dt); hop += dt; if (phase === 'ziel' && hop > Math.max(0.75, 1.7 - shot * 0.18)) { hop = 0; tgt = (tgt + 1 + Math.floor(Math.random() * 4)) % 5; } glow.position.set(holes[tgt][0], holes[tgt][1], 0.13); glow.scale.setScalar(1 + Math.sin(t * 9) * 0.05); { const w = phase === 'flug' ? Math.min(1, t0 * 7) : phase === 'ende' ? 1 : 0; stick.position.set(0.36 - w * 0.2, 0.25, 5.0); stick.rotation.set(0.5, 0.2, -0.75 + w * 1.05 + Math.sin(t * 3) * 0.04); }
    if (phase === 'flug') { t0 += dt; const k = Math.min(1, t0 / dur); ball.position.lerpVectors(B0, to, k); ball.position.y += Math.sin(k * Math.PI) * 0.5; ball.rotation.x -= dt * 20; if (k >= 1) judge(); } if (phase === 'ende') { t0 += dt; if (res) ball.position.z -= dt * 6 * Math.exp(-t0 * 2); else ball.position.z += dt * 4 * Math.exp(-t0); ball.position.y = Math.max(0.17, ball.position.y - dt * t0 * 7); } });
  try { await G.start(); reset(); const r = await Promise.race([fin, G.gone]); return r === 'ende' ? null : r; } catch { return null; } finally { A.off(); G.end(); }
}

