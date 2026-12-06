// Extras: Tagesbelohnung, Abzeichen, Skill-Challenge (Kamera bleibt auf dem Geraet), Live-Tauschboerse.
import { h, clear, toast, modal, sfx, buzz, sparks, guard } from './ui.js?v=1796587851';
import { rpc } from './sb.js?v=1796587851';
import { S, apply, isPasted, count, pastedCount, level, errText, meta } from './store.js?v=1796587851';
import { header, stickerThumb } from './components.js?v=1796587851';
import { SECTIONS, TOTAL, GOLD_IDS, HOLO_IDS, LEGEND_IDS, ONE_OF_ONE, EVENT_IDS } from './data.js?v=1796587851';

// ---------------------------------------------------------------- Tagesbelohnung
export function dailyReward(nav) {
  const st = S.state.streak || 1;
  const pos = ((st - 1) % 7) + 1;
  modal((box, close) => {
    const days = Array.from({ length: 7 }, (_, i) => {
      const d = i + 1, done = d < pos, now = d === pos, big = d === 7;
      return h('div.dr-day' + (done ? '.done' : '') + (now ? '.now' : '') + (big ? '.big' : ''), {},
        h('small', {}, 'TAG ' + d), h('b', {}, big ? '★' : '3×'), h('span', {}, big ? 'Spezial' : 'Päckli'));
    });
    box.classList.add('daily');
    box.append(
      h('div.label', { style: { color: 'var(--orange-hot)' } }, 'TÄGLICHE BELOHNUNG'),
      h('h2.display.title', {}, `TAG ${st} IN FOLGE 🔥`),
      h('div.dr-row', {}, days),
      h('p.muted', {}, pos === 7 ? 'Wahnsinn! 7 Tage am Stück: du hast ein SPEZIAL-PÄCKLI mit garantiertem Spezial-Sticker!'
        : `Noch ${7 - pos} Tag${7 - pos === 1 ? '' : 'e'} bis zum Spezial-Päckli. Komm jeden Tag vorbei!`),
      h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' } },
        S.state.specialPacks > 0 ? h('button.btn.gold', { onclick: () => { close(); nav('packs', { special: true }); } }, '★ Spezial-Päckli öffnen') : null,
        h('button.btn', { onclick: () => { close(); nav('packs'); } }, 'Päckli öffnen ⚡')));
    sfx('win', 0.6);
    setTimeout(() => { const r = box.getBoundingClientRect(); sparks(r.left + r.width / 2, r.top + 40, { count: 60 }); }, 200);
  });
}

// ---------------------------------------------------------------- Abzeichen
const has = (ids) => ids.filter(isPasted).length;
const sectionDone = () => SECTIONS.slice(1).filter((s) => { for (let i = s.range[0]; i <= s.range[1]; i++) if (!isPasted(i)) return false; return true; }).length;
export const BADGES = [
  ['🎁', 'Erstes Päckli', 'Öffne dein erstes Päckli', () => [Math.min(1, S.state.opened), 1]],
  ['📒', 'Sammler', '50 Sticker eingeklebt', () => [Math.min(50, pastedCount()), 50]],
  ['📗', 'Profi-Sammler', '100 Sticker eingeklebt', () => [Math.min(100, pastedCount()), 100]],
  ['🏆', 'Album komplett', `Alle ${TOTAL} Sticker`, () => [pastedCount(), TOTAL]],
  ['👥', 'Team komplett', 'Eine Mannschaft vollständig', () => [Math.min(1, sectionDone()), 1]],
  ['⭐', 'Gold-Jäger', 'Ein Gold-Sticker eingeklebt', () => [Math.min(1, has(GOLD_IDS)), 1]],
  ['👑', 'Gold-König', 'Alle Gold-Sticker', () => [has(GOLD_IDS), GOLD_IDS.length]],
  ['🫧', 'Fizzy-Fan', 'Ein Fizzy-Bros-Sticker', () => [Math.min(1, has([156, 157, 158, 159])), 1]],
  ['🌈', 'Holo-Held', 'Ein Holo-Teamfoto', () => [Math.min(1, has(HOLO_IDS)), 1]],
  ['🔥', 'Legenden-Fan', 'Eine Legende eingeklebt', () => [Math.min(1, has(LEGEND_IDS)), 1]],
  ['💎', '1 von 1', 'Die einmalige Karte', () => [has([ONE_OF_ONE]), 1]],
  ['🎄', 'Weihnachts-Sammler', 'Alle Weihnachts-Sticker', () => [has(EVENT_IDS.weihnachten), 3]],
  ['📅', 'Treue Woche', '7 Tage in Folge', () => [Math.min(7, S.state.streak), 7]],
  ['🗓️', 'Treuer Grizzly', '30 Tage in Folge', () => [Math.min(30, S.state.streak), 30]],
  ['🚀', 'Level 10', 'Erreiche Level 10', () => [Math.min(10, level()), 10]],
  ['🏑', 'Skill-Profi', 'Skill-Aufgabe geschafft', () => [S.state.skillDone ? 1 : 0, 1]],
];
export const badgeCount = () => BADGES.filter(([, , , f]) => { const [a, b] = f(); return a >= b; }).length;

export function badgesScreen() {
  const root = h('div.screen');
  const body = h('div.page.scroll');
  body.append(
    h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px', margin: '4px 0 16px' } },
      h('div.display.num', { style: { fontSize: '44px' } }, `${badgeCount()}/${BADGES.length}`),
      h('div.muted', {}, 'Abzeichen gesammelt')),
    h('div.badges', {}, BADGES.map(([ic, t, d, f]) => {
      const [a, b] = f(); const ok = a >= b;
      return h('div.badge-card' + (ok ? '.ok' : ''), {},
        h('div.bi', {}, ic), h('b', {}, t), h('small', {}, d),
        h('div.sg-bar', {}, h('i', { style: { width: Math.round(Math.min(1, a / b) * 100) + '%' } })),
        h('span.bc', {}, ok ? 'GESCHAFFT' : `${a}/${b}`));
    })));
  root.append(header('Abzeichen'), body);
  return root;
}

// ---------------------------------------------------------------- Skill-Challenge im Browser
const TASKS = [
  ['Ball hochhalten', 'Ball 10 Mal mit der Schaufel hochhalten, ohne dass er den Boden berührt.', 'flights', 10, 5],
  ['Slalom', 'Ball im Slalom um 5 Gegenstände (z. B. Flaschen) führen.', 'move', 12, 12],
  ['Die Acht', 'Ball 5 Runden in einer Acht um zwei Gegenstände führen.', 'move', 15, 15],
  ['Zielschiessen', '5 Schüsse auf ein Ziel (z. B. Kissen oder Mini-Tor).', 'flights', 5, 6],
  ['Wandpässe', '10 Pässe gegen eine Wand, jedes Mal sauber annehmen.', 'flights', 10, 8],
  ['Ballführung', 'Ball 20 Sekunden ohne Pause von links nach rechts führen.', 'move', 20, 20],
  ['Rückhand-Schüsse', '6 Schüsse mit der Rückhand auf ein Ziel.', 'flights', 6, 8],
  ['Lupfen', 'Ball 8 Mal über einen kleinen Gegenstand lupfen.', 'flights', 8, 8],
  ['Sprint mit Ball', '4 Mal hin und zurück sprinten und den Ball führen.', 'move', 15, 15],
  ['Kreisel', 'Ball 5 Mal eng um dich herumführen, links und rechts.', 'move', 15, 15],
  ['Ballkontrolle', 'Ball 25 Sekunden auf engem Raum führen.', 'move', 25, 25],
];
const dayNo = () => Math.floor((Date.now() + 3600e3) / 864e5);

export function skillScreen(nav) {
  const idx = dayNo() % TASKS.length;
  const [title, text, type, goal, minSec] = TASKS[idx];
  const root = h('div.screen');
  const body = h('div.page.scroll');
  const video = h('video', { playsinline: true, muted: true, autoplay: true });
  video.muted = true; video.setAttribute('playsinline', '');
  const meter = h('div.sk-meter', {}, h('i'));
  const status = h('div.display', { style: { fontSize: '28px' } }, '');
  const info = h('div.muted', {}, '');
  let stream = null, raf = 0, running = false;
  const btn = h('button.btn', {}, S.state.skillDone ? 'Heute geschafft ✔︎' : 'Kamera starten 🎥');
  if (S.state.skillDone) btn.disabled = true;

  body.append(h('div.sk', {},
    h('div.sk-cam', {}, video, h('div.sk-overlay', {}, status, meter)),
    h('div.sk-side', {},
      h('div.label', { style: { color: 'var(--lime)' } }, 'SKILL DES TAGES · +1 PÄCKLI'),
      h('h2.display.title', {}, title.toUpperCase()),
      h('p', {}, text),
      h('p.muted.small', {}, type === 'flights' ? `Die Prüfung zählt Ballbewegungen: mindestens ${goal}.` : `Mindestens ${goal} Sekunden in Bewegung bleiben.`),
      h('p.small', { style: { color: 'var(--lime)' } }, '🔒 Das Video bleibt nur auf deinem Gerät. Nichts wird hochgeladen.'),
      info, btn)));

  async function start() {
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 640 } }, audio: false });
    } catch { toast('Kamera nicht erlaubt. Erlaube sie in den Browser-Einstellungen.', 4000); return; }
    video.srcObject = stream; await video.play().catch(() => {});
    running = true; btn.textContent = 'Läuft … Los geht\'s!'; btn.disabled = true;
    analyse();
  }
  function analyse() {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48;
    const x = c.getContext('2d', { willReadFrequently: true });
    let prev = null, moveTime = 0, peaks = 0, last = performance.now(), above = false, t0 = performance.now(), cool = 0;
    const loop = (now) => {
      if (!running) return;
      const dt = (now - last) / 1000; last = now;
      x.drawImage(video, 0, 0, 64, 48);
      const d = x.getImageData(0, 0, 64, 48).data;
      let diff = 0;
      if (prev) for (let i = 0; i < d.length; i += 4) diff += Math.abs(d[i] - prev[i]) + Math.abs(d[i + 1] - prev[i + 1]);
      prev = d.slice();
      const e = diff / (64 * 48 * 2 * 255);
      meter.firstChild.style.width = Math.min(100, e * 900) + '%';
      if (e > 0.025) moveTime += dt;
      cool -= dt;
      if (e > 0.06 && !above && cool <= 0) { peaks++; above = true; cool = 0.35; buzz(10); } else if (e < 0.035) above = false;
      const secs = (now - t0) / 1000;
      const val = type === 'flights' ? peaks : Math.floor(moveTime);
      status.textContent = `${val} / ${goal}`;
      info.textContent = `${Math.floor(secs)} s aufgenommen`;
      if (val >= goal && secs >= minSec) return success();
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
  }
  async function success() {
    running = false; stop();
    try {
      apply(await rpc('skill_claim', { p_task: idx }));
      sfx('fanfare'); sparks(innerWidth / 2, innerHeight / 2, { count: 120 });
      status.textContent = 'GESCHAFFT! +1 Päckli';
      btn.textContent = 'Heute geschafft ✔︎';
      toast('Skill geschafft! +1 Päckli', 3500);
    } catch (e) { toast(errText(e)); btn.disabled = false; btn.textContent = 'Nochmals'; }
  }
  function stop() { cancelAnimationFrame(raf); if (stream) stream.getTracks().forEach((t) => t.stop()); stream = null; }
  btn.addEventListener('click', guard(start));
  root.append(header('Skill-Challenge'), body);
  root.cleanup = () => { running = false; stop(); };
  return root;
}

// ---------------------------------------------------------------- Live-Tauschboerse
export function marketPanel(onOffer) {
  const box = h('div.market', {}, h('div.muted', {}, 'Lade Tauschbörse …'));
  (async () => {
    let list;
    try { list = await rpc('trade_market'); } catch (e) { clear(box).append(h('div.error', {}, errText(e))); return; }
    if (!list.length) { clear(box).append(h('div.muted', {}, 'Gerade passt niemand. Öffne Päckli und schau später wieder rein!')); return; }
    clear(box).append(...list.map((p) => h('div.mk-row.panel', {},
      h('div.mk-who', {}, h('b', {}, p.name || 'Mitglied'), h('small', {}, p.team || '')),
      h('div.mk-col', {}, h('small', {}, `HAT DOPPELT, DIR FEHLT (${p.they_have.length})`),
        h('div.mk-ids', {}, p.they_have.slice(0, 12).map((id) => h('span.mk-id.get', {}, '#' + id)))),
      h('div.mk-col', {}, h('small', {}, `DU HAST DOPPELT, IHM FEHLT (${p.i_have.length})`),
        h('div.mk-ids', {}, p.i_have.slice(0, 12).map((id) => h('span.mk-id.give', {}, '#' + id)))),
      p.they_have.length && p.i_have.length
        ? h('button.btn.small', { onclick: guard(() => onOffer(p.id, p.i_have[0], p.they_have[0])) }, `#${p.i_have[0]} ⇄ #${p.they_have[0]}`)
        : h('span.muted.small', {}, 'kein direkter Tausch'))));
  })();
  return box;
}
