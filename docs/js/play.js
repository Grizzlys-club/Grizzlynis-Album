// Gemeinsam spielen: Live-Penaltyduell, Matchtag-Tipps und Boss-Bär. Alles Wichtige rechnet der Server.
import { h, clear, toast, sfx, buzz, sparks, sleep, guard, modal, confirmBox, inGame } from './ui.js?v=1798286819';
import { rpc } from './sb.js?v=1798286819';
import { S, apply, errText } from './store.js?v=1798286819';
import { header, firstTip } from './components.js?v=1798286819';
import { SPRUCH } from './data.js?v=1798286819';
import { titleTag } from './mitspielen.js?v=1798286819';
import { avatar } from './social.js?v=1798286819';
import { ico } from './icons.js?v=1798286819';
import { canGL, lowPower } from './gl.js?v=1798286819';
import { duck } from './music.js?v=1798286819';

const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
const board = (rows, val, empty) => (rows.length ? h('div.pl-rank', {}, rows.map((r, i) => h('div' + (r.me ? '.me' : ''), {}, h('b.pl-pos', {}, String(i + 1)), avatar(r.avatar, 32), h('span.ellip', {}, r.name || 'Mitglied'), h('b', {}, val(r))))) : h('div.muted.small', { style: { padding: '8px 2px' } }, empty));

// ================================================================ Penaltyduell
export function shootScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page', {}, h('div.muted', {}, 'Lade …')); let d = null, timer = 0, playing = false, alive = true, sig = '';
  root.append(header('Penaltyduell'), body);
  firstTip('shoot2', '🥅', 'Penaltyduell', ['Ihr schiesst abwechselnd je 5 Penaltys. Einmal schiesst du, einmal hältst du.', 'Beide wählen gleichzeitig eine Ecke. Springt der Goalie genau in die Ecke, in die geschossen wird, hält er. Sonst ist es immer ein Tor.', 'Steht es nach 5 Schüssen unentschieden, geht es weiter, bis jemand vorne ist.']);
  const run = async (id) => { if (playing) return; playing = true; try { await duel(id); } catch (e) { toast(errText(e)); } playing = false; if (alive) { sig = ''; load(); } };
  let asking = false; const start = async (op, bot) => { if (asking) return; asking = true; try { const g = await rpc('shoot_new', { p_opponent: op || null, p_bot: !!bot }); sfx('pop'); if (g.status === 'laeuft') run(g.id); else if (op) { sig = ''; load(); toast('Einladung geschickt. Sie gilt 3 Minuten.'); } else search(g); } catch (e) { toast(errText(e)); } asking = false; };
  /** Schneller Gegner: sucht 25 Sekunden, danach gibt es den Bot als Angebot */
  function search(g) {
    let stop = false, sec = 0; playing = true; const finish = (id) => { stop = true; playing = false; close(); if (id) run(id); else rpc('shoot_leave', { p_id: g.id }).catch(() => 0); };
    const t = h('b', {}, '0 s'), bot = h('button.btn', { style: { display: 'none' }, onclick: async () => { stop = true; playing = false; close(); start(null, true); } }, 'Gegen den Grizzly-Bot spielen'), close = modal((box) => { box.classList.add('pl-search'); box.append(h('div.pl-radar', {}, h('i'), h('i'), ico('goal')), h('div.display', {}, 'Suche Gegner'), h('p.muted', {}, 'Wer gerade auch «Schneller Gegner» tippt, spielt gegen dich. ', t), bot, h('button.btn.ghost', { onclick: () => finish() }, 'Abbrechen')); }, { closable: false });
    (async () => { while (!stop && alive) { await sleep(1500); if (stop) return; sec += 1.5; t.textContent = Math.round(sec) + ' s'; if (sec > 14) bot.style.display = ''; try { const s = await rpc('shoot_get', { p_id: g.id }); if (stop) return; if (s.status === 'laeuft') return finish(g.id); if (s.status !== 'sucht') return finish(); } catch { /* nächster Versuch */ } } if (!stop) finish(); })();
  }
  function render() {
    const on = d.people.filter((p) => p.online), off = d.people.filter((p) => !p.online), row = (p) => h('div.pl-p', {}, avatar(p.avatar, 38), h('div.grow', {}, h('b.ellip', {}, p.name || 'Mitglied'), h('div.lb-s', {}, titleTag(p.title), h('small.muted.ellip', {}, p.team || ''))), p.online ? h('span.pl-on', {}, 'online') : null, h('button.btn.small' + (p.online ? '' : '.ghost'), { disabled: !d.on || !d.plays, onclick: () => start(p.id) }, 'Einladen'));
    clear(body).append(
      h('section.pl-hero.sh', {}, h('div.grow', {}, h('div.label', {}, 'LIVE GEGENEINANDER'), h('div.display.pl-t', {}, 'Penaltyduell'), h('p', {}, `Sieg +${d.win} Coins, sonst +${d.lose}. Heute noch ${d.plays} ${d.plays === 1 ? 'Duell' : 'Duelle'}, davon ${d.bots} gegen den Bot.`), h('div.pl-act', {}, h('button.btn', { disabled: !d.on || !d.plays, onclick: () => start(null) }, d.searching ? 'Jemand sucht dich!' : 'Schneller Gegner'), h('button.btn.ghost', { disabled: !d.on || !d.plays || !d.bots, onclick: () => start(null, true) }, 'Gegen den Bot'))), h('div.pl-wld', {}, h('div', {}, h('b', {}, String(d.stats.w)), h('small', {}, 'Siege')), h('div', {}, h('b', {}, String(d.stats.x)), h('small', {}, 'Remis')), h('div', {}, h('b', {}, String(d.stats.l)), h('small', {}, 'Niederl.')))),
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
  // Sprüche: nur feste Sätze, kein freier Text
  const bub = (k, r) => { const [p, n] = [String(k).slice(0, -1), +String(k).slice(-1)], t = (SPRUCH[p] || [])[n - 1]; if (!t) return; ov.querySelectorAll('.sd-bub' + (r ? '.r' : ':not(.r)')).forEach((x) => x.remove()); const b = h('div.sd-bub' + (r ? '.r' : ''), {}, t); ov.append(b); sfx('pop', 0.5); setTimeout(() => b.remove(), 3200); };
  const have = ['frei', ...['baer', 'cool', 'profi', 'lustig', 'fair'].filter((p) => (S.state.owned || []).includes('spruch:' + p))]; let said = st.say && st.say[1], menu = null, wait = 0;
  const sayB = h('button.btn.ghost.small.sd-sayb', { onclick: () => { if (menu) { menu.remove(); menu = null; return; } menu = h('div.sd-menu', {}, have.flatMap((p) => SPRUCH[p].map((t, i) => h('button', { onclick: () => { menu.remove(); menu = null; if (Date.now() < wait) return; wait = Date.now() + 3200; bub(p + (i + 1), false); rpc('shoot_say', { p_id: id, p_key: p + (i + 1) }).catch(() => 0); } }, t)))); ov.append(menu); } }, 'Spruch');
  const ov = h('div.g3.sd', {}, host, h('div.sd-top', {}, h('div.sd-side', {}, avatar(S.state.avatar, 38), h('div', {}, h('span', {}, 'Du'), S.state.title ? h('small.sd-title.ellip', {}, S.state.title) : null, dm)), h('div.sd-score.display', {}, me, h('span', {}, ':'), op), h('div.sd-side.r', {}, h('div', {}, h('span.ellip', {}, st.op.name || 'Gegner'), st.op.title ? h('small.sd-title.ellip', {}, st.op.title) : null, dop), avatar(st.op.avatar, 38))), big, h('div.sd-say', {}, msg, sub), h('div.sd-foot', {}, clock, quit, st.bot ? null : sayB), h('div.g3-load', {}, h('div.display', {}, 'Halle wird vorbereitet'))); document.body.append(ov); const unduck = duck();
  const word = (w, good) => { big.textContent = w; big.className = 'pen-big ' + (good ? 'good' : 'bad'); void big.offsetWidth; big.classList.add('on'); };
  const m3 = await import('./play3d.js?v=1798286819'); try { stage = canGL() && !lowPower() ? await m3.duelStage(host, st.op.look) : m3.duelFlat(host); } catch { clear(host); stage = m3.duelFlat(host); } ov.classList.add('ready'); inGame();
  const btn = Array.from({ length: 6 }, (_, i) => h('button', { 'aria-label': ['links oben', 'Mitte oben', 'rechts oben', 'links unten', 'Mitte unten', 'rechts unten'][i], onclick: () => pick(i) })); stage.zones.append(...btn);
  const dots = (el, mine) => { const L = st.log.slice(0, shown).filter((x) => x.me === mine).slice(-5); clear(el).append(...Array.from({ length: 5 }, (_, i) => h('i' + (L[i] ? (L[i].r === 'tor' ? '.ok' : '.no2') : '')))); };
  const score = () => { const L = st.log.slice(0, shown); me.textContent = String(L.filter((x) => x.me && x.r === 'tor').length); op.textContent = String(L.filter((x) => !x.me && x.r === 'tor').length); dots(dm, true); dots(dop, false); };
  function prompt() { if (st.status !== 'laeuft') return; stage.keeper(!st.shooter); if (!st.picked) picked = -1; ov.classList.toggle('pick', !st.picked); ov.classList.toggle('shoot', st.shooter); btn.forEach((b, i) => b.classList.toggle('on', i === picked)); msg.textContent = st.picked ? 'Gewählt! Warte auf den Gegner …' : st.shooter ? 'Du schiesst: Wähle eine Ecke' : 'Du hältst: Wohin springst du?'; sub.textContent = st.round >= 10 ? 'Verlängerung – der nächste Vorsprung entscheidet' : `Runde ${Math.floor(st.round / 2) + 1} von 5`; tEnd = performance.now() + st.left * 1000; }
  async function take(s) { if (s.say && s.say[1] && s.say[1] !== said) { said = s.say[1]; bub(s.say[0], true); } if (busy || over || s.log.length < shown) return; st = s; if (s.log.length > shown) { busy = true; ov.classList.remove('pick'); while (shown < s.log.length) { const x = s.log[shown]; stage.keeper(!x.me); btn.forEach((b) => b.classList.remove('on')); msg.textContent = x.me ? 'Du schiesst …' : `${st.op.name || 'Gegner'} schiesst …`; setTimeout(() => { word(x.r === 'tor' ? 'TOOOR' : 'GEHALTEN', (x.r === 'tor') === x.me); if ((x.r === 'tor') === x.me) buzz([40, 30, 80]); }, 540); await stage.show(x); shown++; score(); } busy = false; } prompt(); }
  async function pick(z) { if (busy || over || st.picked || st.status !== 'laeuft') return; picked = z; st.picked = true; seq++; sfx('pop', 0.6); buzz(15); prompt(); ov.classList.remove('pick'); try { const s = await rpc('shoot_pick', { p_id: id, p_round: st.round, p_zone: z }); seq++; await take(s); } catch (e) { seq++; st.picked = false; toast(errText(e)); if (!busy && !over) prompt(); } }
  let seq = 0, raf = 0; const tick = () => { raf = requestAnimationFrame(tick); const l = Math.max(0, (tEnd - performance.now()) / 1000); clock.firstChild.style.transform = `scaleX(${Math.min(1, l / 16)})`; clock.classList.toggle('hurry', l < 5 && !st.picked); }; tick();
  score(); prompt(); let fails = 0;
  while (!over && st.status === 'laeuft') { await sleep(st.picked ? 650 : 1200); if (busy) continue; try { const q = seq, s = await rpc('shoot_get', { p_id: id }); fails = 0; if (!busy && q === seq) await take(s); }   /* Antworten von vor der eigenen Wahl nicht mehr verwenden */ catch (e) { if (++fails > 6) { toast(errText(e)); break; } } }
  while (busy) await sleep(100); cancelAnimationFrame(raf); try { st = await rpc('shoot_get', { p_id: id }); apply(await rpc('get_state')); } catch { /* */ }
  ov.classList.remove('pick'); ov.classList.add('end'); const gave = (st.result === 'lose' && st.mine >= st.theirs) || (st.result === 'win' && st.mine <= st.theirs), W = st.result === 'draw' && st.mine !== st.theirs ? ['ABGEBROCHEN', 'Ihr habt beide zu lange gewartet.'] : gave ? (st.result === 'win' ? ['GEWONNEN!', 'Dein Gegner hat aufgegeben.'] : ['AUFGEGEBEN', 'Der Sieg geht an deinen Gegner.']) : { win: ['GEWONNEN!', 'Starke Nerven!'], lose: ['VERLOREN', 'Beim nächsten Mal holst du ihn dir.'], draw: ['UNENTSCHIEDEN', 'Keiner gibt nach.'] }[st.result] || ['ABGEBROCHEN', 'Das Duell wurde beendet.'];
  if (st.result === 'win') { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 150, power: 14 }); buzz([60, 40, 120]); } else sfx('tick');
  await new Promise((ok) => ov.append(h('div.g3-start', {}, h('div.g3-card.sd-end', {}, h('div.display', { style: { fontSize: '38px' } }, W[0]), h('div.sd-fin.display', {}, `${st.mine} : ${st.theirs}`), h('p', {}, W[1]), st.coins ? h('div.g3-reward', {}, `+${st.coins} Grizzlys-Coins`) : st.result ? h('small.muted', {}, 'Dafür gab es keine Coins (Tageslimit oder zu früh beendet).') : null, h('button.btn', { onclick: ok }, 'Weiter')))));
  stage.dispose(); unduck(); ov.remove(); inGame();
}

// ================================================================ Matchtag-Tipps
// Matches und Resultate kommen von selbst: U18/Herren von swiss unihockey, Nachwuchs von der BESJ-Liga.
const dayT = (t) => new Date(t).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' }), hm = (t) => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
const until = (t) => { const m = Math.max(0, (new Date(t) - Date.now()) / 6e4); return m < 60 ? `noch ${Math.max(1, Math.round(m))} Min.` : m < 2880 ? `noch ${Math.round(m / 60)} Std.` : `noch ${Math.round(m / 1440)} Tage`; };
const noLogo = new Set();
export function tipsScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page', {}, h('div.muted', {}, 'Lade …')); let d = null, tab = 'gross'; const val = new Map(), pend = new Set();
  root.append(header('Matchtag-Tipps'), body);
  firstTip('tips3', '📊', 'Matchtag-Tipps', ['U18 und Herren: Tippe das genaue Resultat. Dafür gibt es am meisten Coins.', 'Du hast drei Joker pro Monat. Ein Joker verdoppelt die Coins für diesen Tipp. Bis zum Anpfiff kannst du ihn noch verschieben.', 'Nachwuchs: Tippe nur, wer gewinnt. Ausgewertet wird alles von selbst.']);
  const open = () => { S.state.tipsOpen = d.next.filter((x) => x.open && !x.tip).length; };
  // Echte Vereinslogos: von der Grizzlys-Seite und der BESJ-Liga. Fehlt eines, steht der Anfangsbuchstabe da.
  const own = (t) => /greifensee|^grizzlys/i.test(t || ''), badge = () => h('img.lg', { alt: '', src: 'icons/grizzlys-badge.png' }), letter = (m) => h('span.lg.tp-x', {}, (m.opponent || '?').replace(/^UHC /, '').trim().slice(0, 1).toUpperCase());
  const logo = (m) => { if (own(m.opponent)) return badge(); if (!m.logo || noLogo.has(m.logo)) return letter(m); const i = h('img.lg.opp', { alt: '', src: m.logo, referrerpolicy: 'no-referrer', decoding: 'async' }); i.onerror = () => { noLogo.add(m.logo); i.replaceWith(letter(m)); }; return i; };
  const side = (m, us) => h('div.tp-team', {}, us ? badge() : logo(m), h('b', {}, us ? 'Grizzlys ' + m.team : m.opponent));
  const everyone = (m) => (m.all && m.all.length ? h('details.tp-all', {}, h('summary', {}, `Alle Tipps (${m.all.length})`), h('div', {}, m.all.map((t) => h('div' + (t.me ? '.me' : ''), {}, avatar(t.avatar, 26), h('span.ellip', {}, t.name || 'Mitglied'), h('b', {}, `${t.us}:${t.them}`), t.coins !== null ? h('small', {}, t.coins ? `+${t.coins}` : '0') : null)))) : null);
  function match(m) {
    const v = val.get(m.id) || (m.tip ? [m.tip.us, m.tip.them, m.tip.joker] : [0, 0, false]); val.set(m.id, v); const live = m.open && d.on;
    const save = h('button.btn' + (m.tip ? '.ghost' : ''), { onclick: guard(async () => { try { d = await rpc('tip_set', { p_match: m.id, p_us: v[0], p_them: v[1], p_joker: v[2] }); val.clear(); sfx('win'); buzz(30); toast(v[2] ? 'Gespeichert – mit Joker!' : 'Dein Tipp ist gespeichert'); open(); render(); } catch (e) { toast(errText(e)); load(); } }) }, m.tip ? 'Gespeichert' : 'Tipp abgeben'), dirty = () => { save.classList.remove('ghost'); save.textContent = m.tip ? 'Tipp ändern' : 'Tipp abgeben'; };
    const st = (i) => { const n = h('b.display', {}, String(v[i])), ch = (k) => { v[i] = Math.max(0, Math.min(40, v[i] + k)); n.textContent = String(v[i]); sfx('tick', 0.4); dirty(); }; return h('div.tp-step', {}, h('button', { 'aria-label': 'mehr', onclick: () => ch(1) }, '+'), n, h('button', { 'aria-label': 'weniger', onclick: () => ch(-1) }, '−')); };
    const mo = new Date(m.kickoff).toLocaleDateString('sv-SE', { timeZone: 'Europe/Zurich' }).slice(0, 7), left = Math.max(0, d.jokers - ((d.used || {})[mo] || 0)), has = !!(m.tip && m.tip.joker), jt = () => (v[2] ? 'zählt doppelt' : left || has ? `noch ${left + (has ? 1 : 0)} von ${d.jokers}` : 'keiner übrig');
    const jl = h('small', {}, jt()), jk = h('button.tp-joker' + (v[2] ? '.on' : ''), { disabled: !v[2] && !left && !has, 'aria-pressed': String(!!v[2]), onclick: () => { v[2] = !v[2]; jk.classList.toggle('on', v[2]); jk.setAttribute('aria-pressed', String(v[2])); jl.textContent = jt(); sfx('pop', 0.6); dirty(); } }, ico('star'), h('span', {}, h('b', {}, 'Joker'), jl));
    return h('article.panel.tp-match', {}, h('div.tp-meta', {}, h('b', {}, `${dayT(m.kickoff)}, ${hm(m.kickoff)}`), h('span', {}, m.home ? 'Heimspiel' : 'Auswärts'), m.place ? h('span', {}, m.place) : null, live ? h('span.tp-left', {}, until(m.kickoff)) : null),
      h('div.tp-row', {}, side(m, true), live ? h('div.tp-in', {}, st(0), h('span.display', {}, ':'), st(1)) : h('div.tp-res.display', {}, m.tip ? `${m.tip.us} : ${m.tip.them}` : '– : –'), side(m, false)),
      live ? h('div.tp-foot', {}, jk, save, h('small.muted', {}, `${m.n} ${m.n === 1 ? 'Tipp' : 'Tipps'}`)) : h('div.tp-my', {}, m.open ? 'Tippen ist gerade geschlossen.' : 'Der Match läuft oder ist gespielt. Das Resultat kommt von selbst.'), everyone(m));
  }
  const result = (m) => h('article.panel.tp-done', {}, logo(m), h('div.tp-dl', {}, h('b', {}, `${m.team} – ${m.opponent}`), h('small.muted', {}, new Date(m.kickoff).toLocaleDateString('de-CH', { weekday: 'short', day: 'numeric', month: 'numeric' }))), h('div.display.tp-rs' + (m.us > m.them ? '.win' : ''), {}, `${m.us}:${m.them}`), h('div.tp-dt', {}, m.tip ? [h('span', {}, `Dein Tipp ${m.tip.us}:${m.tip.them}`), h('b' + (m.tip.coins ? '.plus' : ''), {}, m.tip.coins ? `+${m.tip.coins} Coins` : 'daneben'), m.tip.note ? h('small.muted', {}, m.tip.note) : null] : h('span.muted', {}, 'Nicht getippt')), everyone(m));
  // Nachwuchs: ein Tipp auf den Sieger genügt
  function youth(m) {
    const pick = m.tip ? Math.sign(m.tip.us - m.tip.them) : null, res = m.us === null ? null : Math.sign(m.us - m.them), live = m.open && d.on;
    const b = (k, t) => h('button' + (pick === k ? '.on' : '') + (res === k ? '.res' : ''), { disabled: !live, 'aria-pressed': String(pick === k), onclick: () => quick(m, k, row) }, k ? (k > 0 ? badge() : logo(m)) : null, h('span.ellip', {}, t)), row = h('div.yt' + (res !== null && pick !== null ? (res === pick ? '.ok' : '.no') : ''), { 'data-id': m.id }, h('small', {}, hm(m.kickoff)), b(1, m.team.replace(/^Grizzlys (?=U\d)/, '')), res === null ? b(0, 'X') : h('b.yt-r', {}, `${m.us}:${m.them}`), b(-1, m.opponent));
    return row;
  }
  async function quick(m, k, row) {
    if (pend.has(m.id)) return; pend.add(m.id); const old = m.tip; m.tip = { us: Math.max(k, 0), them: Math.max(-k, 0), coins: null }; row.replaceWith(youth(m)); sfx('pop', 0.6); buzz(12); count2();
    try { await rpc('tip_quick', { p_match: m.id, p_pick: k }); } catch (e) { m.tip = old; const r = body.querySelector(`[data-id="${m.id}"]`); if (r) r.replaceWith(youth(m)); count2(); toast(errText(e)); } pend.delete(m.id);
  }
  // Rangliste: Punkte statt Coins, damit Joker und Tagesdeckel nichts verfälschen
  let rank = null, rk = 'ever';
  async function drawRank(box) {
    if (!rank) { box.append(h('div.muted', {}, 'Lade …')); try { rank = await rpc('tips_rank'); } catch (e) { clear(box).append(h('div.error', {}, errText(e))); return; } }
    const L = rank[rk], pod = L.filter((r) => r.pos <= 3).slice(0, 3);
    clear(box).append(h('div.sd-h', {}, h('div.display', {}, 'Bester Tipper'), h('div.seg', {}, [['ever', 'Aller Zeiten'], ['month', 'Dieser Monat']].map(([k, t]) => h('button' + (k === rk ? '.on' : ''), { onclick: () => { rk = k; drawRank(box); } }, t)))),
      L.length ? h('div.tr-pod', {}, pod.map((r) => h('div.tr-p.p' + r.pos + (r.me ? '.me' : ''), {}, avatar(r.avatar, 58), h('b.ellip', {}, r.name || 'Mitglied'), h('div.display', {}, nf(r.pts)), h('small', {}, `Punkte · ${r.exact}× genau`), h('span', {}, String(r.pos))))) : null,
      h('div.panel.tr-list', {}, L.length ? L.map((r) => h('div' + (r.me ? '.me' : ''), {}, h('b.pl-pos', {}, String(r.pos)), avatar(r.avatar, 34), h('div.grow', {}, h('b.ellip', {}, r.name || 'Mitglied'), h('small', {}, `${r.ok} von ${r.n} richtig · ${r.exact}× genau`)), h('b.display', {}, nf(r.pts)))) : h('div.muted', { style: { padding: '14px' } }, 'Noch keine ausgewerteten Tipps. Der erste Platz ist frei!')),
      h('small.muted', {}, 'Punkte: genau 10, richtige Differenz 6, richtiger Sieger 3, Nachwuchs 1.'));
  }
  const cnt = h('b'), count2 = () => { cnt.textContent = `${d.youth.filter((m) => m.tip).length} von ${d.youth.length} getippt`; };
  const groups = (L) => { const G = new Map(); for (const m of L) { const k = m.stage || 'Nachwuchs'; if (!G.has(k)) G.set(k, []); G.get(k).push(m); } return [...G].sort((a, b) => (parseInt(a[0].slice(1), 10) || 99) - (parseInt(b[0].slice(1), 10) || 99)).map(([k, l]) => h('section.panel.yt-g', {}, h('div.display', {}, k), l.map(youth))); };
  function render() {
    const T = [['gross', 'U18 & Herren'], ['klein', 'Nachwuchs'], ['fertig', 'Resultate'], ['rang', 'Rangliste']], y = body.scrollTop;
    const info = tab === 'klein' ? ['Wer gewinnt?', `Jeder richtige Tipp gibt ${d.besj} Coins, höchstens ${d.cap} pro Spieltag.`, [[d.besj, 'pro Treffer'], [d.cap, 'Maximum']]] : ['Tippe das Resultat', `Du hast ${d.jokers} Joker pro Monat. Ein Joker verdoppelt die Coins für diesen Match.`, [[d.exact, 'genau'], [d.diff, 'Differenz'], [d.trend, 'Sieger'], ['×2', 'Joker']]];
    clear(body).append(h('div.seg.tp-tabs', {}, T.map(([k, l]) => h('button' + (k === tab ? '.on' : ''), { onclick: () => { tab = k; body.scrollTop = 0; render(); } }, l))));
    if (tab === 'gross' || tab === 'klein') body.append(h('section.pl-hero.tp', {}, h('div.grow', {}, h('div.display.pl-t', {}, info[0]), h('p', {}, info[1])), h('div.pl-wld', {}, info[2].map(([n, t]) => h('div', {}, h('b', {}, String(n)), h('small', {}, t))))));
    if (tab === 'gross') body.append(d.next.length ? h('div.tp-list', {}, d.next.map(match)) : h('div.panel.pl-info', {}, 'Gerade steht kein Match an. Sobald swiss unihockey neue Matches hat, erscheinen sie hier von selbst.'));
    else if (tab === 'klein') { if (d.youth.length) { count2(); body.append(h('div.sd-h', {}, h('div.display', {}, dayT(d.youthDay + 'T12:00:00')), cnt), h('div.yt-grid', {}, groups(d.youth))); } else body.append(h('div.panel.pl-info', {}, 'Gerade ist kein Spieltag geplant. Neue Spieltage der BESJ-Liga erscheinen hier von selbst.')); }
    else if (tab === 'fertig') { const got = d.youthDone.reduce((a, m) => a + ((m.tip && m.tip.coins) || 0), 0); body.append(h('div.sd-h', {}, h('div.display', {}, 'U18 & Herren')), d.done.length ? h('div.tp-dgrid', {}, d.done.map(result)) : h('div.panel.pl-info', {}, 'Noch keine Resultate.'), d.youthDone.length ? h('div.sd-h', { style: { marginTop: '8px' } }, h('div.display', {}, `Nachwuchs, ${dayT(d.lastDay + 'T12:00:00')}`), h('b', {}, got ? `+${got} Coins` : '')) : null, d.youthDone.length ? h('div.yt-grid', {}, groups(d.youthDone)) : null); }
    else { const box = h('div'); body.append(box); drawRank(box); }
    body.scrollTop = y;
  }
  async function load() { try { d = await rpc('tips_state'); if (!d.next.length && d.youth.length && tab === 'gross') tab = 'klein'; open(); render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  // Bleibt der Bildschirm offen, kommen neue Matches, Verschiebungen und Resultate von selbst dazu
  const core = (x) => JSON.stringify([x.on, x.next, x.done, x.youth, x.youthDone].map((L) => (Array.isArray(L) ? L.map((m) => [m.id, m.opponent, m.kickoff, m.place, m.open, m.us, m.them, m.tip && m.tip.coins]) : L)));
  let last = Date.now(); const fresh = async () => { if (!d || pend.size || document.hidden || Date.now() - last < 2e4) return; last = Date.now(); try { const n = await rpc('tips_state'); if (!root.isConnected || pend.size) return; if (core(n) !== core(d)) { d = n; rank = null; open(); render(); } } catch { /* beim nächsten Mal */ } };
  const tm = setInterval(() => { if (!root.isConnected) { clearInterval(tm); document.removeEventListener('visibilitychange', fresh); } else fresh(); }, 6e4); document.addEventListener('visibilitychange', fresh);
  load(); return root;
}

// ================================================================ Boss-Bär
export function bossScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.pl-page.boss-page', {}, h('div.muted', {}, 'Lade …')); let d = null; root.append(header('Boss-Bär'), body);
  firstTip('boss2', '👹', 'Der Boss-Bär', ['Alle zwei Wochen fordert ein neuer Boss den ganzen Verein heraus.', 'Du kannst einmal pro Tag kämpfen. Alle Treffer zählen zusammen.', 'Unterwegs gibt es vier Belohnungen für alle, die mitgekämpft haben.']);
  const fight = guard(async () => {
    if (!canGL()) return toast('Dein Gerät kann diese 3D-Szene leider nicht zeigen.'); let r; try { r = await rpc('boss_start'); } catch (e) { toast(errText(e)); return load(); }
    let dmg; try { const m = await import('./boss3d.js?v=1798286819'); dmg = await m.boss3d(d); } catch { return toast('Der Kampf konnte nicht geladen werden. Versuch es nochmals.'); } if (dmg === null || dmg === undefined) return toast('Abgebrochen. Du kannst heute nochmals starten.');
    const best = d.best; for (let i = 0; ; i++) try { const z = await rpc('boss_finish', { p_run: r.run, p_dmg: dmg }); apply(z); const before = d; d = z.boss; render(true); done(z, before, best); return; } catch (e) { if (i >= 2) { toast(errText(e)); return load(); } await sleep(1200); }
  });
  function done(z, before, best) {
    const fresh = d.stages.filter((s, i) => s.reached && !before.stages[i].reached); if (d.defeated) { sfx('legend'); sparks(innerWidth / 2, innerHeight / 3, { count: 160, power: 16 }); } else sfx('win');
    modal((box, close) => { box.classList.add('g3-result'); box.append(h('div.label', {}, d.name.toUpperCase()), h('div.display.g3-big', {}, `${nf(z.dmg)} Schaden`), z.dmg > best ? h('div.g3-reward', {}, 'Neuer Rekord!') : h('div.muted', {}, `Dein Rekord: ${nf(best)}`), h('div', {}, d.defeated ? 'Der Boss ist besiegt!' : `Er hat noch ${nf(d.hp)} Leben.`), fresh.length ? h('b.plus', {}, `Etappe geschafft: ${fresh.map((s) => s.txt).join(', ')}`) : null, h('button.btn', { onclick: close }, fresh.length ? 'Zur Belohnung' : 'Weiter')); });
  }
  const claim = (s) => guard(async () => { try { const z = await rpc('boss_claim', { p_stage: s.s }); apply(z); d = z.boss; sfx('muenze'); sfx('win'); buzz([30, 30, 60]); sparks(innerWidth / 2, innerHeight / 2, { count: 90 }); toast(`Abgeholt: ${s.txt}${z.won > 60 && s.s === 4 ? ` und ${z.won - 60} Coins extra für deinen Rang` : ''}`, 4000); render(); } catch (e) { toast(errText(e)); load(); } });
  function render(hit) {
    const p = (d.hp / d.max) * 100, days = Math.max(1, Math.round((new Date(d.ends + 'T00:00:00') - Date.now()) / 864e5 + 0.49)), won = !!d.defeated, me = d.mine >= 100, nxt = d.stages.find((s) => !s.reached), end = new Date(d.ends + 'T00:00:00').toLocaleDateString('de-CH', { day: 'numeric', month: 'long' });
    clear(body).append(h('section.boss-hero.bl' + d.look + (won ? '.won' : '') + (hit ? '.hit' : ''), {}, h('img.boss-pic', { alt: d.name, src: `icons/boss/${d.look}.webp` }), h('div.boss-in', {}, h('div.label', {}, won ? 'BESIEGT' : days === 1 ? 'LETZTER TAG' : `NOCH ${days} TAGE`), h('div.display.pl-t', {}, d.name),
      h('div.boss-bar', {}, h('i', { style: { transform: `scaleX(${p / 100})` } }), d.stages.slice(0, 3).map((s) => h('em', { style: { left: s.pct + '%' } })), h('span', {}, won ? 'K. O.' : `${nf(d.hp)} von ${nf(d.max)} Leben`)), h('p', {}, won ? `Der ganze Verein hat ihn besiegt. Am ${end} kommt der nächste.` : nxt ? `Noch ${nf(Math.max(1, d.hp - Math.floor((d.max * nxt.pct) / 100)))} Schaden bis: ${nxt.txt}` : ''),
      won ? null : d.on ? h('div.pl-act', {}, h('button.btn.boss-go', { disabled: !d.left, onclick: fight }, d.left ? 'Angreifen' : 'Morgen wieder'), h('small', {}, d.left ? '1 Kampf pro Tag' : 'Für heute hast du gekämpft')) : h('span.chip', {}, 'Gerade geschlossen'))),
    h('div.sd-h', {}, h('div.display', {}, 'Das gibt es zu gewinnen'), h('span', {}, me ? 'Du bist dabei' : 'Kämpfe einmal mit, dann zählt es für dich')),
    h('div.boss-steps', {}, d.stages.map((s) => h('div.panel.boss-step' + (s.got ? '.got' : s.reached ? '.reached' : ''), {}, h('small', {}, s.pct ? `Boss auf ${s.pct} %` : 'Boss besiegt'), h('div.boss-gift', {}, ico(['coin', 'pack', 'wheel', 'gift'][s.s - 1])), h('b', {}, s.txt), s.got ? h('span.boss-ok', {}, 'Abgeholt') : s.reached && me ? h('button.btn.green.small', { onclick: claim(s) }, 'Abholen') : h('span.muted', {}, s.reached ? 'Zuerst mitkämpfen' : s.pct === 0 ? 'Top 3: +100 / 60 / 30' : `Noch ${nf(Math.max(1, d.hp - Math.floor((d.max * s.pct) / 100)))}`)))),
    h('div.pl-cols', {}, h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Wer hilft mit?')), h('div.panel', { style: { padding: '10px' } }, board(d.top, (r) => nf(r.dmg), 'Noch hat niemand gekämpft. Mach den Anfang!'))), h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Dein Beitrag')), h('div.pl-wld.wide', {}, h('div', {}, h('b', {}, nf(d.mine)), h('small', {}, 'Schaden')), h('div', {}, h('b', {}, String(d.fights)), h('small', {}, d.fights === 1 ? 'Kampf' : 'Kämpfe')), h('div', {}, h('b', {}, nf(d.best)), h('small', {}, 'Rekord'))), d.last ? h('div.panel.pl-info', {}, `Letztes Mal: ${d.last.name} ${d.last.won ? 'wurde besiegt' : 'ist entkommen'}.`) : null)));
  }
  async function load() { try { d = await rpc('boss_state'); render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  load(); return root;
}
