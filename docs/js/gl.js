// Gemeinsame 3D-Grundlage (three.js, erst bei Bedarf geladen) und Grafikqualität.
// Qualität: «auto» wählt nach Gerät, «hoch» = alles, «sparen» = Energiesparmodus ohne 3D und mit weniger Effekten.
let T = null, loading = null;
const KEY = 'grz.quality';
export const qualitySetting = () => { try { return localStorage.getItem(KEY) || 'auto'; } catch { return 'auto'; } };
export function setQuality(v) { try { localStorage.setItem(KEY, v); } catch { /* */ } applyQuality(); }
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function lowPower() {
  const q = qualitySetting();
  if (q === 'sparen' || reduced()) return true;
  if (q === 'hoch') return false;
  const mem = navigator.deviceMemory || 4, cpu = navigator.hardwareConcurrency || 4;
  return mem <= 1 || (cpu <= 2 && mem <= 2);
}
export function applyQuality() { document.documentElement.classList.toggle('lowfx', lowPower()); }
applyQuality();

export async function three() {
  if (T) return T;
  loading = loading || import('../vendor/three/three.module.min.js').then((m) => { T = m; return m; });
  return loading;
}
let glOk = null;
export function canGL() {
  if (glOk !== null) return glOk;
  try { const c = document.createElement('canvas'); const g = c.getContext('webgl2'); glOk = !!g; const l = g && g.getExtension('WEBGL_lose_context'); if (l) l.loseContext(); } catch { glOk = false; }
  return glOk;
}

/** Bühne: Renderer + Szene + Kamera mit Studio-Spiegelung; räumt alles wieder auf (wichtig auf dem iPhone). */
export async function stage3d(host, { fov = 32, shadows = true, alpha = true, bg = null, max = 2 } = {}) {
  const THREE = await three();
  const renderer = new THREE.WebGLRenderer({ antialias: devicePixelRatio < 2, alpha, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = shadows; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  let ratio = Math.min(devicePixelRatio || 1, max);
  const scene = new THREE.Scene(); if (bg) scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 120);
  scene.environment = studio(THREE, renderer);
  const cv = renderer.domElement; cv.className = 'gl-canvas'; host.append(cv);
  const size = () => { const w = host.clientWidth || innerWidth, hh = host.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); if (api.onresize) api.onresize(w, hh); };
  const floor = Math.min(ratio, 1.3); let raf = 0, last = 0, alive = true, sum = 0, n = 0, before = 0, back = ratio, fixed = false;
  const api = {
    THREE, renderer, scene, camera, canvas: cv, onresize: null,
    run(step) {
      const loop = (t) => {
        if (!alive) return;
        const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
        if (!document.hidden) {
          step(dt, t / 1000); if (!alive) return; renderer.render(scene, camera);
          // Wirklich zu langsam (unter 25 Bilder pro Sekunde)? Dann eine Stufe weniger Auflösung, aber nie unscharf.
          // Im Stromsparmodus zeigt das iPhone fest 30 Bilder: das ist kein Grund zum Senken. Hilft eine Stufe nicht, geht es zurück.
          if (dt > 0) { sum += dt; if (++n >= 45) { const avg = sum / n; sum = n = 0; if (before) { if (avg > before * 0.88) { ratio = back; fixed = true; size(); } before = 0; } else if (!fixed && avg > 0.04 && ratio > floor) { before = avg; back = ratio; ratio = Math.max(floor, ratio * 0.8); size(); } } }
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    },
    size,
    /** Shader und Texturen vor dem ersten Bild laden, damit mitten im Spiel nichts hängen bleibt */
    async warm() { const hid = []; scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); try { await renderer.compileAsync(scene, camera); if (alive) renderer.render(scene, camera); } catch { /* dann eben beim ersten Bild */ } for (const o of hid) o.visible = false; },
    dispose() {
      if (!alive) return; alive = false; cancelAnimationFrame(raf); removeEventListener('resize', size);
      scene.traverse((o) => { if (o.geometry) o.geometry.dispose(); for (const m of [].concat(o.material || [])) { for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); } });
      if (scene.environment) scene.environment.dispose();
      renderer.dispose(); renderer.forceContextLoss(); cv.remove();
    },
  };
  addEventListener('resize', size); size();
  return api;
}

// Kleines Fotostudio als Spiegelumgebung: Softboxen in Weiss und Orange
function studio(THREE, renderer) {
  const s = new THREE.Scene(); s.background = new THREE.Color(0x0b0a0c);
  const box = (x, y, z, w, hh, c, k) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
  box(-5, 4, 5, 3, 6, 0xffffff, 9); box(6, 1, 3, 1.2, 8, 0xffe2c4, 7); box(0, 7, 0, 8, 3, 0xffffff, 5); box(-7, -1, -2, 2, 6, 0xff6b00, 5); box(4, -5, 4, 6, 1.5, 0xff8a3d, 2.2); box(1.5, 2, 8, 0.5, 6, 0xffffff, 6);
  const p = new THREE.PMREMGenerator(renderer), t = p.fromScene(s, 0.03).texture; p.dispose();
  s.traverse((o) => { if (o.geometry) { o.geometry.dispose(); o.material.dispose(); } });
  return t;
}
export const canvasTex = (THREE, c, repeat) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); } return t; };
