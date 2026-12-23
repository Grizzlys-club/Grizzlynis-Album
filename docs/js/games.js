// Mini-Spiele (Penalty, Memory, Wer ist das?) und Glückssticker des Tages.
// XP gibt es je Spiel 1x pro Tag – der Server begrenzt die Punkte (Penalty max. 100, Memory max. 100).
import { h, clear, toast, sfx, buzz, sparks, modal, sleep } from './ui.js?v=1798056759';
import { rpc } from './sb.js?v=1798056759';
import { S, apply, meta, count, isPasted, errText, level, xp, xpNeeded } from './store.js?v=1798056759';
import { stickerUrl } from './images.js?v=1798056759';
import { header, stickerThumb, firstTip } from './components.js?v=1798056759';
import { stickPicker } from './sticks.js?v=1798056759';
import { canGL, lowPower } from './gl.js?v=1798056759';
const mix = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
import { ALBUM_IDS, SECTIONS, sectionOf, dispNo } from './data.js?v=1798056759';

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
      h('div.display', { style: { fontSize: '22px' } }, `Nr. ${dispNo(id)} · ${m.caption || ''}`),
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
    'Penalty kannst du 3× pro Tag spielen, die anderen Coin-Spiele je 5×.',
    'Coins gibt es für Penalty, Goalie, Slalom, Torwand und Puzzle.',
    'Die XP helfen dir im Grizzly-Pass weiter.']);
  let arc = null;
  const three = canGL() && !lowPower();
  const loadArc = () => rpc('arcade_state').then((r) => { arc = r; if (root.isConnected) render(); }).catch(() => {});
  async function play3d(name) {
    const m = await import('./games3d.js?v=1798056759');
    return m[name]();
  }
  async function penaltyStart() {
    let id; try { id = (await rpc('arcade_start', { p_game: 'penalty' })).id; } catch (e) { toast(errText(e)); return; }
    if (!three) return penalty(() => { render(); loadArc(); }, id, penaltyStart);
    let goals; try { goals = await play3d('penalty3d'); } catch { loadArc(); return; }
    if (goals === null) { loadArc(); return; }
    const r = await finish('penalty', goals); let z = null; try { z = await rpc('arcade_finish', { p_run: id, p_score: goals }); apply(z); } catch (e) { toast(errText(e)); } loadArc();
    resultBox('Penalty', `${goals} von 5 Toren`, [r && r.xp ? `+${r.xp} XP` : '', z && z.coinsWon ? `+${z.coinsWon} Coins` : ''].filter(Boolean).join(' und ') || 'Heute schon alles abgeholt', () => penaltyStart(), goals >= 4);
  }
  async function arcade(game, title, run, unit) {
    let id; try { id = (await rpc('arcade_start', { p_game: game })).id; } catch (e) { toast(errText(e)); return; }
    let sc; try { sc = await run(); } catch { loadArc(); return; }
    if (sc === null || sc === undefined) { loadArc(); return; }
    try {
      const r = await rpc('arcade_finish', { p_run: id, p_score: sc }); apply(r); loadArc();
      resultBox(title, `${r.score} ${unit}`, r.coinsWon ? `+${r.coinsWon} Grizzlys-Coins` : 'Heute gibt es dafür keine Coins mehr', () => arcade(game, title, run, unit), r.coinsWon > 0, r.best > r.score ? `Dein Rekord: ${r.best}` : 'Neuer Rekord!');
    } catch (e) { toast(errText(e)); }
  }
  function resultBox(title, big, reward, again, good, note) {
    if (good) { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 90 }); }
    modal((box, close) => { box.classList.add('g3-result'); box.append(h('div.label', {}, title.toUpperCase()), h('div.display.g3-big', {}, big), h('div.g3-reward', {}, reward), ...(note ? [h('div.muted', {}, note)] : []), h('div.gift-btns', {}, h('button.btn', { onclick: () => { close(); again(); } }, 'Nochmals'), h('button.btn.ghost', { onclick: close }, 'Fertig'))); });
  }
  function render() {
    const g = S.state.games || {};
    const card = (key, icon, title, text, state, done, start) => h('button.panel.game-card.g-' + key + (done ? '.done' : ''), { onclick: start },
      h('div.game-ic', {}, icon), h('div', {}, h('div.display', { style: { fontSize: '22px' } }, title), h('small.muted', {}, text), h('div.game-state', {}, state)));
    const cap = { penalty: 3 }, coin = (k) => { const x = arc && arc.games[k], left = arc ? arc.left[k] : null, max = Math.max(cap[k] || 5, left || 0); return [left === null ? 'Lade …' : [h('span.g-pips', { 'aria-label': `Noch ${left} Runden heute` }, Array.from({ length: Math.min(max, 8) }, (_, n) => h('i' + (n < left ? '.on' : '')))), left ? `Noch ${left}×${x && x.best ? ` · Rekord ${x.best}` : ''}` : 'Morgen wieder'], left === 0]; };
    const xpS = (k, t) => (g[k] != null ? `Heute abgeholt · ${t}` : 'Heute noch XP holen'), lv = level(), max = arc ? arc.max : 40;
    const C = (key, ic, t, txt, run, unit) => { const [s2, d] = coin(key); return card(key, ic, t, `${txt} Bis ${max} Coins.`, s2, d, () => (d ? toast('Für heute ist genug gespielt. Morgen geht es weiter!') : run === penaltyStart ? run() : arcade(key, t, run, unit))); };
    clear(body).append(
      h('div.panel.xp-info', {}, h('b', {}, `Stufe ${lv}`), h('small.muted', {}, lv < 50 ? ` · noch ${xpNeeded(lv + 1) - xp()} XP bis zur nächsten Pass-Belohnung` : ' · Höchste Stufe!'),
        h('button.btn.ghost.small', { onclick: () => nav('earn'), style: { marginLeft: 'auto' } }, `🪙 ${S.state.coins || 0}`), h('button.btn.ghost.small', { onclick: () => nav('pass') }, 'Zum Pass ›')),
      h('div.label.g-sec', {}, 'GEMEINSAM · MIT DEM GANZEN VEREIN'),
      h('div.games-grid', {},
        card('shoot', '🥅', 'Penaltyduell', 'Live gegen andere Mitglieder: schiessen und halten.', S.state.invites ? 'Jemand wartet auf dich!' : 'Schneller Gegner oder einladen', false, () => nav('shootout')),
        card('boss', '👹', 'Boss-Bär', S.state.boss ? `${S.state.boss.name}: Besiegt ihn zusammen!` : 'Alle zwei Wochen ein neuer Boss.', S.state.boss ? (S.state.boss.hp ? (S.state.boss.claim ? 'Belohnung abholen!' : S.state.boss.left ? 'Dein Kampf heute wartet' : `Noch ${Math.max(1, Math.round((S.state.boss.hp / S.state.boss.max) * 100))} % Leben`) : 'Besiegt!') : '', !!S.state.boss && !S.state.boss.hp, () => nav('boss')),
        card('tips', '📊', 'Matchtag-Tipps', 'Tippe die Resultate der Grizzlys-Matches.', S.state.tipsOpen ? `${S.state.tipsOpen} offen zum Tippen` : 'Alles getippt', false, () => nav('tips'))),
      h('div.label.g-sec', {}, 'FÜR COINS'),
      h('div.games-grid', {},
        C('penalty', '🎯', 'Penalty', '5 Schüsse gegen den Grizzly-Goalie.', penaltyStart),
        three ? C('goalie', '🧤', 'Goalie-Training', 'Halte 20 Schüsse, die immer schneller kommen.', () => play3d('goalie3d'), 'Punkte') : null,
        three ? C('slalom', '🏃', 'Slalom-Lauf', 'Mit dem Ball durch die Hütchen, Münzen sammeln.', () => play3d('slalom3d'), 'Punkte') : null,
        three ? C('torwand', '🥅', 'Torwand', 'Triff das wandernde Loch.', () => play3d('torwand3d'), 'Punkte') : null,
        C('puzzle', '🧩', 'Sticker-Puzzle', 'Setz deinen Sticker wieder zusammen.', () => puzzle(), 'Punkte')),
      h('div.label.g-sec', {}, 'FÜR XP · EINMAL PRO TAG'),
      h('div.games-grid', {},
        card('memory', '🧠', 'Sticker-Memory', 'Finde die Paare in wenigen Zügen. Bis +100 XP.', xpS('memory', '★'.repeat(g.memory || 0)), g.memory != null, () => memory(render)),
        card('guess', '🕵️', 'Wer ist das?', 'Das Bild wird langsam scharf. Früh raten! Bis +100 XP.', xpS('guess', `${g.guess} von 5`), g.guess != null, () => guess(render))),
      three ? [h('div.label.g-sec', {}, 'MEIN STOCK'), stickPicker()] : null,
      three ? null : h('div.small.muted', {}, 'Die 3D-Spiele sind im Energiesparmodus ausgeblendet (umstellbar unter «Mehr»).'));
  }
  render(); loadArc();
  return root;
}

// ------------------------------------------------------------------ Sticker-Puzzle: Teile tauschen, bis das Bild stimmt
function puzzle() {
  return new Promise((done) => {
    const own = ALBUM_IDS.filter((i) => count(i) > 0 && !meta(i).landscape && meta(i).has_image !== false), id = (own.length ? own : ALBUM_IDS)[Math.floor(Math.random() * (own.length || 40))];
    modal(async (box, close) => {
      box.classList.add('puz-box'); const CO = 3, RO = 4, n = CO * RO; let ord = [], sel = -1, moves = 0, t0 = Date.now(), over = false;
      const board = h('div.puz'), info = h('div.muted', {}, 'Tippe zwei Teile an, um sie zu tauschen.'), quit = () => { over = true; clearInterval(iv); close(); done(null); };
      box.append(h('div.pen-top', {}, h('div.display', { style: { fontSize: '22px' } }, 'Sticker-Puzzle'), h('span.pen-lvl', {}, '0')), board, info, h('button.btn.ghost.small', { onclick: quit }, 'Beenden'));
      const lvl = box.querySelector('.pen-lvl'), url = await stickerUrl(id, meta(id)); if (!url) { quit(); return; }
      ord = mix(Array.from({ length: n }, (_, i) => i)); if (ord.every((v, i) => v === i)) ord.reverse();
      const draw = () => { clear(board).append(...ord.map((v, i) => h('button.puz-t' + (sel === i ? '.on' : '') + (v === i ? '.ok' : ''), { 'aria-label': `Teil ${i + 1}`, style: { backgroundImage: `url(${url})`, backgroundPosition: `${(v % CO) * (100 / (CO - 1))}% ${Math.floor(v / CO) * (100 / (RO - 1))}%` }, onclick: () => tap(i) }))); };
      const tap = async (i) => { if (over) return; if (sel < 0) { sel = i; sfx('papier', 0.6); draw(); return; } if (sel !== i) { [ord[sel], ord[i]] = [ord[i], ord[sel]]; moves++; sfx(ord[i] === i || ord[sel] === sel ? 'paste' : 'papier', 0.7); buzz(12); } sel = -1; draw(); if (ord.every((v, k) => v === k)) { over = true; clearInterval(iv); const sec = (Date.now() - t0) / 1000, sc = Math.max(20, Math.round(100 - Math.max(0, moves - 9) * 3 - Math.max(0, sec - 25) * 0.7)); board.classList.add('done'); sfx('win'); await sleep(900); close(); done(sc); } };
      const iv = setInterval(() => { lvl.textContent = `${Math.floor((Date.now() - t0) / 1000)} s · ${moves} Züge`; }, 300); draw();
    }, { closable: false });
  });
}

async function finish(game, score) {
  try {
    const r = await rpc('game_finish', { p_game: game, p_score: score });
    apply(r);
    return r;
  } catch (e) { toast(errText(e)); return null; }
}

// ------------------------------------------------------------------ Penalty
function penalty(back, id, again) {
  // Schwieriger und spannender: Der Goalie pendelt hin und her und liest den Schuss, die grüne Zone wird mit
  // jedem Schuss kleiner, der Balken schneller, und pro Schuss läuft eine Schussuhr. Nur ein perfekter Schuss
  // in eine Ecke weit weg vom Goalie geht sicher rein.
  const SHOTS = 5, CLOCK = 4200;
  let shot = 0, goals = 0, aim = -1, phase = 'aim', power = 0, dir = 1, raf = 0, last = 0, kraf = 0;
  let kx = 0, kv = 0.0016, clockEnd = 0;
  modal((box, close) => {
    box.classList.add('pen-box');
    const dots = h('div.pen-dots', {}, Array.from({ length: SHOTS }, () => h('i')));
    const msg = h('div.pen-msg', {}, 'Tippe auf die Ecke, in die du schiessen willst');
    const zones = Array.from({ length: 6 }, (_, i) => h('button.pen-zone', { onclick: () => pick(i), 'aria-label': 'Ziel ' + (i + 1) }));
    const keeper = h('div.pen-keeper', {}, h('i.head'), h('i.body'), h('i.arm.l'), h('i.arm.r'));
    const ball = h('div.pen-ball');
    const big = h('div.pen-big');
    const clock = h('div.pen-clock', {}, h('i'));
    const goal = h('div.pen-goal', {}, h('div.pen-net'), ...zones, keeper);
    const bar = h('div.pen-power', {}, h('i.perfect'), h('b'));
    const shootBtn = h('button.btn.pen-shoot', { onclick: () => shoot(), disabled: true }, 'SCHUSS!');
    const field = h('div.pen-field', {}, h('div.pen-crowd'), goal, ball, big, clock);
    const level = h('span.pen-lvl');
    box.append(h('div.pen-top', {}, h('div.display', { style: { fontSize: '22px' } }, '🥅 PENALTY'), level, dots), field, msg, bar, shootBtn,
      h('button.btn.ghost.small', { onclick: () => { stopAll(); close(); back(); } }, 'Beenden'));

    // Grüne Zone (Anteil 0-100) wird pro Schuss enger; die Mitte ist «perfekt»
    const zone = () => { const w = Math.max(14, 32 - shot * 4.5), c = 58; return [c - w / 2, c + w / 2, c - 3.5, c + 3.5]; };
    function paintBar() {
      const [g0, g1, p0, p1] = zone();
      bar.style.setProperty('--g0', g0 + '%'); bar.style.setProperty('--g1', g1 + '%');
      bar.firstChild.style.left = p0 + '%'; bar.firstChild.style.width = (p1 - p0) + '%';
      level.textContent = ['ANFÄNGER', 'SCHWIERIG', 'PROFI', 'LEGENDE', 'MATCHBALL'][Math.min(4, shot)];
    }
    // Goalie pendelt dauernd (wird mit jedem Schuss schneller und unberechenbarer)
    function sway(t) {
      const dt = Math.min(50, t - (sway.t || t)); sway.t = t;
      if (Math.random() < 0.012 + shot * 0.006) kv = -kv;                         // plötzlicher Richtungswechsel
      kx += kv * dt * (1 + shot * 0.35);
      if (kx > 0.85) { kx = 0.85; kv = -Math.abs(kv); } if (kx < -0.85) { kx = -0.85; kv = Math.abs(kv); }
      keeper.style.transform = `translateX(calc(-50% + ${kx * 105}%))`;
      if (phase === 'power' || phase === 'aim') {
        const left = clockEnd ? Math.max(0, clockEnd - t) : CLOCK;
        clock.firstChild.style.transform = `scaleX(${left / CLOCK})`;
        clock.classList.toggle('hurry', left < 1400);
        if (clockEnd && left <= 0) { tooLate(); return; }
      }
      kraf = requestAnimationFrame(sway);
    }
    function stopAll() { cancelAnimationFrame(raf); cancelAnimationFrame(kraf); phase = 'end'; }
    function startShot() {
      phase = 'aim'; aim = -1; paintBar(); clockEnd = performance.now() + CLOCK; sway.t = 0;
      bar.lastChild.style.left = '0%';
      cancelAnimationFrame(kraf); kraf = requestAnimationFrame(sway);
    }
    function pick(i) {
      if (phase !== 'aim' && phase !== 'power') return;
      aim = i; sfx('tick', 0.5);
      zones.forEach((z, k) => z.classList.toggle('on', k === i));
      shootBtn.disabled = false;
      if (phase === 'power') return;                                              // Ziel darf man noch wechseln
      phase = 'power';
      msg.textContent = 'Im grünen Bereich SCHUSS tippen – die helle Mitte ist perfekt!';
      power = 0; dir = 1; last = performance.now();
      const loop = (t) => {
        const dt = Math.min(50, t - last); last = t;
        power += dir * dt * (0.12 + shot * 0.03);
        if (power >= 100) { power = 100; dir = -1; } if (power <= 0) { power = 0; dir = 1; }
        bar.lastChild.style.left = power + '%';
        if (phase === 'power') raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    }
    async function tooLate() {
      if (phase !== 'aim' && phase !== 'power') return;
      phase = 'fly'; cancelAnimationFrame(raf); shootBtn.disabled = true;
      sfx('pop', 0.5); buzz(60);
      await result(false, 'Zu langsam! Die Schussuhr ist abgelaufen.', 'ZU SPÄT');
    }
    async function shoot() {
      if (phase !== 'power' || aim < 0) return;
      phase = 'fly'; cancelAnimationFrame(raf); cancelAnimationFrame(kraf); shootBtn.disabled = true;
      const [g0, g1, p0, p1] = zone();
      const perfect = power >= p0 && power <= p1;
      const good = power >= g0 && power <= g1;
      const over = power > 90;
      const post = !good && !over && power > g1 && Math.random() < 0.5;
      const col = (aim % 3) - 1, top = aim < 3;
      // Wie gut erreicht der Goalie die Ecke? (Abstand zu seiner Position, obere Ecken sind schwerer)
      const reach = Math.max(0, 1 - Math.abs(col - kx) * 0.62) * (top && col !== 0 ? 0.8 : 1);
      let save = (0.5 + shot * 0.08) * (0.35 + 0.65 * reach);
      if (col === 0) save = Math.max(save, 0.8);                                   // durch die Mitte hält er fast immer
      if (perfect) save *= 0.4; else if (!good) save = 0.97;                       // zu schwach: gehalten
      const saved = !over && !post && Math.random() < save;
      const wrong = [-1, 0, 1].filter((c) => c !== col);
      const diveCol = saved ? col : (perfect && Math.random() < 0.6 ? col : wrong[Math.floor(Math.random() * 2)]);
      const diveTop = saved ? top : Math.random() < 0.5;
      const zr = zones[aim].getBoundingClientRect(), fr = field.getBoundingClientRect();
      const tx = zr.left + zr.width / 2 - fr.left + (col * zr.width * 0.28), ty = (over ? zr.top - 42 : post ? zr.top - 4 : zr.top + zr.height / 2) - fr.top;
      const fly = perfect ? 300 : good ? 380 : 520;
      ball.animate([{ left: '50%', top: '88%', transform: 'translate(-50%,-50%) scale(1) rotate(0)' },
        { left: tx + 'px', top: ty + 'px', transform: 'translate(-50%,-50%) scale(.5) rotate(720deg)' }], { duration: fly, easing: 'cubic-bezier(.15,.75,.3,1)', fill: 'forwards' });
      // Bei einem perfekten Schuss reagiert er zu spät
      setTimeout(() => keeper.animate([{ transform: `translateX(calc(-50% + ${kx * 105}%))` },
        { transform: `translateX(calc(-50% + ${diveCol * 112}%)) translateY(${diveTop ? -26 : 6}%) rotate(${diveCol * 62 || (diveTop ? 0 : 8)}deg)` }],
      { duration: 330, easing: 'cubic-bezier(.3,.9,.4,1)', fill: 'forwards' }), perfect && !saved ? 120 : 30);
      sfx('pop', 0.9); buzz(30);
      await sleep(fly + 60);
      if (saved) { ball.getAnimations().forEach((x) => x.cancel()); ball.animate([{ left: tx + 'px', top: ty + 'px' }, { left: (tx + (Math.random() - 0.5) * 160) + 'px', top: '96%' }], { duration: 500, easing: 'ease-in', fill: 'forwards' }); }
      const scored = !over && !post && !saved;
      if (scored) { goal.classList.remove('shake'); void goal.offsetWidth; goal.classList.add('shake'); sparks(fr.left + tx, fr.top + ty, { count: perfect ? 90 : 55, colors: ['#ff6b00', '#ffcc4d', '#fff'] }); }
      await result(scored, scored ? (perfect ? 'PERFEKT! Unhaltbar in den Winkel!' : 'TOOOR!') : over ? 'Drüber! Zu viel Kraft.' : post ? 'Pfosten! So knapp…' : !good ? 'Zu schwach – der Goalie fängt ihn.' : 'Gehalten! Der Goalie hat dich gelesen.',
        scored ? (perfect ? 'TRAUMTOR' : 'TOOOR') : over ? 'DRÜBER' : post ? 'PFOSTEN' : 'GEHALTEN');
    }
    async function result(scored, text, word) {
      if (scored) { goals++; sfx('win', 0.8); buzz([40, 30, 90]); } else { sfx('tick', 0.6); }
      msg.textContent = text;
      big.textContent = word; big.className = 'pen-big ' + (scored ? 'good' : 'bad');
      void big.offsetWidth; big.classList.add('on');
      dots.children[shot].className = scored ? 'goal' : 'miss';
      shot++;
      await sleep(1300);
      big.classList.remove('on');
      ball.getAnimations().forEach((a) => a.cancel()); keeper.getAnimations().forEach((a) => a.cancel());
      zones.forEach((z) => z.classList.remove('on'));
      if (phase === 'end') return;
      if (shot >= SHOTS) return end();
      msg.textContent = shot === SHOTS - 1 ? 'Letzter Schuss! Ecke antippen' : 'Nächster Schuss: Ecke antippen';
      startShot();
    }
    async function end() {
      stopAll();
      clock.firstChild.style.transform = 'scaleX(0)';
      const r = await finish('penalty', goals); if (id) try { const z = await rpc('arcade_finish', { p_run: id, p_score: goals }); apply(z); if (z.coinsWon) toast(`+${z.coinsWon} Coins`); } catch (e) { toast(errText(e)); }
      const rank = goals === 5 ? 'LEGENDE!' : goals >= 4 ? 'Weltklasse!' : goals >= 3 ? 'Stark!' : goals >= 1 ? 'Da geht noch mehr.' : 'Der Goalie war heute eine Wand.';
      msg.textContent = `${goals} von ${SHOTS} Toren – ${rank}` + (r ? (r.xp ? ` +${r.xp} XP` : ' (XP heute schon abgeholt)') : '');
      if (r && r.xp) { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 80 }); }
      shootBtn.textContent = 'Nochmals'; shootBtn.disabled = false;
      shootBtn.onclick = () => { close(); back(); again(); };
    }
    startShot();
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
      card.style.setProperty('--b', '7px'); setTimeout(() => card.style.setProperty('--b', '2.2px'), 60);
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
