// Kino-Intro (ca. 6 s, Antippen ueberspringt):
// 1) Lichtblitz zieht durchs Dunkel, das Grizzlys-Logo knallt mit Druckwelle und Funken herein.
// 2) Das Album fliegt aus der Tiefe heran, leuchtet golden, zittert, Licht dringt aus den Kanten.
// 3) Der Deckel springt auf, Lichtstrahlen explodieren, die echten Albumseiten flattern im Sturm.
// 4) Titel mit Glanz, dann zieht ein Lichtwirbel einen ins Buch und aus dem Weiss erscheint die Startseite.
import { h, buzz, sleep, soundEnabled } from './ui.js?v=1798044513';
import { spreadUrl, fill } from './images.js?v=1798044513';
import { playIntroScore } from './audio.js?v=1798044513';
import { canGL, lowPower } from './gl.js?v=1798044513';
import { duck } from './music.js?v=1798044513';

const PAGES = 6;

export function playIntro() {
  return new Promise((resolve) => {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const canvas = h('canvas.i-fx');
    const flare = h('div.i-flare');
    const shock = h('div.i-shock');
    const logo = h('img.i-logo', { src: 'icons/grizzlys-badge.png', alt: '' });
    const logoTxt = h('div.i-logotxt', {}, ...'UNIHOCKEY GRIZZLYS'.split('').map((ch) => h('span', {}, ch === ' ' ? ' ' : ch)));
    const logoWrap = h('div.i-logowrap', {}, logo, logoTxt);

    // Buch mit echten Seiten: Vorderseite = rechte Haelfte von Doppelseite k-1, Rueckseite = linke Haelfte von k
    const half = (name, side) => {
      const d = h('div.i-half.' + side);
      spreadUrl(name).then((u) => { if (u) d.style.backgroundImage = `url("${u}")`; });
      return d;
    };
    const coverFront = h('div.i-face.front.cover', {}, fill(h('img', { alt: '' }), spreadUrl('cover')), h('div.i-sheen'));
    const leaves = [];
    for (let k = 0; k <= PAGES; k++) {
      const front = k === 0 ? coverFront : h('div.i-face.front', {}, half('spread' + (k - 1), 'right'));
      const back = h('div.i-face.back', {}, half('spread' + k, 'left'));
      const leaf = h('div.i-leaf', { style: { zIndex: String(100 - k) } }, front, back);
      leaves.push(leaf);
    }
    const under = h('div.i-under', {}, half('spread' + PAGES, 'right'));
    const leak = h('div.i-leak');
    const book = h('div.i-book', {}, leak, under, ...leaves, h('div.i-spine'));
    const shift = h('div.i-shift', {}, book);
    const bookWrap = h('div.i-bookwrap', {}, shift);
    const rays = h('div.i-rays');
    const burst = h('div.i-burst');
    const vortex = h('div.i-vortex');
    const title = h('div.i-title', {},
      h('div.i-kicker', {}, 'Saison 2026/27'),
      h('div.i-big', {}, 'STICKERALBUM'),
      h('div.i-line'));
    const white = h('div.i-white');
    const bars = [h('div.i-bar.top'), h('div.i-bar.bot')];
    const skip = h('div.i-skip', {}, 'Tippen zum Überspringen');
    const el = h('div.intro.intro2', {}, canvas, flare, rays, shock, logoWrap, bookWrap, burst, vortex, title, ...bars, white, skip);
    document.body.append(el);

    let done = false, raf = 0;
    let score = null, wipe = null;
    const shot = h('div.i-shot');
    const unduck = duck();

    // ---- Partikel (Glut, Staub, Funken) auf Canvas
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    let Wd = 0, Hd = 0;
    const resize = () => { Wd = innerWidth; Hd = innerHeight; canvas.width = Wd * dpr; canvas.height = Hd * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    addEventListener('resize', resize);
    const R = () => Math.min(Wd, Hd);
    const dust = Array.from({ length: 110 }, () => ({ a: Math.random() * 6.28, r: 60 + Math.random() * R() * 0.6, s: 0.001 + Math.random() * 0.005, z: Math.random() }));
    const embers = Array.from({ length: 60 }, () => ({ x: Math.random(), y: Math.random(), v: 0.0006 + Math.random() * 0.0016, z: Math.random(), w: Math.random() * 6.28 }));
    let sparksArr = [];
    let suck = 0, dustOn = 0;
    const spray = (n, power, colors) => {
      for (let i = 0; i < n; i++) {
        const a = Math.random() * Math.PI * 2, v = power * (0.3 + Math.random());
        sparksArr.push({ x: Wd / 2, y: Hd / 2, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, r: 1 + Math.random() * 2.6, c: colors[i % colors.length] });
      }
    };
    let last = performance.now();
    (function frame(now) {
      const dt = Math.min(2.5, (now - last) / 16.7); last = now;
      ctx.clearRect(0, 0, Wd, Hd);
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embers) {
        e.y -= e.v * dt; e.w += 0.02 * dt;
        if (e.y < -0.05) { e.y = 1.05; e.x = Math.random(); }
        const x = (e.x + Math.sin(e.w) * 0.01) * Wd, y = e.y * Hd;
        ctx.globalAlpha = 0.25 + e.z * 0.45;
        ctx.fillStyle = e.z > 0.6 ? '#ffb347' : '#ff6b00';
        ctx.beginPath(); ctx.arc(x, y, 0.6 + e.z * 1.6, 0, 6.28); ctx.fill();
      }
      if (dustOn > 0) {
        const cx = Wd / 2, cy = Hd / 2;
        for (const d of dust) {
          d.a += d.s * dt * (1 + suck * 10);
          d.r *= 1 - suck * 0.035 * dt;
          if (d.r < 4) d.r = 60 + Math.random() * R() * 0.6;
          const x = cx + Math.cos(d.a) * d.r, y = cy + Math.sin(d.a) * d.r * 0.62;
          ctx.globalAlpha = dustOn * (0.35 + d.z * 0.65);
          ctx.fillStyle = d.z > 0.5 ? '#ffe6a8' : '#ffad42';
          ctx.beginPath(); ctx.arc(x, y, 0.7 + d.z * 2.2, 0, 6.28); ctx.fill();
          if (suck) { ctx.strokeStyle = ctx.fillStyle; ctx.lineWidth = 0.8; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(cx + Math.cos(d.a - 0.08) * d.r * 1.04, cy + Math.sin(d.a - 0.08) * d.r * 0.65); ctx.stroke(); }
        }
      }
      sparksArr = sparksArr.filter((p) => p.life > 0);
      for (const p of sparksArr) {
        p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 0.12 * dt; p.vx *= 0.985; p.vy *= 0.985; p.life -= 0.016 * dt;
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.strokeStyle = p.c; ctx.lineWidth = p.r;
        ctx.beginPath(); ctx.moveTo(p.x, p.y); ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2); ctx.stroke();
      }
      ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
      raf = requestAnimationFrame(frame);
    })(last);

    const shake = (amp, dur = 380) => {
      const kf = []; for (let i = 0; i <= 10; i++) { const a = amp * (1 - i / 10); kf.push({ transform: `translate(${(Math.random() - 0.5) * 2 * a}px, ${(Math.random() - 0.5) * 2 * a}px)` }); }
      el.animate(kf, { duration: dur, easing: 'linear' });
    };
    const A = (node, kf, opt) => node.animate(kf, { fill: 'forwards', ...opt });

    const finish = () => {
      if (done) return;
      done = true;
      if (score) score.stop();
      unduck();
      removeEventListener('resize', resize);
      el.style.pointerEvents = 'none';
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 500, easing: 'ease-out' }).finished.then(() => { cancelAnimationFrame(raf); el.remove(); });
      resolve();
    };
    el.addEventListener('click', finish);
    if (reduce) { setTimeout(finish, 600); return; }

    (async () => {
      // 0) Halle: Licht an, Schuss, Tor (nur wenn das Gerät 3D gut kann und alles rasch geladen ist)
      if (canGL() && !lowPower()) {
        el.classList.add('pre'); el.prepend(shot); let late = false; const stop = () => done || late;
        const ready = import('./games3d.js?v=1798044513').then((m) => m.introShot(shot, stop)).catch(() => null);
        // Uhrzeit statt Bilder zählen: auch auf langsamen Geräten ist nach spätestens 9 Sekunden Schluss
        const T0 = performance.now(), guard = (async () => { while (performance.now() - T0 < 3500 && !shot.firstChild && !done) await sleep(100); if (!shot.firstChild) late = true; const T1 = performance.now(); while (performance.now() - T1 < 5500 && !late && !done && !wipe) await sleep(100); })();
        wipe = await Promise.race([ready, guard]); late = true; if (done) { if (wipe) wipe(); return; }
        el.classList.remove('pre'); A(white, [{ opacity: 1 }, { opacity: 0 }], { duration: 520, easing: 'ease-out' }); if (wipe) wipe(); shot.remove();
      }
      score = soundEnabled() ? playIntroScore() : null;
      // Kino-Balken fahren rein
      A(bars[0], [{ transform: 'translateY(-100%)' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
      A(bars[1], [{ transform: 'translateY(100%)' }, { transform: 'none' }], { duration: 500, easing: 'ease-out' });
      // 1) Lichtblitz
      A(flare, [{ transform: 'translateX(-120vw) scaleX(.3)', opacity: 0 }, { opacity: 1, offset: 0.3 }, { transform: 'translateX(120vw) scaleX(1.4)', opacity: 0 }], { duration: 700, easing: 'cubic-bezier(.6,0,.3,1)' });
      await sleep(430); if (done) return;
      // Logo knallt rein
      A(logo, [{ transform: 'scale(3.2)', opacity: 0, filter: 'blur(18px) brightness(3)' }, { transform: 'scale(.92)', opacity: 1, filter: 'blur(0) brightness(1.6)', offset: 0.7 }, { transform: 'scale(1)', opacity: 1, filter: 'blur(0) brightness(1)' }],
        { duration: 420, easing: 'cubic-bezier(.5,0,.3,1)' });
      await sleep(290); if (done) return;
      A(shock, [{ transform: 'translate(-50%,-50%) scale(.2)', opacity: 0.95 }, { transform: 'translate(-50%,-50%) scale(5)', opacity: 0 }], { duration: 750, easing: 'cubic-bezier(.1,.7,.3,1)' });
      shake(14); buzz([40, 20, 60]);
      spray(90, 11, ['#fff3c4', '#ffcc4d', '#ff6b00', '#ffffff']);
      [...logoTxt.children].forEach((s, i) => A(s, [{ opacity: 0, transform: 'translateY(14px) skewX(-12deg)' }, { opacity: 1, transform: 'none' }], { duration: 260, delay: 120 + i * 28, easing: 'ease-out' }));
      await sleep(1050); if (done) return;
      // 2) Logo geht, Album kommt
      A(logoWrap, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(-34vh) scale(.42)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.6,0,.4,1)' });
      dustOn = 1;
      A(bookWrap, [{ transform: 'translateZ(-1600px) rotateX(55deg) rotateZ(-18deg)', opacity: 0 }, { transform: 'translateZ(0) rotateX(8deg) rotateZ(0)', opacity: 1 }],
        { duration: 1100, easing: 'cubic-bezier(.15,.8,.25,1)' });
      A(leak, [{ opacity: 0 }, { opacity: 0.55 }], { duration: 1100 });
      await sleep(1050); if (done) return;
      // schwebt kurz und zittert immer staerker
      A(bookWrap, [{ transform: 'translateZ(0) rotateX(8deg)' }, { transform: 'translateZ(0) rotateX(2deg) translateY(-8px)' }], { duration: 500, easing: 'ease-in-out' });
      for (let k = 0; k < 6; k++) {
        const a = 1 + k * 1.2;
        book.animate([{ transform: `translate(${-a}px, ${a / 2}px) rotate(${-a / 3}deg)` }, { transform: `translate(${a}px, ${-a / 2}px) rotate(${a / 3}deg)` }], { duration: 60, iterations: 2, direction: 'alternate' });
        leak.style.opacity = String(0.55 + k * 0.08);
        buzz(8 + k * 6);
        await sleep(80); if (done) return;
      }
      // 3) Deckel springt auf, Licht explodiert
      A(leaves[0], [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-178deg)' }], { duration: 620, easing: 'cubic-bezier(.2,1.25,.4,1)' });
      A(shift, [{ transform: 'translateX(-50%)' }, { transform: 'translateX(0)' }], { duration: 620, easing: 'cubic-bezier(.2,1,.4,1)' });
      A(burst, [{ transform: 'translate(-50%,-50%) scale(.1)', opacity: 0 }, { transform: 'translate(-50%,-50%) scale(1)', opacity: 1, offset: 0.35 }, { transform: 'translate(-50%,-50%) scale(1.6)', opacity: 0.35 }], { duration: 1200, easing: 'ease-out' });
      A(rays, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.4) rotate(0)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(40deg)' }], { duration: 1600, easing: 'ease-out' });
      shake(18, 450); buzz([80, 30, 140]);
      spray(140, 15, ['#fffbe6', '#ffdb6b', '#ff9e2e', '#ffffff', '#3dc7ff']);
      await sleep(380); if (done) return;
      // Seiten flattern
      leaves.slice(1).forEach((l, i) => A(l, [{ transform: 'rotateY(0)' }, { transform: 'rotateY(-178deg)' }], { duration: 430, delay: i * 115, easing: 'cubic-bezier(.45,.05,.35,1)' }));
      leaves.slice(1).forEach((l, i) => setTimeout(() => { l.style.zIndex = String(200 + i); }, i * 115 + 200));
      setTimeout(() => { leaves[0].style.zIndex = '150'; }, 300);
      A(title, [{ opacity: 0, transform: 'translateY(26px) scale(.96)' }, { opacity: 1, transform: 'none' }], { duration: 600, delay: 250, easing: 'cubic-bezier(.2,.9,.3,1.2)' });
      await sleep(PAGES * 115 + 500); if (done) return;
      // 4) Lichtwirbel zieht hinein
      suck = 1;
      A(vortex, [{ opacity: 0, transform: 'translate(-50%,-50%) scale(.05) rotate(0)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(600deg)' }], { duration: 1100, easing: 'cubic-bezier(.5,0,.8,.6)' });
      A(bookWrap, [{ transform: 'translateZ(0) rotateX(2deg)', opacity: 1 }, { transform: 'translateZ(900px) rotateX(0) rotateZ(-20deg)', opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.6,0,.9,.4)' });
      A(title, [{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(1.6)', filter: 'blur(8px)' }], { duration: 700, easing: 'ease-in' });
      await sleep(720); if (done) return;
      A(white, [{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-in' });
      await sleep(420);
      finish();
    })();
  });
}
