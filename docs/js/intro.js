// Intro im Stil der Superbuch-Kurzfilme: das Album leuchtet golden im Dunkeln, zittert, springt auf,
// Licht explodiert, Seiten flattern, ein Lichtwirbel zieht einen hinein, aus dem Weiss erscheint die Startseite.
import { h, sfx, buzz, sleep } from './ui.js?v=1796570244';
import { spreadUrl, fill } from './images.js?v=1796570244';

export function playIntro() {
  return new Promise((resolve) => {
    const canvas = h('canvas');
    const cover = h('div.icover', {}, fill(h('img', { alt: '' }), spreadUrl('cover')));
    const pages = Array.from({ length: 7 }, () => h('div.ipage'));
    const ib = h('div.ib', {}, ...pages, cover);
    const bookwrap = h('div.bookwrap', {}, ib);
    const glow = h('div.glow');
    const vortex = h('div.vortex');
    const white = h('div.white');
    const title = h('div.ititle', {}, h('div.display', {}, 'GRIZZLYS'), h('div.label', {}, 'Stickeralbum · Saison 26/27'));
    const skip = h('div.skip', {}, 'TIPPEN ZUM ÜBERSPRINGEN');
    const el = h('div.intro', {}, canvas, glow, bookwrap, vortex, title, white, skip);
    document.body.append(el);
    let done = false, raf = 0;

    // Zauberstaub
    const ctx = canvas.getContext('2d');
    const dpr = Math.min(2, devicePixelRatio || 1);
    const resize = () => { canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); };
    resize();
    const dust = Array.from({ length: 70 }, () => ({ a: Math.random() * 6.28, r: 80 + Math.random() * Math.min(innerWidth, innerHeight) * 0.45, s: 0.002 + Math.random() * 0.006, z: Math.random() }));
    let suck = 0;
    (function frame() {
      ctx.clearRect(0, 0, innerWidth, innerHeight);
      const cx = innerWidth / 2, cy = innerHeight / 2;
      for (const d of dust) {
        d.a += d.s * (1 + suck * 8);
        d.r *= 1 - suck * 0.03;
        if (d.r < 5) d.r = 60 + Math.random() * Math.min(innerWidth, innerHeight) * 0.45;
        const x = cx + Math.cos(d.a) * d.r, y = cy + Math.sin(d.a) * d.r * 0.6;
        ctx.globalAlpha = 0.4 + d.z * 0.6;
        ctx.fillStyle = d.z > 0.5 ? '#ffdb8a' : '#ff9e2e';
        ctx.beginPath(); ctx.arc(x, y, 0.8 + d.z * 2.2, 0, 6.28); ctx.fill();
      }
      raf = requestAnimationFrame(frame);
    })();

    const finish = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(raf);
      el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 450 }).finished.then(() => el.remove());
      resolve();
    };
    el.addEventListener('click', finish);

    (async () => {
      sfx('intro', 0.9);
      // 1) schwebt golden leuchtend
      ib.animate([{ transform: 'translateY(20px) scale(.92)', filter: 'brightness(.4)' }, { transform: 'translateY(-6px) scale(1)', filter: 'brightness(1)' }],
        { duration: 1200, easing: 'ease-out', fill: 'forwards' });
      await sleep(1150); if (done) return;
      // 2) zittert immer staerker
      for (let k = 0; k < 7; k++) {
        const a = 1 + k;
        ib.animate([{ transform: `translate(${-a}px, ${a / 2}px) rotate(${-a / 3}deg)` }, { transform: `translate(${a}px, ${-a / 2}px) rotate(${a / 3}deg)` }],
          { duration: 70, iterations: 2, direction: 'alternate' });
        buzz(10 + k * 8);
        await sleep(95); if (done) return;
      }
      // 3) springt auf, Licht explodiert
      cover.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-165deg)' }], { duration: 650, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'forwards' });
      glow.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.2)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(3)' }],
        { duration: 700, easing: 'ease-out', fill: 'forwards' });
      buzz([80, 30, 120]);
      await sleep(450); if (done) return;
      // 4) Seiten flattern im Sturm
      pages.forEach((p, k) => p.animate([{ transform: 'rotateY(0)' }, { transform: 'rotateY(-170deg)' }],
        { duration: 420, delay: k * 110, easing: 'ease-in-out', fill: 'forwards' }));
      title.animate([{ opacity: 0, transform: 'translateY(20px)' }, { opacity: 1, transform: 'none' }], { duration: 500, fill: 'forwards' });
      await sleep(900); if (done) return;
      // 5) Lichtwirbel zieht hinein
      suck = 1;
      vortex.animate([{ opacity: 0, transform: 'translate(-50%,-50%) scale(.05) rotate(0)' }, { opacity: 1, transform: 'translate(-50%,-50%) scale(1) rotate(540deg)' }],
        { duration: 1100, easing: 'ease-in', fill: 'forwards' });
      bookwrap.animate([{ transform: 'scale(1)' }, { transform: 'scale(2.6) rotate(-14deg)', opacity: 0 }], { duration: 1000, easing: 'ease-in', fill: 'forwards' });
      await sleep(700); if (done) return;
      white.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 450, fill: 'forwards' });
      await sleep(500);
      finish();
    })();
  });
}
