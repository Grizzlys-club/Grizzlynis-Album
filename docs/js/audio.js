// Sound-Engine: alle Geraeusche werden live mit Web Audio erzeugt (keine Verzoegerung, kein Knacksen),
// mit Kompressor und kurzem Hall fuer einen vollen, «teuren» Klang. Faellt auf die WAV-Dateien zurueck,
// wenn der Browser kein Web Audio kann.
let ac = null, out = null, verb = null, noiseBuf = null;

function init() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ac = new AC({ latencyHint: 'interactive' });
  const comp = ac.createDynamicsCompressor();
  comp.threshold.value = -14; comp.knee.value = 10; comp.ratio.value = 4; comp.attack.value = 0.003; comp.release.value = 0.2;
  const master = ac.createGain(); master.gain.value = 0.9;
  master.connect(comp).connect(ac.destination);
  out = master;
  // kurzer, heller Hall (Halle)
  verb = ac.createConvolver();
  const len = Math.floor(ac.sampleRate * 1.6), ir = ac.createBuffer(2, len, ac.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = ir.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2);
  }
  verb.buffer = ir;
  const vg = ac.createGain(); vg.gain.value = 0.32;
  verb.connect(vg).connect(master);
  noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
  return ac;
}

/** Haengt ein <audio>-Element an einen eigenen Lautstaerke-Regler (geht auch auf dem iPhone, wo audio.volume fest ist). */
export function mediaGain(el) {
  const c = init();
  if (!c || !c.createMediaElementSource) return null;
  try {
    const src = c.createMediaElementSource(el);
    const g = c.createGain(); g.gain.value = 0;
    src.connect(g).connect(c.destination);   // Musik nicht durch den Kompressor der Effekte
    return { gain: g.gain, ctx: c };
  } catch { return null; }
}

/** Muss einmal nach einer Beruehrung laufen (iPhone verlangt das). */
export function unlockAudio() {
  const c = init();
  if (c && c.state !== 'running') c.resume().catch(() => {});
  if (c) { const s = c.createBufferSource(); s.buffer = c.createBuffer(1, 1, 22050); s.connect(c.destination); s.start(); }
}

// ---------------- Bausteine
function env(g, t, a, peak, d, sustain = 0.0001) {
  g.gain.cancelScheduledValues(t);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0001, sustain), t + a + d);
}

function dest(wet) {
  const g = ac.createGain();
  g.connect(out);
  if (wet) { const w = ac.createGain(); w.gain.value = wet; g.connect(w).connect(verb); }
  return g;
}

function tone(t, { f = 440, f2 = null, type = 'sine', a = 0.005, d = 0.3, vol = 0.3, wet = 0, detune = 0, pan = 0 }) {
  const o = ac.createOscillator(); o.type = type; o.detune.value = detune;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const g = ac.createGain(); env(g, t, a, vol, d);
  let node = o.connect(g);
  if (pan && ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = pan; node = node.connect(p); }
  node.connect(dest(wet));
  o.start(t); o.stop(t + a + d + 0.05);
}

function noise(t, { type = 'bandpass', f = 2000, f2 = null, q = 1, a = 0.002, d = 0.2, vol = 0.3, wet = 0, rate = 1 }) {
  const s = ac.createBufferSource(); s.buffer = noiseBuf; s.playbackRate.value = rate;
  const fl = ac.createBiquadFilter(); fl.type = type; fl.Q.value = q;
  fl.frequency.setValueAtTime(f, t);
  if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + a + d);
  const g = ac.createGain(); env(g, t, a, vol, d);
  s.connect(fl).connect(g).connect(dest(wet));
  s.start(t, Math.random()); s.stop(t + a + d + 0.05);
}

/** Glocke/Glanzton aus mehreren Teiltoenen. */
function bell(t, f, vol = 0.12, d = 0.9, wet = 0.6, pan = 0) {
  tone(t, { f, type: 'sine', a: 0.002, d, vol, wet, pan });
  tone(t, { f: f * 2.01, type: 'sine', a: 0.002, d: d * 0.6, vol: vol * 0.45, wet, pan });
  tone(t, { f: f * 3.02, type: 'sine', a: 0.002, d: d * 0.35, vol: vol * 0.2, wet, pan });
}

/** Weicher Synth-Akkord (Blech-artig) */
function brass(t, f, len, vol = 0.09, wet = 0.4) {
  for (const det of [-9, 0, 9]) {
    const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = det;
    const fl = ac.createBiquadFilter(); fl.type = 'lowpass'; fl.Q.value = 0.8;
    fl.frequency.setValueAtTime(400, t); fl.frequency.exponentialRampToValueAtTime(3200, t + 0.08); fl.frequency.exponentialRampToValueAtTime(1400, t + len);
    const g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.03);
    g.gain.setValueAtTime(vol, t + len * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + len + 0.25);
    o.connect(fl).connect(g).connect(dest(wet));
    o.start(t); o.stop(t + len + 0.3);
  }
}

function boom(t, vol = 0.5) {
  tone(t, { f: 120, f2: 38, type: 'sine', a: 0.004, d: 0.7, vol });
  noise(t, { type: 'lowpass', f: 900, f2: 120, a: 0.002, d: 0.35, vol: vol * 0.5, wet: 0.3 });
}

const N = (semi) => 440 * Math.pow(2, (semi - 9) / 12);   // Halbtoene ab C4

// ---------------- Die Geraeusche
const SOUNDS = {
  // Unihockey: Schlag auf den Lochball, Pfosten, Jubel der Halle, Münze
  schuss(t, v) { noise(t, { type: 'bandpass', f: 1500, f2: 700, q: 1.6, a: 0.001, d: 0.05, vol: 0.9 * v }); tone(t, { f: 420, f2: 190, type: 'triangle', a: 0.001, d: 0.07, vol: 0.4 * v }); noise(t + 0.02, { type: 'bandpass', f: 700, f2: 2600, q: 1.2, a: 0.05, d: 0.25, vol: 0.12 * v }); },
  pfosten(t, v) { for (const [f, d, k] of [[1180, 0.7, 0.3], [2130, 0.45, 0.16], [3260, 0.3, 0.09]]) tone(t, { f, type: 'sine', a: 0.001, d, vol: k * v, wet: 0.5 }); noise(t, { type: 'bandpass', f: 2400, q: 2, a: 0.001, d: 0.04, vol: 0.5 * v }); },
  jubel(t, v) { for (let i = 0; i < 5; i++) noise(t + i * 0.05, { type: 'bandpass', f: 700 + i * 260, f2: 1000 + i * 300, q: 0.7, a: 0.22, d: 1.5 - i * 0.12, vol: 0.13 * v, wet: 0.7, rate: 0.7 + i * 0.12 }); for (let i = 0; i < 16; i++) noise(t + 0.25 + Math.random() * 1.1, { type: 'bandpass', f: 1500 + Math.random() * 1500, q: 2, a: 0.001, d: 0.03, vol: 0.12 * v, wet: 0.4 }); tone(t + 0.1, { f: 311, type: 'sawtooth', a: 0.05, d: 0.55, vol: 0.05 * v, wet: 0.5 }); tone(t + 0.1, { f: 415, type: 'sawtooth', a: 0.05, d: 0.55, vol: 0.05 * v, wet: 0.5 }); },
  muenze(t, v) { bell(t, 1568, 0.14 * v, 0.18, 0.2); bell(t + 0.07, 2093, 0.14 * v, 0.45, 0.35); },
  trommel(t, v) { for (const [d, k] of [[0, 1], [0.16, 0.7], [0.32, 1.2]]) { tone(t + d, { f: 150, f2: 46, a: 0.002, d: 0.42, vol: 0.5 * k * v, wet: 0.25 }); noise(t + d, { type: 'lowpass', f: 1400, f2: 200, a: 0.001, d: 0.12, vol: 0.3 * k * v, wet: 0.2 }); } },
  rakete(t, v) { noise(t, { type: 'bandpass', f: 400, f2: 4200, q: 0.9, a: 0.05, d: 0.55, vol: 0.5 * v, wet: 0.3 }); tone(t, { f: 160, f2: 900, type: 'sawtooth', a: 0.04, d: 0.5, vol: 0.12 * v }); boom(t + 0.58, 0.7 * v); },
  papier(t, v) { noise(t, { type: 'bandpass', f: 1400, f2: 2600, q: 0.9, a: 0.02, d: 0.16, vol: 0.22 * v }); },
  // Folie knistert unter dem Finger
  crackle(t, v) {
    for (let i = 0; i < 4; i++) noise(t + i * 0.014 + Math.random() * 0.008, { type: 'bandpass', f: 2200 + Math.random() * 4200, q: 4, a: 0.001, d: 0.022, vol: (0.2 + Math.random() * 0.2) * v });
    noise(t, { type: 'highpass', f: 5200, a: 0.004, d: 0.06, vol: 0.1 * v });
  },
  // Seite umblaettern: Papierrascheln, das hoeher wird, plus leiser Luftzug
  flip(t, v) {
    noise(t, { type: 'bandpass', f: 900, f2: 3800, q: 0.8, a: 0.03, d: 0.22, vol: 0.48 * v });
    noise(t + 0.05, { type: 'highpass', f: 4000, a: 0.01, d: 0.12, vol: 0.18 * v });
    noise(t + 0.18, { type: 'lowpass', f: 600, f2: 200, a: 0.005, d: 0.12, vol: 0.27 * v });
  },
  // Paeckli aufreissen: Folie knistert, dann reisst sie
  tear(t, v) {
    for (let i = 0; i < 14; i++) noise(t + i * 0.022 + Math.random() * 0.01, { type: 'bandpass', f: 2500 + Math.random() * 3000, q: 3, a: 0.001, d: 0.03, vol: (0.18 + Math.random() * 0.15) * v });
    noise(t + 0.06, { type: 'bandpass', f: 1500, f2: 5000, q: 0.7, a: 0.02, d: 0.28, vol: 0.455 * v });
  },
  rip(t, v) { SOUNDS.tear(t, v); boom(t + 0.3, 0.25 * v); },
  // Sticker aufkleben: satter, weicher Klatsch
  paste(t, v) {
    noise(t, { type: 'lowpass', f: 1800, f2: 300, a: 0.002, d: 0.09, vol: 0.675 * v });
    tone(t, { f: 180, f2: 70, a: 0.002, d: 0.12, vol: 0.525 * v });
    noise(t + 0.02, { type: 'highpass', f: 5000, a: 0.001, d: 0.04, vol: 0.12 * v });
  },
  // Knopf / Antippen: kurzer, runder Blubb
  pop(t, v) {
    tone(t, { f: 880, f2: 330, type: 'sine', a: 0.002, d: 0.09, vol: 0.512 * v });
    tone(t, { f: 1760, f2: 900, type: 'triangle', a: 0.001, d: 0.04, vol: 0.128 * v });
  },
  // Spannung (vor seltenen Karten / Glücksrad): Holzklick
  tick(t, v) {
    noise(t, { type: 'bandpass', f: 2600, q: 6, a: 0.001, d: 0.035, vol: 0.88 * v });
    tone(t, { f: 1250, f2: 900, type: 'square', a: 0.001, d: 0.02, vol: 0.11 * v });
  },
  // Neuer Sticker: glitzernder Aufwaerts-Lauf
  shine(t, v) {
    [0, 4, 7, 12, 16].forEach((s, i) => bell(t + i * 0.05, N(s + 12), 0.09 * v, 0.7, 0.7, (i - 2) * 0.25));
    noise(t, { type: 'highpass', f: 6000, f2: 12000, a: 0.08, d: 0.5, vol: 0.06 * v, wet: 0.6 });
  },
  // Spezial-/Legenden-Karte: Sog nach oben, dann grosser Schlag mit Akkord
  legend(t, v) {
    noise(t, { type: 'bandpass', f: 300, f2: 6000, q: 1.2, a: 1.1, d: 0.15, vol: 0.28 * v, wet: 0.5 });
    tone(t, { f: 110, f2: 880, type: 'sawtooth', a: 1.1, d: 0.1, vol: 0.05 * v, wet: 0.4 });
    const hit = t + 1.25;
    boom(hit, 0.6 * v);
    brass(hit, N(0), 0.9, 0.06 * v); brass(hit, N(4), 0.9, 0.05 * v); brass(hit, N(7), 0.9, 0.05 * v); brass(hit, N(12), 0.9, 0.04 * v);
    [12, 16, 19, 24, 28].forEach((s, i) => bell(hit + 0.05 + i * 0.06, N(s + 12), 0.08 * v, 1.2, 0.8));
  },
  // Gewonnen / Challenge: helles Dur-Arpeggio
  win(t, v) {
    [0, 4, 7, 12].forEach((s, i) => { bell(t + i * 0.085, N(s + 12), 0.12 * v, 0.6, 0.5); tone(t + i * 0.085, { f: N(s), type: 'triangle', a: 0.005, d: 0.25, vol: 0.06 * v }); });
    bell(t + 0.36, N(28), 0.08 * v, 1.0, 0.8);
  },
  // Abschluss Paeckli / grosse Momente: kleine Fanfare
  fanfare(t, v) {
    brass(t, N(7), 0.12, 0.07 * v); brass(t + 0.14, N(7), 0.12, 0.07 * v);
    brass(t + 0.28, N(12), 0.6, 0.06 * v); brass(t + 0.28, N(16), 0.6, 0.05 * v); brass(t + 0.28, N(19), 0.6, 0.05 * v);
    boom(t + 0.28, 0.3 * v);
    [24, 28, 31].forEach((s, i) => bell(t + 0.32 + i * 0.07, N(s), 0.06 * v, 1.0, 0.8));
  },
  // Start des Albums: Whoosh und Schlag
  intro(t, v) {
    noise(t, { type: 'bandpass', f: 200, f2: 4000, q: 0.9, a: 0.5, d: 0.25, vol: 0.3 * v, wet: 0.5 });
    boom(t + 0.62, 0.55 * v);
    brass(t + 0.62, N(-12), 1.0, 0.05 * v); brass(t + 0.62, N(-5), 1.0, 0.04 * v); brass(t + 0.62, N(0), 1.0, 0.04 * v);
    bell(t + 0.7, N(24), 0.07 * v, 1.4, 0.9);
  },
};

// ---------------- Gekaufte Klang-Pakete: gleiche Ereignisse, anderer Charakter
const sq = (t, f, d, v, type = 'square') => tone(t, { f, type, a: 0.001, d, vol: v });
const PACKS = {
  halle: { pop(t, v) { SOUNDS.schuss(t, v * 0.5); }, tick(t, v) { SOUNDS.pfosten(t, v * 0.35); }, paste(t, v) { noise(t, { type: 'lowpass', f: 1200, f2: 240, a: 0.001, d: 0.16, vol: 0.8 * v, wet: 0.7 }); tone(t, { f: 150, f2: 60, a: 0.001, d: 0.2, vol: 0.5 * v, wet: 0.5 }); }, win(t, v) { SOUNDS.jubel(t, v); SOUNDS.win(t + 0.1, v * 0.7); } },
  retro: { pop(t, v) { sq(t, 660, 0.05, 0.14 * v); sq(t + 0.05, 990, 0.07, 0.14 * v); }, tick(t, v) { sq(t, 1400, 0.03, 0.1 * v); }, paste(t, v) { sq(t, 300, 0.05, 0.16 * v); sq(t + 0.05, 200, 0.08, 0.16 * v); }, win(t, v) { [0, 4, 7, 12, 7, 12, 16].forEach((s, i) => sq(t + i * 0.075, N(s + 12), 0.08, 0.12 * v)); }, shine(t, v) { for (let i = 0; i < 8; i++) sq(t + i * 0.04, N(12 + i * 3), 0.05, 0.09 * v); }, flip(t, v) { sq(t, 240, 0.12, 0.08 * v, 'sawtooth'); }, fanfare(t, v) { [7, 7, 7, 12, 10, 12, 19].forEach((s, i) => sq(t + i * 0.11, N(s + 12), 0.12, 0.12 * v)); } },
  stadion: { pop(t, v) { tone(t, { f: 92, f2: 60, a: 0.001, d: 0.14, vol: 0.7 * v, wet: 0.4 }); }, tick(t, v) { noise(t, { type: 'highpass', f: 5000, a: 0.001, d: 0.05, vol: 0.4 * v, wet: 0.3 }); }, paste(t, v) { boom(t, 0.55 * v); }, win(t, v) { brass(t, N(-5), 0.35, 0.09 * v); brass(t, N(2), 0.35, 0.07 * v); brass(t + 0.4, N(-5), 0.7, 0.09 * v); brass(t + 0.4, N(2), 0.7, 0.07 * v); SOUNDS.jubel(t + 0.2, v); } },
  magie: { pop(t, v) { bell(t, N(28), 0.13 * v, 0.35, 0.7); }, tick(t, v) { bell(t, N(36), 0.09 * v, 0.14, 0.4); }, paste(t, v) { bell(t, N(12), 0.13 * v, 0.6, 0.8); bell(t + 0.05, N(19), 0.1 * v, 0.7, 0.8); }, win(t, v) { [0, 2, 4, 7, 9, 12, 16, 19, 24].forEach((s, i) => bell(t + i * 0.055, N(s + 12), 0.09 * v, 1.1, 0.9, (i - 4) * 0.2)); }, flip(t, v) { SOUNDS.flip(t, v * 0.6); bell(t + 0.08, N(31), 0.05 * v, 0.6, 0.9); } },
  disco: { pop(t, v) { tone(t, { f: 520, f2: 880, type: 'sawtooth', a: 0.002, d: 0.09, vol: 0.14 * v, wet: 0.3 }); }, tick(t, v) { noise(t, { type: 'highpass', f: 7000, a: 0.001, d: 0.04, vol: 0.35 * v }); }, paste(t, v) { tone(t, { f: 150, f2: 48, a: 0.001, d: 0.24, vol: 0.7 * v }); noise(t + 0.12, { type: 'highpass', f: 6500, a: 0.001, d: 0.06, vol: 0.3 * v }); }, win(t, v) { [0, 3, 7, 10, 12, 15].forEach((s, i) => { tone(t + i * 0.1, { f: N(s + 12), type: 'sawtooth', a: 0.004, d: 0.16, vol: 0.12 * v, wet: 0.4 }); if (i % 2 === 0) tone(t + i * 0.1, { f: 140, f2: 46, a: 0.001, d: 0.18, vol: 0.5 * v }); }); } },
  kino: { pop(t, v) { tone(t, { f: 70, f2: 40, a: 0.002, d: 0.22, vol: 0.7 * v, wet: 0.6 }); tone(t, { f: 700, f2: 350, a: 0.001, d: 0.05, vol: 0.12 * v }); }, tick(t, v) { tone(t, { f: 1900, f2: 1500, type: 'sine', a: 0.001, d: 0.03, vol: 0.2 * v, wet: 0.5 }); }, paste(t, v) { boom(t, 0.7 * v); noise(t, { type: 'bandpass', f: 500, f2: 120, a: 0.002, d: 0.5, vol: 0.25 * v, wet: 0.8 }); }, win(t, v) { boom(t, 0.6 * v); brass(t, N(-12), 1.3, 0.1 * v, 0.8); brass(t + 0.05, N(-5), 1.3, 0.08 * v, 0.8); brass(t + 0.5, N(0), 1.1, 0.08 * v, 0.8); brass(t + 0.5, N(4), 1.1, 0.06 * v, 0.8); } },
};
Object.assign(PACKS, {
  baer: { pop(t, v) { tone(t, { f: 150, f2: 82, type: 'sawtooth', a: 0.004, d: 0.13, vol: 0.2 * v, wet: 0.3 }); noise(t, { type: 'lowpass', f: 700, f2: 200, a: 0.002, d: 0.1, vol: 0.5 * v }); }, tick(t, v) { noise(t, { type: 'bandpass', f: 900, f2: 500, q: 2, a: 0.001, d: 0.05, vol: 0.6 * v }); }, paste(t, v) { boom(t, 0.5 * v); noise(t, { type: 'lowpass', f: 900, f2: 160, a: 0.002, d: 0.22, vol: 0.7 * v, wet: 0.5 }); }, win(t, v) { roar(t, v); boom(t + 0.05, 0.6 * v); }, fanfare(t, v) { roar(t, v); SOUNDS.fanfare(t + 0.5, v * 0.7); } },
  laser: { pop(t, v) { tone(t, { f: 1900, f2: 240, type: 'sawtooth', a: 0.001, d: 0.13, vol: 0.13 * v, wet: 0.4 }); }, tick(t, v) { tone(t, { f: 2600, f2: 1800, type: 'square', a: 0.001, d: 0.03, vol: 0.06 * v }); }, paste(t, v) { tone(t, { f: 90, f2: 900, type: 'sawtooth', a: 0.002, d: 0.16, vol: 0.12 * v, wet: 0.4 }); boom(t + 0.13, 0.35 * v); }, flip(t, v) { tone(t, { f: 300, f2: 1200, type: 'sine', a: 0.01, d: 0.18, vol: 0.12 * v, wet: 0.6 }); }, win(t, v) { for (let i = 0; i < 7; i++) tone(t + i * 0.07, { f: 1500 - i * 90, f2: 300 + i * 60, type: 'sawtooth', a: 0.001, d: 0.11, vol: 0.1 * v, wet: 0.5 }); [0, 7, 12, 19, 24].forEach((s, i) => tone(t + 0.5 + i * 0.05, { f: N(s), type: 'sawtooth', a: 0.01, d: 0.7, vol: 0.06 * v, wet: 0.7 })); } },
  beat: { pop(t, v) { tone(t, { f: 170, f2: 48, a: 0.001, d: 0.2, vol: 0.8 * v }); }, tick(t, v) { noise(t, { type: 'highpass', f: 7500, a: 0.001, d: 0.035, vol: 0.4 * v }); }, paste(t, v) { noise(t, { type: 'highpass', f: 1500, a: 0.001, d: 0.14, vol: 0.5 * v, wet: 0.3 }); tone(t, { f: 230, f2: 150, a: 0.001, d: 0.1, vol: 0.4 * v }); }, win(t, v) { for (const [d, k] of [[0, 0], [0.18, 2], [0.27, 2], [0.36, 1], [0.54, 0], [0.63, 0], [0.72, 1], [0.81, 2], [0.9, 2], [0.99, 1]]) { if (k === 0) tone(t + d, { f: 170, f2: 46, a: 0.001, d: 0.24, vol: 0.8 * v }); else if (k === 1) noise(t + d, { type: 'highpass', f: 1500, a: 0.001, d: 0.15, vol: 0.5 * v, wet: 0.3 }); else noise(t + d, { type: 'highpass', f: 7500, a: 0.001, d: 0.04, vol: 0.4 * v }); } brass(t + 0.99, N(0), 0.5, 0.07 * v); brass(t + 0.99, N(7), 0.5, 0.06 * v); } },
});
/** Bärengebrüll: tiefe Säge mit Rauschen, das auf- und wieder zugeht */
function roar(t, v = 1) { for (const [f, k] of [[78, 0.2], [117, 0.14], [61, 0.2]]) tone(t, { f: f * 1.5, f2: f * 0.72, type: 'sawtooth', a: 0.16, d: 1.0, vol: k * v, wet: 0.6 }); noise(t, { type: 'bandpass', f: 320, f2: 900, q: 0.8, a: 0.2, d: 0.9, vol: 0.75 * v, wet: 0.7 }); noise(t + 0.15, { type: 'lowpass', f: 1500, f2: 180, a: 0.1, d: 0.9, vol: 0.55 * v, wet: 0.6 }); }
Object.assign(SOUNDS, {
  gebruell(t, v) { roar(t, v); }, schlag(t, v) { boom(t, 0.9 * v); noise(t, { type: 'lowpass', f: 2200, f2: 200, a: 0.001, d: 0.4, vol: 0.5 * v, wet: 0.7 }); }, donner(t, v) { noise(t, { type: 'highpass', f: 2500, a: 0.001, d: 0.12, vol: 0.5 * v, wet: 0.5 }); noise(t + 0.04, { type: 'lowpass', f: 420, f2: 70, a: 0.02, d: 1.5, vol: 1.1 * v, wet: 0.8 }); boom(t + 0.05, 0.6 * v); },
  sog(t, v) { noise(t, { type: 'bandpass', f: 180, f2: 5200, q: 0.9, a: 1.3, d: 0.12, vol: 0.4 * v, wet: 0.5 }); tone(t, { f: 60, f2: 420, type: 'sawtooth', a: 1.3, d: 0.1, vol: 0.07 * v, wet: 0.5 }); }, zisch(t, v) { noise(t, { type: 'bandpass', f: 4200, f2: 500, q: 0.8, a: 0.03, d: 0.45, vol: 0.4 * v, wet: 0.5 }); }, akkord(t, v) { boom(t, 0.7 * v); for (const s of [-12, 0, 4, 7, 12]) brass(t, N(s), 1.5, 0.055 * v); [12, 16, 19, 24, 28].forEach((s, i) => bell(t + 0.06 + i * 0.05, N(s + 12), 0.06 * v, 1.2, 0.8)); },
  nebelhorn(t, v) { for (const [f, k] of [[174.6, 0.2], [220, 0.16], [87.3, 0.22]]) for (const q of [0.994, 1.006]) tone(t, { f: f * q * 0.97, f2: f * q, type: 'sawtooth', a: 0.05, d: 1.75, vol: k * 0.62 * v, wet: 0.55 }); noise(t, { type: 'bandpass', f: 900, q: 0.6, a: 0.04, d: 1.5, vol: 0.12 * v, wet: 0.4 }); },
  fauch(t, v) { noise(t, { type: 'lowpass', f: 500, f2: 2600, a: 0.09, d: 0.95, vol: 0.62 * v, wet: 0.4 }); noise(t, { type: 'bandpass', f: 260, f2: 700, q: 0.7, a: 0.05, d: 1.1, vol: 0.5 * v, wet: 0.3 }); }, laserhit(t, v) { for (let i = 0; i < 3; i++) tone(t + i * 0.09, { f: 2400 - i * 300, f2: 220, type: 'sawtooth', a: 0.001, d: 0.16, vol: 0.12 * v, wet: 0.45 }); },
  tanz(t, v) { for (let i = 0; i < 4; i++) { tone(t + i * 0.37, { f: 165, f2: 46, a: 0.001, d: 0.24, vol: 0.75 * v }); noise(t + i * 0.37 + 0.185, { type: 'highpass', f: 6500, a: 0.001, d: 0.05, vol: 0.3 * v }); } [0, 3, 5, 7, 10, 12, 10, 15].forEach((s, i) => tone(t + i * 0.185, { f: N(s), type: 'square', a: 0.003, d: 0.13, vol: 0.09 * v, wet: 0.3 })); },
  herz(t, v) { tone(t, { f: 72, f2: 42, a: 0.004, d: 0.16, vol: 0.9 * v }); tone(t + 0.2, { f: 62, f2: 38, a: 0.004, d: 0.2, vol: 0.7 * v }); }, glas(t, v) { for (let i = 0; i < 12; i++) bell(t + Math.random() * 0.25, 2200 + Math.random() * 4200, 0.05 * v, 0.25, 0.5); noise(t, { type: 'highpass', f: 4200, a: 0.001, d: 0.25, vol: 0.5 * v, wet: 0.4 }); },
});
let packName = '';
export const setSoundPack = (n) => { packName = PACKS[n] ? n : ''; };
export function previewPack(n) { const old = packName; packName = n; play('pop'); setTimeout(() => { packName = n; play('paste'); }, 420); setTimeout(() => { packName = n; play('win'); }, 900); setTimeout(() => { packName = old; }, 1000); }

/** Spielt ein Geraeusch. Gibt false zurueck, wenn Web Audio nicht geht (dann WAV-Ersatz). */
export function play(name, vol = 0.8) {
  const c = init();
  if (!c || !SOUNDS[name]) return false;
  if (c.state !== 'running') c.resume().catch(() => {});
  try { ((packName && PACKS[packName][name]) || SOUNDS[name])(c.currentTime + 0.005, Math.max(0, Math.min(1.2, vol / 0.8))); return true; }
  catch { return false; }
}

/** Ganze Intro-Musik passend zum Ablauf in intro.js. Gibt { stop } zurueck. */
export function playIntroScore() {
  const c = init();
  if (!c) return null;
  if (c.state !== 'running') c.resume().catch(() => {});
  const bus = ac.createGain(); bus.gain.value = 1; bus.connect(out);
  const prevOut = out; out = bus;           // alles vom Intro laeuft ueber eigenen Regler
  const t = c.currentTime + 0.05, v = 1;
  try {
    // Bass-Drone im Hintergrund
    tone(t, { f: N(-24), type: 'sawtooth', a: 1.2, d: 4.6, vol: 0.035, wet: 0.3 });
    tone(t, { f: N(-17), type: 'sine', a: 1.5, d: 4.4, vol: 0.06, wet: 0.2 });
    // 1) Lichtblitz + Logo-Schlag
    noise(t, { type: 'bandpass', f: 400, f2: 7000, q: 1, a: 0.4, d: 0.12, vol: 0.25, wet: 0.4 });
    boom(t + 0.72, 0.7 * v);
    brass(t + 0.72, N(-12), 0.9, 0.05); brass(t + 0.72, N(-5), 0.9, 0.045); brass(t + 0.72, N(0), 0.9, 0.04);
    [12, 19, 24].forEach((s, i) => bell(t + 0.78 + i * 0.07, N(s + 12), 0.07, 1.2, 0.8));
    // 2) Album fliegt heran (Whoosh), dann Zittern mit Ticks und Steigerung
    noise(t + 1.8, { type: 'bandpass', f: 250, f2: 2500, q: 0.9, a: 0.6, d: 0.4, vol: 0.22, wet: 0.5 });
    for (let k = 0; k < 6; k++) SOUNDS.tick(t + 2.85 + k * 0.08, 0.5 + k * 0.08);
    tone(t + 2.45, { f: N(-12), f2: N(12), type: 'sawtooth', a: 0.9, d: 0.05, vol: 0.04, wet: 0.5 });
    noise(t + 2.45, { type: 'bandpass', f: 500, f2: 6000, q: 1.4, a: 0.9, d: 0.05, vol: 0.18, wet: 0.5 });
    // 3) Deckel springt auf: grosser Schlag, Akkord, Glitzer
    const hit = t + 3.32;
    boom(hit, 0.8);
    brass(hit, N(0), 1.4, 0.06); brass(hit, N(4), 1.4, 0.05); brass(hit, N(7), 1.4, 0.05); brass(hit, N(12), 1.4, 0.045);
    [12, 16, 19, 24, 28, 31].forEach((s, i) => bell(hit + 0.05 + i * 0.055, N(s + 12), 0.075, 1.3, 0.85, (i - 2.5) * 0.25));
    // Seiten flattern
    for (let k = 0; k < 6; k++) SOUNDS.flip(hit + 0.38 + k * 0.115, 0.7);
    // 4) Sog und Lichtblitz
    noise(t + 4.9, { type: 'bandpass', f: 6000, f2: 300, q: 0.8, a: 0.15, d: 0.8, vol: 0.25, wet: 0.6 });
    tone(t + 4.9, { f: N(24), f2: N(-12), type: 'sine', a: 0.1, d: 0.8, vol: 0.06, wet: 0.6 });
    [24, 28, 31, 36].forEach((s, i) => bell(t + 5.85 + i * 0.05, N(s), 0.05, 1.6, 0.9));
  } finally { out = prevOut; }
  return {
    stop() {
      try { bus.gain.setTargetAtTime(0, ac.currentTime, 0.08); setTimeout(() => bus.disconnect(), 600); } catch { /* */ }
    },
  };
}
