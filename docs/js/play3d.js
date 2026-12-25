// 3D-Bühnen für das Penaltyduell (zwei Bären, ein Tor) und den Boss-Bär. Baut auf der Halle aus games3d.js auf.
import { h, sfx, buzz, sleep } from './ui.js?v=1798199682';
import { hall, model, moods, pose, scorer } from './games3d.js?v=1798199682';
import { bear, lookOf, myLook } from './outfit.js?v=1798199682';
import { jubel } from './fx2d.js?v=1798199682';

/** Bühne für das Duell. show() spielt eine Runde ab und löst auf, wenn sie fertig ist. */
export async function duelStage(host, opLook = null, meLook = null) {
  const mine = meLook ? lookOf(meLook) : myLook(), his = lookOf(opLook), st = await hall(host), { THREE, scene, camera } = st, [me, op, ball, goal, stick] = await Promise.all([bear(THREE, model, mine), bear(THREE, model, his, '#1459c9'), model(THREE, 'ball'), model(THREE, 'tor'), model(THREE, 'stock')]);
  goal.scale.setScalar(1.25); goal.position.z = -0.6; scene.add(goal); for (const g of [me, op]) { g.scale.setScalar(0.72); g.position.set(0, 0, 0.1); g.visible = false; scene.add(g); } ball.scale.setScalar(0.17); stick.scale.setScalar(0.4); scene.add(ball, stick);
  const party = { me: scorer(me), op: scorer(op) }, mood = moods(); let cel = null;
  const B0 = new THREE.Vector3(0, 0.17, 5), zones = h('div.sd-zones'); host.append(zones); let g = op, act = null, t0 = 0, dive = 0, up = 0, roll = 0, rise = 0, last = 0;
  const fit = (w, hh) => { const n = w / hh < 0.9; camera.position.set(0, n ? 2.7 : 1.95, n ? 13 : 9.6); camera.fov = n ? 56 : 36; camera.lookAt(0, n ? 0.95 : 1.12, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld(); const P = (x, y) => { const v = new THREE.Vector3(x, y, -0.3).project(camera); return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * hh]; }, a = P(-1.86, 2.03), b = P(1.86, 0.02); Object.assign(zones.style, { left: a[0] + 'px', top: a[1] + 'px', width: b[0] - a[0] + 'px', height: b[1] - a[1] + 'px' }); }; st.onresize = fit; st.size();
  const at = (z) => [((z % 3) - 1) * 1.28, z < 3 ? 1.58 : 0.45];
  st.run((dt, t) => {
    const now = performance.now(), ease = 1 - Math.exp(-Math.min(0.5, (now - last) / 1000) * 12); last = now;   // auch bei Rucklern ist der Goalie rechtzeitig dort
    st.crowd(t, dt); st.fx(dt); stick.position.set(0.36, 0.25, 5.1); stick.rotation.set(0.5, 0.2, -0.75 + Math.sin(t * 3) * 0.05);
    if (act) {
      t0 = (performance.now() - act.s) / 1000; const k = Math.min(1, t0 / act.d), [kx, ky] = at(act.r === 'halten' ? act.z : act.k); /* echte Zeit: Ball, Ton und Text bleiben auch bei Rucklern zusammen */ stick.rotation.z = -0.75 + Math.sin(Math.min(1, t0 / 0.42) * Math.PI) * 0.95;
      if (t0 > 0.12 && t0 < act.d + 0.35) { // oben: hochspringen, der flache Ball geht unten durch. Unten: quer am Boden liegen, der hohe Ball geht darüber
        const s = ease, high = ky > 1, dir = kx ? Math.sign(kx) : high ? 0 : 1; dive += (dir * 0.85 - dive) * s; up += (1 - up) * s; roll += (-dir * (high ? 0.75 : 1.48) - roll) * s; rise += ((high ? 0.78 : 0.46) - rise) * s; g.position.x += ((high ? kx * 0.6 : kx - dir * 0.85) - g.position.x) * s; }
      if (k < 1) { ball.position.lerpVectors(B0, act.to, k); ball.position.y += Math.sin(k * Math.PI) * 0.25; ball.rotation.x -= dt * 26; } else {
        const q = t0 - act.d; if (!act.done) { act.done = true; if (act.r === 'tor') { st.cheer(1); st.pop(ball.position, 36, act.mine ? '#ffcc4d' : '#6fb1ff'); cel = act.mine ? party.me : party.op; cel.go(act.to.x); jubel(act.mine ? mine.jubel : his.jubel, host, { bear: act.mine ? me : op }); } }
        if (act.r === 'tor') { ball.position.z = Math.max(-1.25, ball.position.z - dt * 5 * Math.exp(-q * 4)); ball.position.y = Math.max(0.17, ball.position.y - dt * 6 * q); goal.scale.z = 1.25 * (1 + Math.sin(q * 26) * 0.09 * Math.exp(-q * 5)); } else { ball.position.z += dt * 5 * Math.exp(-q); ball.position.x += dt * (act.to.x >= 0 ? 2.6 : -2.6); ball.position.y = Math.max(0.17, ball.position.y - dt * 6 * q); }
      }
    } else { ball.position.copy(B0); const s = Math.min(1, dt * 6); dive -= dive * s; up -= up * s; roll -= roll * s; rise -= rise * s; g.position.x += (Math.sin(t * 1.4) * 0.35 - g.position.x) * s; }
    if (cel) cel.step(dt, t); if (act && t0 > act.d + 0.35) { const s = Math.min(1, dt * 7); dive -= dive * s; up -= up * s; roll -= roll * s; rise -= rise * s; }
    g.position.y = 0; pose(g, t, { dive, up, idle: act ? 0.2 : 1, ...mood(act && act.done ? act.r === 'tor' ? -1 : 1 : 0, dt) }); g.rotation.z = roll; g.position.y += rise;
  });
  me.visible = op.visible = true; await st.warm(); me.visible = op.visible = false;
  return {
    zones, dispose: () => st.dispose(),
    keeper(isMe) { if (cel) { cel.stop(); cel = null; } g = isMe ? me : op; roll = rise = dive = up = 0; for (const x of [me, op]) { x.rotation.z = 0; x.position.y = 0; } g.position.z = 0.1; g.rotation.y = 0; me.visible = isMe; op.visible = !isMe; },
    async show(x) { const [bx, by] = at(x.z), saved = x.r === 'halten', to = new THREE.Vector3(bx, by, saved ? 0.35 : -0.35); t0 = 0; act = { ...x, to, d: 0.52, mine: x.me, s: performance.now() }; sfx('schuss', 0.9); buzz(25); await sleep(520); if (x.r === 'tor') sfx('jubel', x.me ? 1 : 0.45); else sfx('paste', 0.9); await sleep(x.r === 'tor' ? 2000 : 1500); act = null; goal.scale.z = 1.25; if (cel) { cel.stop(); cel = null; } },
  };
}
/** Einfache Bühne ohne 3D (Energiesparmodus, alte Geräte) */
export function duelFlat(host) {
  const zones = h('div.sd-zones.flat'), keeper = h('div.pen-keeper', {}, h('i.head'), h('i.body'), h('i.arm.l'), h('i.arm.r')), ball = h('div.pen-ball'), goal = h('div.pen-goal', {}, h('div.pen-net'), zones, keeper); host.append(h('div.pen-field.sd-flat', {}, h('div.pen-crowd'), goal, ball));
  return { zones, dispose() {}, keeper(isMe) { keeper.classList.toggle('opk', !isMe); },
    async show(x) { const c = (z) => (z % 3) - 1, kz = x.r === 'halten' ? x.z : x.k, H = goal.getBoundingClientRect(), F = goal.parentNode.getBoundingClientRect(), tx = H.left - F.left + H.width * (0.5 + c(x.z) * 0.33), ty = H.top - F.top + H.height * (x.z < 3 ? 0.25 : 0.72); sfx('schuss', 0.9); const a = ball.animate([{ left: '50%', top: '88%', transform: 'translate(-50%,-50%) scale(1)' }, { left: tx + 'px', top: ty + 'px', transform: 'translate(-50%,-50%) scale(.5) rotate(720deg)' }], { duration: 420, easing: 'cubic-bezier(.15,.75,.3,1)', fill: 'forwards' }), b = keeper.animate([{ transform: 'translateX(-50%)' }, { transform: `translateX(calc(-50% + ${c(kz) * 112}%)) translateY(${kz < 3 ? -26 : 6}%) rotate(${c(kz) * 62}deg)` }], { duration: 330, delay: 60, fill: 'forwards' }); await sleep(480); sfx(x.r === 'tor' ? 'jubel' : 'paste', 0.8); await sleep(1150); a.cancel(); b.cancel(); } };
}
