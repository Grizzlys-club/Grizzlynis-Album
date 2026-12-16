// Skill-Challenge wie in der App: Aufgabe des Tages, Tagescode mit Fingern, Aufnahme, KI-Pruefung.
// Die KI (MediaPipe, laeuft komplett im Browser) prueft Punkt fuer Punkt:
//   1. Videolaenge  2. Tagescode (Finger am Anfang)  3. Du bist zu sehen  4. Bewegung  5. Ball bzw. Dauer
// Das Video wird nirgends gespeichert und nie hochgeladen. Der Server vergibt Aufgabe, Code und
// Einmal-Schluessel, zaehlt die Versuche (3 pro Tag) und prueft die Messwerte noch einmal selbst.
import { h, clear, toast, sfx, buzz, sparks, sleep } from './ui.js?v=1797416936';
import { rpc } from './sb.js?v=1797416936';
import { S, apply, errText } from './store.js?v=1797416936';
import { header } from './components.js?v=1797416936';

export const TASKS = [
  ['Ball hochhalten', 'Ball 10 Mal mit der Schaufel hochhalten, ohne dass er den Boden berührt.', 'Die KI zählt die Ballflüge: mindestens 10.', '⤴︎'],
  ['Slalom', 'Ball im Slalom um 5 Gegenstände (zum Beispiel Flaschen) führen, ohne einen zu berühren.', 'Mindestens 12 Sekunden in Bewegung, man muss dich ganz sehen.', '〰︎'],
  ['Die Acht', 'Ball 5 Runden in einer Acht um zwei Gegenstände führen.', 'Mindestens 15 Sekunden in Bewegung, man muss dich ganz sehen.', '∞'],
  ['Zielschiessen', '5 Schüsse auf ein Ziel (zum Beispiel ein Kissen oder ein Mini-Tor).', 'Die KI zählt die Schüsse: mindestens 5.', '◎'],
  ['Wandpässe', '10 Pässe gegen eine Wand. Den Ball jedes Mal sauber annehmen.', 'Die KI zählt die Ballflüge: mindestens 10.', '⇄'],
  ['Ballführung', 'Ball 20 Sekunden ohne Pause vor dem Körper von links nach rechts führen.', 'Mindestens 20 Sekunden in Bewegung, man muss dich ganz sehen.', '🏑'],
  ['Rückhand-Schüsse', '6 Schüsse mit der Rückhand auf ein Ziel.', 'Die KI zählt die Schüsse: mindestens 6.', '↩︎'],
  ['Lupfen', 'Ball 8 Mal mit dem Stock über einen kleinen Gegenstand lupfen (zum Beispiel einen Schuh).', 'Die KI zählt die Ballflüge: mindestens 8.', '↗︎'],
  ['Sprint mit Ball', '4 Mal hin und zurück sprinten (etwa 5 Meter) und dabei den Ball am Stock führen.', 'Mindestens 15 Sekunden in Bewegung, man muss dich ganz sehen.', '⚡'],
  ['Direktabnahme', 'Ball gegen die Wand spielen und 6 Mal direkt zurückschiessen, ohne ihn anzuhalten.', 'Die KI zählt die Ballflüge: mindestens 12 (hin und zurück).', '⚡'],
  ['Kreisel', 'Ball 5 Mal eng um dich selbst herumführen, einmal links und einmal rechts herum.', 'Mindestens 15 Sekunden in Bewegung, man muss dich ganz sehen.', '⟳'],
  ['Ballkontrolle', 'Ball 25 Sekunden auf engem Raum führen: vor, zurück, links, rechts.', 'Mindestens 25 Sekunden in Bewegung, man muss dich ganz sehen.', '▢'],
];

// ---------------------------------------------------------------- KI laden (einmal)
let aiP = null;
function loadAI(onStep) {
  if (!aiP) aiP = (async () => {
    const base = new URL('vendor/mediapipe/', location.href).href.replace(/\/$/, '');
    const mp = await import('../vendor/mediapipe/vision_bundle.mjs');
    onStep && onStep('KI-Motor startet …');
    const files = await mp.FilesetResolver.forVisionTasks(base);
    const make = (Cls, model, extra, delegate) => Cls.createFromOptions(files, {
      baseOptions: { modelAssetPath: `${base}/${model}`, delegate }, runningMode: 'VIDEO', ...extra,
    });
    // Probebild: die erste Berechnung ist auf iPhone/iPad sehr langsam (Grafikkarte wird eingerichtet).
    // Das passiert jetzt hier beim Laden und nicht erst nach dem Countdown.
    const probe = document.createElement('canvas'); probe.width = 96; probe.height = 96;
    const pc = probe.getContext('2d'); pc.fillStyle = '#777'; pc.fillRect(0, 0, 96, 96);
    let tstamp = 1;
    const ready = async (Cls, model, extra, label) => {
      onStep && onStep(label);
      for (const delegate of ['GPU', 'CPU']) {
        try {
          const m = await make(Cls, model, extra, delegate);
          const t = performance.now();
          m.detectForVideo(probe, tstamp++);
          if (delegate === 'GPU' && performance.now() - t > 4000) { m.close(); continue; }   // viel zu langsam -> CPU
          return m;
        } catch { /* nächste Variante */ }
      }
      throw new Error('ki_startet_nicht');
    };
    const pose = await ready(mp.PoseLandmarker, 'pose_landmarker_lite.task', { numPoses: 1, minPoseDetectionConfidence: 0.5, minTrackingConfidence: 0.5 }, 'Körper-Erkennung wird vorbereitet …');
    const hands = await ready(mp.HandLandmarker, 'hand_landmarker.task', { numHands: 2, minHandDetectionConfidence: 0.5 }, 'Hand-Erkennung wird vorbereitet …');
    return { pose, hands, ts: tstamp };
  })().catch((e) => { aiP = null; throw e; });
  return aiP;
}
export function preloadSkillAI() { loadAI().catch(() => {}); }

// ---------------------------------------------------------------- Finger zaehlen (wie in der App)
function fingerCount(lm) {
  const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
  const w = lm[0];
  let n = 0;
  for (const [tip, joint] of [[4, 2], [8, 6], [12, 10], [16, 14], [20, 18]]) if (d(lm[tip], w) > d(lm[joint], w) * 1.2) n++;
  return n;
}

// ---------------------------------------------------------------- Ballflug-Erkennung
// Kleine, runde, bewegte Flecken werden von Bild zu Bild verfolgt. Eine gleichmaessige Flugbahn
// ueber mehrere Bilder zaehlt als Ballflug (aehnlich der Flugbahn-Erkennung von Apple Vision).
class BallTracker {
  constructor() { this.W = 160; this.H = 120; this.prev = null; this.tracks = []; this.flights = []; this.c = document.createElement('canvas'); this.c.width = this.W; this.c.height = this.H; this.x = this.c.getContext('2d', { willReadFrequently: true }); }
  setBody(j) { this.joints = j; }
  step(video, t) {
    const { W, H, x } = this;
    x.drawImage(video, 0, 0, W, H);
    const d = x.getImageData(0, 0, W, H).data;
    const g = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8;
    const prev = this.prev; this.prev = g;
    if (!prev) return [];
    const m = new Uint8Array(W * H);
    let changed = 0;
    for (let i = 0; i < g.length; i++) if (Math.abs(g[i] - prev[i]) > 26) { m[i] = 1; changed++; }
    // Kamera wackelt oder zoomt (viel Bild aendert sich): dieses Bild nicht fuer den Ball verwenden
    if (changed > g.length * 0.12) { this.tracks = []; this.shaky = (this.shaky || 0) + 1; return []; }
    // Flecken finden
    const lab = new Int32Array(W * H), blobs = [], big = [];
    let id = 0; const st = [];
    for (let p = 0; p < m.length; p++) {
      if (!m[p] || lab[p]) continue;
      id++; let n = 0, sx = 0, sy = 0, x0 = W, y0 = H, x1 = 0, y1 = 0;
      st.push(p); lab[p] = id;
      while (st.length) {
        const q = st.pop(); const qx = q % W, qy = (q / W) | 0;
        n++; sx += qx; sy += qy; if (qx < x0) x0 = qx; if (qx > x1) x1 = qx; if (qy < y0) y0 = qy; if (qy > y1) y1 = qy;
        if (n > 400) continue;
        for (const r of [q - 1, q + 1, q - W, q + W]) if (r >= 0 && r < m.length && m[r] && !lab[r] && Math.abs((r % W) - qx) <= 1) { lab[r] = id; st.push(r); }
      }
      const bw = x1 - x0 + 1, bh = y1 - y0 + 1;
      if (n > 150) big.push([x0, y0, x1, y1]);
      else if (n >= 3 && n <= 110 && bw <= 24 && bh <= 24 && bw / bh < 5 && bh / bw < 5 && n / (bw * bh) > 0.22 && Math.min(bw, bh) <= 12) blobs.push({ x: sx / n, y: sy / n });   // Ball, auch als Wischspur bei schnellem Schuss
    }
    // Flecken direkt am Koerper (Bewegungsrauschen von Armen/Beinen) nicht als Ball zaehlen
    const near = (b) => big.some(([a, c, e, f]) => b.x > a - 3 && b.x < e + 3 && b.y > c - 3 && b.y < f + 3);
    const cand = blobs.filter((b) => !near(b));
    // Verfolgen
    const used = new Set();
    for (const tr of this.tracks) {
      const L = tr.pts[tr.pts.length - 1], P = tr.pts.length > 1 ? tr.pts[tr.pts.length - 2] : L;
      const px = L.x + (L.x - P.x), py = L.y + (L.y - P.y);
      let best = -1, bd = 20;
      cand.forEach((b, k) => { if (used.has(k)) return; const dd = Math.hypot(b.x - px, b.y - py); if (dd < bd) { bd = dd; best = k; } });
      if (best >= 0) { used.add(best); tr.pts.push({ ...cand[best], t, j: this.joints }); tr.miss = 0; } else tr.miss++;
    }
    cand.forEach((b, k) => { if (!used.has(k)) this.tracks.push({ pts: [{ ...b, t, j: this.joints }], miss: 0 }); });
    const ended = this.tracks.filter((tr) => tr.miss > 2);
    this.tracks = this.tracks.filter((tr) => tr.miss <= 2);
    for (const tr of ended) this.judge(tr);
    return cand;
  }
  judge(tr) {
    const p = tr.pts;
    if (p.length < 5) return;
    let path = 0, sharp = 0, steps = [];
    for (let i = 1; i < p.length; i++) { const s = Math.hypot(p[i].x - p[i - 1].x, p[i].y - p[i - 1].y); path += s; steps.push(s); }
    for (let i = 2; i < p.length; i++) {
      const a = Math.atan2(p[i - 1].y - p[i - 2].y, p[i - 1].x - p[i - 2].x), b = Math.atan2(p[i].y - p[i - 1].y, p[i].x - p[i - 1].x);
      let da = Math.abs(a - b); if (da > Math.PI) da = 2 * Math.PI - da;
      if (da > 1.2) sharp++;
    }
    const mean = path / steps.length;
    const still = steps.filter((s) => s < 0.6).length;
    // gleichmaessige Bahn: genug Weg, hoechstens eine scharfe Wende (Scheitelpunkt), kaum Stillstand
    // Der Ball muss nahe bei dir starten oder landen (Stock/Hand/Fuss), sonst zaehlt es nicht
    const nearBody = (q) => q.j && q.j.some((jt) => Math.hypot(jt.x - q.x / this.W, (jt.y - q.y / this.H) * 0.75) < 0.35);
    if (path >= 28 && mean >= 3 && sharp <= 1 && still <= 1 && (nearBody(p[0]) || nearBody(p[p.length - 1]))) {
      const t0 = p[0].t;
      if (!this.flights.some((f) => Math.abs(f - t0) < 0.3)) this.flights.push(t0);
    }
  }
  finish() { for (const tr of this.tracks) this.judge(tr); this.tracks = []; return this.flights.length; }
}

// ---------------------------------------------------------------- Bildschirm
export function skillScreen(nav) {
  const root = h('div.screen.skill2');
  const body = h('div.page.scroll');
  root.append(header('Skill-Challenge'), body);
  let info = null, cam = null;
  root.cleanup = () => { if (cam) cam.stop(); };

  async function intro() {
    clear(body).append(h('div.muted', { style: { padding: '30px' } }, 'Lade Aufgabe …'));
    loadAI().catch(() => {});   // KI schon im Hintergrund laden, dann startet die Aufnahme sofort
    try { info = await rpc('skill_info'); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); return; }
    const [title, text, tip, icon] = TASKS[info.task];
    const rule = info.rule;
    const steps = [
      ['⏱', 'Videolänge', `${rule.min + 2} bis 90 Sekunden`],
      ['✋', 'Tagescode', 'Am Anfang die Finger zeigen'],
      ['🧍', 'Du bist zu sehen', 'Von Kopf bis Fuss, 70 % der Zeit'],
      ['🏃', 'Bewegung', 'Ohne lange Pausen'],
      rule.check === 'flights' ? ['🏑', 'Schwünge mit dem Stock', 'Die KI sieht deine Schüsse/Pässe'] : ['🏑', 'Laufen mit dem Ball', 'Stock unten, du bewegst dich'],
      rule.check === 'flights' ? ['🟠', 'Ballflüge', `Mindestens ${rule.need}, passend zu deinen Schwüngen`] : ['⏳', 'Dauer', `Mindestens ${rule.min} Sekunden bei der Aufgabe`],
    ];
    const bar = h('div.sk-att', {}, [0, 1, 2].map((i) => h('i' + (i < info.left ? '.on' : ''))),
      h('span', {}, info.done ? 'Heute geschafft' : info.left === 0 ? 'Keine Versuche mehr heute' : `Noch ${info.left} ${info.left === 1 ? 'Versuch' : 'Versuche'} heute`));
    const go = h('button.btn.sk-rec', { disabled: info.done || info.left === 0 }, '● Video aufnehmen');
    go.addEventListener('click', start);
    clear(body).append(h('div.sk2', {},
      h('div.panel.sk-task', {},
        h('div.label', { style: { color: 'var(--lime)' } }, 'SKILL DES TAGES · +1 PÄCKLI'),
        h('div.sk-head', {}, h('div.sk-ic', {}, icon), h('h2.display', {}, title.toUpperCase())),
        h('p.sk-text', {}, text),
        h('p.small', { style: { color: 'var(--orange-hot)' } }, tip),
        h('div.label', { style: { marginTop: '14px' } }, 'SO WIRD GEPRÜFT'),
        h('div.sk-steps', {}, steps.map(([i, t, d], k) => h('div.sk-step', {}, h('b', {}, String(k + 1)), h('span', {}, i), h('div', {}, h('strong', {}, t), h('small', {}, d)))))),
      h('div.panel.sk-go', {},
        info.done ? h('div', { style: { textAlign: 'center' } }, h('div.display', { style: { fontSize: '40px', color: 'var(--lime)' } }, 'GESCHAFFT ✔︎'), h('p.muted', {}, 'Die nächste Aufgabe gibt es morgen.'))
          : h('div', {},
            h('div.label', {}, 'SO GEHT’S'),
            h('ol.sk-how', {},
              h('li', {}, 'Handy oder Laptop fest hinstellen, sodass man dich ganz sieht.'),
              h('li', {}, 'Nach dem Start: zuerst die Finger vom Tagescode 2 Sekunden in die Kamera halten.'),
              h('li', {}, 'Dann die Aufgabe machen, ohne Pause. Fertig? Auf Stopp tippen.'))),
        bar, go,
        h('p.small.muted', {}, '🔒 Das Video wird nicht gespeichert und nicht hochgeladen. Die KI läuft nur auf deinem Gerät.'))));
  }

  async function start() {
    // KI laden
    const ov = h('div.sk-load', {}, h('div.spinner'), h('div', {}, 'KI wird geladen …'));
    clear(body).append(ov);
    let ai;
    try { ai = await loadAI((t) => { ov.lastChild.textContent = t; }); }
    catch (e) { console.error(e); clear(body).append(h('div.error', { style: { padding: '20px' } }, 'Die KI konnte auf diesem Gerät nicht starten. Versuch es mit Chrome oder Safari (aktuell).')); return; }
    let att;
    try { att = await rpc('skill_start'); } catch (e) { toast(errText(e)); intro(); return; }
    record(ai, att);
  }

  async function record(ai, att) {
    const [title] = TASKS[att.task];
    const rule = att.rule;
    const video = h('video', { playsinline: true, muted: true, autoplay: true });
    video.muted = true; video.setAttribute('playsinline', '');
    const draw = h('canvas.sk-draw');
    const codeCard = h('div.sk-code', {}, h('small', {}, 'TAGESCODE'), h('div.display', {}, String(att.fingers)), h('span', {}, 'FINGER\nZEIGEN'));
    const big = h('div.sk-count');
    const rec = h('div.sk-recdot', {}, '● REC ', h('b', {}, '0:00'));
    const live = h('div.sk-live', {}, '');
    const stopB = h('button.btn.sk-stop', { disabled: true }, '■ Stopp');
    const flip = h('button.iconbtn.sk-flip', { title: 'Kamera wechseln' }, '⟲');
    const stage = h('div.sk-stage', {}, video, draw, codeCard, big, rec, live, h('div.sk-bottom', {}, flip, stopB));
    clear(body).append(stage);
    let facing = 'environment', stream = null, running = true, t0 = 0;
    async function openCam() {
      if (stream) stream.getTracks().forEach((t) => t.stop());
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: facing, width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      video.srcObject = stream; video.classList.toggle('mirror', facing === 'user');
      await video.play().catch(() => {});
    }
    try { await openCam(); } catch { toast('Kamera nicht erlaubt. Erlaube sie in den Browser-Einstellungen.', 5000); intro(); return; }
    cam = { stop: () => { running = false; if (stream) stream.getTracks().forEach((t) => t.stop()); } };
    flip.addEventListener('click', async () => { if (t0) return; facing = facing === 'user' ? 'environment' : 'user'; try { await openCam(); } catch { /* */ } });

    // erst wenn die Kamera wirklich Bilder liefert
    for (let i = 0; i < 40 && video.readyState < 2; i++) await sleep(100);
    if (video.readyState < 2) { toast('Die Kamera liefert kein Bild. Bitte nochmals versuchen.', 5000); cam.stop(); intro(); return; }
    // Countdown
    for (const n of [3, 2, 1]) { big.textContent = n; sfx('tick', 0.9); buzz(20); await sleep(900); }
    big.textContent = ''; sfx('pop');
    t0 = performance.now();
    const ctx = draw.getContext('2d');
    const ball = new BallTracker();
    const poseSamples = []; let lastPose = 0, lastHand = 0, lastBall = 0, codeHits = 0, handSamples = 0, frames = 0, lastSec = -1, errors = 0, bl = [];
    let ts = ai.ts || 1;   // streng steigende Zeitstempel für die KI
    const swings = []; let prevW = null, lastSwing = -9;
    let hipPath = 0, prevHip = null, lowHands = 0, handChecks = 0;
    const swingMin = att.task === 0 || att.task === 7 ? 0.9 : 1.6;   // Handgelenk-Tempo (Bildbreiten pro Sekunde)
    stopB.addEventListener('click', () => { running = false; });

    await new Promise((done) => {
      const loop = () => {
        if (!running) return done();
        const now = performance.now(), sec = (now - t0) / 1000;
        if (sec > 90) { running = false; return done(); }
        try {
          if (Math.floor(sec) !== lastSec) { lastSec = Math.floor(sec); rec.lastChild.textContent = `${Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`; }
          if (sec >= rule.min + 2) stopB.disabled = false;
          if (sec > 6) codeCard.classList.add('small');
          if (video.readyState >= 2) {
            // Ball (etwa 20 mal pro Sekunde, schont den Akku)
            if (now - lastBall > 45) { lastBall = now; bl = ball.step(video, sec); }
            // Körper (etwa 8 mal pro Sekunde)
            if (now - lastPose > 120) {
              lastPose = now;
              const r = ai.pose.detectForVideo(video, ts++);
              const lm = r.landmarks && r.landmarks[0];
              const vis = lm ? lm.filter((p) => (p.visibility ?? 1) > 0.5).length : 0;
              const ok = !!lm && vis >= 10 && (lm[0].visibility ?? 1) > 0.5 && [25, 26, 27, 28].some((k) => (lm[k].visibility ?? 1) > 0.5);
              poseSamples.push({ t: sec, ok, lm: ok ? [15, 16, 27, 28].map((k) => ({ x: lm[k].x, y: lm[k].y, v: lm[k].visibility ?? 1 })) : null });
              ball.setBody(ok ? [15, 16, 19, 20, 27, 28, 31, 32].filter((k) => (lm[k].visibility ?? 1) > 0.4).map((k) => ({ x: lm[k].x, y: lm[k].y })) : null);
              if (ok) {
                // Schwung: Handgelenke bewegen sich schnell (Schuss, Pass, Hochhalten)
                const wr = [lm[15], lm[16]];
                if (prevW) {
                  const dt = Math.max(sec - prevW.t, 0.05);
                  const v = Math.max(...wr.map((w, i) => Math.hypot(w.x - prevW.w[i].x, w.y - prevW.w[i].y) / dt));
                  if (v > swingMin && sec - lastSwing > 0.35) { swings.push(sec); lastSwing = sec; }
                }
                prevW = { t: sec, w: wr.map((w) => ({ x: w.x, y: w.y })) };
                // Laufweg der Hüfte und Stockhaltung (Hände unter den Schultern)
                const hip = { x: (lm[23].x + lm[24].x) / 2, y: (lm[23].y + lm[24].y) / 2 };
                if (prevHip) hipPath += Math.hypot(hip.x - prevHip.x, hip.y - prevHip.y);
                prevHip = hip;
                handChecks++; if (Math.min(lm[15].y, lm[16].y) > Math.min(lm[11].y, lm[12].y)) lowHands++;
              }
              frames++;
              drawPose(ctx, draw, video, lm, bl, facing === 'user');
            }
            // Hände für den Tagescode (erste 6 Sekunden)
            if (sec < 6 && now - lastHand > 220) {
              lastHand = now;
              const r = ai.hands.detectForVideo(video, ts++);
              const counts = (r.landmarks || []).map(fingerCount);
              if (counts.length) handSamples++;
              if (counts.includes(att.fingers) || (counts.length === 2 && counts[0] + counts[1] === att.fingers)) { codeHits++; if (codeHits === 2) { sfx('shine', 0.6); codeCard.classList.add('ok'); } }
            }
            const shown = rule.check === 'flights' ? ball.flights.filter((f) => swings.some((w) => Math.abs(w - f) < 0.7)).length : 0;
            live.textContent = rule.check === 'flights' ? `Ballflüge: ${shown} / ${rule.need}` : `In Bewegung: ${Math.floor(sec)} s / ${rule.min} s`;
          }
        } catch (e) {
          // Ein Fehler darf die Aufnahme nie anhalten
          if (++errors > 25) { running = false; return done(); }
        }
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    });
    const seconds = (performance.now() - t0) / 1000;
    cam.stop();
    const flights = ball.finish();

    // Auswertung wie in der App
    const visible = poseSamples.length ? poseSamples.filter((p) => p.ok).length / poseSamples.length : 0;
    const okS = poseSamples.filter((p) => p.ok);
    const spaced = []; let lastT = -9;
    for (const p of okS) if (p.t - lastT >= 0.9) { spaced.push(p); lastT = p.t; }
    let moves = [], active = 0;
    for (let i = 1; i < spaced.length; i++) {
      const step = [];
      for (let k = 0; k < 4; k++) { const a = spaced[i - 1].lm[k], b = spaced[i].lm[k]; if (a.v > 0.5 && b.v > 0.5) step.push(Math.hypot(a.x - b.x, a.y - b.y)); }
      if (step.length && Math.max(...step) > 0.02) active++;
      moves.push(...step);
    }
    const movement = moves.length ? moves.reduce((a, b) => a + b, 0) / moves.length : 0;
    const activeShare = active / Math.max(spaced.length - 1, 1);
    // Nur Ballflüge zählen, die zu einem Schwung von dir passen (kein Zufall durch andere Bewegungen)
    const matched = ball.flights.filter((f) => swings.some((w) => Math.abs(w - f) < 0.7)).length;
    const report = { seconds: Math.round(seconds * 10) / 10, codeHits, visible: +visible.toFixed(3), active: +activeShare.toFixed(3), movement: +movement.toFixed(4),
      flights: matched, rawFlights: flights, swings: swings.length, hipPath: +hipPath.toFixed(3), lowHands: handChecks ? +(lowHands / handChecks).toFixed(3) : 0, frames };
    judge(att, rule, report, title);
  }

  async function judge(att, rule, rep, title) {
    const checks = [
      ['Videolänge', rep.seconds >= rule.min + 2 && rep.seconds <= 90, `${Math.floor(rep.seconds)} s (nötig: ${rule.min + 2} bis 90 s)`,
        rep.seconds > 90 ? 'Das Video ist zu lang. Höchstens 90 Sekunden.' : `Das Video ist zu kurz. Für diese Aufgabe braucht es mindestens ${rule.min + 2} Sekunden.`],
      [`Tagescode (${att.fingers} Finger)`, rep.codeHits >= 2, rep.codeHits >= 2 ? 'Erkannt' : 'Nicht erkannt',
        `Zeig gleich am Anfang ${att.fingers} Finger deutlich in die Kamera (2 Sekunden halten), dann mach die Aufgabe.`],
      ['Du bist zu sehen', rep.visible >= 0.7, `${Math.round(rep.visible * 100)} % der Zeit (nötig: 70 %)`,
        'Ich sehe dich nicht gut genug. Stell das Gerät so hin, dass man dich die ganze Zeit von Kopf bis Fuss sieht.'],
      ['Bewegung', rep.active >= 0.6 && rep.movement >= 0.025, `${Math.round(rep.active * 100)} % der Zeit aktiv (nötig: 60 %)`,
        'Da bewegt sich zu wenig oder es gibt lange Pausen. Mach die ganze Aufgabe ohne Unterbruch vor der Kamera.'],
      rule.check === 'flights'
        ? ['Schwünge mit dem Stock', rep.swings >= Math.ceil(rule.need * 0.8), `${rep.swings} erkannt (nötig: ${Math.ceil(rule.need * 0.8)})`,
          'Ich sehe zu wenige Bewegungen mit dem Stock. Mach die Übung so, dass man deine Arme gut sieht.']
        : ['Laufen mit dem Ball', rep.hipPath >= 0.04 * rule.min && rep.lowHands >= 0.6, `Weg ${Math.round(rep.hipPath * 100)} · Stock unten ${Math.round(rep.lowHands * 100)} %`,
          'Du musst dich bei der Übung richtig bewegen und den Stock unten am Ball führen.'],
      rule.check === 'flights'
        ? ['Ballflüge', rep.flights >= rule.need, `${rep.flights} von ${rule.need}`, `Ich habe ${rep.flights} von ${rule.need} Ballflügen gezählt, die zu deinen Schwüngen passen. Stell das Gerät fest hin, film von der Seite und sorge für gutes Licht.`]
        : ['Dauer der Übung', rep.seconds >= rule.min, `${Math.floor(rep.seconds)} s`, 'Zu kurz bei der Aufgabe.'],
    ];
    const list = h('div.sk-checks');
    const head = h('div', { style: { textAlign: 'center' } }, h('div.spinner'), h('div.label', { style: { marginTop: '10px' } }, 'KI PRÜFT DEIN VIDEO'),
      h('p.muted', {}, 'Länge, Tagescode, Körper, Bewegung und Ball werden geprüft.'));
    clear(body).append(h('div.panel.sk-judge', {}, head, list));
    let firstFail = null;
    for (const [t, ok, d, why] of checks) {
      await sleep(550);
      if (firstFail) { list.append(h('div.sk-check.skip', {}, h('span', {}, '–'), h('b', {}, t), h('small', {}, 'nicht mehr geprüft'))); continue; }
      list.append(h('div.sk-check' + (ok ? '.ok' : '.no'), {}, h('span', {}, ok ? '✔︎' : '✖︎'), h('b', {}, t), h('small', {}, d)));
      sfx(ok ? 'pop' : 'tick', 0.7);
      if (!ok) firstFail = why;
    }
    let res = null;
    try { res = await rpc('skill_finish', { p_token: att.token, p_report: rep }); apply(res.state); }
    catch (e) { toast(errText(e)); }
    const approved = !!(res && res.approved) && !firstFail;
    head.replaceChildren(
      h('div.display', { style: { fontSize: '40px', color: approved ? 'var(--lime)' : '#ff5a4f' } }, approved ? 'SKILL GESCHAFFT' : 'NICHT GESCHAFFT'),
      h('p', {}, approved ? (rule.check === 'flights' ? `Stark! ${rep.flights} Ballflüge gezählt. Aufgabe geschafft. +1 Päckli!` : `Stark gemacht! Ich habe dich ${Math.floor(rep.seconds)} Sekunden bei der Aufgabe gesehen. +1 Päckli!`)
        : (firstFail || 'Die Prüfung auf dem Server hat nicht gepasst. Versuch es nochmals ehrlich.')));
    if (approved) { sfx('fanfare'); buzz([60, 40, 140]); sparks(innerWidth / 2, innerHeight / 3, { count: 140 }); }
    else sfx('tick');
    const left = att.left;
    list.after(h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center', marginTop: '16px', flexWrap: 'wrap' } },
      approved ? h('button.btn', { onclick: () => nav('packs') }, 'Päckli öffnen ⚡') : null,
      !approved && left > 0 ? h('button.btn', { onclick: intro }, `Nochmals versuchen (${left} übrig)`) : null,
      h('button.btn.ghost', { onclick: () => nav('home') }, 'Zur Startseite')));
  }

  intro();
  return root;
}

function drawPose(ctx, canvas, video, lm, balls, mirror) {
  const w = canvas.clientWidth, hgt = canvas.clientHeight;
  if (canvas.width !== w * 2) { canvas.width = w * 2; canvas.height = hgt * 2; }
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  ctx.clearRect(0, 0, w, hgt);
  // Video ist "cover" skaliert
  const vw = video.videoWidth || 1, vh = video.videoHeight || 1;
  const s = Math.max(w / vw, hgt / vh), ox = (w - vw * s) / 2, oy = (hgt - vh * s) / 2;
  const P = (p) => [mirror ? w - (ox + p.x * vw * s) : ox + p.x * vw * s, oy + p.y * vh * s];
  if (lm) {
    const E = [[11, 12], [11, 13], [13, 15], [12, 14], [14, 16], [11, 23], [12, 24], [23, 24], [23, 25], [25, 27], [24, 26], [26, 28]];
    ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(199,242,84,.9)'; ctx.shadowColor = '#c7f254'; ctx.shadowBlur = 8;
    for (const [a, b] of E) {
      if ((lm[a].visibility ?? 1) < 0.5 || (lm[b].visibility ?? 1) < 0.5) continue;
      const [x1, y1] = P(lm[a]), [x2, y2] = P(lm[b]);
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    }
    ctx.shadowBlur = 0; ctx.fillStyle = '#fff';
    for (const k of [0, 15, 16, 27, 28]) { if ((lm[k].visibility ?? 1) < 0.5) continue; const [x, y] = P(lm[k]); ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fill(); }
  }
  ctx.strokeStyle = '#ff9e2e'; ctx.lineWidth = 2;
  for (const b of balls || []) { const [x, y] = P({ x: b.x / 160, y: b.y / 120 }); ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.stroke(); }
}
