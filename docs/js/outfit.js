// Bär anziehen: Kopf, Brille, Trikot, Umhang und Rückennummer für das Maskottchen in allen 3D-Spielen.
// Alles sind einfache, selbst gebaute Körper. Keine fremden Marken oder Logos.
import { S } from './store.js?v=1798145466';

export const TRIKOT = { schwarz: ['#17181d', 0], weiss: ['#ecebe6', 0], gruen: ['#1c9a47', 0], neon: ['#c4ff1c', 0], eis: ['#7fdcff', 0.25], gold: ['#f0b02a', 0.85], pink: ['#ff4fa3', 0], lila: ['#6a34e0', 0], tuerkis: ['#12b8ae', 0] };
const TOR = { schwarz: ['#17181d', '#dfe3ea'], blau: ['#1657d8', '#dce8ff'], neon: ['#c4ff1c', '#46f0ff'], eis: ['#9be7ff', '#ffffff'], gold: ['#f2b52e', '#ffe7a0'], pink: ['#ff4fa3', '#ffe3f1'], lila: ['#6a34e0', '#d9c8ff'] };
const short = (v) => (v ? String(v).split(':').pop() : '');
/** Mein eigener Look (samt Artikel, der gerade ausprobiert wird) */
export function myLook() {
  const d = document.documentElement.dataset, vor = String((S.profile || {}).display_name || '').split(' ')[0].slice(0, 12);
  return { helm: d.helm, brille: d.brille, trikot: d.trikot, umhang: d.umhang, nummer: d.nummer, jubel: d.jubel, no: (S.state || {}).no || 10, vor };
}
/** Look eines anderen Mitglieds, wie ihn der Server schickt */
export const lookOf = (l) => { const o = {}; for (const k of ['helm', 'brille', 'trikot', 'umhang', 'nummer', 'jubel']) o[k] = short((l || {})[k]); o.no = (l || {}).no; o.vor = (l || {}).vor; return o; };
export const jerseyCol = (look, base) => { const hex = (TRIKOT[look.trikot] || [base])[0]; let n = 0; return hex || look.nummer ? (c, m) => { if (look.nummer && m.g === 'torso' && ++n > 2) return false; if (hex && m.c[0] > 0.6 && m.c[1] < 0.3) c.set(hex); return true; } : undefined; };   // mit Nummer fällt das Pfoten-Schild weg
export const goalCol = () => { const t = TOR[document.documentElement.dataset.tor]; return t ? (c, m) => c.set(m.c[1] < 0.1 ? t[0] : t[1]) : undefined; };

function numberTex(THREE, no, name, kind) {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), fill = { weiss: '#ffffff', schwarz: '#111216', gold: '#ffc93d', neon: '#c4ff1c', rot: '#a80a16' }[kind] || '#fff', line = kind === 'schwarz' || kind === 'rot' ? '#ffffff' : '#111216';
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round'; x.fillStyle = fill; x.strokeStyle = line;
  if (name) { let s = 46; do { x.font = `800 ${s}px GrzCond, system-ui`; s -= 2; } while (x.measureText(name.toUpperCase()).width > 226 && s > 16); x.lineWidth = 7; x.strokeText(name.toUpperCase(), 128, 34); x.fillText(name.toUpperCase(), 128, 34); }
  x.font = '900 178px GrzCond, system-ui'; x.lineWidth = 16; x.strokeText(String(no), 128, 156); x.fillText(String(no), 128, 156);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
/** Zieht dem Bären alles an. Gibt den Bären zurück. */
export function wear(THREE, g, look = {}) {
  const H = g.parts.head, T = g.parts.torso; if (!H || !T) return g;
  const mat = (color, r = 0.6, m = 0, more = {}) => new THREE.MeshStandardMaterial({ color, roughness: r, metalness: m, envMapIntensity: m ? 1 : 0.55, ...more });
  const put = (p, geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
  const dome = (r, open) => new THREE.SphereGeometry(r, 36, 20, 0, Math.PI * 2, 0, open), jm = TRIKOT[look.trikot];
  if (jm && jm[1]) for (const p of Object.values(g.parts)) for (const o of p.children) if (o.material && '#' + o.material.color.getHexString() === new THREE.Color(jm[0]).getHexString().padStart(7, '#')) { o.material.metalness = jm[1]; o.material.roughness = jm[1] > 0.5 ? 0.3 : 0.22; o.material.envMapIntensity = 1; }
  const top = new THREE.Group(); top.position.set(0, 0.46, 0); H.add(top); const h = look.helm;
  if (h === 'cap') {
    const a = mat('#eb511d', 0.75), b = mat('#17181d', 0.7); put(top, dome(0.64, 1.2), a, 0, 0.02, 0).scale.set(1.02, 1, 0.98);
    const brim = put(top, new THREE.CylinderGeometry(0.47, 0.47, 0.04, 36, 1, false, -Math.PI / 2, Math.PI), b, 0, 0.33, 0.45, -0.16, 0, 0); brim.scale.set(1, 1, 1.05); put(top, new THREE.SphereGeometry(0.05, 12, 8), b, 0, 0.66, 0);
    const em = put(top, new THREE.CylinderGeometry(0.12, 0.12, 0.03, 28), mat('#ffffff', 0.6), 0, 0.5, 0.42, 0.72, 0, 0); put(em, new THREE.CylinderGeometry(0.085, 0.085, 0.04, 28), b, 0, 0.004, 0);
  } else if (h === 'muetze') {
    const a = mat('#a5121c', 0.95), w = mat('#f4f2ec', 1); put(top, dome(0.66, 1.18), a, 0, 0.02, 0).scale.set(1, 1.12, 1); put(top, new THREE.TorusGeometry(0.595, 0.095, 12, 48), w, 0, 0.27, 0, Math.PI / 2);
    const s = new THREE.TorusGeometry(0.47, 0.028, 8, 48); put(top, s, w, 0, 0.53, 0, Math.PI / 2); put(top, new THREE.IcosahedronGeometry(0.15, 2), w, 0, 0.84, 0);
  } else if (h === 'goalie') {
    const a = mat('#1a1b20', 0.3, 0.2), o = mat('#eb511d', 0.35, 0.1), c = mat('#d9dde4', 0.25, 0.9); put(top, dome(0.685, 1.42), a); put(top, new THREE.TorusGeometry(0.675, 0.035, 10, 60), o, 0, 0.09, 0, Math.PI / 2);
    const stripe = put(top, new THREE.TorusGeometry(0.685, 0.05, 8, 40, 2.3), o, 0, 0, 0, 0, Math.PI / 2, 0.42); stripe.scale.z = 1.6;
    const bar = (y, r, z) => put(top, new THREE.TorusGeometry(r, 0.018, 8, 40, 2.5), c, 0, y, z, -Math.PI / 2, 0, Math.PI + 0.32); bar(-0.07, 0.72, 0.06); bar(-0.22, 0.73, 0.08); bar(-0.36, 0.68, 0.08);
    for (const x of [-0.34, -0.115, 0.115, 0.34]) { const z = Math.sqrt(Math.max(0, 0.72 * 0.72 - x * x)) + 0.075; put(top, new THREE.CylinderGeometry(0.014, 0.014, 0.46, 8), c, x, -0.14, z); }
  } else if (h === 'wikinger') {
    const m = mat('#aeb6c2', 0.32, 0.9), b = mat('#8a5a24', 0.5, 0.5), w = mat('#f1e6cf', 0.45); put(top, dome(0.665, 1.25), m, 0, 0.02, 0); put(top, new THREE.TorusGeometry(0.64, 0.05, 10, 60), b, 0, 0.22, 0, Math.PI / 2); put(top, new THREE.TorusGeometry(0.66, 0.035, 8, 40, Math.PI * 0.72), b, 0, 0.02, 0, 0, Math.PI / 2, Math.PI * 0.14);
    for (const q of [-1, 1]) { const P = []; for (let i = 0; i <= 7; i++) { const k = i / 7; P.push(new THREE.Vector3(q * (0.52 + Math.sin(k * 1.5) * 0.42), 0.34 + k * k * 0.62, 0.02)); } const curve = new THREE.CatmullRomCurve3(P), geo = new THREE.TubeGeometry(curve, 20, 0.13, 14), pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3(); for (let i = 0; i < pos.count; i++) { const k = Math.floor(i / 15) / 20; curve.getPointAt(Math.min(1, k), c); v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(1 - k * 0.96).add(c); pos.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); put(top, geo, w); put(top, new THREE.TorusGeometry(0.135, 0.03, 8, 24), b, q * 0.54, 0.36, 0.02, 0, 1.25 * q, 0); }
  } else if (h === 'zylinder') {
    const a = mat('#15161a', 0.35), b = mat('#eb511d', 0.5); put(top, new THREE.CylinderGeometry(0.6, 0.6, 0.045, 48), a, 0, 0.43, 0); put(top, new THREE.CylinderGeometry(0.46, 0.4, 0.62, 48), a, 0, 0.76, 0); put(top, new THREE.CylinderGeometry(0.418, 0.408, 0.12, 48), b, 0, 0.52, 0);
  } else if (h === 'krone') {
    const a = mat('#f2b52e', 0.18, 1, { side: THREE.DoubleSide }), r = mat('#d4232f', 0.15, 0.2, { emissive: '#5a0008' }); put(top, new THREE.CylinderGeometry(0.55, 0.49, 0.22, 40, 1, true), a, 0, 0.5, 0); put(top, new THREE.TorusGeometry(0.49, 0.04, 10, 48), a, 0, 0.4, 0, Math.PI / 2);
    for (let i = 0; i < 9; i++) { const k = (i / 9) * 6.283, s = Math.sin(k), c = Math.cos(k); put(top, new THREE.ConeGeometry(0.115, 0.26, 4), a, s * 0.54, 0.72, c * 0.54, 0, k + Math.PI / 4, 0); put(top, new THREE.SphereGeometry(0.042, 12, 8), a, s * 0.54, 0.87, c * 0.54); put(top, new THREE.SphereGeometry(0.05, 12, 8), r, s * 0.53, 0.51, c * 0.53); }
  }
  else if (h === 'bau') {
    const a = mat('#f4bd16', 0.4); put(top, dome(0.67, 1.3), a, 0, 0.02, 0); const r = put(top, new THREE.CylinderGeometry(0.72, 0.74, 0.045, 48), a, 0, 0.19, 0.05); r.scale.z = 1.12; for (const x of [-0.17, 0, 0.17]) { const o = put(top, new THREE.TorusGeometry(0.665, 0.035, 8, 40, 2.3), a, x, 0.02, 0, 0, Math.PI / 2, 0.42); o.scale.set(1 - Math.abs(x) * 0.3, 1 - Math.abs(x) * 0.3, 1.5); }
    put(top, new THREE.CylinderGeometry(0.1, 0.1, 0.03, 24), mat('#eb511d', 0.5), 0, 0.47, 0.5, 0.86, 0, 0);
  } else if (h === 'party') {
    const c = document.createElement('canvas'); c.width = 256; c.height = 128; const x = c.getContext('2d'); ['#ff3f7f', '#ffcc4d', '#3dd6ff', '#7dff5a'].forEach((k, i) => { x.fillStyle = k; for (let j = -1; j < 3; j++) { const p = i * 32 + j * 128; x.beginPath(); x.moveTo(p, 0); x.lineTo(p + 32, 0); x.lineTo(p + 96, 128); x.lineTo(p + 64, 128); x.fill(); } }); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = THREE.RepeatWrapping; t.repeat.x = 2;
    put(top, new THREE.ConeGeometry(0.36, 0.86, 40, 1, true), mat('#ffffff', 0.55, 0, { map: t }), 0, 0.86, 0); put(top, new THREE.IcosahedronGeometry(0.12, 2), mat('#ffffff', 1), 0, 1.31, 0); put(top, new THREE.TorusGeometry(0.36, 0.035, 8, 40), mat('#ffcc4d', 0.5), 0, 0.44, 0, Math.PI / 2);
  } else if (h === 'santa') {
    const a = mat('#b3121d', 0.92), w = mat('#f6f4ee', 1), pts = [[0, 0.3, 0], [0, 0.62, -0.02], [0.1, 0.9, -0.04], [0.34, 1.08, -0.02], [0.62, 0.98, 0.04], [0.76, 0.74, 0.08]].map((p) => new THREE.Vector3(...p)), curve = new THREE.CatmullRomCurve3(pts), geo = new THREE.TubeGeometry(curve, 30, 0.58, 26), pos = geo.attributes.position, c = new THREE.Vector3(), v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { const k = Math.floor(i / 27) / 30; curve.getPointAt(Math.min(1, k), c); v.fromBufferAttribute(pos, i).sub(c).multiplyScalar(1 - k ** 0.8 * 0.88).add(c); pos.setXYZ(i, v.x, v.y, v.z); } geo.computeVertexNormals(); put(top, geo, a); put(top, new THREE.TorusGeometry(0.585, 0.115, 12, 48), w, 0, 0.29, 0, Math.PI / 2); put(top, new THREE.IcosahedronGeometry(0.15, 2), w, 0.78, 0.66, 0.09);
  } else if (h === 'cowboy') {
    const a = mat('#7a4a22', 0.85, 0, { side: THREE.DoubleSide }), g2 = new THREE.RingGeometry(0.3, 1.02, 64, 8), p = g2.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setXYZ(i, x, Math.abs(x) ** 2.4 * 0.42, -y * 0.86); } g2.computeVertexNormals(); put(top, g2, a, 0, 0.36, 0); const cr = put(top, new THREE.CylinderGeometry(0.4, 0.52, 0.5, 40), a, 0, 0.6, 0), cp = cr.geometry.attributes.position; for (let i = 0; i < cp.count; i++) if (cp.getY(i) > 0) cp.setY(i, 0.25 - 0.13 * Math.exp(-((cp.getX(i) / 0.14) ** 2))); cr.geometry.computeVertexNormals(); put(top, new THREE.CylinderGeometry(0.512, 0.53, 0.1, 40), mat('#2a1608', 0.6), 0, 0.42, 0); put(top, new THREE.CylinderGeometry(0.07, 0.07, 0.03, 5), mat('#f2c12e', 0.25, 0.9), 0, 0.43, 0.53, Math.PI / 2, 0, 0);
  }
  const b = look.brille;
  if (b === 'sonne') {
    const f = mat('#121317', 0.25), l = mat('#1a1206', 0.06, 0.4, { envMapIntensity: 1.6 });
    for (const q of [-1, 1]) { const s = new THREE.SphereGeometry(0.17, 24, 16); const o = put(H, s, l, q * 0.215, 0.565, 0.555, 0, q * 0.32, 0); o.scale.set(1.05, 0.86, 0.32); put(H, new THREE.TorusGeometry(0.172, 0.022, 10, 36), f, q * 0.22, 0.565, 0.575, 0, q * 0.32, 0).scale.set(1.05, 0.88, 1); put(H, new THREE.BoxGeometry(0.03, 0.045, 0.52), f, q * 0.52, 0.6, 0.3, 0, q * -0.42, 0); }
    put(H, new THREE.BoxGeometry(0.14, 0.035, 0.03), f, 0, 0.615, 0.635);
  } else if (b === 'ski') {
    const geo = new THREE.CylinderGeometry(0.665, 0.645, 0.27, 48, 1, true, -1.02, 2.04), l = mat('#ff8a1e', 0.05, 0.55, { side: THREE.DoubleSide, envMapIntensity: 1.8, emissive: '#5a1c00' }), f = mat('#f2f2ee', 0.5); put(H, geo, l, 0, 0.58, 0.005);
    for (const y of [0.445, 0.715]) put(H, new THREE.TorusGeometry(0.66, 0.026, 8, 48, 2.08), f, 0, y, 0.005, -Math.PI / 2, 0, -Math.PI / 2 - 1.04); put(H, new THREE.TorusGeometry(0.632, 0.05, 8, 60, 4.3), mat('#17181d', 0.8), 0, 0.58, 0, -Math.PI / 2, 0, Math.PI / 2 - 2.15);
  } else if (b === 'pixel') {
    const k = mat('#08090b', 0.35), w = mat('#ffffff', 0.4), u = 0.058, bx = new THREE.BoxGeometry(u, u, 0.05), M = ['###############', '.##oo##.##oo##.', '.#oo###.#oo###.', '..####...####..'];
    M.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') { const x = (i - 7) * u; put(H, bx, c === 'o' ? w : k, x, 0.665 - j * u, 0.69 - x * x * 0.55); } }));
  } else if (b === 'laser') {
    put(H, new THREE.CylinderGeometry(0.67, 0.67, 0.2, 48, 1, true, -1.15, 2.3), mat('#16171c', 0.2, 0.7, { side: THREE.DoubleSide }), 0, 0.58, 0.005); put(H, new THREE.CylinderGeometry(0.682, 0.682, 0.06, 48, 1, true, -1, 2), new THREE.MeshBasicMaterial({ color: '#ff2a2a', side: THREE.DoubleSide }), 0, 0.58, 0.005);
  }
  else if (b === 'herz' || b === 'stern') {
    const s = new THREE.Shape(); if (b === 'herz') { s.moveTo(0, -0.17); s.bezierCurveTo(-0.27, 0.02, -0.19, 0.2, -0.075, 0.17); s.bezierCurveTo(-0.03, 0.16, 0, 0.12, 0, 0.09); s.bezierCurveTo(0, 0.12, 0.03, 0.16, 0.075, 0.17); s.bezierCurveTo(0.19, 0.2, 0.27, 0.02, 0, -0.17); } else for (let i = 0; i < 10; i++) { const r = i % 2 ? 0.095 : 0.2, k = Math.PI / 2 + i * Math.PI / 5; s[i ? 'lineTo' : 'moveTo'](Math.cos(k) * r, Math.sin(k) * r); }
    const geo = new THREE.ExtrudeGeometry(s, { depth: 0.03, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 16 }), m = b === 'herz' ? mat('#ff2f86', 0.12, 0.25, { envMapIntensity: 1.5 }) : mat('#ffc61e', 0.15, 0.5, { envMapIntensity: 1.5 }), f = mat('#ffffff', 0.4);
    for (const q of [-1, 1]) { put(H, geo, m, q * 0.215, 0.565, 0.6, 0, q * 0.3, 0); put(H, new THREE.BoxGeometry(0.03, 0.04, 0.5), f, q * 0.52, 0.6, 0.32, 0, q * -0.42, 0); } put(H, new THREE.BoxGeometry(0.12, 0.03, 0.03), f, 0, 0.6, 0.655);
  }
  if (look.nummer && look.no) for (const back of [0, 1]) {
    const geo = new THREE.CylinderGeometry(0.675, 0.69, 0.84, 24, 1, true, -0.62, 1.24), o = put(T, geo, new THREE.MeshStandardMaterial({ map: numberTex(THREE, look.no, back ? look.vor : '', look.nummer), transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.47, 0, 0, back ? Math.PI : 0, 0); o.castShadow = false;
  }
  if (look.umhang) {
    const [c1, c2, m] = { rot: ['#8f0c18', '#f2b52e', 0], nacht: ['#151a3c', '#8fa2ff', 0.2], eis: ['#a9ecff', '#ffffff', 0.25], gold: ['#eda921', '#fff0b8', 0.75], lava: ['#7d1503', '#ffd23d', 0.1], lila: ['#4a1f9e', '#ffcc4d', 0.1] }[look.umhang] || ['#c4182a', '#f2b52e', 0];
    const W = 14, L = 12, geo = new THREE.PlaneGeometry(1, 1, W, L), pos = geo.attributes.position, cape = put(T, geo, mat(c1, m ? 0.4 : 0.75, m, { side: THREE.DoubleSide })); cape.frustumCulled = false;
    const wave = (t) => { for (let j = 0; j <= L; j++) for (let i = 0; i <= W; i++) { const v = j / L, u = (i / W) * 2 - 1, w = 0.6 + v * 0.78 + Math.sin(t * 1.7 + v * 2) * 0.05 * v, y = 0.98 - v * 1.72; pos.setXYZ(j * (W + 1) + i, u * w, y, -0.46 - 0.2 * Math.sqrt(1 - u * u * 0.8) - v * 0.34 + Math.sin(u * 7 + t * 2.6 + v * 3) * 0.06 * v); } pos.needsUpdate = true; geo.computeVertexNormals(); };
    let last = 0; wave(0); cape.onBeforeRender = () => { const n = performance.now(); if (n - last > 30) { last = n; wave(n / 1000); } };
    put(T, new THREE.TorusGeometry(0.5, 0.085, 10, 40), mat(c1, 0.7, m), 0, 0.98, 0, Math.PI / 2 - 0.1).scale.set(1.15, 1, 1); put(T, new THREE.SphereGeometry(0.085, 16, 12), mat(c2, 0.2, 0.8), 0, 0.93, 0.56);
  }
  return g;
}
/** Ein fertig angezogener Bär. base = Trikotfarbe, wenn keins gekauft ist */
export async function bear(THREE, model, look = myLook(), base) { return wear(THREE, await model(THREE, 'goalie', jerseyCol(look, base)), look); }
