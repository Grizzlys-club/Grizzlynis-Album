// Mini-Spiele (Penalty, Memory, Wer ist das?) und Glückssticker des Tages.
// XP gibt es je Spiel 1x pro Tag – der Server begrenzt die Punkte (Penalty max. 100, Memory max. 100).
import { h, clear, toast, sfx, buzz, sparks, modal, sleep } from './ui.js?v=1797429770';
import { rpc } from './sb.js?v=1797429770';
import { S, apply, meta, count, isPasted, errText, level, xp, xpNeeded } from './store.js?v=1797429770';
import { header, stickerThumb, firstTip } from './components.js?v=1797429770';
import { ALBUM_IDS, SECTIONS, sectionOf } from './data.js?v=1797429770';

// ------------------------------------------------------------------ Glückssticker
export function luckyDialog() {
  const id = S.state.lucky;
  if (!id) return;
  const m = meta(id), sec = sectionOf(id);
  modal((box, close) => {
    box.classList.add('lucky-box');
    box.append(
      h('div.label', { style: { color: '#7dff5a' } }, '🍀 GLÜCKSSTICKER DES TAGES'),
      h('div.lucky-card', {}, stickerThumb(id, { forceShow: true, height: 220 })),
      h('div.display', { style: { fontSize: '22px' } }, `Nr. ${id} · ${m.caption || ''}`),
      sec >= 0 ? h('small.muted', {}, SECTIONS[sec].title) : null,
      h('p', {}, S.state.luckyGot
        ? '✓ Du hast ihn heute schon gezogen und +150 XP bekommen. Morgen gibt es einen neuen!'
        : 'Ziehst du diesen Sticker heute in einem Päckli, bekommst du +150 XP. Jeden Tag ist ein anderer Sticker «heiss».'),
      h('button.btn', { onclick: close }, 'Alles klar'));
  });
}

// ------------------------------------------------------------------ Übersicht
export function gamesScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.games-page');
  root.append(header('Mini-Spiele'), body);
  firstTip('games', '🎮', 'Mini-Spiele', [
    'Jedes Spiel bringt einmal pro Tag XP – bis zu +100 XP.',
    'Danach kannst du so oft du willst zum Spass weiterspielen.',
    'Die XP helfen dir im Grizzly-Pass weiter.']);
  function render() {
    const g = S.state.games || {};
    const card = (key, icon, title, text, done, start) => h('button.panel.game-card' + (done ? '.done' : ''), { onclick: start },
      h('div.game-ic', {}, icon),
      h('div', {}, h('div.display', { style: { fontSize: '22px' } }, title), h('small.muted', {}, text),
        h('div.game-state', {}, done ? `✓ Heute gespielt · XP abgeholt (${key === 'penalty' ? g.penalty + ' Tore' : key === 'guess' ? g.guess + ' von 5 richtig' : '★'.repeat(g.memory)}). Du kannst nochmals zum Spass spielen.` : 'Heute noch XP holen!')));
    const lv = level();
    clear(body).append(
      h('div.panel.xp-info', {},
        h('b', {}, `Stufe ${lv}`), h('small.muted', {}, lv < 50 ? ` · noch ${xpNeeded(lv + 1) - xp()} XP bis zur nächsten Pass-Belohnung` : ' · Höchste Stufe!'),
        h('button.btn.ghost.small', { onclick: () => nav('pass'), style: { marginLeft: 'auto' } }, 'Zum Pass ›')),
      h('div.games-grid', {},
        card('penalty', '🥅', 'Penalty-Schiessen', '5 Schüsse. Ziel antippen, dann im richtigen Moment schiessen. Bis +100 XP.', g.penalty != null, () => penalty(render)),
        card('memory', '🧠', 'Sticker-Memory', 'Finde die Paare aus deinen Stickern. Je weniger Züge, desto mehr Sterne. Bis +100 XP.', g.memory != null, () => memory(render)),
        card('guess', '🕵️', 'Wer ist das?', 'Ein Sticker ist verschwommen – wer ist es? 5 Fragen, je +20 XP. Bis +100 XP.', g.guess != null, () => guess(render))));
  }
  render();
  return root;
}

async function finish(game, score) {
  try {
    const r = await rpc('game_finish', { p_game: game, p_score: score });
    apply(r);
    return r;
  } catch (e) { toast(errText(e)); return null; }
}

// ------------------------------------------------------------------ Penalty
function penalty(back) {
  const SHOTS = 5;
  let shot = 0, goals = 0, aim = -1, phase = 'aim', power = 0, dir = 1, raf = 0, last = 0;
  modal((box, close) => {
    box.classList.add('pen-box');
    const dots = h('div.pen-dots', {}, Array.from({ length: SHOTS }, () => h('i')));
    const msg = h('div.pen-msg', {}, 'Tippe auf die Ecke, in die du schiessen willst');
    const zones = Array.from({ length: 6 }, (_, i) => h('button.pen-zone', { onclick: () => pick(i), 'aria-label': 'Ziel ' + (i + 1) }));
    const keeper = h('div.pen-keeper', {}, h('i.head'), h('i.body'), h('i.arm.l'), h('i.arm.r'));
    const ball = h('div.pen-ball');
    const goal = h('div.pen-goal', {}, h('div.pen-net'), ...zones, keeper);
    const bar = h('div.pen-power', {}, h('i.zone'), h('b'));
    const shootBtn = h('button.btn.pen-shoot', { onclick: () => shoot(), disabled: true }, 'SCHUSS!');
    const field = h('div.pen-field', {}, goal, ball);
    box.append(h('div.pen-top', {}, h('div.display', { style: { fontSize: '22px' } }, '🥅 PENALTY'), dots), field, msg, bar, shootBtn,
      h('button.btn.ghost.small', { onclick: () => { cancelAnimationFrame(raf); close(); back(); } }, 'Beenden'));
    function pick(i) {
      if (phase !== 'aim') return;
      aim = i; phase = 'power'; sfx('tick', 0.5);
      zones.forEach((z, k) => z.classList.toggle('on', k === i));
      msg.textContent = 'Jetzt im grünen Bereich auf SCHUSS tippen!';
      shootBtn.disabled = false;
      power = 0; dir = 1; last = performance.now();
      const loop = (t) => {
        const dt = Math.min(50, t - last); last = t;
        power += dir * dt * (0.09 + shot * 0.015);       // wird mit jedem Schuss etwas schneller
        if (power >= 100) { power = 100; dir = -1; } if (power <= 0) { power = 0; dir = 1; }
        bar.lastChild.style.left = power + '%';
        if (phase === 'power') raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    async function shoot() {
      if (phase !== 'power') return;
      phase = 'fly'; cancelAnimationFrame(raf); shootBtn.disabled = true;
      const good = power >= 40 && power <= 80;
      const over = power > 90;
      // Torhüter: rät in etwa 3 von 10 Fällen die richtige Ecke, bei schwachem Schuss fast immer
      const guess = !good && !over ? aim : Math.random() < 0.3 ? aim : [0, 1, 2, 3, 4, 5].filter((k) => k !== aim)[Math.floor(Math.random() * 5)];
      const zr = zones[aim].getBoundingClientRect(), fr = field.getBoundingClientRect();
      const tx = zr.left + zr.width / 2 - fr.left, ty = (over ? zr.top - 40 : zr.top + zr.height / 2) - fr.top;
      ball.animate([{ left: '50%', top: '88%', transform: 'translate(-50%,-50%) scale(1)' }, { left: tx + 'px', top: ty + 'px', transform: 'translate(-50%,-50%) scale(.55)' }], { duration: 420, easing: 'cubic-bezier(.2,.7,.3,1)', fill: 'forwards' });
      const kx = (guess % 3) - 1, ky = guess < 3 ? -1 : 0;
      keeper.animate([{ transform: 'translateX(-50%)' }, { transform: `translateX(calc(-50% + ${kx * 110}%)) translateY(${ky * 25}%) rotate(${kx * 55}deg)` }], { duration: 380, easing: 'ease-out', fill: 'forwards' });
      sfx('pop', 0.8); buzz(30);
      await sleep(480);
      const saved = !over && guess === aim;
      const scored = !over && !saved;
      if (scored) { goals++; sfx('win', 0.7); sparks(fr.left + tx, fr.top + ty, { count: 50 }); msg.textContent = 'TOOOR! 🎉'; }
      else msg.textContent = over ? 'Drüber! Zu viel Kraft.' : 'Gehalten! 🧤';
      dots.children[shot].className = scored ? 'goal' : 'miss';
      shot++;
      await sleep(1100);
      ball.getAnimations().forEach((a) => a.cancel()); keeper.getAnimations().forEach((a) => a.cancel());
      zones.forEach((z) => z.classList.remove('on'));
      if (shot >= SHOTS) return end();
      phase = 'aim'; msg.textContent = 'Nächster Schuss: Ecke antippen';
    }
    async function end() {
      phase = 'end';
      const r = await finish('penalty', goals);
      msg.textContent = `${goals} von ${SHOTS} Toren!` + (r ? (r.xp ? ` +${r.xp} XP` : ' (XP heute schon abgeholt)') : '');
      if (r && r.xp) { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 80 }); }
      shootBtn.textContent = 'Nochmals'; shootBtn.disabled = false;
      shootBtn.onclick = () => { close(); back(); penalty(back); };
    }
  }, { closable: false });
}

// ------------------------------------------------------------------ Memory
function memory(back) {
  // 6 Paare aus Stickern, die man hat (sonst aus dem ganzen Album)
  const own = ALBUM_IDS.filter((id) => count(id) > 0 && meta(id).has_image !== false);
  const pool = (own.length >= 6 ? own : ALBUM_IDS.filter((id) => meta(id).has_image !== false)).slice();
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  const ids = pool.slice(0, 6);
  const deck = [...ids, ...ids].sort(() => Math.random() - 0.5);
  let open = [], found = 0, moves = 0, lock = false;
  modal((box, close) => {
    box.classList.add('mem-box');
    const info = h('div.mem-info', {}, 'Züge: 0');
    const grid = h('div.mem-grid', {}, deck.map((id, i) => {
      const c = h('button.mem-card', { onclick: () => flip(c, id) },
        h('div.mem-back', {}, h('img', { src: 'icons/icon-512.png', alt: '' })),
        h('div.mem-front', {}, stickerThumb(id, { forceShow: true, number: false })));
      return c;
    }));
    box.append(h('div.pen-top', {}, h('div.display', { style: { fontSize: '22px' } }, '🧠 STICKER-MEMORY'), info), grid,
      h('button.btn.ghost.small', { onclick: () => { close(); back(); } }, 'Beenden'));
    async function flip(c, id) {
      if (lock || c.classList.contains('up')) return;
      c.classList.add('up'); sfx('flip', 0.4);
      open.push([c, id]);
      if (open.length < 2) return;
      moves++; info.textContent = 'Züge: ' + moves;
      const [[a, ia], [b, ib]] = open; open = [];
      if (ia === ib) {
        a.classList.add('found'); b.classList.add('found'); found++; sfx('shine', 0.5); buzz(20);
        if (found === ids.length) return end();
      } else {
        lock = true; await sleep(800); a.classList.remove('up'); b.classList.remove('up'); lock = false;
      }
    }
    async function end() {
      const stars = moves <= 9 ? 3 : moves <= 13 ? 2 : 1;
      const r = await finish('memory', stars);
      sparks(innerWidth / 2, innerHeight / 2, { count: 90 }); sfx('win');
      info.textContent = `Geschafft in ${moves} Zügen ${'★'.repeat(stars)}` + (r ? (r.xp ? ` · +${r.xp} XP` : ' · XP heute schon abgeholt') : '');
      box.append(h('button.btn', { onclick: () => { close(); back(); memory(back); } }, 'Nochmals'));
    }
  }, { closable: false });
}

// ------------------------------------------------------------------ Wer ist das?
function guess(back) {
  const players = ALBUM_IDS.filter((id) => { const m = meta(id); return m.kind === 'player' && m.has_image !== false && m.caption && m.caption !== 'Spieler'; });
  if (players.length < 8) { toast('Noch nicht genug Spieler-Sticker freigeschaltet.'); return; }
  const shuffle = (a) => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // bevorzugt Sticker, die man selbst hat
  const own = shuffle(players.filter((id) => count(id) > 0)), rest = shuffle(players.filter((id) => count(id) === 0));
  const rounds = [...own, ...rest].slice(0, 5);
  let round = 0, right = 0, lock = false;
  modal((box, close) => {
    box.classList.add('guess-box');
    const top = h('div.pen-top', {}, h('div.display', { style: { fontSize: '22px' } }, '🕵️ WER IST DAS?'), h('div.mem-info'));
    const stage = h('div.guess-stage'), opts = h('div.guess-opts'), msg = h('div.pen-msg');
    box.append(top, stage, msg, opts, h('button.btn.ghost.small', { onclick: () => { close(); back(); } }, 'Beenden'));
    function show() {
      lock = false; msg.textContent = '';
      top.lastChild.textContent = `Frage ${round + 1} von 5 · ${right} richtig`;
      const id = rounds[round], name = meta(id).caption;
      const others = shuffle([...new Set(players.filter((x) => x !== id).map((x) => meta(x).caption))].filter((c) => c !== name)).slice(0, 3);
      const card = h('div.guess-card.blur', {}, stickerThumb(id, { forceShow: true, number: false }));
      clear(stage).append(card);
      clear(opts).append(...shuffle([name, ...others]).map((c) => h('button.btn', { onclick: (e) => answer(e.currentTarget, c === name, card) }, c)));
    }
    async function answer(btn, ok, card) {
      if (lock) return; lock = true;
      card.classList.remove('blur');
      if (ok) { right++; btn.classList.add('gold'); sfx('shine', 0.5); buzz(20); msg.textContent = '✓ Richtig!'; }
      else { btn.classList.add('wrong'); sfx('tick', 0.4); msg.textContent = '✗ Leider nicht – das ist ' + meta(rounds[round]).caption; }
      top.lastChild.textContent = `Frage ${round + 1} von 5 · ${right} richtig`;
      await sleep(1500);
      round++;
      if (round < 5) return show();
      const r = await finish('guess', right);
      if (right >= 3) { sparks(innerWidth / 2, innerHeight / 2, { count: 90 }); sfx('win'); }
      msg.textContent = `${right} von 5 richtig` + (r ? (r.xp ? ` · +${r.xp} XP` : ' · XP heute schon abgeholt') : '');
      clear(opts).append(h('button.btn', { onclick: () => { close(); back(); guess(back); } }, 'Nochmals'));
    }
    show();
  }, { closable: false });
}
