// Hintergrundmusik («Grizzlys-Theme»): startet nach der ersten Beruehrung (Browser verlangen das),
// laeuft in Schleife, blendet weich ein und aus, pausiert im Hintergrund-Tab und wird beim Intro
// und bei lauten Momenten (Päckli, Glücksrad) kurz leiser. An/Aus wird pro Geraet gespeichert.
import { mediaGain } from './audio.js?v=1798286819';

// Das Grizzlys-Theme ist gratis dabei; die anderen Stücke gibt es im Shop (selbst komponiert, siehe tools/musik).
export const TRACKS = ['chill', 'arcade', 'neon', 'hymne', 'party', 'trap', 'vollgas', 'finale'];
let track = '', pv = '';                                                       // eingeschaltetes Stück, Hörprobe im Shop
const want = () => pv || track, srcOf = (n) => `music/${TRACKS.includes(n) ? n : 'grizzlys-theme'}.m4a`;
let cur = '';
const BASE = 0.34;           // normale Lautstaerke
let el = null, ctl = null, on = true, ducked = 0, started = false, wantPlay = false;
const listeners = new Set();
try { on = localStorage.getItem('grz.music') !== '0'; } catch { /* */ }

function level() { return (on || pv) && !document.hidden ? BASE * (ducked > 0 ? 0.25 : 1) : 0; }

function ramp(to, sec = 0.9) {
  if (ctl) {
    const t = ctl.ctx.currentTime, g = ctl.gain;
    g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + sec);
  } else if (el) {
    const from = el.volume, t0 = performance.now();
    const step = (now) => { const k = Math.min(1, (now - t0) / (sec * 1000)); try { el.volume = from + (to - from) * k; } catch { /* iOS: fest */ } if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }
}

function ensure() {
  if (el) return el;
  el = new Audio();
  cur = want(); el.src = srcOf(cur); el.loop = true; el.preload = 'auto';
  el.setAttribute('playsinline', ''); el.crossOrigin = 'anonymous';
  ctl = mediaGain(el);
  if (!ctl) el.volume = 0;
  return el;
}

function apply(sec) {
  const target = level();
  if (target > 0) {
    ensure();
    if (cur !== want()) {                                                         // anderes Stück: kurz ausblenden, wechseln, einblenden
      if (!el.paused && (ctl ? ctl.gain.value : el.volume) > 0.02 && !apply.sw) { apply.sw = true; ramp(0, 0.25); setTimeout(() => { apply.sw = false; if (el) { cur = want(); el.src = srcOf(cur); } apply(0.8); }, 280); return; }
      if (apply.sw) return; cur = want(); el.src = srcOf(cur);
    }
    if (el.paused) { const p = el.play(); if (p) p.catch(() => {}); }
    if (ctl && ctl.ctx.state !== 'running') ctl.ctx.resume().catch(() => {});
    ramp(target, sec);
  } else if (el && !el.paused) {
    ramp(0, Math.min(sec, 0.6));
    const mine = el;
    setTimeout(() => { if (level() === 0 && mine === el) mine.pause(); }, Math.min(sec, 0.6) * 1000 + 80);
  }
}

/** Erste Beruehrung: Musik starten (muss innerhalb der Geste passieren). */
function kick() {
  if (started) return;
  started = true; wantPlay = true;
  apply(2.5);
}
for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, kick, { once: true, capture: true, passive: true });
document.addEventListener('visibilitychange', () => { if (started) apply(document.hidden ? 0.3 : 1.2); });
addEventListener('pagehide', () => { if (el) el.pause(); });

/** Stück aus dem Shop einschalten ('' = Grizzlys-Theme) */
export function setTrack(n) { n = TRACKS.includes(n) ? n : ''; if (n === track) return; track = n; if (started && level() > 0) apply(0.8); }
/** Hörprobe: spielt auch, wenn die Musik ausgeschaltet ist. '' beendet sie. */
export function previewTrack(n) { pv = TRACKS.includes(n) ? n : ''; started = true; apply(0.6); }
export const previewing = () => pv;

export const musicEnabled = () => on;
export function setMusic(v) {
  on = !!v;
  try { localStorage.setItem('grz.music', on ? '1' : '0'); } catch { /* */ }
  if (on) started = true;
  apply(on ? 1.2 : 0.4);
  listeners.forEach((f) => f(on));
}
export function onMusicChange(f) { listeners.add(f); return () => listeners.delete(f); }

/** Fuer kurze laute Momente leiser drehen; gibt eine Funktion zum Zuruecknehmen zurueck. */
export function duck() {
  ducked++;
  if (started) apply(0.35);
  let done = false;
  return () => { if (done) return; done = true; ducked = Math.max(0, ducked - 1); if (started) apply(1.4); };
}
export const musicState = () => ({ on, started, playing: !!el && !el.paused, ducked, wantPlay });
