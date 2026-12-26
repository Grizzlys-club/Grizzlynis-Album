// Boss-Bär: 45 Sekunden Kampf in der Halle. Schwachpunkte treffen, Würfe abwehren, Superschuss laden, zum Schluss die Wut-Phase.
import { h, sfx, buzz, sleep } from './ui.js?v=1798286819';
import { model, pose, begin, rnd } from './games3d.js?v=1798286819';

export const BOSS_COL = [['#bfe9ff', '#5fd0ff'], ['#ff3a10', '#ffb347'], ['#6b2bd1', '#c79bff'], ['#e0a21b', '#fff0a8'], ['#19d38a', '#ff4fd0'], ['#2457ff', '#ffe14d'], ['#6fae1c', '#d6ff5a'], ['#8f0d16', '#ffcc4d']];
const DUR = 45, MAX = 4000, nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '’');

/** Rüstung: Schulterplatten mit Zacken, Krallen, Zähne, Hörner oder Krone – je nach Boss */
export function dress(THREE, g, look, col, glow) {
  const plate = new THREE.MeshStandardMaterial({ color: new THREE.Color(col).lerp(new THREE.Color('#0b0b0f'), look === 0 ? 0.1 : 0.45), metalness: 0.75, roughness: 0.32 }), sharp = new THREE.MeshStandardMaterial({ color: look === 0 ? '#e6f8ff' : look === 3 || look === 7 ? '#ffc84a' : '#ece6d8', metalness: look === 3 || look === 7 ? 1 : 0.15, roughness: 0.25, emissive: glow, emissiveIntensity: look === 0 || look === 2 || look === 4 ? 0.35 : 0.06 });
  const cone = (r, l, sides = 6) => { const c = new THREE.ConeGeometry(r, l, sides); c.translate(0, l / 2, 0); return c; }, spike = cone(0.085, 0.42), claw = cone(0.038, 0.2, 7), fang = cone(0.04, 0.17, 8), put = (p, geo, m, x, y, z, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); o.castShadow = true; p.add(o); return o; };
  const cap = new THREE.SphereGeometry(0.36, 22, 12, 0, 6.3, 0, 1.45);
  for (const q of [-1, 1]) {
    const arm = q < 0 ? g.parts.armL : g.parts.armR; put(arm, cap, plate, q * 0.12, -0.04, 0, 0, 0, q * -0.55);
    for (let i = 0; i < 3; i++) put(arm, spike, sharp, q * (0.1 + i * 0.13), 0.24 - i * 0.1, 0, 0, 0, q * (-0.35 - i * 0.42)).scale.setScalar(1 - i * 0.16);
    for (let i = 0; i < 4; i++) put(arm, claw, sharp, q * 0.69 + (i - 1.5) * 0.105, -0.5, 0.52, 1.9, 0, 0);
    put(g.parts.head, fang, sharp, q * 0.13, 0.24, 0.62, Math.PI + 0.1, 0, 0);
    if ([1, 5, 7, 2].includes(look)) { const a = put(g.parts.head, cone(0.11, 0.5, 9), sharp, q * 0.36, 0.86, 0.02, -0.15, 0, q * -0.75); a.scale.set(1, 1.1, 1); }
  }
  put(g.parts.torso, new THREE.TorusGeometry(0.665, 0.075, 10, 40), plate, 0, 0.12, 0, Math.PI / 2);
  for (let i = 0; i < 9; i++) { const a = -1.35 + i * 0.3375; put(g.parts.torso, spike, sharp, Math.sin(a) * 0.68, 0.12, Math.cos(a) * 0.68, Math.PI / 2, 0, -a).scale.setScalar(0.4); }
  if (look === 0) for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; put(g.parts.head, spike, sharp, Math.sin(a) * 0.34, 0.95, Math.cos(a) * 0.26 - 0.05, Math.cos(a) * 0.3, 0, -Math.sin(a) * 0.35).scale.setScalar(0.75 + (i % 2) * 0.35); }
  if (look === 7 || look === 3) { const gm = new THREE.MeshStandardMaterial({ color: 0xf2b52e, metalness: 1, roughness: 0.2, side: THREE.DoubleSide }), cr = new THREE.Group(); cr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.44, 0.24, 28, 1, true), gm)); const zack = new THREE.ConeGeometry(0.1, 0.3, 4); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283; put(cr, zack, gm, Math.cos(a) * 0.48, 0.24, Math.sin(a) * 0.48); } cr.position.set(0, 0.96, 0); g.parts.head.add(cr); }
  const em = new THREE.MeshBasicMaterial({ color: glow }), bm = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.4 });
  for (const q of [-1, 1]) { put(g.parts.head, new THREE.SphereGeometry(0.078, 16, 12), em, q * 0.215, 0.44, 0.56); put(g.parts.head, new THREE.CapsuleGeometry(0.05, 0.3, 4, 10), bm, q * 0.23, 0.61, 0.57, 0, 0, q * -1.12); }
  return em;
}

/** Gibt den Schaden zurück (null = abgebrochen, bevor es zählte) */
export async function boss3d(boss) {
  const G = await begin(boss.name, [h('div.display', {}, boss.name), h('p', {}, '45 Sekunden. Tippe, wohin du schiesst.'), h('ul.boss-how', {}, h('li', {}, h('b', {}, 'Leuchtender Punkt'), ' = viel Schaden'), h('li', {}, h('b', {}, 'Er wirft?'), ' Tippe den Ball weg'), h('li', {}, h('b', {}, 'Superschuss'), ' laden und abfeuern'))]);
  const { f, st } = G, { THREE, scene, camera } = st, look = boss.look % 8, [col, glow] = BOSS_COL[look], cc = new THREE.Color(col);
  const [g, goal, b0, stick] = await Promise.all([model(THREE, 'goalie', (c, m) => { if (m.c[0] > 0.6 && m.c[1] < 0.3) c.set(col); else if (m.c[0] > 0.1 && m.c[0] < 0.2) c.lerp(cc, look === 0 ? 0.9 : 0.28); }), model(THREE, 'tor'), model(THREE, 'ball'), model(THREE, 'stock')]);
  // Arena in den Farben des Bosses
  const dark = cc.clone().multiplyScalar(look === 0 ? 0.03 : 0.06); scene.background = dark; scene.fog.color.copy(dark); scene.fog.near = 12; scene.fog.far = 26; st.renderer.toneMappingExposure = 0.8; scene.environmentIntensity = 0.28; scene.traverse((o) => { if (o.isSpotLight) { o.intensity *= 0.62; o.angle = 0.42; o.position.set(-2, 10, 7); } else if (o.isHemisphereLight) { o.intensity = 0.32; o.color.lerp(cc, 0.5); } });
  goal.scale.set(1.55, 1.5, 1.3); goal.position.z = -0.9; scene.add(goal); const S0 = 1.24, aim = [1, 3, 7].includes(look) ? '#2fe0ff' : '#ff5200'; g.scale.setScalar(S0); scene.add(g); const eyes = dress(THREE, g, look, col, glow), skin = new Set(); g.traverse((o) => { if (o.isMesh && o.material.isMeshStandardMaterial) skin.add(o.material); }); const base = [...skin].map((m) => [m, m.emissive.clone(), m.emissiveIntensity]);
  const aura = new THREE.PointLight(glow, 24, 9, 1.6); aura.position.set(0, 1.6, 2.2); const rim = new THREE.PointLight(col, 40, 10, 1.6); rim.position.set(0, 2.9, -1.5); scene.add(aura, rim); stick.scale.setScalar(0.42); scene.add(stick);
  const flat = (geo, c, o = 1) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthTest: false, depthWrite: false })); m.renderOrder = 6; return m; };
  const ring = new THREE.Group(), rA = flat(new THREE.RingGeometry(0.24, 0.34, 40), aim), rB = flat(new THREE.CircleGeometry(0.12, 28), '#ffffff'), rC = flat(new THREE.RingGeometry(0.4, 0.45, 40), aim); ring.add(rA, rB, rC); scene.add(ring); const wave = flat(new THREE.RingGeometry(0.8, 1, 48), glow, 0); scene.add(wave); let wv = 0;
  const mk = (n, s) => Array.from({ length: n }, () => { const m = b0.clone(); m.scale.setScalar(s); m.visible = false; scene.add(m); return { m, on: false, a: new THREE.Vector3(), to: new THREE.Vector3(), t: 0 }; }), shots = mk(7, 0.17), throws = mk(3, 0.21), fire = new THREE.Mesh(new THREE.SphereGeometry(0.34, 20, 16), new THREE.MeshBasicMaterial({ color: glow, transparent: true, opacity: 0.85 })); fire.visible = false; scene.add(fire);
  let cy = 2; const fit = () => { const n = camera.aspect < 0.9; st.lens([0, 2, 8.6], [0, 1.5, 0], 44, 2.6); cy = camera.position.y; scene.fog.near = camera.position.z + 4; scene.fog.far = camera.position.z + 18; stick.position.set(n ? 0.7 : 0.95, 0.24, camera.position.z * 0.38); }; st.onresize = fit; st.size(); const CZ = () => camera.position.z;
  let on = false, time = 0, real = 0, dmg = 0, combo = 0, best = 0, cool = 0, stun = 0, bx = 0, bv = 1.3, dive = 0, dT = 0, hurt = 0, flash = 0, shake = 0, swing = 0, slow = 0, power = 0, rage = false, spot = null, spotT = 0, tele = 0, queue = 0, qT = 0, nextA = 6, sup = null, over; const fin = new Promise((ok) => { over = ok; }), V = new THREE.Vector3(), P = new THREE.Vector3();
  // Anzeige: bis zur nächsten Belohnung, Superschuss-Knopf
  const next = (boss.stages || []).find((s) => !s.reached), top0 = next ? ((boss.stages.find((s) => s.s === next.s - 1) || { pct: 100 }).pct * boss.max) / 100 : boss.max, goalHp = next ? Math.max(1, boss.hp - Math.floor((boss.max * next.pct) / 100)) : 0, HP = h('div.boss-hp', {}, h('i'), h('span')), sb = h('button.boss-super', { 'aria-label': 'Superschuss', onpointerdown: (e) => { e.stopPropagation(); superShot(); } }, h('i'), h('b', {}, 'SUPER'), h('small', {}, 'SCHUSS')); f.ov.classList.add('bossfight'); f.ov.append(HP, sb);
  let shown = -1, sp = -1; const show = () => { if (shown === dmg) return; shown = dmg; f.score.textContent = nf(dmg); const l = Math.max(0, boss.hp - dmg); HP.firstChild.style.transform = `scaleX(${next ? Math.max(0, Math.min(1, (l - (boss.max * next.pct) / 100) / Math.max(1, top0 - (boss.max * next.pct) / 100))) : l / boss.max})`; HP.lastChild.textContent = next && dmg < goalHp ? `Noch ${nf(goalHp - dmg)} bis: ${next.txt}` : `${nf(l)} von ${nf(boss.max)} Leben`; }, load = () => { const v = Math.round(power); if (v === sp) return; sp = v; sb.firstChild.style.transform = `scaleY(${v / 100})`; sb.classList.toggle('full', v >= 100); }; show(); load();
  const newSpot = () => { spotT = (rage ? 1.0 : 1.55) - Math.min(0.3, time * 0.008); const k = Math.random(); spot = k < 0.6 ? { on: 'body', x: rnd(-0.5, 0.5), y: rnd(0.9, 2.6) } : { on: 'goal', x: rnd(-1.95, 1.95), y: rnd(0.4, 2.2) }; };
  const nums = Array.from({ length: 10 }, () => { const e = h('b.boss-n'); f.ov.append(e); return e; }); let ni = 0;
  const pop = (n, x, y, crit) => { const e = nums[ni++ % nums.length]; e.textContent = String(n); e.className = 'boss-n' + (crit ? '.crit'.replace('.', ' ') : ''); e.getAnimations().forEach((a) => a.cancel()); const T0 = `translate(${x}px, ${y}px) translate(-50%, `; e.animate([{ transform: T0 + '-50%) scale(.6)', opacity: 1 }, { transform: T0 + '-110%) scale(1.15)', opacity: 1, offset: 0.25 }, { transform: T0 + '-260%) scale(1)', opacity: 0 }], { duration: 800, easing: 'ease-out' }); };
  const scr = (v) => st.px(v);
  const add = (n, x, y, crit, pw) => { combo++; best = Math.max(best, combo); const d = Math.round(n * (1 + Math.min(12, combo) * 0.05) * (rage ? 1.4 : 1)); dmg = Math.min(MAX, boss.hp, dmg + d); if (pw) power = Math.min(100, power + pw); pop(d, x, y, crit); show(); load(); f.sub.textContent = combo > 1 ? `Serie ×${combo}` : 'Schaden'; };
  const waveAt = (v) => { wave.position.copy(v); wv = 1; };
  function superShot() { if (!on || power < 100 || stun > 0 || sup) return; power = 0; load(); slow = 0.75; swing = 1; const z = g.position.z + 0.7; sup = { t: 0, a: new THREE.Vector3(stick.position.x - 0.6, 0.5, stick.position.z - 0.4), to: new THREE.Vector3(g.position.x, 1.5, z) }; fire.visible = true; f.word('SUPERSCHUSS', 1); sfx('rakete', 0.9); buzz([30, 20, 60]); }
  f.host.addEventListener('pointerdown', (e) => {
    if (!on || stun > 0) return;
    for (const a of throws) if (a.on) { const [px, py] = scr(a.m.position); if (Math.hypot(px - e.clientX, py - e.clientY) < Math.max(62, innerHeight * 0.15)) { a.on = a.m.visible = false; swing = 1; st.pop(a.m.position, 14, glow); f.word('ABGEWEHRT', 1); sfx('paste'); buzz(30); add(60, e.clientX, e.clientY, true, 20); return; } }
    if (cool > 0) return; const s = shots.find((x) => !x.on); if (!s) return; s.to.copy(st.ray(e.clientX, e.clientY, 0.35)); s.to.y = Math.max(0.1, s.to.y);
    // Gewertet wird, was du antippst: der Ball verfolgt den Leuchtpunkt und den Bären, auch wenn sie sich beim Flug bewegen
    s.crit = s.dx = null; if (ring.visible && spot && !spot.hit) { const [rx, ry] = scr(ring.position), [ex] = scr(V.copy(ring.position).setX(ring.position.x + 0.46)); if (Math.hypot(rx - e.clientX, ry - e.clientY) < Math.max(30, Math.abs(ex - rx))) s.crit = { x: ring.position.x, y: ring.position.y, z: ring.position.z, spot }; }
    if (!s.crit && Math.abs(s.to.x - g.position.x) < 1.05 && s.to.y < 3.5) s.dx = Math.max(-0.9, Math.min(0.9, s.to.x - g.position.x)); s.a.set(stick.position.x - 0.35, 0.25, stick.position.z - 0.35); s.t = 0; s.sx = e.clientX; s.sy = e.clientY; s.on = s.m.visible = true; cool = 0.17; swing = 1; sfx('schuss', 0.55); buzz(8); if (Math.random() < 0.22 + (rage ? 0.2 : 0)) dT = Math.sign(s.to.x - bx) * Math.min(1, Math.abs(s.to.x - bx));
  });
  st.run((dt0, t) => {
    slow = Math.max(0, slow - dt0); const dt = dt0 * (slow > 0 ? 0.35 : 1); real += dt; st.crowd(t, dt0); st.fx(dt); cool -= dt0; stun -= dt; hurt = Math.max(0, hurt - dt * 3.2); flash = Math.max(0, flash - dt * 6); shake = Math.max(0, shake - dt0 * 2.6); swing = Math.max(0, swing - dt0 * 4.5);
    if (on) {
      time += dt; f.bar.style.transform = `scaleX(${Math.max(0, 1 - time / DUR)})`; if (!rage && time > DUR - 15) { rage = true; f.ov.classList.add('rage'); f.word('WUT! SCHADEN ×1.4', 0); sfx('trommel', 0.8); shake = 0.7; eyes.color.set('#ff2a12'); aura.color.set('#ff3a1a'); }
      bx += bv * dt * (rage ? 1.7 : 1); if (Math.abs(bx) > 1) { bx = Math.sign(bx); bv = -bv; } if (Math.random() < 0.008) bv = -bv; spotT -= dt; if (!spot || spotT <= 0) newSpot();
      nextA -= dt; if (nextA <= 0 && !tele && !queue) { tele = 0.7; f.tip.textContent = 'Er wirft! Tippe den Ball weg'; sfx('tick', 0.8); }
      if (tele) { tele = Math.max(0, tele - dt); if (!tele) { queue = rage ? 3 : time > 18 ? 2 : 1; qT = 0; } }
      if (queue) { qT -= dt; const a = qT <= 0 && throws.find((x) => !x.on); if (a) { queue--; qT = 0.5; a.a.set(bx + rnd(-0.6, 0.6), 2.1, 1); a.to.set(rnd(-1.5, 1.5), rnd(1.5, 2.3), CZ() - 1.3); a.t = 0; a.on = a.m.visible = true; sfx('rip', 0.6); if (!queue) nextA = rnd(rage ? 3.2 : 4.5, rage ? 5 : 7); } }
    }
    dive += (dT - dive) * Math.min(1, dt * 9); dT *= 1 - Math.min(1, dt * 2.4); g.position.set(bx + dive * 0.5, Math.abs(Math.sin(real * 3)) * 0.07 * (on ? 1 : 0.4) + (tele ? Math.sin((tele / 0.7) * 3.14) * 0.35 : 0), 0.1 - hurt * 0.35); g.rotation.x = -hurt * 0.16 + (tele ? 0.12 : 0);
    pose(g, real, { dive: dive * 0.7, up: tele ? 1.25 : 0.25 + Math.sin(real * 2.2) * 0.2 + hurt * 0.6, idle: 1 }); g.scale.setScalar(S0 * (1 + hurt * 0.05 + (rage ? 0.05 + Math.sin(real * 9) * 0.008 : 0))); aura.intensity = 20 + Math.sin(real * 6) * 6 + hurt * 70 + (rage ? 16 : 0);
    if (flash > 0 || base.lit) { base.lit = flash > 0; for (const [m, e, i] of base) { if (flash > 0) { m.emissive.set('#ffffff'); m.emissiveIntensity = flash * 0.55; } else { m.emissive.copy(e); m.emissiveIntensity = i; } } }
    ring.visible = on && !!spot; if (ring.visible) { ring.position.set(spot.on === 'body' ? g.position.x + spot.x : spot.x, spot.y, spot.on === 'body' ? 1.2 : 0.5); rA.scale.setScalar(1 + Math.sin(real * 9) * 0.1); rC.scale.setScalar(0.75 + Math.max(0, spotT) * 0.9); rA.material.opacity = rB.material.opacity = rC.material.opacity = Math.min(1, spotT * 3); }
    wave.visible = wv > 0; if (wave.visible) { wv -= dt * 2.4; wave.scale.setScalar(0.3 + (1 - wv) * 2.6); wave.material.opacity = Math.max(0, wv) * 0.8; }
    stick.rotation.set(0.42, 0.25 - Math.sin(swing * 3.14) * 0.5, -0.62 + Math.sin(swing * 3.14) * 1.05); stick.position.y = 0.24 + Math.abs(Math.sin(swing * 6.28)) * 0.12;
    for (const a of throws) if (a.on) { a.t += dt; const k = a.t / (rage ? 1.0 : 1.25); a.m.position.lerpVectors(a.a, a.to, k); a.m.position.y += Math.sin(Math.min(1, k) * 3.14) * 0.3; a.m.rotation.x += dt * 20; if (k >= 1) { a.on = a.m.visible = false; combo = 0; stun = 0.8; power = Math.max(0, power - 25); load(); shake = 1; f.sub.textContent = 'Serie weg'; f.ov.classList.add('hit'); setTimeout(() => f.ov.classList.remove('hit'), 420); f.word('GETROFFEN', 0); sfx('pfosten'); buzz([90, 40, 90]); } }
    if (f.tip.textContent && !tele && !queue && !throws.some((a) => a.on)) f.tip.textContent = '';
    for (const s of shots) if (s.on) {
      s.t += dt; const k = Math.min(1, s.t / 0.27); if (s.crit) { if (s.crit.spot === spot && spot) Object.assign(s.crit, { x: ring.position.x, y: ring.position.y }); s.to.set(s.crit.x, s.crit.y, s.crit.z); } else if (s.dx !== null) s.to.x = g.position.x + s.dx; s.m.position.lerpVectors(s.a, s.to, k); s.m.position.y += Math.sin(k * 3.14) * 0.25; s.m.rotation.x -= dt * 30; if (k < 1) continue; s.on = s.m.visible = false; if (!on) continue;
      const crit = s.crit && !s.crit.spot.hit ? s.crit : null, body = Math.abs(s.to.x - g.position.x) < 0.95 && s.to.y < 3.4, inG = Math.abs(s.to.x) < 2.25 && s.to.y < 2.5;
      if (crit) { crit.spot.hit = true; if (crit.spot.on === 'body') { hurt = 1; flash = 1; } shake = Math.max(shake, 0.35); add(50, s.sx, s.sy, true, 16); waveAt(s.to); st.pop(s.to, 16, glow); sfx('muenze', 0.7); buzz(25); st.cheer(0.5); if (crit.spot === spot) { spot = null; spotT = 0.12; } } else if (body) { hurt = Math.max(hurt, 0.4); flash = Math.max(flash, 0.4); add(8, s.sx, s.sy, false, 3); st.pop(s.to, 5, '#ffffff', 2); sfx('paste', 0.45); } else if (inG) { add(20, s.sx, s.sy, false, 6); st.pop(s.to, 7, '#ffcc4d', 3); sfx('pop', 0.6); } else { combo = 0; f.sub.textContent = 'Daneben'; sfx('tick', 0.5); }
    }
    if (sup) { sup.t += dt0; const k = Math.min(1, sup.t / 0.62); sup.to.x = g.position.x; fire.position.lerpVectors(sup.a, sup.to, k * k); fire.scale.setScalar(1 + Math.sin(real * 60) * 0.12); st.pop(fire.position, 2, glow, 1.5); if (k >= 1) { sup = null; fire.visible = false; hurt = 1.6; flash = 1; shake = 1.3; waveAt(fire.position); st.pop(fire.position, 50, glow, 8); st.cheer(1); sfx('jubel', 0.8); buzz([80, 30, 120]); const [x, y] = scr(fire.position); add(350, x, y, true, 0); } }
    camera.position.x = shake ? Math.sin(real * 71) * shake * 0.09 : 0; camera.position.y = cy + (shake ? Math.sin(real * 93) * shake * 0.06 : 0);
    if (on && ((time >= DUR && !sup) || dmg >= Math.min(MAX, boss.hp))) { on = false; ring.visible = false; if (dmg >= boss.hp) { dT = 1; hurt = 1.5; st.cheer(1); st.pop(g.position, 60, glow, 7); sfx('jubel'); } over(dmg); }
  });
  try {
    await G.start(); f.sub.textContent = 'Schaden'; f.word(boss.name.toUpperCase(), 0); sfx('trommel', 0.7); shake = 0.6; await sleep(900); on = true; const r = await Promise.race([fin, G.gone]); if (r === 'ende') return real > 8 ? dmg : null;
    f.ov.classList.remove('rage'); f.word(dmg >= boss.hp ? 'BESIEGT!' : 'ZEIT UM', 1); sfx('fanfare'); await sleep(1300);
    return r;
  } catch { return null; } finally { G.end(); }
}
