// Quiz-Duell, Rangliste (Gesamt + Woche) mit Profilbildern, Profilbild waehlen, Admin-Statistik.
import { ico } from './icons.js?v=1798286819';
import { h, clear, toast, modal, sfx, buzz, sparks, sleep, guard } from './ui.js?v=1798286819';
import { rpc } from './sb.js?v=1798286819';
import { S, apply, isPasted, meta, errText } from './store.js?v=1798286819';
import { header, stickerThumb } from './components.js?v=1798286819';
import { TOTAL, FIELD_TOTAL, BONUS_IDS, SECTIONS, SPREADS, GOLDV } from './data.js?v=1798286819';
import { teamWeek, titleTag } from './mitspielen.js?v=1798286819';
import { stickerUrl, fill } from './images.js?v=1798286819';

// ---------------------------------------------------------------- Profilbild
export function avatar(id, size = 40) {
  const el = h('div.avatar', { style: { width: size + 'px', height: size + 'px' } });
  if (id) { const img = h('img', { alt: '' }); el.append(img); fill(img, () => stickerUrl(id, meta(id))); }
  else el.append(ico('paw'));
  return el;
}

export function pickAvatar(onDone) {
  const ids = [...S.counts.keys()].filter((id) => isPasted(id)).sort((a, b) => (BONUS_IDS.includes(b) - BONUS_IDS.includes(a)) || a - b);
  modal((box, close) => {
    box.classList.add('avpick');
    box.append(h('h2.display.title', {}, 'PROFILBILD WÄHLEN'),
      h('p.muted', {}, ids.length ? 'Wähle einen deiner eingeklebten Sticker. Er erscheint in der Rangliste und beim Duell.' : 'Klebe zuerst Sticker ein, dann kannst du einen als Profilbild wählen.'),
      h('div.av-grid', {}, ids.map((id) => stickerThumb(id, { height: 90, onClick: guard(async () => {
        try { await rpc('set_avatar', { p_id: id }); S.state.avatar = id; sfx('pop'); toast('Profilbild gespeichert!'); close(); onDone && onDone(); }
        catch (e) { toast(errText(e)); }
      }) }))),
      S.state.avatar ? h('button.btn.ghost.small', { style: { marginTop: '10px' }, onclick: async () => { await rpc('set_avatar', { p_id: null }); S.state.avatar = null; close(); onDone && onDone(); } }, 'Profilbild entfernen') : null);
  });
}

// ---------------------------------------------------------------- Rangliste
/** Album eines anderen Mitglieds ansehen (nur wenn es die Person selbst freigegeben hat). */
export async function memberAlbum(id) {
  let a; try { a = await rpc('member_album', { p_user: id }); } catch (e) { toast(errText(e)); return; }
  const have = new Set(a.pasted), groups = SPREADS.filter((s) => s.section >= 0 || String(s.kind || '').startsWith('ev:')), seen = new Set(), secs = new Map();
  for (const sp of groups) { const k = sp.section >= 0 ? SECTIONS[sp.section].title : sp.title; if (!secs.has(k)) secs.set(k, []); for (const s of sp.slots || []) if (!seen.has(s[0])) { seen.add(s[0]); secs.get(k).push(s[0]); } }
  modal((box) => {
    box.classList.add('malbum');
    box.append(h('div.ma-head', {}, avatar(a.avatar, 54), h('div.grow', {}, h('h2.display.title', {}, a.name || 'Mitglied'), h('div.small.muted', {}, `${a.team || ''} · ${a.pasted.length} Sticker eingeklebt`))),
      ...[...secs].map(([t, ids]) => { const got = ids.filter((x) => have.has(x) || have.has(GOLDV + x)); return got.length ? h('details.ma-sec', { ontoggle: (e) => { const g = e.target.querySelector('.ma-grid'); if (e.target.open && !g.firstChild) g.append(...got.map((x) => stickerThumb(have.has(GOLDV + x) ? GOLDV + x : x, { forceShow: true, height: 104, number: false }))); } }, h('summary', {}, h('b', {}, t), h('span', {}, `${got.length}/${ids.length}`)), h('div.ma-grid')) : null; }));
  });
}
function shareSwitch(on, done) {
  const sw = h('button.switch' + (on ? '.on' : ''), { 'aria-label': 'Mein Album zeigen', onclick: guard(async () => { try { await rpc('set_album_share', { p_on: !on }); toast(!on ? 'Andere Mitglieder dürfen dein Album ansehen.' : 'Dein Album ist wieder privat.'); done(); } catch (e) { toast(errText(e)); } }) }, h('i'));
  return h('div.panel.ma-share', {}, h('div.grow', {}, h('b', {}, 'Mein Album zeigen'), h('div.small.muted', {}, 'Freigegebene Mitglieder dürfen sehen, was du eingeklebt hast. Niemand sonst.')), sw);
}
export function leaderScreen(nav, opts = {}) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll');
  let tab = opts.tab || 'all', data = null; const clocks = [], iv = setInterval(() => clocks.forEach((f) => f()), 1000); root.cleanup = () => clearInterval(iv);
  const tabs = h('div.seg', {},
    h('button' + (tab === 'all' ? '.on' : ''), { onclick: (e) => setTab('all', e) }, 'Gesamt'),
    h('button', { onclick: (e) => setTab('week', e) }, 'Diese Woche'),
    h('button' + (tab === 'woche' ? '.on' : ''), { onclick: (e) => setTab('woche', e) }, 'Team der Woche'),
    h('button', { onclick: (e) => setTab('teams', e) }, 'Alben der Teams'));
  let teams = null;
  function setTab(t, e) { tab = t; [...tabs.children].forEach((b) => b.classList.toggle('on', b === e.currentTarget)); render(); }
  function render() {
    if (tab === 'woche') { clear(body).append(tabs, h('div.muted', {}, 'Lade …')); clocks.length = 0; teamWeek(body, nav, clocks).then((L) => { if (tab !== 'woche') return; clear(body).append(tabs, h('div.mi-page', {}, L.flat(2).filter(Boolean))); clocks.forEach((f) => f()); }).catch((e) => clear(body).append(tabs, h('div.error', {}, errText(e)))); return; }
    if (!data) return;
    if (tab === 'teams') return renderTeams();
    const rows = data[tab] || [];
    clear(body).append(tabs,
      tab === 'week' ? h('div.panel.week-info', {},
        h('div', {}, h('b', {}, 'Wochen-Rangliste'), h('small', {}, 'Wer diese Woche am meisten einklebt. Die Top 3 bekommen am Montag je ein ★ Spezial-Päckli!')),
        data.lastWinners && data.lastWinners.length ? h('div.lastw', {}, h('small', {}, 'LETZTE WOCHE'),
          data.lastWinners.map((w) => h('span', {}, ['🥇', '🥈', '🥉'][w.rank - 1], ' ', w.name, ` (${w.pasted})`))) : null) : null,
      rows.length ? h('div.list', {}, rows.map((r, i) => h('div.row.lb' + (r.me ? '.sel' : ''), {},
        h('div.display', { style: { fontSize: '28px', width: '42px', color: i < 3 ? 'var(--gold)' : '#fff' } }, i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)),
        (() => { const a = avatar(r.avatar, 44); if (r.frame) { a.classList.add('av-frame-' + r.frame); a.title = 'Pass-Rahmen'; } if (r.frame === 'krone') a.dataset.crown = '1'; if (r.frame2) a.classList.add('pf2', 'pf2-' + r.frame2.split(':')[1]); return a; })(),
        h('div.grow', {}, h('div.lb-n', {}, h('b.ellip', {}, (r.name || 'Mitglied') + (r.me ? ' (du)' : '')), r.crown ? h('span.lb-cr', { title: 'Team der Woche' }, ico('crown')) : null, r.cups ? h('span.lb-cup', { title: 'Turniersiege' }, ico('trophy'), String(r.cups)) : null), h('div.lb-s', {}, titleTag(r.title), h('span.small.muted.ellip', {}, r.team || ''))),
        r.album ? h('button.btn.ghost.small', { onclick: () => memberAlbum(r.album) }, 'Album') : null,
        r.specials ? h('span.chip', {}, '★ ' + r.specials) : null,
        h('div.display.num', { style: { fontSize: '24px' } }, tab === 'week' ? `+${r.pasted}` : `${r.pasted}/${FIELD_TOTAL}`))))
        : h('div.muted', { style: { padding: '20px' } }, 'Diese Woche hat noch niemand eingeklebt. Sei der Erste!'),
      shareSwitch(!!data.sharing, load),
      h('button.btn.ghost.small', { style: { marginTop: '14px' }, onclick: () => pickAvatar(load) }, '🖼 Mein Profilbild ändern'));
  }
  async function renderTeams() {
    if (!teams) {
      clear(body).append(tabs, h('div.muted', { style: { padding: '20px' } }, 'Lade …'));
      try { teams = await rpc('team_ranking'); } catch (e) { clear(body).append(tabs, h('div.error', {}, errText(e))); return; }
      if (tab !== 'teams') return;
    }
    clear(body).append(tabs,
      h('div.panel.week-info', {}, h('div', {}, h('b', {}, 'Team-Rangliste'),
        h('small', {}, 'Welche Mannschaft ist am weitesten? Gezählt wird, wie voll die Alben der Mitglieder im Schnitt sind. Dein Team wählst du unter «Mein Team».'))),
      teams.length ? h('div.list', {}, teams.map((t, i) => h('div.row.lb' + (t.mine ? '.sel' : ''), {},
        h('div.display', { style: { fontSize: '28px', width: '42px', color: i < 3 ? 'var(--gold)' : '#fff' } }, i < 3 ? ['🥇', '🥈', '🥉'][i] : String(i + 1)),
        h('div.grow', {}, h('div.ellip', { style: { fontWeight: 900 } }, ((SECTIONS[t.team] || {}).title || 'Team') + (t.mine ? ' (dein Team)' : '')),
          h('div.small.muted', {}, `${t.members} ${t.members === 1 ? 'Mitglied' : 'Mitglieder'} · ${t.pasted} Sticker eingeklebt`)),
        h('div.display.num', { style: { fontSize: '24px' } }, `${Math.round(t.pct)}%`))))
        : h('div.muted', { style: { padding: '20px' } }, 'Noch hat niemand ein Team gewählt.'));
  }
  async function load() { try { data = await rpc('leaderboard'); if (Array.isArray(data)) data = { all: data, week: [] }; if (tab !== 'woche') render(); } catch (e) { toast(errText(e)); } }
  root.append(header('Rangliste'), body);
  if (tab === 'woche') render(); load();
  return root;
}

// ---------------------------------------------------------------- Quiz-Duell
export function duelScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll');
  root.append(header('Quiz-Duell', { right: h('button.btn.small', { onclick: () => challenge() }, '⚔️ Herausfordern') }), body);

  async function list() {
    clear(body).append(h('div.muted', {}, 'Lade …'));
    let rows;
    try { rows = await rpc('duel_list'); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); return; }
    const card = (d) => {
      const st = d.status === 'fertig' ? (d.won ? ['GEWONNEN 🏆', 'win'] : d.draw ? ['UNENTSCHIEDEN', ''] : ['VERLOREN', 'lose'])
        : d.status === 'offen' ? (!d.my_done ? ['DU BIST DRAN', 'turn'] : ['WARTET AUF ' + (d.partner || '').toUpperCase(), '']) : [d.status.toUpperCase(), ''];
      return h('div.panel.duel-row.' + (st[1] || 'x'), {},
        h('div.duel-vs', {}, h('b', {}, 'Du'), h('span', {}, 'vs'), h('b', {}, d.partner || 'Mitglied')),
        h('div.duel-score.display', {}, `${d.my_score}${d.their_score != null ? ' : ' + d.their_score : ''}`),
        h('div.duel-st', {}, st[0]),
        d.status === 'offen' && !d.my_done ? h('div', { style: { display: 'flex', gap: '6px' } },
          h('button.btn.small', { onclick: () => play(d.id) }, 'Spielen ▶'),
          !d.mine ? h('button.btn.ghost.small', { onclick: guard(async () => { try { await rpc('duel_decline', { p_id: d.id }); list(); } catch (e) { toast(errText(e)); } }) }, 'Nein') : null) : null);
    };
    clear(body).append(
      h('div.panel.duel-hero', {},
        h('div', { style: { fontSize: '44px' } }, '⚔️'),
        h('div', {}, h('div.display', { style: { fontSize: '30px' } }, 'QUIZ-DUELL'),
          h('div.muted', {}, '5 gleiche Fragen für beide. Wer mehr richtig hat, gewinnt – bei Gleichstand der Schnellere. Gewinner: +1 Päckli (2 pro Tag). Pro Frage 20 Sekunden.'))),
      rows.length ? h('div.duel-list', {}, rows.map(card)) : h('div.muted', { style: { padding: '20px 0' } }, 'Noch keine Duelle. Fordere jemanden heraus!'));
  }

  async function challenge() {
    let partners;
    try { partners = await rpc('trade_partners'); } catch (e) { toast(errText(e)); return; }
    modal((box, close) => {
      box.append(h('h2.display.title', {}, 'WEN HERAUSFORDERN?'),
        partners.length ? h('div.list', { style: { maxHeight: '55vh', overflowY: 'auto' } }, partners.map((p) => h('button.row', {
          onclick: guard(async () => {
            try { const r = await rpc('duel_create', { p_opponent: p.id }); close(); sfx('pop'); play(r.id); }
            catch (e) { toast(errText(e)); }
          }),
        }, h('div.grow', {}, h('b', {}, p.name || 'Mitglied'), h('div.small.muted', {}, p.team || '')), '⚔️')))
          : h('p.muted', {}, 'Noch keine anderen Mitglieder.'));
    });
  }

  async function play(id) {
    let q;
    try { q = await rpc('duel_play', { p_id: id }); } catch (e) { toast(errText(e)); return list(); }
    let idx = q.answers.length, correct = 0, lock = false, timer = null;
    const show = () => {
      if (idx >= q.questions.length) return done();
      const cur = q.questions[idx];
      let left = 20;
      const tbar = h('div.bar.duel-timer', {}, h('i', { style: { width: '100%' } }));
      const answers = h('div.answers', {}, cur.options.map((o, k) => h('button.answer', { onclick: (e) => answer(k, e.currentTarget, answers) }, h('b', {}, 'ABCD'[k]), o)));
      clear(body).append(h('div.quiz', {},
        h('div', {}, h('div.label', {}, `⚔️ Duell · Frage ${idx + 1} von ${q.questions.length}`), tbar, h('div.qtext', {}, cur.text)), answers));
      lock = false;
      clearInterval(timer);
      timer = setInterval(() => { left -= 0.1; tbar.firstChild.style.width = Math.max(0, left / 20 * 100) + '%'; if (left <= 5) tbar.classList.add('hot'); if (left <= 0) { clearInterval(timer); answer(-1, null, answers); } }, 100);
    };
    async function answer(k, btn, listEl) {
      if (lock) return; lock = true; clearInterval(timer);
      try {
        const r = await rpc('duel_answer', { p_id: id, p_index: idx, p_choice: Math.max(0, k) });
        const btns = [...listEl.children];
        btns[r.solution] && btns[r.solution].classList.add('right');
        if (!r.right) { btn && btn.classList.add('wrong'); sfx('tick'); buzz([40, 40, 40]); } else { correct++; sfx('pop'); buzz(20); }
        apply(r.state);
        await sleep(1100);
        idx++; show();
      } catch (e) { toast(errText(e)); list(); }
    }
    async function done() {
      clearInterval(timer);
      clear(body).append(h('div', { style: { display: 'grid', placeItems: 'center', minHeight: '60vh', textAlign: 'center', gap: '10px' } },
        h('div', { style: { fontSize: '70px' } }, '⚔️'),
        h('div.display', { style: { fontSize: '40px' } }, 'FERTIG!'),
        h('div.muted', {}, 'Sobald dein Gegner gespielt hat, siehst du hier, wer gewonnen hat.'),
        h('button.btn', { onclick: list }, 'Zu meinen Duellen')));
      sfx('win');
    }
    root.cleanup = () => clearInterval(timer);
    show();
  }

  list();
  return root;
}

// ---------------------------------------------------------------- Admin-Statistik
export async function statsPanel(box) {
  clear(box).append(h('div.muted', {}, 'Lade Statistik …'));
  let s;
  let f = {};
  try { [s, f] = await Promise.all([rpc('admin_stats'), rpc('admin_fun_stats').catch(() => ({}))]); } catch (e) { clear(box).append(h('div.error', {}, errText(e))); return; }
  const m = s.members || {};
  const tile = (n, l, c) => h('div.st-tile', {}, h('div.display', { style: { color: c || '#fff' } }, String(n ?? 0)), h('small', {}, l));
  const maxP = Math.max(1, ...s.days.map((d) => d.packs));
  clear(box).append(
    h('div.st-grid', {},
      tile(m.approved, 'Mitglieder freigegeben', 'var(--lime)'), tile(m.pending, 'warten auf Freigabe', 'var(--orange-hot)'),
      tile(s.activeToday, 'heute aktiv'), tile(s.active7, 'aktiv (7 Tage)'),
      tile(s.packsToday, 'Päckli heute'), tile(s.packsTotal, 'Päckli total'),
      tile((s.albumAvg ?? 0) + ' %', 'Album im Schnitt'), tile(s.complete, 'Album komplett', 'var(--gold)'),
      tile((s.trades || {}).angenommen || 0, 'Tausche'), tile(s.quizToday, 'Quiz heute'),
      tile(`${(s.skillToday || {}).geschafft || 0}/${(s.skillToday || {}).versuche || 0}`, 'Skill heute geschafft'), tile(s.duels, 'Duelle')),
    h('div.label', { style: { margin: '18px 0 8px' } }, 'AKTIVITÄT – LETZTE 14 TAGE (Päckli geöffnet)'),
    h('div.st-chart', {}, s.days.map((d) => h('div.st-col', { title: `${d.day}: ${d.packs} Päckli, ${d.users} Personen` },
      h('small', {}, d.packs ? String(d.packs) : ''), h('i', { style: { height: Math.round(d.packs / maxP * 100) + '%' } }),
      h('span', {}, new Date(d.day).toLocaleDateString('de-CH', { day: '2-digit', month: '2-digit' }))))),
    h('div.st-two', {},
      h('div', {}, h('div.label', { style: { margin: '18px 0 8px' } }, 'TOP 10 SAMMLER'),
        h('div.list', {}, (s.top || []).map((t, i) => h('div.row', {}, h('b', { style: { width: '24px' } }, String(i + 1)), h('div.grow', {}, t.name || '–'), h('span.chip', {}, `${t.pasted}/${TOTAL}`), t.specials ? h('span.chip', {}, '★ ' + t.specials) : null)))),
      h('div', {}, h('div.label', { style: { margin: '18px 0 8px' } }, 'SELTENE ZÜGE'),
        s.oneOfOne ? h('div.panel', { style: { padding: '10px', marginBottom: '8px' } }, '💎 Raphael Moor (1/2000) gezogen von: ', h('b', {}, s.oneOfOne.owner)) : h('div.muted.small', {}, '💎 Raphael Moor hat noch niemand gezogen.'),
        h('div.list', {}, (s.rare || []).map((r) => h('div.row', {}, h('small.muted', {}, new Date(r.at).toLocaleDateString('de-CH')), h('div.grow', {}, r.name),
          h('span.chip', {}, r.kind === 'oneofone' ? '💎 Raphael' : r.kind.startsWith('weekly') ? '🏆 Woche' : (meta(r.sticker).full_name || meta(r.sticker).caption || '★')))))))),
    h('div.label', { style: { margin: '18px 0 8px' } }, 'GRIZZLY-PASS, GOLD & SPIELE'),
    h('div.st-grid', {},
      tile(f.goldOwned, 'Gold-Sticker im Umlauf', 'var(--gold)'), tile(f.goldOnPage, 'davon auf der Gold-Seite'),
      tile(f.kings, 'Grizzly-Könige (Stufe 50)', 'var(--gold)'), tile(f.wishesOpen, 'Wunsch-Sticker offen'),
      tile(f.luckyToday, 'Glückssticker heute gezogen', 'var(--lime)'),
      tile(Object.values(f.gamesToday || {}).reduce((a, b) => a + b, 0), 'Spiele heute'),
      tile(`${(f.gamesTotal || {}).penalty || 0} / ${(f.gamesTotal || {}).memory || 0} / ${(f.gamesTotal || {}).guess || 0}`, 'Penalty / Memory / Wer ist das? total')),
    h('div.label', { style: { margin: '18px 0 8px' } }, 'PASS-STUFEN DER MITGLIEDER'),
    h('div.list', {}, Object.entries(f.passLevels || {}).sort((a, b) => parseInt(a[0]) - parseInt(b[0]))
      .map(([k, n]) => h('div.row', {}, h('div.grow', {}, 'Stufe ' + k), h('span.chip', {}, n + ' Personen'))));
}

export async function eventsPanel(box) {
  clear(box).append(h('div.muted', {}, 'Lade Events …'));
  let ev;
  try { ev = await rpc('admin_events'); } catch (e) { clear(box).append(h('div.error', {}, errText(e))); return; }
  clear(box).append(h('p.muted', {}, 'Während eines Events gibt es die passenden Event-Sticker in den Päckli. Hier kannst du die Daten ändern.'),
    h('div.list', {}, ev.map((e) => {
      const a = h('input.input', { type: 'date', value: e.starts }), b = h('input.input', { type: 'date', value: e.ends });
      return h('div.row', { style: { gap: '10px', flexWrap: 'wrap' } }, h('b', { style: { minWidth: '140px' } }, e.title), a, h('span', {}, 'bis'), b,
        h('button.btn.small', { onclick: guard(async () => { try { await rpc('admin_set_event', { p_id: e.id, p_starts: a.value, p_ends: b.value }); toast('Gespeichert'); } catch (x) { toast(errText(x)); } }) }, 'Speichern'));
    })));
}
