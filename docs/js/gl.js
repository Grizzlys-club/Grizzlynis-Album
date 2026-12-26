// Gemeinsame 3D-Grundlage (three.js, erst bei Bedarf geladen) und Grafikqualität.
// Qualität: «auto» wählt nach Gerät, «hoch» = alles, «sparen» = Energiesparmodus ohne 3D und mit weniger Effekten.
let T = null, loading = null, learned = 9;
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
  // Grosse Bildschirme (iPad) haben sehr viele Punkte: höchstens 2,3 Millionen zeichnen. Was sich in einem Spiel als flüssig gezeigt hat, gilt auch im nächsten.
  const area = (host.clientWidth || innerWidth) * (host.clientHeight || innerHeight), most = Math.max(1, Math.min(devicePixelRatio || 1, max, Math.sqrt(2.3e6 / area)));
  let ratio = Math.min(most, learned); renderer.shadowMap.autoUpdate = false;
  const scene = new THREE.Scene(); if (bg) scene.background = new THREE.Color(bg);
  const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 120);
  scene.environment = studio(THREE, renderer);
  const cv = renderer.domElement; cv.className = 'gl-canvas'; host.append(cv);
  let sw = 0, sh = 0;
  const size = () => { const w = sw = host.clientWidth || innerWidth, hh = sh = host.clientHeight || innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); if (api.onresize) api.onresize(w, hh); };
  let raf = 0, last = 0, alive = true;
  // Flüssig geht vor scharf, und scharf, wann immer es geht: ruckelt es, sinkt die Auflösung stufenweise. Läuft es wieder rund, steigt sie zurück.
  // Hilft eine Stufe nicht (z. B. zeigt das iPhone im Stromsparmodus fest 30 Bilder), bleibt es scharf.
  const floor = Math.min(most, 0.85); let top = Math.min(most, learned); let sum = 0, n = 0, before = 0, back = 0, cap = 0, best = 1, good = 0, rose = false, fc = 0, oops = false;
  const need = 8, set = (r) => { ratio = r; size(); };
  function tune(dt) {
    sum += dt; if (++n < 40) return; const avg = sum / n; sum = n = 0;
    if (before) { if (avg > before * 0.9) { cap = avg; set(back); } else learned = ratio; before = 0; return; }
    best = Math.min(best, avg); const limit = cap ? cap * 1.25 : 0.0235;
    if (avg > limit && ratio > floor) { const low = Math.max(floor, ratio * 0.8); if (rose) top = learned = low; rose = false; good = 0; before = avg; back = ratio; set(low); return; }
    good = avg <= Math.max(best * 1.15, limit * 0.85) ? good + 1 : 0;
    if (ratio < top && good >= need) { good = 0; rose = true; set(Math.min(top, ratio / 0.8)); learned = ratio; } else if (rose && good >= 3) rose = false;
  }
  const api = {
    THREE, renderer, scene, camera, canvas: cv, onresize: null,
    run(step) {
      const loop = (t) => {
        if (!alive) return;
        const dt = Math.min(0.05, (t - (last || t)) / 1000); last = t;
        if (host.clientWidth && (host.clientWidth !== sw || host.clientHeight !== sh)) size();   // nach dem Drehen kennt das Handy die neue Grösse erst später: sonst wäre das Bild verzerrt
        if (!document.hidden) {
          try { step(dt, t / 1000); } catch (e) { if (!oops) console.error(e); oops = true; }   // ein einzelner Fehler darf das Spiel nie einfrieren
          if (!alive) return; renderer.shadowMap.needsUpdate = !(fc++ & 1); renderer.render(scene, camera);   // Schatten nur bei jedem zweiten Bild: spart viel und fällt nicht auf
          if (dt > 0) tune(dt);
        }
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    },
    size,
    /** Finger oder Maus in Bühnenkoordinaten (-1 … 1), unabhängig von Zoom und Rändern */
    ndc(x, y) { const b = cv.getBoundingClientRect(); return [((x - b.left) / b.width) * 2 - 1, 1 - ((y - b.top) / b.height) * 2]; },
    /** Punkt unter dem Finger auf der Ebene z */
    ray(x, y, z) { const [a, b] = api.ndc(x, y), v = new THREE.Vector3(a, b, 0.5).unproject(camera).sub(camera.position), k = (z - camera.position.z) / (v.z || -1e-6); return new THREE.Vector3(camera.position.x + v.x * k, camera.position.y + v.y * k, z); },
    /** Punkt der Szene auf dem Bildschirm */
    px(v) { const b = cv.getBoundingClientRect(), p = v.clone().project(camera); return [b.left + (p.x * 0.5 + 0.5) * b.width, b.top + (0.5 - p.y * 0.5) * b.height]; },
    /** Kamera für jedes Format: breite Handys bekommen eine längere Brennweite (sonst sind die Ränder gezogen), schmale Bilder mehr Abstand, damit «need» links und rechts Platz hat */
    lens(pos, look, fov, need, focus = look) {
      const a = camera.aspect, V = (q) => new THREE.Vector3(...q), P = V(pos), dir = V(look).sub(P), F = V(focus), dist = F.clone().sub(P).dot(dir) / dir.length(), tv = Math.tan(fov * Math.PI / 360), t = Math.min(tv, 0.62 / a), k = (tv / t) * Math.max(1, need / (dist * tv * a));
      camera.fov = Math.atan(t) * 360 / Math.PI; camera.position.copy(F).add(P.sub(F).multiplyScalar(k)); camera.lookAt(camera.position.clone().add(dir)); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    },
    /** Shader und Texturen vor dem ersten Bild laden, damit mitten im Spiel nichts hängen bleibt */
    async warm() { const hid = []; scene.traverse((o) => { if (!o.visible) { hid.push(o); o.visible = true; } }); try { await renderer.compileAsync(scene, camera); renderer.shadowMap.needsUpdate = true; if (alive) renderer.render(scene, camera); } catch { /* dann eben beim ersten Bild */ } for (const o of hid) o.visible = false; },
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
