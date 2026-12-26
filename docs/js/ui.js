// Kleine DOM-Helfer. Alle Texte gehen ueber textContent -> kein HTML aus Daten, kein XSS.
import { play as playSynth, unlockAudio } from './audio.js?v=1798286819';
import { EMOJI_ICON, ico } from './icons.js?v=1798286819';

// Emojis im Text werden als eigene Symbole gezeichnet (einheitlich auf allen Geräten)
const EMO_RE = new RegExp('(' + Object.keys(EMOJI_ICON).sort((a, b) => b.length - a.length).map((k) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|') + ')\\s?', 'u');
function textNodes(str) {
  if (!EMO_RE.test(str)) return [document.createTextNode(str)];
  const out = [];
  for (const part of str.split(EMO_RE)) {
    if (!part) continue;
    if (EMOJI_ICON[part]) out.push(ico(EMOJI_ICON[part]));
    else out.push(document.createTextNode(part));
  }
  return out;
}

export function h(tag, attrs = {}, ...children) {
  const [name, ...classes] = tag.split('.');
  const el = document.createElement(name || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') el.className += (el.className ? ' ' : '') + v;
    else if (k === 'style' && typeof v === 'object') { for (const [p, val] of Object.entries(v)) { if (p.startsWith('--')) el.style.setProperty(p, val); else el.style[p] = val; } }
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (k === 'text') el.textContent = v;
    else if (k in el && typeof v !== 'string') el[k] = v;
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    if (c instanceof Node) el.append(c); else el.append(...textNodes(String(c)));
  }
  return el;
}

// Auch die eingebauten DOM-Befehle zeigen nie «null» oder «undefined» als Text
for (const [proto, names] of [[Element.prototype, ['append', 'prepend', 'replaceChildren']]]) for (const n of names) {
  const org = proto[n]; if (org) proto[n] = function (...c) { return org.apply(this, c.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)); };
}

export const $ = (sel, root = document) => root.querySelector(sel);

/** Leert ein Element. .append() danach ignoriert null/false (praktisch fuer bedingte Inhalte). */
export function clear(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
  return { append: (...c) => { el.append(...c.flat(Infinity).filter((x) => x !== null && x !== undefined && x !== false)); return el; } };
}

export function toast(msg, ms = 2800) {
  const t = h('div.toast.panel', {}, msg);
  document.body.append(t);
  requestAnimationFrame(() => requestAnimationFrame(() => t.classList.add('show')));
  setTimeout(() => { t.classList.remove('show'); setTimeout(() => t.remove(), 500); }, ms);
}

export function modal(build, { closable = true } = {}) {
  const box = h('div.box.panel');
  const m = h('div.modal', {}, box);
  const close = () => { m.remove(); document.removeEventListener('keydown', esc); };
  const esc = (e) => { if (e.key === 'Escape' && closable) close(); };
  if (closable) m.addEventListener('click', (e) => { if (e.target === m) close(); });
  document.addEventListener('keydown', esc);
  build(box, close);
  document.body.append(m);
  return close;
}

export function confirmBox(title, text, okLabel = 'OK', danger = false) {
  return new Promise((resolve) => {
    modal((box, close) => {
      box.append(
        h('h2.display.title', {}, title),
        h('p.muted', {}, text),
        h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' } },
          h('button.btn.ghost', { onclick: () => { close(); resolve(false); } }, 'Abbrechen'),
          h('button.btn' + (danger ? '.red' : ''), { onclick: () => { close(); resolve(true); } }, okLabel)),
      );
    });
  });
}

// ------------------------------------------------------------ Sound und Vibration
const sounds = {};
let soundOn = true;
try { soundOn = localStorage.getItem('grz.sound') !== '0'; } catch { /* */ }
export function setSound(on) { soundOn = on; try { localStorage.setItem('grz.sound', on ? '1' : '0'); } catch { /* */ } }
export function soundEnabled() { return soundOn; }
export function sfx(name, vol = 0.8) {
  if (!soundOn) return;
  if (playSynth(name, vol)) return;
  try {
    if (!sounds[name]) { sounds[name] = new Audio(`sounds/${name}.wav`); sounds[name].preload = 'auto'; }
    const a = sounds[name].cloneNode();
    a.volume = vol;
    a.play().catch(() => {});
  } catch { /* */ }
}
export function buzz(p) { try { navigator.vibrate && (!navigator.userActivation || navigator.userActivation.hasBeenActive) && navigator.vibrate(p); } catch { /* */ } }

// ------------------------------------------------------------ Funken
export function sparks(x, y, { count = 50, colors = ['#ffcc4d', '#ff6b00', '#fff'], power = 9 } = {}) {
  const c = h('canvas.sparks');
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  c.width = innerWidth * dpr; c.height = innerHeight * dpr;
  document.body.append(c);
  const ctx = c.getContext('2d');
  ctx.scale(dpr, dpr);
  const ps = Array.from({ length: count }, () => {
    const a = Math.random() * Math.PI * 2, v = power * (0.4 + Math.random());
    return { x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 2, life: 1, r: 1.5 + Math.random() * 3, col: colors[Math.floor(Math.random() * colors.length)] };
  });
  let last = performance.now();
  (function frame(now) {
    const dt = Math.min(2, (now - last) / 16.7); last = now;
    ctx.clearRect(0, 0, innerWidth, innerHeight);
    let alive = 0;
    for (const p of ps) {
      if (p.life <= 0) continue;
      alive++;
      p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.25 * dt; p.vx *= 0.985; p.life -= 0.016 * dt;
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
    }
    if (alive) requestAnimationFrame(frame); else c.remove();
  })(last);
}

export function flash() {
  const f = h('div.flash');
  document.body.append(f);
  setTimeout(() => f.remove(), 600);
}

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function fmtCountdown(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const p = (n) => String(n).padStart(2, '0');
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`;
}

/** Millisekunden bis Mitternacht in Zuerich. */
export function msToZurichMidnight() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Zurich', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' })
    .formatToParts(now).reduce((o, p) => (o[p.type] = p.value, o), {});
  const secs = (+parts.hour) * 3600 + (+parts.minute) * 60 + (+parts.second);
  return (86400 - secs) * 1000;
}

/** Fuehrt fn einmal aus und sperrt den Knopf, bis die Anfrage fertig ist (kein Doppeltippen). */
export function guard(fn) {
  let running = false;
  return async (e) => {
    if (running) return;
    running = true;
    const btn = e && e.currentTarget instanceof HTMLElement ? e.currentTarget : null;
    if (btn) btn.disabled = true;
    try { await fn(e); } finally { running = false; if (btn && btn.isConnected) btn.disabled = false; }
  };
}

// Ton auf dem iPhone freischalten (erste Beruehrung)
for (const ev of ['pointerdown', 'keydown', 'touchend']) window.addEventListener(ev, unlockAudio, { once: true, capture: true, passive: true });

/** Solange ein 3D-Spiel offen ist, steht die App dahinter still und wird nicht gezeichnet. Verschwindet das Spiel, egal wie, ist sie sofort wieder da. */
let gameEye = null;
export function inGame() {
  const on = !!document.querySelector('.g3.ready:not(.out)'); document.documentElement.classList.toggle('ingame', on);
  if (on && !gameEye) { gameEye = new MutationObserver(inGame); gameEye.observe(document.body, { childList: true }); } else if (!on && gameEye) { gameEye.disconnect(); gameEye = null; }
}
