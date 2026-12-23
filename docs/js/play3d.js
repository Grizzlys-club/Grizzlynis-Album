// 3D-Bühnen für das Penaltyduell (zwei Bären, ein Tor) und den Boss-Bär. Baut auf der Halle aus games3d.js auf.
import { h, sfx, buzz, sleep } from './ui.js?v=1798039208';
import { hall, model, pose, begin, rnd } from './games3d.js?v=1798039208';

const jersey = (hex) => (c, m) => { if (m.c[0] > 0.6 && m.c[1] < 0.3) c.set(hex); };
/** Bühne für das Duell. show() spielt eine Runde ab und löst auf, wenn sie fertig ist. */
export async function duelStage(host) {
  const st = await hall(host), { THREE, scene, camera } = st, [me, op, ball, goal, stick] = await Promise.all([model(THREE, 'goalie'), model(THREE, 'goalie', jersey('#1459c9')), model(THREE, 'ball'), model(THREE, 'tor'), model(THREE, 'stock')]);
  goal.scale.setScalar(1.25); goal.position.z = -0.6; scene.add(goal); for (const g of [me, op]) { g.scale.setScalar(0.72); g.position.set(0, 0, 0.1); g.visible = false; scene.add(g); } ball.scale.setScalar(0.17); stick.scale.setScalar(0.4); scene.add(ball, stick);
  const B0 = new THREE.Vector3(0, 0.17, 5), zones = h('div.sd-zones'); host.append(zones); let g = op, act = null, t0 = 0, dive = 0, up = 0;
  const fit = (w, hh) => { const n = w / hh < 0.9; camera.position.set(0, n ? 2.7 : 1.95, n ? 13 : 9.6); camera.fov = n ? 56 : 36; camera.lookAt(0, n ? 0.95 : 1.12, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const P = (x, y) => { const v = new THREE.Vector3(x, y, -0.3).project(camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * hh]; }, a = P(-1.86, 2.03), b = P(1.86, 0.02); Object.assign(zones.style, { left: a[0] + 'px', top: a[1] + 'px', width: b[0] - a[0] + 'px', height: b[1] - a[1] + 'px' }); }; st.onresize = fit; st.size();
  const at = (z) => [((z % 3) - 1) * 1.28, z < 3 ? 1.58 : 0.45];
  st.run((dt, t) => {
    st.crowd(t, dt); st.fx(dt); stick.position.set(0.36, 0.25, 5.1); stick.rotation.set(0.5, 0.2, -0.75 + Math.sin(t * 3) * 0.05);
    if (act) {
      t0 += dt; const k = Math.min(1, t0 / act.d), [kx, ky] = at(act.k); stick.rotation.z = -0.75 + Math.min(1, t0 * 7);
      if (t0 > 0.12) { const s = Math.min(1, dt * 10); dive += (Math.sign(kx) * (kx ? 0.85 : 0) - dive) * s; up += ((ky > 1 ? 1 : 0) - up) * s; g.position.x += (kx * 0.72 - g.position.x) * s; }
      if (k < 1) { ball.position.lerpVectors(B0, act.to, k); ball.position.y += Math.sin(k * Math.PI) * 0.25; ball.rotation.x -= dt * 26; } else {
        const q = t0 - act.d; if (!act.done) { act.done = true; if (act.r === 'tor') { st.cheer(1); st.pop(ball.position, 36, act.mine ? '#ffcc4d' : '#6fb1ff'); } }
        if (act.r === 'tor') { ball.position.z = Math.max(-1.25, ball.position.z - dt * 5 * Math.exp(-q * 4)); ball.position.y = Math.max(0.17, ball.position.y - dt * 6 * q); goal.scale.z = 1.25 * (1 + Math.sin(q * 26) * 0.09 * Math.exp(-q * 5)); } else { ball.position.z += dt * 5 * Math.exp(-q); ball.position.x += dt * (act.to.x >= 0 ? 2.6 : -2.6); ball.position.y = Math.max(0.17, ball.position.y - dt * 6 * q); }
      }
    } else { ball.position.copy(B0); const s = Math.min(1, dt * 6); dive -= dive * s; up -= up * s; g.position.x += (Math.sin(t * 1.4) * 0.35 - g.position.x) * s; }
    pose(g, t, { dive, up, idle: act ? 0.2 : 1 });
  });
  return {
    zones, dispose: () => st.dispose(),
    keeper(isMe) { g = isMe ? me : op; me.visible = isMe; op.visible = !isMe; },
    async show(x) { const [bx, by] = at(x.z), saved = x.r === 'halten', to = new THREE.Vector3(bx * (x.r === 'pfosten' ? 1.5 : 1), by, saved ? 0.35 : -0.35); t0 = 0; act = { ...x, to, d: 0.52, mine: x.me }; sfx('schuss', 0.9); buzz(25); await sleep(520); if (x.r === 'tor') sfx('jubel', x.me ? 1 : 0.45); else sfx(x.r === 'pfosten' ? 'pfosten' : 'paste', 0.9); await sleep(1250); act = null; goal.scale.z = 1.25; },
  };
}
/** Einfache Bühne ohne 3D (Energiesparmodus, alte Geräte) */
export function duelFlat(host) {
  const zones = h('div.sd-zones.flat'), keeper = h('div.pen-keeper', {}, h('i.head'), h('i.body'), h('i.arm.l'), h('i.arm.r')), ball = h('div.pen-ball'), goal = h('div.pen-goal', {}, h('div.pen-net'), zones, keeper); host.append(h('div.pen-field.sd-flat', {}, h('div.pen-crowd'), goal, ball));
  return { zones, dispose() {}, keeper(isMe) { keeper.classList.toggle('opk', !isMe); },
    async show(x) { const c = (z) => (z % 3) - 1, H = goal.getBoundingClientRect(), F = goal.parentNode.getBoundingClientRect(), tx = H.left - F.left + H.width * (0.5 + c(x.z) * (x.r === 'pfosten' ? 0.5 : 0.33)), ty = H.top - F.top + H.height * (x.z < 3 ? 0.25 : 0.72); sfx('schuss', 0.9); const a = ball.animate([{ left: '50%', top: '88%', transform: 'translate(-50%,-50%) scale(1)' }, { left: tx + 'px', top: ty + 'px', transform: 'translate(-50%,-50%) scale(.5) rotate(720deg)' }], { duration: 420, easing: 'cubic-bezier(.15,.75,.3,1)', fill: 'forwards' }), b = keeper.animate([{ transform: 'translateX(-50%)' }, { transform: `translateX(calc(-50% + ${c(x.k) * 112}%)) translateY(${x.k < 3 ? -26 : 6}%) rotate(${c(x.k) * 62}deg)` }], { duration: 330, delay: 60, fill: 'forwards' }); await sleep(480); sfx(x.r === 'tor' ? 'jubel' : x.r === 'pfosten' ? 'pfosten' : 'paste', 0.8); await sleep(1150); a.cancel(); b.cancel(); } };
}

// ================================================================ Boss-Bär: 40 Sekunden, leuchtende Punkte treffen, Angriffe abwehren
export const BOSS_COL = [['#bfe9ff', '#5fb4e6'], ['#ff3a10', '#ffb347'], ['#6b2bd1', '#c79bff'], ['#e0a21b', '#fff0a8'], ['#19d38a', '#ff4fd0'], ['#2457ff', '#ffe14d'], ['#6fae1c', '#d6ff5a'], ['#8f0d16', '#ffcc4d']];
export async function boss3d(boss) {
  const G = await begin(boss.name, [h('div.display', {}, boss.name), h('p', {}, '40 Sekunden! Tippe dorthin, wo du hinschiessen willst. Leuchtende Punkte machen viel mehr Schaden, Treffer in Serie noch mehr. Wirft der Boss einen Ball, tippe ihn weg.')]);
  const { f, st } = G, { THREE, scene, camera } = st, [col, glow] = BOSS_COL[boss.look % 8], [g, goal, b0] = await Promise.all([model(THREE, 'goalie', (c, m) => { if (m.c[0] > 0.6 && m.c[1] < 0.3) c.set(col); else if (m.c[0] > 0.1 && m.c[0] < 0.2) { const k = new THREE.Color(col); c.lerp(k, boss.look === 0 ? 0.9 : 0.28); } }), model(THREE, 'tor'), model(THREE, 'ball')]);
  goal.scale.set(1.55, 1.5, 1.3); goal.position.z = -0.9; scene.add(goal); const S0 = 1.02; g.scale.setScalar(S0); scene.add(g);
  const aura = new THREE.PointLight(glow, 22, 9, 1.6); aura.position.set(0, 1.4, 1.6); scene.add(aura); const rim = new THREE.PointLight(col, 30, 9, 1.6); rim.position.set(0, 2.6, -1.4); scene.add(rim);
  if (boss.look === 7 || boss.look === 3) { const gm = new THREE.MeshStandardMaterial({ color: 0xf2b52e, metalness: 1, roughness: 0.2 }), cr = new THREE.Group(); cr.add(new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.44, 0.24, 28, 1, true), Object.assign(gm.clone(), { side: THREE.DoubleSide }))); for (let i = 0; i < 7; i++) { const a = (i / 7) * 6.283, c = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.3, 4), gm); c.position.set(Math.cos(a) * 0.48, 0.24, Math.sin(a) * 0.48); cr.add(c); } cr.position.set(0, 0.92, 0); g.parts.head.add(cr); }
  { const bm = new THREE.MeshStandardMaterial({ color: 0x050506, roughness: 0.4 }), em = new THREE.MeshBasicMaterial({ color: glow }); for (const q of [-1, 1]) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.075, 16, 12), em), b = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.3, 4, 10), bm); e.position.set(q * 0.215, 0.44, 0.56); b.position.set(q * 0.23, 0.6, 0.56); b.rotation.z = q * -1.12; g.parts.head.add(e, b); } }
  const ringM = new THREE.MeshBasicMaterial({ color: glow, transparent: true, depthTest: false }), ring = new THREE.Group(); { const a = new THREE.Mesh(new THREE.RingGeometry(0.24, 0.31, 40), ringM), b = new THREE.Mesh(new THREE.CircleGeometry(0.11, 28), ringM); a.renderOrder = b.renderOrder = 6; ring.add(a, b); } scene.add(ring);
  const fit = (w, hh) => { const n = w / hh < 0.9; camera.position.set(0, n ? 2.7 : 2.0, n ? 12.4 : 8.6); camera.fov = n ? 56 : 44; camera.lookAt(0, 1.22, 0); camera.updateProjectionMatrix(); }; st.onresize = fit; st.size();
  let on = false, time = 0, dmg = 0, combo = 0, best = 0, cool = 0, stun = 0, bx = 0, bv = 1.4, dive = 0, dT = 0, hurt = 0, spot = null, spotT = 0, shots = [], atk = null, nextA = 7, over; const DUR = 40, fin = new Promise((ok) => { over = ok; }), V = new THREE.Vector3(), HP = h('div.boss-hp', {}, h('i'), h('span')); f.ov.append(HP);
  const show = () => { f.score.textContent = String(dmg); f.sub.textContent = combo > 1 ? `Serie ×${combo}` : 'Schaden'; const l = Math.max(0, boss.hp - dmg); HP.firstChild.style.width = (l / boss.max) * 100 + '%'; HP.lastChild.textContent = `${l} / ${boss.max}`; }; show();
  const newSpot = () => { spotT = Math.max(1.05, 1.9 - time * 0.015); const k = Math.random(); spot = k < 0.45 ? { on: 'body', x: rnd(-0.5, 0.5), y: rnd(0.75, 2.2) } : { on: 'goal', x: rnd(-1.95, 1.95), y: rnd(0.35, 2.3) }; };
  const pop = (n, x, y, crit) => { const e = h('b.boss-n' + (crit ? '.crit' : ''), { style: { left: x + 'px', top: y + 'px' } }, String(n)); f.ov.append(e); setTimeout(() => e.remove(), 800); };
  const add = (n, sx, sy, crit) => { combo++; best = Math.max(best, combo); const d = Math.round(n * (1 + Math.min(10, combo) * 0.08)); dmg = Math.min(400, dmg + d); pop(d, sx, sy, crit); show(); };
  f.host.addEventListener('pointerdown', (e) => {
    if (!on || cool > 0 || stun > 0) return; V.set((e.clientX / innerWidth) * 2 - 1, -(e.clientY / innerHeight) * 2 + 1, 0.5).unproject(camera).sub(camera.position).normalize();
    if (atk) { const p = atk.m.position.clone().project(camera), px = (p.x * 0.5 + 0.5) * innerWidth, py = (0.5 - p.y * 0.5) * innerHeight; if (Math.hypot(px - e.clientX, py - e.clientY) < Math.max(54, innerHeight * 0.13)) { st.pop(atk.m.position, 20, glow); scene.remove(atk.m); atk = null; f.word('ABGEWEHRT', 1); sfx('paste'); buzz(30); add(14, e.clientX, e.clientY, true); return; } }
    const k = (0.35 - camera.position.z) / V.z, to = new THREE.Vector3(camera.position.x + V.x * k, camera.position.y + V.y * k, 0.35), m = b0.clone(); if (to.y < 0.1) to.y = 0.1; m.scale.setScalar(0.17); scene.add(m); shots.push({ m, a: new THREE.Vector3(rnd(-0.3, 0.3), 0.5, 7), to, t: 0, sx: e.clientX, sy: e.clientY }); cool = 0.24; sfx('schuss', 0.6); buzz(10); if (Math.random() < 0.3 + time * 0.006) dT = Math.sign(to.x - bx) * Math.min(1, Math.abs(to.x - bx));
  });
  st.run((dt, t) => {
    st.crowd(t, dt); st.fx(dt); cool -= dt; stun -= dt; hurt = Math.max(0, hurt - dt * 3); aura.intensity = 18 + Math.sin(t * 6) * 6 + hurt * 60;
    if (on) {
      time += dt; f.bar.style.transform = `scaleX(${Math.max(0, 1 - time / DUR)})`; bx += bv * dt * (1 + time * 0.018); if (Math.abs(bx) > 0.95) { bx = Math.sign(bx) * 0.95; bv = -bv; } if (Math.random() < 0.01) bv = -bv; spotT -= dt; if (!spot || spotT <= 0) newSpot(); nextA -= dt;
      if (nextA <= 0 && !atk) { const m = b0.clone(); m.scale.setScalar(0.2); m.position.set(bx, 1.8, 1); scene.add(m); atk = { m, a: m.position.clone(), z: new THREE.Vector3(rnd(-1.3, 1.3), rnd(1.4, 2.2), camera.position.z - 1.3), t: 0, d: 1.35 }; nextA = rnd(5, 8); sfx('rip', 0.7); f.tip.textContent = 'Achtung! Tippe den Ball weg!'; }
    }
    dive += (dT - dive) * Math.min(1, dt * 9); dT *= 1 - Math.min(1, dt * 2.4); g.position.set(bx + dive * 0.5, Math.abs(Math.sin(t * 3)) * 0.06 * (on ? 1 : 0.4), 0.1 - hurt * 0.25); pose(g, t, { dive: dive * 0.7, up: 0.25 + Math.sin(t * 2.2) * 0.2 + hurt, idle: 1 }); g.scale.setScalar(S0 * (1 + hurt * 0.05));
    ring.visible = on && !!spot; if (spot) { ring.position.set(spot.on === 'body' ? g.position.x + spot.x : spot.x, spot.y, spot.on === 'body' ? 1.0 : 0.5); ring.scale.setScalar(1 + Math.sin(t * 9) * 0.12); ringM.opacity = Math.min(1, spotT * 2); }
    if (atk) { atk.t += dt; const k = atk.t / atk.d; atk.m.position.lerpVectors(atk.a, atk.z, k); atk.m.rotation.x += dt * 20; if (k >= 1) { scene.remove(atk.m); atk = null; combo = 0; stun = 1.3; show(); f.ov.classList.add('hit'); setTimeout(() => f.ov.classList.remove('hit'), 420); f.word('GETROFFEN', 0); sfx('pfosten'); buzz([90, 40, 90]); f.tip.textContent = ''; } }
    shots = shots.filter((s) => { s.t += dt; const k = Math.min(1, s.t / 0.3); s.m.position.lerpVectors(s.a, s.to, k); s.m.position.y += Math.sin(k * Math.PI) * 0.25; s.m.rotation.x -= dt * 30; if (k < 1) return true; scene.remove(s.m); if (!on) return false;
      const crit = spot && Math.hypot(s.to.x - ring.position.x, s.to.y - spot.y) < 0.44, body = Math.abs(s.to.x - g.position.x) < 0.72 && s.to.y < 2.75, inG = Math.abs(s.to.x) < 2.25 && s.to.y < 2.5;
      if (crit) { hurt = 1; add(11, s.sx, s.sy, true); st.pop(s.to, 22, glow); sfx('muenze', 0.7); buzz(25); st.cheer(0.5); spot = null; f.tip.textContent = ''; } else if (body) { hurt = Math.max(hurt, 0.35); combo = Math.min(combo, 3); add(2, s.sx, s.sy); st.pop(s.to, 6, '#ffffff', 2); sfx('paste', 0.5); } else if (inG) { add(5, s.sx, s.sy); st.pop(s.to, 9, '#ffcc4d', 3); sfx('pop', 0.6); } else { combo = 0; show(); sfx('tick', 0.5); } return false; });
    if (on && (time >= DUR || dmg >= Math.min(400, boss.hp))) { on = false; if (dmg >= boss.hp) { dT = 1; hurt = 1; st.cheer(1); st.pop(g.position, 60, glow, 7); sfx('jubel'); } over(dmg); }
  });
  try { await G.start(); on = true; const r = await Promise.race([fin, G.gone]); if (r === 'ende') return time > 25 ? dmg : null; f.word(dmg >= boss.hp ? 'BESIEGT!' : `${r} SCHADEN`, 1); sfx('fanfare'); await sleep(1500); return r; } catch { return null; } finally { G.end(); }
}
