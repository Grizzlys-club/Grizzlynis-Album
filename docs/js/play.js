// Gemeinsam spielen: Live-Penaltyduell, Matchtag-Tipps und Boss-Bär. Alles Wichtige rechnet der Server.
import { h, clear, toast, sfx, buzz, sparks, sleep, guard, modal, confirmBox } from './ui.js?v=1798035938';
import { rpc } from './sb.js?v=1798035938';
import { S, apply, errText } from './store.js?v=1798035938';
import { header, firstTip } from './components.js?v=1798035938';
import { avatar } from './social.js?v=1798035938';
import { ico } from './icons.js?v=1798035938';
import { canGL, lowPower } from './gl.js?v=1798035938';
import { duck } from './music.js?v=1798035938';

const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
const board = (rows, val, empty) => (rows.length ? h('div.pl-rank', {}, rows.map((r, i) => h('div' + (r.me ? '.me' : ''), {}, h('b.pl-pos', {}, String(i + 1)), avatar(r.avatar, 32), h('span.ellip', {}, r.name || 'Mitglied'), h('b', {}, val(r))))) : h('div.muted.small', { style: { padding: '8px 2px' } }, empty));

// ================================================================ Penaltyduell
export function shootScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page', {}, h('div.muted', {}, 'Lade …')); let d = null, timer = 0, playing = false, alive = true, sig = '';
  root.append(header('Penaltyduell'), body);
  firstTip('shoot', '🥅', 'Penaltyduell', ['Ihr schiesst abwechselnd je 5 Penaltys. Einmal schiesst du, einmal hältst du.', 'Beide wählen gleichzeitig eine Ecke. Gleiche Ecke = gehalten!', 'Steht es nach 5 Schüssen unentschieden, geht es weiter, bis jemand vorne ist.']);
  const run = async (id) => { if (playing) return; playing = true; try { await duel(id); } catch (e) { toast(errText(e)); } playing = false; if (alive) { sig = ''; load(); } };
  let asking = false; const start = async (op, bot) => { if (asking) return; asking = true; try { const g = await rpc('shoot_new', { p_opponent: op || null, p_bot: !!bot }); sfx('pop'); if (g.status === 'laeuft') run(g.id); else if (op) { sig = ''; load(); toast('Einladung geschickt. Sie gilt 3 Minuten.'); } else search(g); } catch (e) { toast(errText(e)); } asking = false; };
  /** Schneller Gegner: sucht 25 Sekunden, danach gibt es den Bot als Angebot */
  function search(g) {
    let stop = false, sec = 0; playing = true; const finish = (id) => { stop = true; playing = false; close(); if (id) run(id); else rpc('shoot_leave', { p_id: g.id }).catch(() => 0); };
    const t = h('b', {}, '0 s'), bot = h('button.btn', { style: { display: 'none' }, onclick: async () => { stop = true; playing = false; close(); start(null, true); } }, 'Gegen den Grizzly-Bot spielen'), close = modal((box) => { box.classList.add('pl-search'); box.append(h('div.pl-radar', {}, h('i'), h('i'), ico('goal')), h('div.display', {}, 'Suche Gegner'), h('p.muted', {}, 'Wer gerade auch «Schneller Gegner» tippt, spielt gegen dich. ', t), bot, h('button.btn.ghost', { onclick: () => finish() }, 'Abbrechen')); }, { closable: false });
    (async () => { while (!stop && alive) { await sleep(1500); if (stop) return; sec += 1.5; t.textContent = Math.round(sec) + ' s'; if (sec > 14) bot.style.display = ''; try { const s = await rpc('shoot_get', { p_id: g.id }); if (stop) return; if (s.status === 'laeuft') return finish(g.id); if (s.status !== 'sucht') return finish(); } catch { /* nächster Versuch */ } } if (!stop) finish(); })();
  }
  function render() {
    const on = d.people.filter((p) => p.online), off = d.people.filter((p) => !p.online), row = (p) => h('div.pl-p', {}, avatar(p.avatar, 38), h('div.grow', {}, h('b.ellip', {}, p.name || 'Mitglied'), h('small.muted', {}, p.team || '')), p.online ? h('span.pl-on', {}, 'online') : null, h('button.btn.small' + (p.online ? '' : '.ghost'), { disabled: !d.on, onclick: () => start(p.id) }, 'Einladen'));
    clear(body).append(
      h('section.pl-hero.sh', {}, h('div.grow', {}, h('div.label', {}, 'LIVE GEGENEINANDER'), h('div.display.pl-t', {}, 'Penaltyduell'), h('p', {}, `Sieg +${d.win} Coins, sonst +${d.lose}. Heute noch ${d.left}× mit Belohnung.`), h('div.pl-act', {}, h('button.btn', { disabled: !d.on, onclick: () => start(null) }, d.searching ? 'Jemand sucht dich!' : 'Schneller Gegner'), h('button.btn.ghost', { disabled: !d.on, onclick: () => start(null, true) }, 'Gegen den Bot'))), h('div.pl-wld', {}, h('div', {}, h('b', {}, String(d.stats.w)), h('small', {}, 'Siege')), h('div', {}, h('b', {}, String(d.stats.x)), h('small', {}, 'Remis')), h('div', {}, h('b', {}, String(d.stats.l)), h('small', {}, 'Niederl.')))),
      d.on ? null : h('div.panel.pl-info', {}, 'Das Penaltyduell ist gerade geschlossen.'),
      ...d.invites.map((i) => h('div.panel.pl-inv', {}, avatar(i.avatar, 44), h('div.grow', {}, h('b', {}, `${i.name || 'Ein Mitglied'} fordert dich heraus`), h('small.muted', {}, 'Gilt 3 Minuten')), h('button.btn.green', { onclick: guard(async () => { try { await rpc('shoot_join', { p_id: i.id }); run(i.id); } catch (e) { toast(errText(e)); load(); } }) }, 'Annehmen'))),
      d.sent ? h('div.panel.pl-inv', {}, h('div.grow', {}, h('b', {}, `Warte auf ${d.sent.name || 'Mitglied'} …`), h('small.muted', {}, 'Bleib hier, das Duell startet von selbst.')), h('button.btn.ghost.small', { onclick: guard(async () => { await rpc('shoot_leave', { p_id: d.sent.id }).catch(() => 0); sig = ''; load(); }) }, 'Zurückziehen')) : null,
      h('div.pl-cols', {}, h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Wer spielt mit?'), h('span', {}, `${on.length} online`)), d.people.length ? h('div.panel.pl-people', {}, [...on, ...off].map(row)) : h('div.muted', {}, 'Noch keine anderen Mitglieder.')), h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Beste Schützen')), h('div.panel', { style: { padding: '10px' } }, board(d.top, (r) => `${r.w} ${r.w === 1 ? 'Sieg' : 'Siege'}`, 'Noch keine Siege. Hol dir den ersten!')))));
  }
  async function load() {
    clearTimeout(timer); if (!alive) return; if (!playing && !document.hidden) { try { d = await rpc('shoot_home'); const s = JSON.stringify(d); if (alive && !playing) { if (d.game) { run(d.game); return; } if (s !== sig) { sig = s; const y = body.scrollTop; render(); body.scrollTop = y; } } } catch (e) { if (!d) clear(body).append(h('div.error', {}, errText(e))); } }
    timer = setTimeout(load, d && d.sent ? 2000 : 5000);
  }
  root.cleanup = () => { alive = false; clearTimeout(timer); }; load(); return root;
}
/** Ein Duell spielen: fragt den Server regelmässig, spielt neue Runden ab und nimmt die Wahl entgegen. */
async function duel(id) {
  let st = await rpc('shoot_get', { p_id: id }), shown = st.log.length, over = false, picked = -1, stage = null, tEnd = 0, busy = false;
  const host = h('div.sd-host'), me = h('b.sd-n', {}, '0'), op = h('b.sd-n', {}, '0'), msg = h('div.display.sd-msg', {}, ''), clock = h('div.sd-clock', {}, h('i')), dm = h('div.sd-dots'), dop = h('div.sd-dots'), big = h('div.pen-big'), sub = h('div.sd-sub');
  const quit = h('button.btn.ghost.small', { onclick: async () => { if (over || (await confirmBox('Duell aufgeben?', 'Dann gewinnt dein Gegner.', 'Aufgeben', true))) { over = true; rpc('shoot_leave', { p_id: id }).catch(() => 0); } } }, 'Aufgeben');
  const ov = h('div.g3.sd', {}, host, h('div.sd-top', {}, h('div.sd-side', {}, avatar(S.state.avatar, 38), h('div', {}, h('span', {}, 'Du'), dm)), h('div.sd-score.display', {}, me, h('span', {}, ':'), op), h('div.sd-side.r', {}, h('div', {}, h('span.ellip', {}, st.op.name || 'Gegner'), dop), avatar(st.op.avatar, 38))), big, h('div.sd-say', {}, msg, sub), h('div.sd-foot', {}, clock, quit), h('div.g3-load', {}, h('div.display', {}, 'Halle wird vorbereitet'))); document.body.append(ov); const unduck = duck();
  const word = (w, good) => { big.textContent = w; big.className = 'pen-big ' + (good ? 'good' : 'bad'); void big.offsetWidth; big.classList.add('on'); };
  const m3 = await import('./play3d.js?v=1798035938'); try { stage = canGL() && !lowPower() ? await m3.duelStage(host) : m3.duelFlat(host); } catch { clear(host); stage = m3.duelFlat(host); } ov.classList.add('ready');
  const btn = Array.from({ length: 6 }, (_, i) => h('button', { 'aria-label': ['links oben', 'Mitte oben', 'rechts oben', 'links unten', 'Mitte unten', 'rechts unten'][i], onclick: () => pick(i) })); stage.zones.append(...btn);
  const dots = (el, mine) => { const L = st.log.slice(0, shown).filter((x) => x.me === mine).slice(-5); clear(el).append(...Array.from({ length: 5 }, (_, i) => h('i' + (L[i] ? (L[i].r === 'tor' ? '.ok' : '.no2') : '')))); };
  const score = () => { const L = st.log.slice(0, shown); me.textContent = String(L.filter((x) => x.me && x.r === 'tor').length); op.textContent = String(L.filter((x) => !x.me && x.r === 'tor').length); dots(dm, true); dots(dop, false); };
  function prompt() { if (st.status !== 'laeuft') return; stage.keeper(!st.shooter); if (!st.picked) picked = -1; ov.classList.toggle('pick', !st.picked); ov.classList.toggle('shoot', st.shooter); btn.forEach((b, i) => b.classList.toggle('on', i === picked)); msg.textContent = st.picked ? 'Gewählt! Warte auf den Gegner …' : st.shooter ? 'Du schiesst: Wähle eine Ecke' : 'Du hältst: Wohin springst du?'; sub.textContent = st.round >= 10 ? 'Verlängerung – der nächste Vorsprung entscheidet' : `Runde ${Math.floor(st.round / 2) + 1} von 5`; tEnd = performance.now() + st.left * 1000; }
  async function take(s) { if (busy || over || s.log.length < shown) return; st = s; if (s.log.length > shown) { busy = true; ov.classList.remove('pick'); while (shown < s.log.length) { const x = s.log[shown]; stage.keeper(!x.me); btn.forEach((b) => b.classList.remove('on')); msg.textContent = x.me ? 'Du schiesst …' : `${st.op.name || 'Gegner'} schiesst …`; setTimeout(() => { word(x.r === 'tor' ? 'TOOOR' : x.r === 'pfosten' ? 'PFOSTEN' : 'GEHALTEN', (x.r === 'tor') === x.me); if ((x.r === 'tor') === x.me) buzz([40, 30, 80]); }, 540); await stage.show(x); shown++; score(); } busy = false; } prompt(); }
  async function pick(z) { if (busy || over || st.picked || st.status !== 'laeuft') return; picked = z; st.picked = true; sfx('pop', 0.6); buzz(15); prompt(); ov.classList.remove('pick'); try { await take(await rpc('shoot_pick', { p_id: id, p_round: st.round, p_zone: z })); } catch (e) { toast(errText(e)); } }
  let raf = 0; const tick = () => { raf = requestAnimationFrame(tick); const l = Math.max(0, (tEnd - performance.now()) / 1000); clock.firstChild.style.transform = `scaleX(${Math.min(1, l / 16)})`; clock.classList.toggle('hurry', l < 5 && !st.picked); }; tick();
  score(); prompt(); let fails = 0;
  while (!over && st.status === 'laeuft') { await sleep(1200); if (busy) continue; try { const s = await rpc('shoot_get', { p_id: id }); fails = 0; if (!busy) await take(s); } catch (e) { if (++fails > 6) { toast(errText(e)); break; } } }
  while (busy) await sleep(100); cancelAnimationFrame(raf); try { st = await rpc('shoot_get', { p_id: id }); apply(await rpc('get_state')); } catch { /* */ }
  ov.classList.remove('pick'); ov.classList.add('end'); const gave = (st.result === 'lose' && st.mine >= st.theirs) || (st.result === 'win' && st.mine <= st.theirs), W = st.result === 'draw' && st.mine !== st.theirs ? ['ABGEBROCHEN', 'Ihr habt beide zu lange gewartet.'] : gave ? (st.result === 'win' ? ['GEWONNEN!', 'Dein Gegner hat aufgegeben.'] : ['AUFGEGEBEN', 'Der Sieg geht an deinen Gegner.']) : { win: ['GEWONNEN!', 'Starke Nerven!'], lose: ['VERLOREN', 'Beim nächsten Mal holst du ihn dir.'], draw: ['UNENTSCHIEDEN', 'Keiner gibt nach.'] }[st.result] || ['ABGEBROCHEN', 'Das Duell wurde beendet.'];
  if (st.result === 'win') { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 150, power: 14 }); buzz([60, 40, 120]); } else sfx('tick');
  await new Promise((ok) => ov.append(h('div.g3-start', {}, h('div.g3-card.sd-end', {}, h('div.display', { style: { fontSize: '38px' } }, W[0]), h('div.sd-fin.display', {}, `${st.mine} : ${st.theirs}`), h('p', {}, W[1]), st.coins ? h('div.g3-reward', {}, `+${st.coins} Grizzlys-Coins`) : st.result ? h('small.muted', {}, 'Dafür gab es keine Coins (Tageslimit oder zu früh beendet).') : null, h('button.btn', { onclick: ok }, 'Weiter')))));
  stage.dispose(); unduck(); ov.remove();
}

// ================================================================ Matchtag-Tipps
export function tipsScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page', {}, h('div.muted', {}, 'Lade …')); let d = null; const val = new Map();
  root.append(header('Matchtag-Tipps'), body); const when = (t) => new Date(t).toLocaleString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
  const side = (m, us) => h('div.tp-team', {}, us ? h('img', { alt: '', src: 'icons/icon-192.png' }) : h('span.tp-x', {}, (m.opponent || '?').trim().slice(0, 1).toUpperCase()), h('b', {}, us ? 'Grizzlys ' + m.team : m.opponent));
  function match(m) {
    const v = val.get(m.id) || (m.tip ? [m.tip.us, m.tip.them] : [0, 0]); val.set(m.id, v); const done = m.us !== null, st = (i) => { const n = h('b.display', {}, String(v[i])), ch = (k) => { v[i] = Math.max(0, Math.min(40, v[i] + k)); n.textContent = String(v[i]); sfx('tick', 0.4); save.classList.remove('ghost'); save.textContent = m.tip ? 'Tipp ändern' : 'Tipp abgeben'; }; return h('div.tp-step', {}, h('button', { 'aria-label': 'mehr', onclick: () => ch(1) }, '+'), n, h('button', { 'aria-label': 'weniger', onclick: () => ch(-1) }, '−')); };
    const save = h('button.btn' + (m.tip ? '.ghost' : ''), { onclick: guard(async () => { try { d = await rpc('tip_set', { p_match: m.id, p_us: v[0], p_them: v[1] }); sfx('win'); buzz(30); toast('Dein Tipp ist gespeichert'); S.state.tipsOpen = d.next.filter((x) => x.open && !x.tip).length; render(); } catch (e) { toast(errText(e)); load(); } }) }, m.tip ? 'Gespeichert' : 'Tipp abgeben');
    const mid = done ? h('div.tp-res.display', {}, `${m.us} : ${m.them}`) : m.open && d.on ? h('div.tp-in', {}, st(0), h('span.display', {}, ':'), st(1)) : h('div.tp-res.display', {}, m.tip ? `${m.tip.us} : ${m.tip.them}` : '– : –');
    return h('article.panel.tp-match' + (done ? '.done' : ''), {}, h('div.tp-meta', {}, h('span', {}, when(m.kickoff)), m.place ? h('span', {}, m.place) : null, h('span', {}, m.home ? 'Heimspiel' : 'Auswärts'), h('span', {}, `${m.n} ${m.n === 1 ? 'Tipp' : 'Tipps'}`)), h('div.tp-row', {}, side(m, true), mid, side(m, false)),
      done ? h('div.tp-my', {}, m.tip ? [`Dein Tipp: ${m.tip.us}:${m.tip.them}`, h('b' + (m.tip.coins ? '.plus' : ''), {}, m.tip.coins ? ` +${m.tip.coins} Coins` : ' leider daneben')] : 'Du hast nicht getippt.') : m.open && d.on ? save : h('div.tp-my', {}, m.open ? 'Tippen ist gerade geschlossen.' : 'Angepfiffen – das Resultat kommt nach dem Match.'),
      m.all && m.all.length ? h('details.tp-all', {}, h('summary', {}, 'Alle Tipps ansehen'), h('div', {}, m.all.map((t) => h('div' + (t.me ? '.me' : ''), {}, avatar(t.avatar, 26), h('span.ellip', {}, t.name || 'Mitglied'), h('b', {}, `${t.us}:${t.them}`), t.coins !== null ? h('small', {}, t.coins ? `+${t.coins}` : '0') : null)))) : null);
  }
  function render() {
    clear(body).append(h('section.pl-hero.tp', {}, h('div.grow', {}, h('div.label', {}, 'GRIZZLYS-MATCHES'), h('div.display.pl-t', {}, 'Tippe das Resultat'), h('p', {}, 'Bis zum Anpfiff kannst du deinen Tipp ändern.')), h('div.pl-wld', {}, h('div', {}, h('b', {}, String(d.exact)), h('small', {}, 'genau')), h('div', {}, h('b', {}, String(d.diff)), h('small', {}, 'Differenz')), h('div', {}, h('b', {}, String(d.trend)), h('small', {}, 'Sieger')))),
      h('div.pl-cols', {}, h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Nächste Matches')), d.next.length ? h('div.tp-list', {}, d.next.map(match)) : h('div.panel.pl-info', {}, 'Zurzeit ist kein Match zum Tippen eingetragen. Sobald einer dazukommt, siehst du ihn hier.'), d.done.length ? [h('div.sd-h', {}, h('div.display', {}, 'Resultate')), h('div.tp-list', {}, d.done.map(match))] : null), h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Tipp-Könige')), h('div.panel', { style: { padding: '10px' } }, board(d.top, (r) => `${r.pts} Punkte`, 'Noch keine ausgewerteten Tipps.')))));
  }
  async function load() { try { d = await rpc('tips_state'); if (root.isConnected || !d) render(); else render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  load(); return root;
}

// ================================================================ Boss-Bär
export function bossScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page', {}, h('div.muted', {}, 'Lade …')); let d = null; root.append(header('Boss-Bär'), body);
  firstTip('boss', '👹', 'Der Boss-Bär', ['Jede Woche fordert ein anderer Boss den ganzen Verein heraus.', 'Alle Treffer zählen zusammen. Jedes Mitglied hat 3 Versuche pro Tag.', 'Besiegt ihr ihn bis Sonntag, gibt es für alle, die geholfen haben, ein Spezial-Päckli und Coins.']);
  const fight = guard(async () => {
    if (!canGL()) return toast('Dein Gerät kann diese 3D-Szene leider nicht zeigen.'); let r; try { r = await rpc('boss_start'); } catch (e) { toast(errText(e)); return load(); }
    let dmg; try { const m = await import('./play3d.js?v=1798035938'); dmg = await m.boss3d(d); } catch { return; } if (dmg === null || dmg === undefined) return toast('Abgebrochen – der Versuch zählt nicht.');
    try { const z = await rpc('boss_finish', { p_run: r.run, p_dmg: dmg }); apply(z); d = z.boss; render(true); if (d.defeated) { sfx('legend'); sparks(innerWidth / 2, innerHeight / 3, { count: 180, power: 16 }); } toast(`${z.dmg} Schaden für den Verein!`, 3500); } catch (e) { toast(errText(e)); load(); }
  });
  function render(hit) {
    const p = Math.round((d.hp / d.max) * 100), days = Math.max(1, Math.round((new Date(d.ends + 'T00:00:00') - Date.now()) / 864e5 + 0.49)), won = !!d.defeated;
    clear(body).append(h('section.boss-hero.bl' + d.look + (won ? '.won' : '') + (hit ? '.hit' : ''), {}, h('img.boss-pic', { alt: d.name, src: `icons/boss/${d.look}.webp` }), h('div.boss-in', {}, h('div.label', {}, won ? 'BESIEGT!' : days === 1 ? 'LETZTER TAG' : `NOCH ${days} TAGE`), h('div.display.pl-t', {}, d.name), h('div.boss-bar', {}, h('i', { style: { width: p + '%' } }), h('span', {}, won ? 'K. O.' : `${nf(d.hp)} von ${nf(d.max)} Leben`)), h('p', {}, won ? 'Der ganze Verein hat ihn besiegt. Am Montag kommt der nächste.' : 'Belohnung für alle Helfer: 1 Spezial-Päckli und 60 Coins, die besten drei bekommen mehr.'),
      won || !d.on ? (d.reward ? h('span.chip.lime', {}, `Deine Belohnung: +${d.reward} Coins`) : d.on ? null : h('span.chip', {}, 'Gerade geschlossen')) : h('div.pl-act', {}, h('button.btn', { disabled: !d.left, onclick: fight }, d.left ? 'Angreifen!' : 'Morgen wieder'), h('span.boss-try', {}, Array.from({ length: 3 }, (_, i) => h('i' + (i < d.left ? '.on' : ''))), h('small', {}, `${d.left} von 3 Versuchen`))))),
    h('div.pl-cols', {}, h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Wer hilft mit?')), h('div.panel', { style: { padding: '10px' } }, board(d.top, (r) => nf(r.dmg), 'Noch hat niemand angegriffen. Mach den Anfang!'))), h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Dein Beitrag')), h('div.pl-wld.wide', {}, h('div', {}, h('b', {}, nf(d.mine)), h('small', {}, 'Schaden diese Woche')), h('div', {}, h('b', {}, nf(d.best)), h('small', {}, 'Bester Versuch'))), d.last ? h('div.panel.pl-info', {}, d.last.won ? `Letzte Woche: ${d.last.name} wurde besiegt.` : `Letzte Woche: ${d.last.name} ist entkommen.`) : null)));
  }
  async function load() { try { d = await rpc('boss_state'); render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  load(); return root;
}
