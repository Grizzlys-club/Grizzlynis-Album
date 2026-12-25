// Hologramm-Karten: Neigung in 3D und Folienschichten, die auf Maus, Finger und (wenn erlaubt) Handybewegung reagieren.
// Das Stickerbild selbst bleibt unverändert – es liegen nur Lichtschichten darüber.
import { h } from './ui.js?v=1798199682';
import { lowPower } from './gl.js?v=1798199682';

const FOIL = { gold: 'gold', holo: 'regen', legend: 'feuer', ultra: 'diamant', camp: 'silber', weihnachten: 'silber', fasnacht: 'regen', ostern: 'silber', sommer: 'silber', silvester: 'gold', sechselaeuten: 'silber', auffahrt: 'silber', august: 'feuer', raebeliechtli: 'regen' };
const live = new Set();
let motion = false;
try { motion = localStorage.getItem('grz.motion') === '1'; } catch { /* */ }

export function holoCard(el, fx) {
  const foil = FOIL[fx]; if (!foil || lowPower() || el.dataset.foil) return;
  el.dataset.foil = foil; el.classList.add('hc');
  el.append(h('div.hc-foil'), h('div.hc-spark'), h('div.hc-glare'));
  const st = { el, x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, on: false, t: Math.random() * 9 };
  const mv = (e) => { const r = el.getBoundingClientRect(); st.tx = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)); st.ty = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height)); st.on = true; };
  el.addEventListener('pointermove', mv, { passive: true }); el.addEventListener('pointerleave', () => { st.on = false; }); el.addEventListener('pointercancel', () => { st.on = false; });
  live.add(st); if (live.size === 1) requestAnimationFrame(loop);
}
let tiltX = null, tiltY = 0, b0 = null;
function loop(now) {
  if (document.querySelector('.g3')) { requestAnimationFrame(loop); return; }
  for (const s of live) {
    if (!s.el.isConnected) { if (s.seen) { live.delete(s); continue; } if ((s.wait = (s.wait || 0) + 1) > 600) live.delete(s); continue; }
    s.seen = true;
    if (!s.on) {                                        // von selbst leicht schwenken bzw. dem Handy folgen
      if (motion && tiltX !== null) { s.tx = 0.5 + tiltX; s.ty = 0.5 + tiltY; } else { const t = now / 1000 + s.t; s.tx = 0.5 + Math.sin(t * 0.9) * 0.3; s.ty = 0.5 + Math.cos(t * 0.7) * 0.22; }
    }
    s.x += (s.tx - s.x) * 0.12; s.y += (s.ty - s.y) * 0.12;
    const c = s.el.style; c.setProperty('--hx', (s.x * 100).toFixed(1) + '%'); c.setProperty('--hy', (s.y * 100).toFixed(1) + '%'); c.setProperty('--ry', ((s.x - 0.5) * 26).toFixed(2) + 'deg'); c.setProperty('--rx', ((0.5 - s.y) * 22).toFixed(2) + 'deg'); c.setProperty('--hd', Math.min(1, Math.hypot(s.x - 0.5, s.y - 0.5) * 2.2).toFixed(2));
  }
  if (live.size) requestAnimationFrame(loop);
}
function orient(e) { if (e.gamma === null) return; const land = innerWidth > innerHeight, a = land ? e.beta : e.gamma, b = land ? e.gamma : e.beta; if (b0 === null) b0 = b; b0 += (b - b0) * 0.01; tiltX = Math.max(-0.5, Math.min(0.5, a / 45)); tiltY = Math.max(-0.5, Math.min(0.5, (b - b0) / 45)); }
export const motionOn = () => motion;
export const motionPossible = () => 'DeviceOrientationEvent' in window && matchMedia('(pointer: coarse)').matches;
/** Muss aus einem Tippen heraus aufgerufen werden (iPhone fragt nach Erlaubnis). */
export async function setMotion(v) {
  if (v && typeof DeviceOrientationEvent.requestPermission === 'function') { try { if (await DeviceOrientationEvent.requestPermission() !== 'granted') v = false; } catch { v = false; } }
  motion = v; try { localStorage.setItem('grz.motion', v ? '1' : '0'); } catch { /* */ }
  removeEventListener('deviceorientation', orient); if (v) addEventListener('deviceorientation', orient); return v;
}
if (motion) addEventListener('deviceorientation', orient);
