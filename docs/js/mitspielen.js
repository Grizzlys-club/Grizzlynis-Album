// Mitspielen: Matchtag, Wochenend-Turnier, Team der Woche, Titel, Saison-Rückblick und volle Seiten. Gerechnet wird alles auf dem Server.
import { h, clear, toast, sfx, buzz, sparks, sleep, guard, modal, flash, inGame } from './ui.js?v=1798286819';
import { rpc } from './sb.js?v=1798286819';
import { S, apply, errText, ownedIn } from './store.js?v=1798286819';
import { SECTIONS, secIds } from './data.js?v=1798286819';
import { header, firstTip } from './components.js?v=1798286819';
import { avatar } from './social.js?v=1798286819';
import { ico } from './icons.js?v=1798286819';
import { canGL, lowPower } from './gl.js?v=1798286819';
import { duck } from './music.js?v=1798286819';

const hm = (t) => new Date(t).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' });
const day = (t) => new Date(typeof t === 'string' && t.length === 10 ? t + 'T12:00:00' : t).toLocaleDateString('de-CH', { weekday: 'long', day: 'numeric', month: 'long' });
const wd = (t) => new Date(t).toLocaleDateString('de-CH', { weekday: 'long' });
/** 1 T 04:12:09 */
export const count = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)), d = Math.floor(s / 86400), p = (n) => String(n).padStart(2, '0'); return `${d ? d + (d === 1 ? ' Tag ' : ' Tage ') : ''}${p(Math.floor(s / 3600) % 24)}:${p(Math.floor(s / 60) % 60)}:${p(s % 60)}`; };
export const teamName = (t) => (t === 'Anderes' ? 'Fans' : t || '');
const nf = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '’');
/** Titel als kleines Schild unter dem Namen */
export const titleTag = (t) => (t ? h('span.title-tag', {}, ico('crown'), t) : null);
function screen(title, cls, load, render, every = 0) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.mi-page.' + cls, {}, h('div.muted', {}, 'Lade …')); root.append(header(title), body); let on = true, sig = '', iv = 0; const tick = [];
  const api = { root, body, tick, async reload(d) { try { d = d || await load(); } catch (e) { if (on && !sig) clear(body).append(h('div.error', {}, errText(e))); return; } const s = JSON.stringify({ ...d, now: 0 }); if (!on || s === sig) return; sig = s; tick.length = 0; const y = body.scrollTop; clear(body).append(...render(d, api).flat(3).filter(Boolean)); body.scrollTop = y; tick.forEach((f) => f()); } };
  const t = setInterval(() => tick.forEach((f) => f()), 1000); if (every) iv = setInterval(() => { if (!document.hidden && !document.querySelector('.modal, .g3')) api.reload(); }, every); root.cleanup = () => { on = false; clearInterval(t); clearInterval(iv); }; api.reload(); return api;
}

// ================================================================ Matchtag
const crest = (m, big) => { const l = h('b.mi-let', {}, String(m.opponent || '?').replace(/^(UHC|UH|SV|HC|STV|TV)\s+/i, '')[0]); if (!m.logo) return l; const i = h('img.mi-lg' + (big ? '.big' : ''), { alt: '', src: m.logo, referrerpolicy: 'no-referrer' }); i.onerror = () => i.replaceWith(l); return i; };
const own = () => h('img.mi-lg', { alt: '', src: 'icons/grizzlys-badge.png' });
export function matchdayScreen(nav) {
  return screen('Matchtag', 'md', () => rpc('matchday_state'), (d, api) => {
    const today = d.day === d.today, open = d.games.filter((g) => g.us === null), nx = open.find((g) => new Date(g.kickoff) > Date.now()), live = open.filter((g) => new Date(g.kickoff) <= Date.now() && Date.now() - new Date(g.kickoff) < 72e5), done = d.games.filter((g) => g.us !== null);
    if (!d.games.length) return [h('section.mi-hero', {}, h('div.grow', {}, h('div.label', {}, 'SPIELPLAN'), h('div.display.mi-t', {}, 'Kein Match in Sicht'), h('p', {}, 'Sobald ein Match eingetragen ist, läuft hier der Countdown.')))];
    const clock = h('div.display.mi-clock', {}, ''); if (nx) api.tick.push(() => { const ms = new Date(nx.kickoff) - Date.now(); clock.textContent = count(ms); if (ms <= 0) api.reload(); });
    const row = (g) => h('article.panel.mi-game' + (g.us === null ? '' : g.us > g.them ? '.win' : g.us < g.them ? '.lose' : '.draw'), {}, h('div.mi-time', {}, h('b', {}, hm(g.kickoff)), h('small', {}, g.home ? 'Heim' : 'Auswärts')), g.home ? own() : crest(g), h('div.grow', {}, h('b.ellip', {}, g.home ? `${g.team} – ${g.opponent}` : `${g.opponent} – ${g.team}`), h('small.muted.ellip', {}, g.place || (g.tip ? `Dein Tipp ${g.tip[0]}:${g.tip[1]}` : ''))), g.us === null ? (live.includes(g) ? h('span.mi-live', {}, 'LÄUFT') : h('span.chip', {}, g.tip ? `Tipp ${g.tip[0]}:${g.tip[1]}` : 'offen')) : h('div.display.mi-res', {}, g.home ? `${g.us}:${g.them}` : `${g.them}:${g.us}`));
    return [
      d.bonus ? h('section.mi-hero.win', {}, h('div.grow', {}, h('div.label', {}, 'SIEG!'), h('div.display.mi-t', {}, `${d.bonus.us}:${d.bonus.them} für ${d.bonus.team}`), h('p', {}, `Gegen ${d.bonus.opponent}. Dafür bekommen alle ${d.coins} Coins.`)), h('button.btn.gold', { onclick: guard(async (e) => { const r = e.currentTarget.getBoundingClientRect(); try { apply(await rpc('matchday_claim')); sfx('win'); sparks(r.left + r.width / 2, r.top, { count: 110 }); toast(`+${d.coins} Coins für den Sieg!`); } catch (x) { toast(errText(x)); } api.reload(); }) }, ico('coin'), ` ${d.coins} abholen`)) : null,
      h('section.mi-hero' + (today ? '.now' : ''), {}, h('div.grow', {}, h('div.label', {}, today ? 'HEUTE SPIELEN DIE GRIZZLYS' : `NÄCHSTER MATCHTAG · ${day(d.day)}`), nx ? [h('div.mi-vs', {}, own(), h('div.display.mi-t', {}, `${nx.team} gegen ${nx.opponent}`), crest(nx)), clock] : h('div.display.mi-t', {}, live.length ? 'Jetzt wird gespielt!' : 'Alle Matches sind gespielt'), h('p', {}, d.got ? 'Die Siegprämie von heute hast du schon.' : `Gewinnt heute ein Grizzlys-Team, bekommen alle ${d.coins} Coins.`)), h('button.btn', { onclick: () => nav('tips') }, 'Resultate tippen')),
      open.length ? [h('div.sd-h', {}, h('div.display', {}, 'Noch zu spielen'), h('span', {}, String(open.length))), h('div.mi-games', {}, open.map(row))] : null,
      done.length ? [h('div.sd-h', {}, h('div.display', {}, 'Resultate'), h('span', {}, `${done.filter((g) => g.us > g.them).length} Siege`)), h('div.mi-games', {}, done.map(row))] : null];
  }, 45000).root;
}

// ================================================================ Wochenend-Turnier
const RN = ['Viertelfinal', 'Halbfinal', 'Final'];
export function tourScreen(nav) {
  void nav; firstTip('tour', '🏆', 'Wochenend-Turnier', ['Melde dich bis Samstag um 12 Uhr an. Acht spielen in einem Turnier, fehlende Plätze füllen Bots.', 'Du wählst fünf Ecken zum Schiessen und fünf zum Halten. Ihr müsst nicht gleichzeitig online sein.', 'Viertelfinal bis Sonntag 10 Uhr, Halbfinal bis 15 Uhr, Final bis 20 Uhr. Wer gewinnt, bekommt den Pokal.']);
  const api = screen('Turnier', 'tour', () => rpc('tour_state'), (d) => {
    const T = d.tour, clock = h('b', {}, ''); api.tick.push(() => { clock.textContent = count(new Date(d.starts) - Date.now()); });
    const join = guard(async () => { try { const r = await rpc('tour_join', { p_on: !d.signed }); sfx(d.signed ? 'tick' : 'win'); toast(d.signed ? 'Du bist abgemeldet.' : 'Du bist dabei! Am Samstag um 12 Uhr geht es los.'); api.reload(r); } catch (e) { toast(errText(e)); } });
    const mine = T && T.matches.find((m) => m.mine && !m.winner && !m.picked);
    const person = (p, s, win, over) => h('div.tn-p' + (win ? '.win' : over ? '.out' : '') + (p.me ? '.me' : ''), {}, p.bot ? h('div.avatar.bot', {}, ico('bear')) : avatar(p.avatar, 30), h('div.grow', {}, h('span.ellip', {}, p.me ? `${p.name} (du)` : p.name || 'Mitglied'), p.title ? h('small.ellip', {}, p.title) : null), over ? h('b', {}, String(s)) : null);
    const match = (m) => h('div.tn-m' + (m.mine ? '.mine' : ''), {}, person(m.a, m.sa, m.winner === 'a', !!m.winner), person(m.b, m.sb, m.winner === 'b', !!m.winner), m.winner ? (m.walkover ? h('small.tn-s', {}, 'Kampflos') : h('button.tn-s.go', { onclick: guard(() => replay(m.id)) }, 'Ansehen')) : m.mine && !m.picked ? h('button.btn.small', { onclick: () => pick(m) }, 'Ecken wählen') : h('small.tn-s', {}, m.mine ? 'Gewählt. Warte auf den Gegner.' : `bis ${wd(m.ends)} ${hm(m.ends)}`));
    const col = (r) => { const M = T.matches.filter((m) => m.round === r), n = [4, 2, 1][r - 1]; return h('div.tn-col', {}, h('div.label', {}, RN[r - 1]), h('div.tn-ms', {}, Array.from({ length: n }, (_, i) => (M[i] ? match(M[i]) : h('div.tn-m.empty', {}, h('div.tn-p', {}, 'noch offen'), h('div.tn-p', {}, 'noch offen')))))); };
    const fin = T && T.done && T.matches.find((m) => m.round === 3), ch = fin && (fin.winner === 'a' ? fin.a : fin.b);
    const signup = h('section.mi-hero.cup', {}, cup(), h('div.grow', {}, h('div.label', {}, `NÄCHSTES TURNIER · ${day(d.sat)}`), h('div.display.mi-t', {}, d.signed ? 'Du bist dabei' : 'Spiel um den Pokal'), h('p', {}, 'Anmelden noch ', clock, `. ${d.people.length === 1 ? 'Ein Mitglied ist' : `${d.people.length} Mitglieder sind`} angemeldet.`), d.people.length ? h('div.tn-who', {}, d.people.slice(0, 14).map((p) => h('span', { title: p.name }, avatar(p.avatar, 34)))) : null), h('button.btn' + (d.signed ? '.ghost' : ''), { onclick: join }, d.signed ? 'Abmelden' : 'Anmelden'));
    return [
      mine ? h('section.mi-hero.now', {}, h('div.grow', {}, h('div.label', {}, RN[mine.round - 1].toUpperCase()), h('div.display.mi-t', {}, `Du gegen ${(mine.a.me ? mine.b : mine.a).name}`), h('p', {}, `Wähle deine Ecken bis ${wd(mine.ends)} um ${hm(mine.ends)}. Sonst kommt dein Gegner weiter.`)), h('button.btn', { onclick: () => pick(mine) }, 'Ecken wählen')) : null,
      T && !T.done ? null : signup,
      ch ? h('section.mi-hero.win', {}, cup(), h('div.grow', {}, h('div.label', {}, `TURNIER VOM ${day(T.sat).toUpperCase()}`), h('div.display.mi-t', {}, ch.me ? 'Du hast gewonnen!' : `${ch.name} holt den Pokal`))) : null,
      T ? [h('div.sd-h', {}, h('div.display', {}, T.done ? 'So lief es' : 'Turnierbaum'), h('span', {}, T.done ? '' : RN[T.round - 1])), h('div.tn-tree', {}, col(1), col(2), col(3))] : null,
      T && !T.done ? signup : null,
      h('div.sd-h', {}, h('div.display', {}, 'Pokale')), d.cups.length ? h('div.panel.tn-cups', {}, d.cups.map((c) => h('div' + (c.me ? '.me' : ''), {}, avatar(c.avatar, 34), h('b.grow.ellip', {}, c.name || 'Mitglied'), c.g ? h('span.g', {}, ico('trophy'), String(c.g)) : null, c.s ? h('span.s', {}, ico('trophy'), String(c.s)) : null))) : h('div.panel.pl-info', {}, 'Noch hat niemand einen Pokal. Hol dir den ersten!')];
  }, 20000);
  /** Fünf Ecken schiessen, fünf Ecken halten */
  function pick(m) {
    const P = [], op = (m.a.me ? m.b : m.a).name || 'Gegner'; let sent = false;
    modal((box, close) => {
      box.classList.add('tn-pick'); const head = h('div.display', {}), sub = h('p.muted', {}), dots = h('div.tn-dots'), goal = h('div.tn-goal'), ok = h('button.btn', { disabled: true, onclick: guard(async () => { if (sent) return; sent = true; try { const r = await rpc('tour_pick', { p_match: m.id, p_picks: P }); sfx('win'); close(); const x = r.tour && r.tour.matches.find((y) => y.id === m.id); api.reload(r); if (x && x.winner) await replay(m.id); else toast('Gespeichert. Du bekommst Bescheid, sobald es weitergeht.'); } catch (e) { sent = false; toast(errText(e)); } }) }, 'Abschicken');
      const back = h('button.btn.ghost', { onclick: () => { P.pop(); draw(); } }, 'Zurück');
      const draw = () => { const n = P.length, keep = n >= 5; goal.classList.toggle('keep', keep); head.textContent = n >= 10 ? 'Alles bereit' : keep ? `Parade ${n - 4} von 5` : `Schuss ${n + 1} von 5`; sub.textContent = n >= 10 ? `Fünf Schüsse und fünf Paraden gegen ${op}.` : keep ? `Wohin springst du, wenn ${op} schiesst?` : 'In welche Ecke schiesst du?'; clear(dots).append(...Array.from({ length: 10 }, (_, i) => h('i' + (i < n ? '.on' : '') + (i >= 5 ? '.k' : '')))); ok.disabled = n < 10; back.disabled = !n; };
      goal.append(...Array.from({ length: 6 }, (_, z) => h('button', { 'aria-label': ['links oben', 'Mitte oben', 'rechts oben', 'links unten', 'Mitte unten', 'rechts unten'][z], onclick: (e) => { if (P.length >= 10) return; const b = e.currentTarget; P.push(z); sfx(P.length > 5 ? 'paste' : 'schuss', 0.6); buzz(12); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); draw(); } }, ico('ball'))));
      box.append(head, sub, goal, dots, h('div.gift-btns', {}, back, ok)); draw();
    });
  }
  return api.root;
}
const cup = () => h('div.mi-cup', {}, ico('trophy'));
/** Eine gespielte Partie in 3D ansehen */
async function replay(id) {
  const r = await rpc('tour_match', { p_match: id }).catch((e) => { toast(errText(e)); return null; }); if (!r) return; let stop = false, stage;
  const host = h('div.sd-host'), a = h('b.sd-n', {}, '0'), b = h('b.sd-n', {}, '0'), msg = h('div.display.sd-msg', {}, ''), big = h('div.pen-big'), da = h('div.sd-dots'), db = h('div.sd-dots'), who = (p) => (p.bot ? h('div.avatar.bot', {}, ico('bear')) : avatar(p.avatar, 38)), nm = r.mine ? 'Du' : r.me.name;
  const ov = h('div.g3.sd', {}, host, h('div.sd-top', {}, h('div.sd-side', {}, who(r.me), h('div', {}, h('span.ellip', {}, nm), da)), h('div.sd-score.display', {}, a, h('span', {}, ':'), b), h('div.sd-side.r', {}, h('div', {}, h('span.ellip', {}, r.op.name), db), who(r.op))), big, h('div.sd-say', {}, msg, h('div.sd-sub', {}, RN[r.round - 1])), h('div.sd-foot', {}, h('button.btn.ghost.small', { onclick: () => { stop = true; } }, 'Überspringen')), h('div.g3-load', {}, h('div.display', {}, 'Halle wird vorbereitet'))); document.body.append(ov); const unduck = duck();
  const m3 = await import('./play3d.js?v=1798286819'); try { stage = canGL() && !lowPower() ? await m3.duelStage(host, r.op.look || {}, r.mine ? null : r.me.look || {}) : m3.duelFlat(host); } catch { clear(host); stage = m3.duelFlat(host); } ov.classList.add('ready'); inGame();
  const dots = (el, me, n) => { const L = r.log.slice(0, n).filter((x) => x.me === me).slice(-5); clear(el).append(...Array.from({ length: 5 }, (_, i) => h('i' + (L[i] ? (L[i].r === 'tor' ? '.ok' : '.no2') : '')))); }; dots(da, true, 0); dots(db, false, 0); let sa = 0, sb = 0;
  for (let i = 0; i < r.log.length && !stop; i++) { const x = r.log[i]; stage.keeper(!x.me); msg.textContent = x.me && r.mine ? 'Du schiesst' : `${x.me ? nm : r.op.name} schiesst`; setTimeout(() => { if (stop) return; big.textContent = { tor: 'TOOOR', halten: 'GEHALTEN' }[x.r]; big.className = 'pen-big ' + ((x.r === 'tor') === x.me ? 'good' : 'bad'); void big.offsetWidth; big.classList.add('on'); }, 540); await Promise.race([stage.show(x), new Promise((ok) => { const t = setInterval(() => { if (stop) { clearInterval(t); ok(); } }, 80); setTimeout(() => clearInterval(t), 4000); })]); if (x.r === 'tor') { if (x.me) sa++; else sb++; } a.textContent = sa; b.textContent = sb; dots(da, true, i + 1); dots(db, false, i + 1); }
  const g = (me) => r.log.filter((x) => x.me === me && x.r === 'tor').length; ov.classList.add('end'); if (r.won && r.mine) { sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 150, power: 14 }); }
  await new Promise((ok) => ov.append(h('div.g3-start', {}, h('div.g3-card.sd-end', {}, h('div.display', { style: { fontSize: '34px' } }, r.mine ? (r.won ? (r.round === 3 ? 'TURNIERSIEG!' : 'WEITER!') : 'AUSGESCHIEDEN') : `${r.won ? r.me.name : r.op.name} gewinnt`), h('div.sd-fin.display', {}, `${g(true)} : ${g(false)}`), h('button.btn', { onclick: ok }, 'Weiter'))))); stage.dispose(); unduck(); ov.remove(); inGame();
}

// ================================================================ Team der Woche (Reiter in der Rangliste)
const PT = { quiz: ['question', 'Quiz', '2 Punkte pro richtige Antwort'], penalty: ['goal', 'Penaltyduell', 'Sieg 6, sonst 2'], duell: ['swords', 'Quiz-Duell', 'Sieg 6, sonst 2'], spiele: ['pad', 'Mini-Spiele', '4 pro Spiel mit Coins'], tipps: ['scoreboard', 'Matchtag-Tipps', '2 bis 16 pro richtigen Tipp'], boss: ['bear', 'Boss-Bär', '5 pro Kampf'], dabei: ['pack', 'Päckli öffnen', '3 pro Tag'] };
export async function teamWeek(body, nav, clocks) {
  const d = await rpc('team_week'), top = Math.max(1, ...d.teams.map((t) => t.pts)), sum = Object.values(d.mine).reduce((a, b) => a + b, 0), t = h('b', {}, ''); clocks.push(() => { t.textContent = count(new Date(d.ends) - Date.now()); });
  const R = { quiz: 'quiz', penalty: 'shootout', duell: 'duel', spiele: 'games', tipps: 'tips', boss: 'boss', dabei: 'packs' };
  return [h('section.mi-hero.team', {}, h('div.grow', {}, h('div.label', {}, 'TEAM GEGEN TEAM'), h('div.display.mi-t', {}, teamName(d.team) || 'Dein Team'), h('p', {}, 'Sammelt zusammen Punkte. Es zählen die besten ', String(d.best), ' jedes Teams, so haben alle die gleiche Chance. Das Siegerteam bekommt ein Päckli und trägt eine Woche lang die Krone.')), h('div.tw-left', {}, h('small', {}, 'Noch'), t)),
    d.last ? h('div.panel.tw-last', {}, ico('crown'), h('span', {}, h('b', {}, teamName(d.last.team)), ` hat letzte Woche gewonnen (${d.last.pts} Punkte).`)) : null,
    h('div.pl-cols', {}, h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Diese Woche')), d.teams.length ? h('div.panel.tw-list', {}, d.teams.map((x, i) => h('div.tw-row' + (x.mine ? '.me' : ''), {}, h('b.tw-pos', {}, String(i + 1)), h('div.grow', {}, h('div.tw-n', {}, h('b.ellip', {}, teamName(x.team)), h('small', {}, `${x.n} ${x.n === 1 ? 'Mitglied' : 'Mitglieder'}`)), h('div.tw-bar', {}, h('i', { style: { width: Math.max(3, x.pts / top * 100) + '%' } }))), h('b.tw-pts', {}, String(x.pts))))) : h('div.panel.pl-info', {}, 'Noch keine Punkte. Mach den Anfang!'),
      d.mates.length ? [h('div.sd-h', { style: { marginTop: '14px' } }, h('div.display', {}, 'Dein Team')), h('div.panel.tw-list', {}, d.mates.map((m, i) => h('div.tw-row' + (m.me ? '.me' : ''), {}, h('b.tw-pos', {}, String(i + 1)), avatar(m.avatar, 30), h('b.grow.ellip', {}, m.name || 'Mitglied'), i < d.best ? null : h('small.muted', {}, 'zählt nicht'), h('b.tw-pts', {}, String(m.pts)))))] : null),
    h('section', {}, h('div.sd-h', {}, h('div.display', {}, 'Deine Punkte'), h('span', {}, String(sum))), h('div.panel.tw-how', {}, Object.entries(PT).map(([k, [ic, n, how]]) => h('button', { onclick: () => nav(R[k]) }, ico(ic), h('div.grow', {}, h('b', {}, n), h('small.muted', {}, how)), h('b' + (d.mine[k] ? '.plus' : '.muted'), {}, String(d.mine[k] || 0)))))))];
}

// ================================================================ Titel
const TI = { album: 'book', cup: 'trophy', penalty: 'goal', tipps: 'scoreboard', quiz: 'brain', duell: 'swords', boss: 'bear', goalie: 'glove', slalom: 'run', torwand: 'target', tausch: 'swap', serie: 'flame' };
const TG = { album: 'album', cup: 'tour', penalty: 'shootout', tipps: 'tips', quiz: 'quiz', duell: 'duel', boss: 'boss', goalie: 'games', slalom: 'games', torwand: 'games', tausch: 'trade', serie: 'home' };
export function titlesScreen(nav) {
  const api = screen('Titel', 'titles', () => rpc('titles_state'), (d) => {
    const mine = d.list.filter((t) => t.me), choose = guard(async (k) => { try { const r = await rpc('title_pick', { p_key: k }); S.state.title = r.shown; sfx('pop'); api.reload(r); } catch (e) { toast(errText(e)); } });
    return [h('section.mi-hero', {}, h('div.grow', {}, h('div.label', {}, 'KANN MAN NICHT KAUFEN'), h('div.display.mi-t', {}, mine.length ? `Du trägst: ${d.shown || 'keinen Titel'}` : 'Werde die Nummer 1'), h('p', {}, 'Jeden Titel trägt nur die beste Person in diesem Bereich. Wirst du überholt, wandert er weiter. Bei Gleichstand bleibt er, wo er ist.')), mine.length ? h('button.btn.ghost.small', { onclick: () => choose(d.pick === 'aus' ? null : 'aus') }, d.pick === 'aus' ? 'Titel zeigen' : 'Titel verstecken') : null),
      h('div.ti-grid', {}, d.list.map((t) => { const need = t.holder && !t.me ? Math.max(1, t.value - t.mine + 1) : Math.max(0, t.least - t.mine); return h('article.panel.ti-card' + (t.me ? '.me' : ''), {}, h('div.ti-h', {}, h('i.ti-ic', {}, ico(TI[t.key] || 'star')), h('div.grow', {}, h('div.display', {}, t.name), h('small.muted', {}, t.what))), t.holder ? h('div.ti-who', {}, avatar(t.holder.avatar, 34), h('b.grow.ellip', {}, t.me ? 'Du' : t.holder.name || 'Mitglied'), h('b.ti-v', {}, nf(t.value))) : h('div.ti-who.free', {}, h('span', {}, `Noch frei. Ab ${nf(t.least)} gehört er dir.`)), h('div.ti-f', {}, t.me ? (d.shown === t.name ? h('span.chip.lime', {}, 'WIRD GEZEIGT') : h('button.btn.small', { onclick: () => choose(t.key) }, 'Unter dem Namen zeigen')) : [h('small', {}, `Du: ${nf(t.mine)}. ${need ? `Dir fehlen ${nf(need)}.` : 'Du bist gleich dran.'}`), h('button.btn.ghost.small', { onclick: () => nav(TG[t.key]) }, 'Hin')])); }))];
  }, 60000); return api.root;
}

// ================================================================ Volle Seiten
let paging = false;
/** Prüft, ob eine Team-Seite voll ist, holt die Belohnung und feiert sie einmal. */
export async function checkPages() {
  if (paging || !S.state) return; const got = new Set(S.state.claimed || []), full = SECTIONS.map((s, i) => ({ ...s, i })).filter((s) => !got.has('seite-' + s.id) && ownedIn(s.i) === secIds(s.i).length); if (!full.length) return; paging = true;
  try { let coins = 0; const names = []; for (const s of full) { try { const r = await rpc('page_claim', { p_idx: s.i }); apply(r); coins += r.won; names.push(s.title); } catch { /* andernorts schon geholt */ } } if (names.length) await celebrate(names, coins); } finally { paging = false; }
}
function celebrate(names, coins) {
  return new Promise((done) => {
    const ov = h('div.pg-ov', { onclick: () => end() }, h('div.pg-rays'), h('div.pg-card', {}, h('div.pg-sheet', {}, Array.from({ length: 12 }, (_, i) => h('i', { style: { '--d': i * 45 + 'ms' } }))), h('div.pg-stamp', {}, h('span', {}, 'KOMPLETT'))), h('div.pg-txt', {}, h('div.label', {}, names.length > 1 ? `${names.length} SEITEN VOLL` : 'SEITE VOLL'), h('div.display', {}, names.length > 2 ? `${names[0]} und ${names.length - 1} weitere` : names.join(' und ')), h('div.g3-reward', {}, ico('coin'), ` +${coins}`))); let over = false;
    const end = () => { if (over) return; over = true; ov.classList.add('out'); setTimeout(() => { ov.remove(); done(); }, 260); }; document.body.append(ov); sfx('sog', 0.4);
    setTimeout(() => { if (over) return; sfx('schlag', 0.7); sfx('win', 0.8); buzz([70, 40, 140]); flash(); sparks(innerWidth / 2, innerHeight * 0.4, { count: 150, power: 15 }); for (let i = 0; i < 4; i++) setTimeout(() => sfx('muenze', 0.6), 250 + i * 110); }, 900); setTimeout(end, 4600);
  });
}

// ================================================================ Saison-Rückblick
export function recapScreen(nav) {
  void nav; const api = screen('Saison-Rückblick', 'recap', () => rpc('season_recap'), (d) => {
    const img = h('img.rc-img', { alt: 'Dein Saison-Rückblick als Bild' }); let blob = null; const share = h('button.btn', { disabled: true, onclick: guard(async () => { if (!blob) return; const file = new File([blob], 'Grizzlys-Saison.png', { type: 'image/png' }); if (navigator.canShare && navigator.canShare({ files: [file] })) { try { await navigator.share({ files: [file], title: 'Meine Grizzlys-Saison' }); } catch { /* abgebrochen */ } } else { const a = h('a', { href: img.src, download: 'Grizzlys-Saison.png' }); document.body.append(a); a.click(); a.remove(); toast('Bild gespeichert.'); } }) }, navigator.canShare ? 'Teilen oder sichern' : 'Bild speichern');
    recapCard(d).then((c) => c.toBlob((b) => { blob = b; img.src = URL.createObjectURL(b); share.disabled = false; }, 'image/png'));
    const row = (ic, n, t) => h('div.panel.rc-i', {}, ico(ic), h('b.display', {}, n), h('small', {}, t));
    return [h('div.rc-cols', {}, h('div.rc-pic', {}, img, share, h('small.muted', {}, 'Auf dem Bild steht nur dein Vorname, kein Foto.')), h('div.rc-grid', {}, row('book', `${d.fields}`, 'Sticker eingeklebt'), row('pack', nf(d.packs), 'Päckli geöffnet'), row('swap', nf(d.trades), 'Tausche'), row('flame', nf(d.streak), 'Tage am Stück'), row('brain', nf(d.quiz), 'Quizfragen richtig'), row('goal', nf(d.goals), 'Tore im Penaltyduell'), row('swords', nf(d.wins), 'Duelle gewonnen'), row('bear', nf(d.boss), 'Schaden beim Boss'), row('trophy', nf(d.cups), 'Pokale'), row('coin', nf(d.coins), 'Coins verdient'), row('star', nf(d.rare), 'Seltene Sticker'), row('gem', nf(d.gold), 'Aufgewertet')), d.tip ? h('div.panel.rc-tip', {}, h('div.label', {}, 'DEIN BESTER TIPP'), h('b', {}, `${d.tip.team} – ${d.tip.opponent}  ${d.tip.us}:${d.tip.them}`), h('span.plus', {}, `+${d.tip.coins} Coins`)) : null)];
  }); return api.root;
}
async function recapCard(d) {
  await Promise.all(['900 80px GrzCond', '800 40px GrzCond'].map((f) => document.fonts.load(f).catch(() => 0))); const W = 1080, H = 1350, c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'), F = (w, s) => `${w} ${s}px GrzCond, system-ui`;
  const g = x.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#2a1006'); g.addColorStop(0.45, '#100d10'); g.addColorStop(1, '#1d0d07'); x.fillStyle = g; x.fillRect(0, 0, W, H); const r = x.createRadialGradient(W * 0.8, 120, 0, W * 0.8, 120, 820); r.addColorStop(0, 'rgba(255,107,0,.55)'); r.addColorStop(1, 'rgba(255,107,0,0)'); x.fillStyle = r; x.fillRect(0, 0, W, H);
  x.save(); x.globalAlpha = 0.07; x.fillStyle = '#ff6b00'; for (let i = -4; i < 10; i++) { x.beginPath(); x.moveTo(i * 190, H); x.lineTo(i * 190 + 520, 0); x.lineTo(i * 190 + 590, 0); x.lineTo(i * 190 + 70, H); x.fill(); } x.restore();
  try { const i = new Image(); i.src = 'icons/grizzlys-badge.png'; await i.decode(); const s = 210; x.drawImage(i, W - s * (i.width / i.height) - 64, 60, s * (i.width / i.height), s); } catch { /* ohne Logo */ }
  const fit = (t, w, s, wt = 900) => { do { x.font = F(wt, s); s -= 4; } while (x.measureText(t).width > w && s > 24); }; x.textBaseline = 'alphabetic'; x.fillStyle = '#ff8a3d'; x.font = F(800, 38); x.fillText('MEINE GRIZZLYS-SAISON 26/27', 64, 112); x.fillStyle = '#fff'; const vor = String(d.name || 'Grizzly').split(' ')[0].toUpperCase(); fit(vor, 700, 150); x.fillText(vor, 60, 248); x.fillStyle = '#ffcc4d'; x.font = F(800, 40); x.fillText([teamName(d.team), d.title].filter(Boolean).join('  ·  '), 64, 306);
  const B = [[nf(d.fields), 'Sticker eingeklebt'], [nf(d.packs), 'Päckli geöffnet'], [nf(d.trades), 'Tausche'], [nf(d.streak), 'Tage am Stück'], [nf(d.quiz), 'Quizfragen richtig'], [nf(d.goals), 'Penalty-Tore'], [nf(d.boss), 'Schaden beim Boss'], [nf(d.coins), 'Coins verdient'], [nf(d.cups), d.cups === 1 ? 'Pokal' : 'Pokale']], bw = 304, bh = 214;
  B.forEach(([n, t], i) => { const px = 64 + (i % 3) * (bw + 20), py = 360 + Math.floor(i / 3) * (bh + 20); x.fillStyle = i === 0 ? '#ff6b00' : 'rgba(255,255,255,.08)'; x.beginPath(); x.roundRect(px, py, bw, bh, 22); x.fill(); x.fillStyle = i === 0 ? '#190a02' : '#fff'; fit(n, bw - 50, 108); x.fillText(n, px + 26, py + 122); x.fillStyle = i === 0 ? '#2b1204' : '#c9ccd4'; x.font = F(800, 33); x.fillText(t, px + 27, py + 176); });
  const y = 1080; x.fillStyle = 'rgba(255,204,77,.14)'; x.beginPath(); x.roundRect(64, y, W - 128, 140, 22); x.fill(); x.fillStyle = '#ffcc4d'; x.font = F(800, 32); x.fillText(d.tip ? 'BESTER TIPP' : 'SELTENE STICKER', 92, y + 50); x.fillStyle = '#fff'; const tt = d.tip ? `${d.tip.team} – ${d.tip.opponent}  ${d.tip.us}:${d.tip.them}  (+${d.tip.coins})` : `${nf(d.rare)} Gold, Holo und Legenden`; fit(tt, W - 190, 56); x.fillText(tt, 92, y + 110); x.fillStyle = '#9da1ab'; x.font = F(800, 30); x.fillText('grizzlys-club.github.io/Grizzlynis-Album', 64, H - 52); return c;
}
