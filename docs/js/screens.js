import { h, clear, toast, modal, sfx, buzz, sparks, sleep, confirmBox, setSound, soundEnabled, guard } from './ui.js?v=1798286819';
import { qualitySetting as getQuality, setQuality } from './gl.js?v=1798286819';
import { motionOn, motionPossible, setMotion } from './holo.js?v=1798286819';
import { rpc, signOut } from './sb.js?v=1798286819';
import { S, apply, meta, count, isPasted, missing, duplicates, trayIds, pastedCount, fieldCount, FIELD_TOTAL, missingFields, goldMissing, ownedIn, errText, level, levelTitle, xp, xpNeeded, levelProgress } from './store.js?v=1798286819';
import { stickerThumb, showSticker, header, levelRing } from './components.js?v=1798286819';
import { setMusic, musicEnabled, duck } from './music.js?v=1798286819';
import { ico, iconInner } from './icons.js?v=1798286819';
import { pushReward } from './rewardq.js?v=1798286819';
import { walkout } from './packs.js?v=1798286819';
import { titleTag } from './mitspielen.js?v=1798286819';
import { SECTIONS, SPREADS, CHALLENGES, WHEEL, DREAM_POSITIONS, TOTAL, MEGA_WHEEL, SPECIAL_IDS, HOLO_IDS, LEGEND_IDS, ONE_OF_ONE, ALL_EVENT_IDS, BONUS_IDS, secIds, CAMP_IDS, dispNo, isAlbum, TEAMS, GOLDV_IDS, isGoldV } from './data.js?v=1798286819';
import { spreadUrl, fill } from './images.js?v=1798286819';
import { marketPanel } from './extras.js?v=1798286819';

// ================================================================ Meine Sticker
export function stickersScreen(nav) {
  const root = h('div.screen');
  let tab = trayIds().length ? 'tray' : 'missing';
  const body = h('div.page.scroll', { style: { padding: '14px calc(60px + var(--safe-r)) 20px calc(60px + var(--safe-l))' } });
  const seg = h('div.ios-seg');
  function render() {
    const tabs = [['tray', `Neu (${trayIds().length})`], ['doubles', `Tauschen (${duplicates().length})`], ['missing', `Fehlen (${missingFields()})`], ['all', `Alle (${[...S.counts.keys()].length})`]];
    clear(seg).append(...tabs.map(([k, l]) => h('button' + (tab === k ? '.on' : ''), { onclick: () => { tab = k; render(); } }, l)));
    let ids;
    if (tab === 'missing') ids = missing();
    else if (tab === 'doubles') ids = duplicates().map((d) => d.id);
    else if (tab === 'tray') ids = trayIds();
    else ids = [...S.counts.keys()].sort((a, b) => a - b);
    const copy = tab === 'missing' || tab === 'doubles';
    const empty = { tray: 'Nichts zum Einkleben. Öffne ein Päckli!', doubles: 'Noch keine doppelten Sticker.', missing: 'Dir fehlt nichts mehr. Album komplett! 🏆', all: 'Noch keine Sticker. Öffne ein Päckli!' }[tab];
    clear(body).append(seg,
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px', margin: '14px 0 12px' } },
        ids.length ? h('div.muted', {}, `${ids.length} Sticker` + (tab === 'missing' && goldMissing() ? ` + ${goldMissing()} freie Felder auf der Gold-Seite` : '')) : h('div.muted', { style: { fontSize: '17px' } }, tab === 'missing' && goldMissing() ? `Nur noch ${goldMissing()} freie Felder auf der Gold-Seite – dafür brauchst du Gold-Sticker.` : empty),
        h('div.spacer'),
        copy && ids.length ? h('button.btn.ghost.small', { onclick: () => copyList(ids) }, 'Liste kopieren') : null,
        tab === 'tray' && ids.length ? h('button.btn.small', { onclick: () => nav('album', { pasteAll: true }) }, 'Alle einkleben') : null),
      ids.length ? groups(ids) : null);
  }
  // Abteile: jede Mannschaft mit eigenem Bild-Banner und Fortschritt
  function groups(ids) {
    const set = new Set(ids);
    const parts = SECTIONS.map((sec, idx) => ({ title: sec.title, idx, range: sec.range, all: secIds(idx), ids: ids.filter((i) => i >= sec.range[0] && i <= sec.range[1]) }));
    parts.push({ title: 'Trainingscamp', idx: -5, range: null, all: CAMP_IDS, kicker: 'Camp-Doppelseite', ids: ids.filter((i) => CAMP_IDS.includes(i)) });
    parts.push({ title: 'Gold-Trainer', idx: -1, range: null, all: SPECIAL_IDS, kicker: 'Spezial-Sticker', ids: ids.filter((i) => SPECIAL_IDS.includes(i)) });
    parts.push({ title: 'Holo-Teamfotos', idx: -2, range: null, all: HOLO_IDS, kicker: 'Über das echte Teamfoto kleben', ids: ids.filter((i) => HOLO_IDS.includes(i)) });
    parts.push({ title: 'Legenden & Ultra', idx: -3, range: null, all: [...LEGEND_IDS, ONE_OF_ONE], kicker: 'Mega selten', ids: ids.filter((i) => LEGEND_IDS.includes(i) || i === ONE_OF_ONE) });
    parts.push({ title: 'Event-Sticker', idx: -6, range: null, all: ALL_EVENT_IDS, kicker: 'Neun Events im Jahr', ids: ids.filter((i) => ALL_EVENT_IDS.includes(i)) });
    parts.push({ title: 'Gold-Varianten', idx: -8, range: null, all: GOLDV_IDS.filter((i) => S.meta.has(i)), kicker: 'Über den normalen Sticker', ids: ids.filter(isGoldV) });
    return h('div.sgroups', {}, parts.filter((p) => p.ids.length).map((p) => {
      const all = p.all.length;
      const have = p.idx >= 0 ? ownedIn(p.idx) : p.all.filter(isPasted).length;
      const sp = SPREADS.find((x) => x.section === p.idx && x.kind === 'spread');
      const banner = h('div.sgroup-head' + (p.idx < 0 ? '.special' : ''), {},
        sp ? fill(h('img.sg-bg', { alt: '' }), () => spreadUrl(sp.image)) : null,
        h('div.sg-shade'),
        h('div.sg-txt', {},
          h('div.sg-kicker', {}, p.idx < 0 ? p.kicker : p.idx === 0 ? 'Logos & Club' : `Nr. ${dispNo(p.range[0])}–${dispNo(p.range[1])}`),
          h('div.sg-title.display', {}, p.title)),
        h('div.sg-prog', {},
          h('div.sg-num.display', {}, `${have}/${all}`),
          h('div.sg-bar', {}, h('i', { style: { width: Math.round((have / all) * 100) + '%' } }))));
      return h('section.sgroup', {}, banner,
        h('div.grid', {}, p.ids.filter((i) => set.has(i)).map((id) => stickerThumb(id, { count: true, onClick: () => showSticker(id) }))));
    }));
  }
  function copyList(ids) {
    const txt = (tab === 'missing' ? 'Mir fehlen: ' : 'Ich habe doppelt: ') + ids.map((i) => (isAlbum(i) ? dispNo(i) : i)).join(', ');
    navigator.clipboard.writeText(txt).then(() => toast('Liste kopiert'), () => toast(txt, 6000));
  }
  root.append(header('Meine Sticker'), body);
  render();
  return root;
}

// ================================================================ Mein Team
export function myTeamScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll');
  function render() {
    const t = S.state.team || 1;
    const ids = secIds(t);
    const owned = ownedIn(t);
    clear(body).append(
      h('div.list', { style: { flexDirection: 'row', flexWrap: 'wrap', marginBottom: '14px' } },
        SECTIONS.slice(1).map((s, k) => h('button.chip' + (t === k + 1 ? '.gold' : ''), {
          onclick: async () => { try { apply(await rpc('set_team', { p_team: k + 1 })); render(); } catch (e) { toast(errText(e)); } },
        }, s.title))),
      h('div', { style: { display: 'flex', alignItems: 'baseline', gap: '14px', marginBottom: '10px' } },
        h('div.display.num', { style: { fontSize: '44px' } }, `${owned}/${ids.length}`),
        h('div.muted', {}, owned === ids.length ? 'Komplett! Hol dir das Abzeichen unter Challenges.' : `Dir fehlen noch ${ids.length - owned} Sticker.`)),
      h('div.grid', {}, ids.map((id) => stickerThumb(id, { count: true, onClick: () => showSticker(id) }))));
  }
  root.append(header('Mein Team'), body);
  render();
  return root;
}

// ================================================================ Tauschen (online, nur freigegebene Mitglieder)
export function tradeScreen(nav) {
  const root = h('div.screen.with-tabs');
  const leftP = h('div.panel', {});
  const rightP = h('div.panel', {});
  let partners = [], trades = [], sel = null, overview = null, give = null, want = null;

  async function load() {
    try {
      [partners, trades] = await Promise.all([rpc('trade_partners'), rpc('my_trades')]);
    } catch (e) { toast(errText(e)); }
    renderLeft(); renderRight();
  }

  function renderLeft() {
    clear(leftP);
    if (!sel) {
      leftP.append(h('div.list.scroll', { style: { flex: 1 } },
        h('div.label', { style: { color: 'var(--lime)' } }, '⚡ LIVE-TAUSCHBÖRSE · passt sofort'),
        marketPanel(async (to, g, w) => {
          try { trades = await rpc('create_trade', { p_to: to, p_give: g, p_want: w }); toast(`Angebot gesendet: #${g} ⇄ #${w}`); sfx('pop'); renderRight(); }
          catch (e) { toast(errText(e)); }
        }),
        h('div.label', { style: { marginTop: '14px' } }, 'Alle Mitglieder'),
        partners.length ? partners.map((p) => h('button.row', { onclick: () => pick(p) },
          h('div.grow', {}, h('div.ellip', { style: { fontWeight: 800 } }, p.name || 'Mitglied'), h('div.small.muted', {}, p.team || '')), '›'))
          : h('div.muted', {}, 'Noch keine anderen freigegebenen Mitglieder.')));
      return;
    }
    const myDoubles = duplicates().map((d) => d.id);
    const canGive = overview ? myDoubles.filter((id) => overview.missing.includes(id)) : [];
    const canGet = overview ? overview.doubles.filter((id) => count(id) === 0) : [];
    const choose = (ids, cur, set) => ids.length
      ? h('div', { style: { display: 'flex', gap: '8px', overflowX: 'auto', padding: '4px 0 8px' } }, ids.map((id) => {
        const t = stickerThumb(id, { forceShow: true, height: 80, onClick: () => { set(id); renderLeft(); } });
        if (cur === id) t.style.outline = '3px solid var(--orange)';
        return t;
      }))
      : h('div.small.muted', { style: { padding: '6px 0 10px' } }, 'Nichts Passendes.');
    leftP.append(
      h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
        h('button.iconbtn', { onclick: () => { sel = null; renderLeft(); } }, '‹'),
        h('div.display', { style: { fontSize: '22px' } }, sel.name || 'Mitglied')),
      h('div.scroll', { style: { flex: 1, marginTop: '8px' } },
        h('div.label', {}, 'Du gibst (dein Doppelter, fehlt ihm/ihr)'), choose(canGive, give, (v) => { give = v; }),
        h('div.label', {}, 'Du bekommst (sein/ihr Doppelter, fehlt dir)'), choose(canGet, want, (v) => { want = v; })),
      h('button.btn.block', { disabled: !(give && want), onclick: guard(send) }, give && want ? `Angebot senden: ${give} ⇄ ${want}` : 'Wähle zwei Sticker'));
  }

  async function pick(p) {
    sel = p; give = null; want = null; overview = null;
    renderLeft();
    try { overview = await rpc('partner_overview', { p_partner: p.id }); } catch (e) { toast(errText(e)); }
    renderLeft();
  }

  async function send() {
    try {
      trades = await rpc('create_trade', { p_to: sel.id, p_give: give, p_want: want });
      toast('Angebot gesendet!'); sfx('pop');
      give = want = null; renderLeft(); renderRight();
    } catch (e) { toast(errText(e)); }
  }

  async function respond(t, accept) {
    try {
      trades = await rpc('respond_trade', { p_id: t.id, p_accept: accept });
      if (accept && t.incoming) { sfx('win'); toast('Getauscht! Der neue Sticker liegt zum Einkleben bereit.'); }
      apply(await rpc('get_state'));
    } catch (e) { toast(errText(e)); trades = await rpc('my_trades').catch(() => trades); }
    renderRight();
  }

  function renderRight() {
    const st = { offen: 'offen', angenommen: 'getauscht ✓', abgelehnt: 'abgelehnt', zurueckgezogen: 'zurückgezogen', ungueltig: 'nicht mehr möglich' };
    clear(rightP).append(h('div.label', {}, 'Angebote'), h('div.list.scroll', { style: { marginTop: '10px', flex: 1 } },
      trades.length ? trades.map((t) => h('div.row', {},
        stickerThumb(t.incoming ? t.give : t.want, { forceShow: true, height: 56, number: true }),
        h('div', { style: { fontWeight: 900 } }, '⇄'),
        stickerThumb(t.incoming ? t.want : t.give, { forceShow: true, height: 56, number: true }),
        h('div.grow', {},
          h('div.ellip', { style: { fontWeight: 800 } }, (t.incoming ? 'von ' : 'an ') + (t.partner || 'Mitglied')),
          h('div.small.muted', {}, t.incoming ? `Du bekommst ${t.give}, gibst ${t.want}` : `Du gibst ${t.give}, bekommst ${t.want}`),
          h('div.small', {}, st[t.status] || t.status)),
        t.status === 'offen' && t.incoming ? h('div', { style: { display: 'flex', gap: '6px' } },
          h('button.btn.green.small', { onclick: guard(() => respond(t, true)) }, 'Annehmen'),
          h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Nein')) : null,
        t.status === 'offen' && !t.incoming ? h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Zurückziehen') : null))
        : h('div.muted', {}, 'Noch keine Angebote. Wähle links ein Mitglied.')));
  }

  root.append(header('Tauschen', { right: h('button.btn.ghost.small', { onclick: load }, 'Aktualisieren') }),
    h('div.page', {}, h('div.cols', {}, leftP, rightP)));
  load();
  return root;
}

async function profileDialog() {
  let cur = null;
  try { cur = await rpc('my_profile_change'); } catch { /* */ }
  const p = S.profile || {};
  modal((box, close) => {
    const name = h('input.input', { value: cur && cur.status === 'offen' ? cur.new_name || cur.name : p.display_name || '', maxLength: 40, placeholder: 'Vorname Nachname' });
    const teams = TEAMS;
    const team = h('select.input', {}, teams.map((t) => h('option', { value: t, selected: t === (p.team || '') }, t)));
    if (p.team && !teams.includes(p.team)) team.prepend(h('option', { value: p.team, selected: true }, p.team));
    box.append(h('h2.display.title', {}, 'NAME & TEAM ÄNDERN'),
      cur && cur.status === 'offen' ? h('div.panel', { style: { padding: '10px', marginBottom: '10px' } }, '⏳ Deine Änderung wartet auf den Admin: ', h('b', {}, `${cur.name} · ${cur.team || '–'}`)) : null,
      cur && cur.status === 'abgelehnt' ? h('div.small.muted', { style: { marginBottom: '8px' } }, 'Deine letzte Änderung wurde nicht freigegeben.') : null,
      h('label.label', {}, 'NAME'), name,
      h('label.label', { style: { marginTop: '10px' } }, 'TEAM'), team,
      h('p.small.muted', {}, 'Damit niemand freche Namen eingibt, wird jede Änderung zuerst vom Admin freigegeben.'),
      h('button.btn.block', { style: { marginTop: '10px' }, onclick: guard(async () => {
        try { await rpc('request_profile_change', { p_name: name.value, p_team: team.value }); toast('Gesendet! Der Admin schaut es sich an.'); sfx('pop'); close(); }
        catch (e) { toast(errText(e)); }
      }) }, 'Änderung senden'));
  });
}

export function challengeReady(c) {
  if (S.state.claimed.includes(c.id)) return false;
  const n = pastedCount();
  switch (c.id) {
    case 'first-pack': return S.state.opened >= 1;
    case 'paste-10': return n >= 10;
    case 'half': return n >= Math.ceil(TOTAL / 2);
    case 'complete': return n >= TOTAL;
    case 'streak-7': return S.state.streak >= 7;
    case 'dream-team': return S.state.dreamTeam.every((x) => x);
    case 'team-complete': return SECTIONS.some((s, i) => ((i >= 1 && i <= 9) || i === 11 || i === 12) && ownedIn(i) === secIds(i).length);
    default: {
      const i = SECTIONS.findIndex((s) => 'badge-' + s.id === c.id);
      return i >= 0 && ownedIn(i) === secIds(i).length;
    }
}
  }

// ================================================================ Challenges
export function challengesScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll');
  const ready = challengeReady;
  function prog(c) {
    const n = pastedCount();
    const m = { 'first-pack': [Math.min(1, S.state.opened), 1], 'paste-10': [Math.min(10, n), 10], half: [Math.min(Math.ceil(TOTAL / 2), n), Math.ceil(TOTAL / 2)], complete: [Math.min(n, TOTAL), TOTAL], 'streak-7': [Math.min(7, S.state.streak), 7], 'dream-team': [S.state.dreamTeam.filter((x) => x).length, 6] };
    if (m[c.id]) return m[c.id];
    if (c.id === 'team-complete') { const best = Math.max(...[1, 2, 3, 4, 5, 6, 7, 8, 9, 11, 12].filter((i) => SECTIONS[i]).map((i) => ownedIn(i) / secIds(i).length)); return [Math.round(best * 100), 100]; }
    const i = SECTIONS.findIndex((s) => 'badge-' + s.id === c.id);
    return [ownedIn(i), secIds(i).length];
  }
  async function claim(c, el) {
    try {
      const r = await rpc('claim_challenge', { p_id: c.id });
      apply(r);
      const rr = el.getBoundingClientRect();
      sparks(rr.left + rr.width / 2, rr.top + rr.height / 2, { count: 60 });
      sfx('win'); buzz([30, 30, 60]);
      toast(`+${r.reward} XP!`);
      render();
    } catch (e) { toast(errText(e)); }
  }
  function render() {
    const readyCount = CHALLENGES.filter(ready).length;
    const big = (ic, title, sub, reward, accent, done, onclick) => h('button.panel.bigtask' + (done ? '.done' : ''), { onclick, style: { '--accent': accent } },
      h('div.ring54', {}, ic), h('div', {}, h('div.tt', {}, title), h('div.sub', {}, sub)),
      h('div.rw', {}, h('div.display', {}, reward), h('div.label', { style: { fontSize: '8px', color: 'var(--text2)' } }, reward === '+1' ? 'PÄCKLI' : 'BELOHNUNG')));
    const ring = (v, ic, col) => {
      const el = h('div.gring');
      const r = 20, c = 2 * Math.PI * r;
      el.innerHTML = `<svg viewBox="0 0 46 46"><circle cx="23" cy="23" r="${r}" fill="none" stroke="rgba(255,255,255,.08)" stroke-width="4"/><circle cx="23" cy="23" r="${r}" fill="none" stroke="${col}" stroke-width="4" stroke-linecap="round" stroke-dasharray="${c}" stroke-dashoffset="${c * (1 - v)}"/></svg>`;
      el.append(h('span', {}, ic));
      return el;
    };
    clear(body).append(
      h('div.chhead', {}, h('div.display', {}, 'Challenges'),
        readyCount ? h('span.chip.gold', {}, `${readyCount} BEREIT ZUM ABHOLEN`) : null, h('div.spacer'),
        h('div.label', { style: { fontSize: '10px', color: 'var(--text2)' } }, `${S.state.claimed.length} / ${CHALLENGES.length} ERLEDIGT`)),
      h('div.label', { style: { fontSize: '11px' } }, 'HEUTE'),
      h('div.today2', {},
        big('❓', 'Grizzlys-Quiz', S.state.quizDone ? 'Heute erledigt – morgen neue Fragen' : '5 Fragen · ab 4 richtig gibt es ein Päckli', '+1', 'var(--cyan)', S.state.quizDone, () => nav('quiz')),
        big('🎡', 'Glücksrad', S.state.wheelDone ? 'Morgen wieder' : 'Einmal pro Tag gratis drehen', '★', 'var(--gold)', S.state.wheelDone, () => nav('wheel'))),
      h('div.label', { style: { fontSize: '11px' } }, 'ZIELE UND ABZEICHEN'),
      h('div.goals', {}, CHALLENGES.map((c, k) => {
        const [a, b] = prog(c);
        const done = S.state.claimed.includes(c.id);
        const rdy = ready(c);
        const accent = c.badge ? 'var(--gold)' : 'var(--orange)';
        return h('div.panel.small-cut.goal' + (done ? '.claimed' : rdy ? '.ready' : ''), { style: { '--accent': accent, '--p': Math.min(1, a / b), animation: `up .4s ${k * 25}ms backwards` } },
          h('div.gh', {}, ring(Math.min(1, a / b), done ? '✅' : c.badge ? '🏅' : '🚩', done ? '#c7f254' : c.badge ? '#ffcc4d' : '#ff6b00'),
            h('div', {}, h('div.tt', {}, c.title), h('div.sub', {}, c.detail))),
          h('div.ft', {},
            h('span', { style: { font: '800 12px system-ui', color: 'var(--text2)', fontVariantNumeric: 'tabular-nums' } }, c.id === 'team-complete' ? `bestes Team ${a} %` : `${a} / ${b}`),
            done ? h('span.label', { style: { fontSize: '9px', color: 'var(--lime)' } }, 'ABGEHOLT')
              : rdy ? h('button.btn.gold.small.claim-btn', { onclick: guard((e) => claim(c, e.currentTarget)) }, `Abholen · +${c.reward} XP`)
                : h('span.goal-rw', {}, `+${c.reward} XP`)),
          done ? null : h('div.goal-bar', {}, h('i')));
      })));
  }
  body.classList.add('chpage');
  root.append(header(''), body);
  render();
  return root;
}

// ================================================================ Quiz (TV-Quizshow)
export function quizScreen(nav) {
  const root = h('div.screen');
  const body = h('div.page.scroll.quiz-page');
  root.append(header('Grizzlys-Quiz'), body);
  let q = null, idx = 0, lock = false;

  async function load() {
    try { q = await rpc('get_quiz'); } catch (e) { toast(errText(e)); return nav('challenges'); }
    idx = q.answers.length;
    if (q.finished) return end(q.correct, 0);
    show();
  }
  function show() {
    const cur = q.questions[idx];
    lock = false;
    const answers = h('div.answers', {}, cur.options.map((o, k) => h('button.answer', { onclick: (e) => answer(k, e.currentTarget, answers) }, h('b', {}, 'ABCD'[k]), o)));
    clear(body).append(h('div.qz', {},
      h('div.qz-head', {}, h('div.qz-dots', {}, q.questions.map((_, i) => h('i' + (i < idx ? '.done' : i === idx ? '.on' : '')))), h('small', {}, `Frage ${idx + 1} von ${q.questions.length}`)),
      h('h2.qz-q', {}, cur.text), answers, h('small.qz-note', {}, 'Ab 4 richtigen Antworten gibt es 1 Päckli.')));
  }
  async function answer(k, btn, list) {
    if (lock) return;
    lock = true;
    try {
      const r = await rpc('answer_quiz', { p_index: idx, p_choice: k });
      const btns = [...list.children];
      btns[r.solution].classList.add('right');
      if (!r.right) { btn.classList.add('wrong'); sfx('tick'); buzz([40, 40, 40]); } else { sfx('pop'); buzz(20); }
      apply(r.state);
      await sleep(1300);
      idx++;
      if (r.finished) end(r.correct, r.reward); else show();
    } catch (e) { toast(errText(e)); lock = false; }
  }
  function end(correct, reward) {
    const win = correct >= 4;
    clear(body).append(h('div', { style: { display: 'grid', placeItems: 'center', height: '100%', textAlign: 'center', gap: '10px' } },
      h('div', { style: { fontSize: '80px' } }, win ? '🏆' : '💪'),
      h('div.display', { style: { fontSize: '48px', color: win ? 'var(--gold)' : '#fff' } }, `${correct} von 5 richtig`),
      h('div.muted', {}, win ? (reward ? '+1 Päckli gewonnen!' : 'Stark!') : 'Morgen gibt es neue Fragen. Ab 4 richtig gibt es ein Päckli.'),
      h('button.btn', { onclick: () => nav(reward ? 'packs' : 'home') }, reward ? 'Päckli öffnen' : 'Zur Halle')));
    if (win && reward) { sfx('fanfare'); sparks(innerWidth / 2, innerHeight / 2, { count: 120, power: 12 }); }
  }
  load();
  return root;
}

// ================================================================ Gluecksrad
// Normales Rad (9 Felder, eines davon «MEGA-RAD») und das Mega-Glücksrad mit Legenden-Päckli, Gold, Holo
// und etwa 5 % Chance auf Raphael Moor. Alles wird auf dem Server ausgelost, das Rad zeigt nur das Ergebnis.
function wheelSvg(list, look) {
  const n = list.length, seg = 360 / n;
  let svg = `<svg viewBox="-112 -112 224 224"><defs>
    <linearGradient id="wo" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8a1e"/><stop offset="1" stop-color="#e85d00"/></linearGradient>
    <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2b8"/><stop offset=".5" stop-color="#ffcc4d"/><stop offset="1" stop-color="#c98a12"/></linearGradient>
    <linearGradient id="wm" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#ff5cd6"/><stop offset=".5" stop-color="#7a5cff"/><stop offset="1" stop-color="#29d3ff"/></linearGradient>
    <linearGradient id="wh" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7df9ff"/><stop offset=".5" stop-color="#c79bff"/><stop offset="1" stop-color="#ff9ad5"/></linearGradient>
    <linearGradient id="wr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#ffcc4d"/><stop offset="1" stop-color="#fff"/></linearGradient>
    <radialGradient id="wc"><stop offset="0" stop-color="#fff6dc"/><stop offset="1" stop-color="#f0d9a0"/></radialGradient></defs>`;
  list.forEach((w, i) => {
    const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
    const [fill, ink] = look(w, i);
    svg += `<path d="M0 0 L${100 * Math.cos(a0)} ${100 * Math.sin(a0)} A100 100 0 0 1 ${100 * Math.cos(a1)} ${100 * Math.sin(a1)} Z" fill="${fill}" stroke="rgba(255,255,255,.2)" stroke-width=".6"/>`;
    const mid = i * seg + seg / 2;
    svg += `<g transform="rotate(${mid}) translate(0 -64)" color="${ink}">
      <g transform="translate(-8.5 -24) scale(.71)" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${iconInner(w.icon)}</g>
      <text text-anchor="middle" y="9" font-size="${(w.short || w.label).length > 8 ? 7 : 8.5}" font-weight="900" font-style="italic" fill="${ink}" font-family="GrzCond, Arial Narrow, system-ui">${(w.short || w.label).toUpperCase()}</text></g>`;
  });
  svg += `<circle r="104" fill="none" stroke="url(#wr)" stroke-width="8"/>`;
  for (let i = 0; i < 18; i++) { const a = (i * 20) * Math.PI / 180; svg += `<circle class="wl" style="--d:${i % 2}" cx="${104 * Math.cos(a)}" cy="${104 * Math.sin(a)}" r="2.6" fill="#fff"/>`; }
  svg += `<circle r="22" fill="url(#wc)" stroke="#ffcc4d" stroke-width="2"/><g transform="translate(-9 -9) scale(.75)" fill="none" stroke="#ff8a1f" stroke-width="2.2">${iconInner('star')}</g></svg>`;
  const wrap = h('div.wheel-wrap');
  wrap.innerHTML = svg;
  wrap.prepend(h('div.pin'));
  return wrap;
}

async function spinTo(wrap, rotRef, index, n, extraTurns = 6, ms = 5300) {
  const seg = 360 / n;
  const target = 360 * extraTurns + (360 - (index * seg + seg / 2)) + (Math.random() - 0.5) * seg * 0.6;
  rotRef.v = rotRef.v - (rotRef.v % 360) + target;
  const svg = wrap.querySelector('svg');
  svg.style.transitionDuration = ms / 1000 + 's';
  svg.style.transform = `rotate(${rotRef.v}deg)`;
  let ticks = 0;
  const tk = setInterval(() => { if (ticks++ < Math.round(ms / 240)) sfx('tick', 0.35); else clearInterval(tk); }, 160);
  await sleep(ms);
  clearInterval(tk);
}

export function wheelScreen(nav) {
  const root = h('div.screen');
  const normalLook = (w, i) => i === 8 ? ['url(#wm)', '#fff'] : i === 7 ? ['url(#wg)', '#1a1000'] : i === 3 ? ['#3f6fd6', '#fff'] : [i % 2 ? '#3b2a21' : 'url(#wo)', '#fff'];
  const megaLook = (w) => w.r === 3 ? ['url(#wm)', '#fff'] : w.r === 1 ? ['url(#wg)', '#1a1000'] : w.r === 2 ? ['url(#wh)', '#1a1030'] : ['#5a1a00', '#ffcc4d'];
  const stage = h('div.wheel2');
  const info = h('div.txt');
  let rot = { v: 0 }, megaSpins = 0, mode = 'normal', wheel = null;

  function show(m) {
    mode = m;
    wheel = m === 'mega' ? wheelSvg(MEGA_WHEEL, megaLook) : wheelSvg(WHEEL, normalLook);
    rot = { v: 0 };
    stage.classList.toggle('mega', m === 'mega');
    clear(stage).append(wheel, info);
    renderInfo();
  }
  function renderInfo(msg, extra) {
    const mega = mode === 'mega';
    clear(info).append(
      h('div.label', { style: { fontSize: '12px' } }, mega ? 'NUR FÜR GLÜCKSPILZE' : 'TÄGLICHER BONUS'),
      h('div.display', {}, mega ? 'Mega-Glücksrad' : 'Glücksrad'),
      h('p', {}, msg || (mega ? 'Legenden-Päckli, Gold-Sticker, Holo-Teamfoto – und mit etwa 5 % Chance Raphael Moor!'
        : S.state.wheelDone ? 'Heute schon gedreht. Morgen gibt es einen neuen Dreh!' : 'Einmal pro Tag drehen: Päckli, Punkte, Glanz, Spezial – oder das MEGA-RAD!')),
      extra || null,
      mega ? (megaSpins > 0 ? h('button.btn.mega-btn', { style: { padding: '14px 34px', fontSize: '17px' }, onclick: spinMega }, `MEGA drehen ↻${megaSpins > 1 ? ' (' + megaSpins + ')' : ''}`)
        : h('button.btn.ghost', { onclick: () => show('normal') }, 'Zurück zum Glücksrad'))
        : S.state.wheelDone ? h('button.btn.ghost', { onclick: () => nav('home') }, 'Zur Halle')
          : h('button.btn', { style: { padding: '14px 34px', fontSize: '17px' }, onclick: spin }, 'Jetzt drehen ↻'),
      !mega && megaSpins > 0 ? h('button.btn.mega-btn', { onclick: () => show('mega') }, `Mega-Glücksrad (${megaSpins})`) : null);
  }
  function lock() { info.querySelectorAll('button').forEach((b) => { b.disabled = true; }); }

  async function spin() {
    lock();
    let r;
    try { r = await rpc('spin_wheel'); } catch (e) { toast(errText(e)); renderInfo(); return; }
    await spinTo(wheel, rot, r.index, WHEEL.length);
    apply(r);
    const wr = wheel.getBoundingClientRect();
    if (r.mega) {
      megaSpins++;
      sfx('legend'); buzz([60, 40, 60, 40, 160]);
      sparks(wr.left + wr.width / 2, wr.top + wr.height / 2, { count: 160, power: 14, colors: ['#ff5cd6', '#7a5cff', '#29d3ff', '#fff'] });
      flashMega();
      await sleep(1200);
      show('mega');
      renderInfo('MEGA-RAD erwischt! Jetzt das Mega-Glücksrad drehen.');
      return;
    }
    sfx(r.index === 7 ? 'legend' : 'win'); buzz([40, 30, 80]);
    sparks(wr.left + wr.width / 2, wr.top + wr.height / 2, { count: r.index === 7 ? 140 : 80 });
    renderInfo(`Gewonnen: ${WHEEL[r.index].label}!` + (r.sticker ? ' Liegt bereit zum Einkleben.' : ''));
    if (r.sticker) setTimeout(() => showSticker(r.sticker), 600);
  }

  async function spinMega() {
    lock();
    let r;
    try { r = await rpc('spin_mega'); } catch (e) { toast(errText(e)); await loadMega(); renderInfo(); return; }
    megaSpins = Math.max(0, megaSpins - 1);
    const fields = MEGA_WHEEL.map((w, i) => [w, i]).filter(([w]) => w.r === r.index);
    const [w, idx] = fields[Math.floor(Math.random() * fields.length)];
    const unduck = duck();
    await spinTo(wheel, rot, idx, MEGA_WHEEL.length, r.index === 3 ? 9 : 7, r.index === 3 ? 7600 : 6200);
    unduck();
    apply(r);
    const wr = wheel.getBoundingClientRect();
    sparks(wr.left + wr.width / 2, wr.top + wr.height / 2, { count: 160, power: 14 });
    buzz([60, 40, 140]);
    if (r.index === 3 && r.sticker) {
      flashMega();
      await walkout(r.sticker, meta(r.sticker));
      renderInfo('RAPHAEL MOOR! Der seltenste Sticker überhaupt – liegt bereit zum Einkleben.');
      return;
    }
    sfx(r.index === 0 ? 'legend' : 'win');
    if (r.index === 0 && r.cards && r.cards.length) {
      const qid = pushReward(r.cards, 'Mega-Glücksrad', 'mega:' + Date.now());
      renderInfo(`Gewonnen: ${w.label}! ${r.cards.length} Sticker inklusive Legende.`,
        h('button.btn.gold', { onclick: () => nav('packs', { rewardQ: qid }) }, 'Legenden-Päckli aufreissen ⚡'));
      return;
    }
    renderInfo(`Gewonnen: ${w.label}!` + (r.sticker ? ' Liegt bereit zum Einkleben.' : ''));
    if (r.sticker) setTimeout(() => showSticker(r.sticker), 500);
  }
  function flashMega() {
    const f = h('div.mega-flash', {}, h('div.display', {}, 'MEGA!'));
    document.body.append(f);
    setTimeout(() => f.remove(), 1600);
  }
  async function loadMega() { try { megaSpins = (await rpc('mega_wheel_state')).spins || 0; } catch { megaSpins = 0; } }

  root.append(header('Glücksrad'), stage);
  show('normal');
  loadMega().then(() => { if (mode === 'normal' && root.isConnected !== false) renderInfo(); });
  return root;
}

// ================================================================ Rangliste
export function leaderScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll');
  root.append(header('Rangliste'), body);
  rpc('leaderboard').then((rows) => {
    clear(body).append(h('div.list', {}, rows.map((r, i) => h('div.row' + (r.me ? '.sel' : ''), {},
      h('div.display', { style: { fontSize: '28px', width: '46px', color: i < 3 ? 'var(--gold)' : '#fff' } }, String(i + 1)),
      h('div.grow', {}, h('div.ellip', { style: { fontWeight: 900 } }, (r.name || 'Mitglied') + (r.me ? ' (du)' : '')), h('div.small.muted', {}, r.team || '')),
      r.specials ? h('span.chip', {}, '★ ' + r.specials) : null,
      h('div.display.num', { style: { fontSize: '26px' } }, `${r.pasted}/${FIELD_TOTAL}`)))));
  }).catch((e) => toast(errText(e)));
  return root;
}

// ================================================================ Traumteam
export function dreamScreen(nav) {
  const root = h('div.screen.with-tabs');
  const court = h('div.field-court');
  const POS = [[9, 50], [30, 24], [30, 76], [60, 18], [80, 50], [60, 82]];
  function render() {
    clear(court);
    DREAM_POSITIONS.forEach((label, k) => {
      const id = S.state.dreamTeam[k];
      const slot = h('div.pos', { style: { left: POS[k][0] + '%', top: POS[k][1] + '%' }, onclick: () => choose(k) },
        id ? stickerThumb(id, { number: false }) : h('div.stk.empty', {}, h('b', {}, '+')),
        h('div.lbl', {}, id ? meta(id).caption : label));
      court.append(slot);
    });
  }
  function choose(k) {
    const players = [...S.counts.keys()].filter((id) => isPasted(id) && ['player', 'gold'].includes(meta(id).kind)).sort((a, b) => a - b);
    modal((box, close) => {
      box.style.width = 'min(760px, 100%)';
      box.append(h('h2.display.title', {}, DREAM_POSITIONS[k]),
        players.length ? h('div.grid', { style: { marginTop: '12px' } }, players.map((id) => h('div', {},
          stickerThumb(id, { onClick: async () => { close(); try { apply(await rpc('set_dream_team', { p_pos: k, p_sticker: id })); sfx('paste'); render(); } catch (e) { toast(errText(e)); } } }),
          h('div.small', { style: { textAlign: 'center', marginTop: '4px' } }, meta(id).caption))))
          : h('p.muted', {}, 'Klebe zuerst Spieler ins Album ein.'),
        S.state.dreamTeam[k] ? h('button.btn.ghost', { style: { marginTop: '14px' }, onclick: async () => { close(); apply(await rpc('set_dream_team', { p_pos: k, p_sticker: 0 })); render(); } }, 'Position leeren') : h('span'));
    });
  }
  root.append(header('Traumteam'), h('div.page', {}, court));
  render();
  return root;
}

// ================================================================ Urkunde
export function certScreen(nav) {
  const root = h('div.screen.with-tabs');
  const pct = Math.round((fieldCount() / FIELD_TOTAL) * 100);
  const name = (S.profile && S.profile.display_name) || 'Sammler/in';
  root.append(header('Urkunde', { back: () => nav('more'), right: h('button.btn.ghost.small', { onclick: () => print() }, 'Drucken') }),
    h('div.page.scroll', { style: { display: 'grid', placeItems: 'center' } },
      h('div.cert', {},
        h('div', { style: { letterSpacing: '.3em', fontWeight: 900, fontSize: '12px' } }, 'UNIHOCKEY AM GREIFENSEE'),
        h('div.display', { style: { fontSize: '54px', color: '#b83d00', margin: '8px 0' } }, 'Sammler-Urkunde'),
        h('div', {}, 'Das Grizzlys-Stickeralbum 2026/27 von'),
        h('div.display', { style: { fontSize: '40px', margin: '10px 0' } }, name),
        h('div', { style: { fontSize: '18px' } }, `${fieldCount()} von ${FIELD_TOTAL} Stickern eingeklebt (${pct}%)`),
        h('div', { style: { marginTop: '6px' } }, `Level ${level()} · ${levelTitle()} · ${BONUS_IDS.filter(isPasted).length} Spezial-Sticker`),
        h('div', { style: { marginTop: '22px', fontSize: '12px' } }, new Date().toLocaleDateString('de-CH', { day: 'numeric', month: 'long', year: 'numeric' }), ' · Hopp Grizzlys!'))));
  return root;
}

// ================================================================ Code einloesen
export function redeemDialog() {
  modal((box, close) => {
    const inp = h('input.input', { placeholder: 'CODE', autocapitalize: 'characters', maxlength: 30, style: { textTransform: 'uppercase', letterSpacing: '.2em', textAlign: 'center', fontWeight: 900 } });
    const err = h('div.error');
    const go = guard(async () => {
      err.textContent = '';
      try {
        const r = await rpc('redeem_code', { p_code: inp.value });
        apply(r); close(); sfx('win'); sparks(innerWidth / 2, innerHeight / 2, { count: 80 });
        toast(`Code eingelöst: +${r.reward} Päckli!`);
      } catch (e) { err.textContent = errText(e); buzz([30, 30, 30]); }
    });
    inp.addEventListener('keydown', (e) => e.key === 'Enter' && go());
    box.append(h('h2.display.title', {}, 'Code einlösen'), h('p.muted', {}, 'Codes gibt es vom Verein: an Matches, im Training oder im Trainingscamp.'),
      inp, err, h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '12px' } },
        h('button.btn.ghost', { onclick: close }, 'Abbrechen'), h('button.btn', { onclick: go }, 'Einlösen')));
    setTimeout(() => inp.focus(), 50);
  });
}

// ================================================================ Mehr / Profil
export function moreScreen(nav) {
  const root = h('div.screen.with-tabs');
  const p = S.profile || {};
  const item = (ico, title, sub, onclick) => h('button.tile.panel', { onclick, style: { minHeight: '74px' } },
    h('div.ico', {}, ico), h('div', {}, h('div', { style: { fontWeight: 900 } }, title), h('div.small.muted', {}, sub)), h('div.spacer'), '›');
  const group = (t, ...c) => h('section.more-sec', {}, h('h3.display', {}, t), h('div.more-grid', {}, c));
  const lvl = h('div', { style: { display: 'flex', alignItems: 'center', gap: '12px' } }, levelRing(level(), levelProgress()),
    h('div', {}, h('div', { style: { fontWeight: 900 } }, levelTitle()), h('div.small.muted', {}, `${xp()} Punkte` + (level() < 50 ? ` · noch ${xpNeeded(level() + 1) - xp()} bis Level ${level() + 1}` : ''))));
  const soundBtn = h('button.btn.ghost.small', { onclick: () => { setSound(!soundEnabled()); soundBtn.textContent = soundEnabled() ? 'Effekte: an' : 'Effekte: aus'; } }, soundEnabled() ? 'Effekte: an' : 'Effekte: aus');
  const musicBtn = h('button.btn.ghost.small', { onclick: () => { setMusic(!musicEnabled()); musicBtn.textContent = musicEnabled() ? 'Musik: an' : 'Musik: aus'; } }, musicEnabled() ? 'Musik: an' : 'Musik: aus');
  const Q = [['auto', 'Automatisch'], ['hoch', 'Hoch'], ['sparen', 'Energie sparen']], qBtn = h('button.btn.ghost.small', { onclick: () => { const i = (Q.findIndex((x) => x[0] === getQuality()) + 1) % 3; setQuality(Q[i][0]); qBtn.textContent = 'Grafik: ' + Q[i][1]; } }, 'Grafik: ' + (Q.find((x) => x[0] === getQuality()) || Q[0])[1]);
  const mBtn = h('button.btn.ghost.small', { onclick: async () => { await setMotion(!motionOn()); mBtn.textContent = motionOn() ? 'Neigen: an' : 'Neigen: aus'; } }, motionOn() ? 'Neigen: an' : 'Neigen: aus');
  root.append(header('Mehr'), h('div.page.scroll', {},
    h('div.panel', { style: { padding: '16px', display: 'flex', alignItems: 'center', gap: '16px', marginBottom: '12px', flexWrap: 'wrap' } },
      h('div', { style: { flex: 1, minWidth: '200px' } }, h('div.display', { style: { fontSize: '28px' } }, p.display_name || 'Mitglied'), h('div.lb-s', {}, titleTag(S.state.title), S.state.crown ? h('span.lb-cr', { title: 'Team der Woche' }, ico('crown')) : null, S.state.cups ? h('span.lb-cup', {}, ico('trophy'), String(S.state.cups)) : null), h('div.small.muted', {}, p.email || '')),
      lvl, musicBtn, soundBtn,
      qBtn, motionPossible() ? mBtn : null,
      h('button.btn.ghost.small', { onclick: async () => { if (await confirmBox('Abmelden?', 'Du kannst dich jederzeit wieder mit deiner E-Mail anmelden.', 'Abmelden')) { await signOut(); location.reload(); } } }, 'Abmelden')),
    group('Meine Sammlung', item('▦', 'Alle Sticker', 'Übersicht, Doppelte und was fehlt', () => nav('stickers')), item('🎴', 'Event-Sticker', '9 Events mit je 13 Stickern', () => nav('eventcards')), item('🗄️', 'Vitrinen', 'Deine 6 besten Sticker hinter Glas', () => nav('showcase')), item('🛡️', 'Mein Team', 'Was dir bei deinem Team fehlt', () => nav('myteam')), item('⭐', 'Traumteam', '6 Spieler aufs Feld stellen', () => nav('dream')), item('🧬', 'Sticker-Fusion', '5 Doppelte ergeben 1 neuen', () => nav('fusion'))),
    group('Erfolge', item('🎖️', 'Grizzly-Pass', (S.state.wishes || 0) + (S.state.goldWishes || 0) > 0 ? 'Ein Wunsch-Sticker wartet auf dich!' : 'Jede Stufe bringt eine Belohnung', () => nav('pass')), item('🏆', 'Challenges', 'Aufgaben mit Belohnung', () => nav('challenges')), item('🏅', 'Abzeichen', 'Deine Erfolge', () => nav('badges')), item('≡', 'Rangliste', 'Wer hat am meisten eingeklebt?', () => nav('leader')), item('👑', 'Titel', S.state.title ? `Du trägst «${S.state.title}»` : 'Nur für die Besten, nicht käuflich', () => nav('titles')), item('👥', 'Team der Woche', 'Team gegen Team', () => nav('leader', { tab: 'woche' })), item('🖼', 'Saison-Rückblick', 'Deine Zahlen als Bild zum Teilen', () => nav('recap')), item('📜', 'Urkunde', 'Deine Sammler-Urkunde', () => nav('cert'))),
    group('Spielen', item('🎮', 'Mini-Spiele', 'Punkte und Coins verdienen', () => nav('games')), item('🥅', 'Penaltyduell', 'Live gegen andere Mitglieder', () => nav('shootout')), item('🏆', 'Wochenend-Turnier', (S.state.tour || {}).pick ? 'Deine Partie wartet!' : 'Acht spielen um den Pokal', () => nav('tour')), item('📅', 'Matchtag', 'Countdown und Siegprämie', () => nav('matchday')), item('👹', 'Boss-Bär', 'Der ganze Verein gegen einen Boss', () => nav('boss')), item('📊', 'Matchtag-Tipps', S.state.tipsOpen ? `${S.state.tipsOpen} offen zum Tippen` : 'Resultate tippen, Coins gewinnen', () => nav('tips')), item('❓', 'Quiz', '+1 Päckli am Tag', () => nav('quiz')), item('⚔️', 'Quiz-Duell', 'Fordere jemanden heraus', () => nav('duel')), item('🎡', 'Glücksrad', '1× am Tag gratis', () => nav('wheel')), item('🏑', 'Skill-Challenge', 'Mit Kamera, +1 Päckli am Tag', () => nav('skill'))),
    group('Tauschen und kaufen', item('⇄', 'Tauschen', 'Sticker gegen Sticker', () => nav('trade')), item('🪙', 'Marktplatz', 'Doppelte verkaufen, mitbieten', () => nav('market')), item('💰', 'Coins verdienen', 'Tagesaufgaben und alle Wege zu Coins', () => nav('earn')), item('🛍️', 'Shop', 'Designs, Effekte und Klänge', () => nav('shop')), item('🎟️', 'Code einlösen', 'Extra-Päckli vom Verein', redeemDialog)),
    group('Konto', item('✏️', 'Name und Team ändern', 'Der Admin gibt die Änderung frei', profileDialog), item('🔔', 'Mitteilungen', 'Was dir gemeldet wird', () => import('./notify.js?v=1798286819').then((m) => m.settings())),
      item('🔒', 'Überall abmelden', 'Alle Geräte abmelden', async () => { if (await confirmBox('Überall abmelden?', 'Du wirst auf allen Geräten abgemeldet.', 'Abmelden')) { await signOut(true); location.reload(); } }),
      p.is_admin ? item('🧑‍✈️', 'Admin', 'Zugänge, Shop, Coins, Bilder', () => nav('admin')) : null)));
  return root;
}
