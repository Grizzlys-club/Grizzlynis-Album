import { pushReward } from './rewardq.js?v=1798722752';
// Grizzly-Pass: 50 Stufen, jede Stufe bringt eine Belohnung (kommt automatisch beim Level-Up).
// Wunsch-Sticker: nur normale Album-Sticker und Camp-Sticker (Raphael, Legenden usw. sind gesperrt – auch auf dem Server).
import { h, clear, toast, sfx, buzz, sparks, modal, guard, confirmBox } from './ui.js?v=1798722752';
import { rpc } from './sb.js?v=1798722752';
import { S, apply, meta, count, level, xp, xpNeeded, errText, passLevel, BONUS_STEP } from './store.js?v=1798722752';
import { ico } from './icons.js?v=1798722752';
import { header, stickerThumb, firstTip } from './components.js?v=1798722752';
import { ALBUM_IDS, CAMP_IDS, GOLDV_IDS, SECTIONS, sectionOf } from './data.js?v=1798722752';

export const PLAN_INFO = {
  pack1: ['📦', '1 Päckli'], pack2: ['📦', '2 Päckli'], pack3: ['📦', '3 Päckli'], gold3: ['⭐', '3 Gold-Sticker'], gold1: ['⭐', 'Gold-Sticker'], gold2: ['⭐', '2 Gold-Sticker'],
  sticker: ['🎴', 'Sticker'], sticker2: ['🎴', '2 Sticker'], event1: ['🎴', 'Eventkarte'], event2: ['🎴', 'Eventkarte + Sticker'], ev3: ['🎴', '3 Event-Sticker'], ev4: ['🎴', '4 Event-Sticker'], xp60: ['✨', '+60 XP'], legend: ['🔥', 'Legende'], special: ['👑', 'Spezial-Päckli'],
  holo: ['🌈', 'Holo-Teamfoto'], camp: ['⛰️', 'Camp-Sticker'], wheel: ['🎡', 'Extra-Glücksrad'], wish: ['🎯', 'Wunsch-Sticker'],
  goldwish: ['🌟', 'Gold nach Wahl'], mega: ['💥', 'Mega-Päckli'], booster: ['💎', 'Raphael-Booster'], king: ['👑', 'Grizzly-König: 2 Legenden, 3 Spezial-Päckli, 5 Päckli, Gold nach Wahl'],
  bonus: ['🎁', 'Bonus-Päckli'], bonusspecial: ['👑', 'Bonus-Spezial-Päckli'],
  'frame:bronze': ['🥉', 'Bronze-Rahmen'], 'frame:silber': ['🥈', 'Silber-Rahmen'], 'frame:gold': ['🥇', 'Gold-Rahmen'], 'frame:flamme': ['🔥', 'Flammen-Rahmen'],
};
export const FRAME_NAMES = { bronze: 'Bronze', silber: 'Silber', gold: 'Gold', flamme: 'Flammen', krone: 'Königskrone' };

let TRACK = null;
async function track() {
  if (!TRACK) TRACK = await rpc('pass_track');
  return TRACK;
}

// Fünf Kapitel mit eigener Farbe: vom Jungbär bis zum Grizzly-König
const CHAP = [['Jungbär', '#d98a4a', '#3d1d09'], ['Jäger', '#b9c8da', '#1e2834'], ['Grizzly', '#ffc93d', '#3f2a02'], ['Alpha', '#ff5a1e', '#450c02'], ['König', '#c78bff', '#2a0f4d']];
const chapOf = (l) => Math.min(4, Math.floor((l - 1) / 10));
const PACK = { pack1: 'normal', pack2: 'normal', pack3: 'normal', gold3: 'gold', gold1: 'gold', gold2: 'gold', legend: 'legend', special: 'special', holo: 'holo', camp: 'camp', booster: 'ultra', mega: 'special', king: 'ultra', goldwish: 'gold', bonus: 'normal' };
const ICON = { sticker: 'card', sticker2: 'card', wheel: 'wheel', wish: 'target', event1: 'card', event2: 'card', ev3: 'card', ev4: 'card', xp60: 'sparkle' };
/** Bild einer Belohnung: echtes Päckli, Rahmen oder Symbol */
function prize(p, big) {
  if (PACK[p]) { const n = +(p.match(/^(?:pack|gold)([23])$/) || [])[1] || 1, im = () => h('img', { alt: '', src: `icons/packs/${PACK[p]}.webp`, loading: big ? 'eager' : 'lazy' }); return h('div.bp-img' + (n > 1 ? '.two' : ''), {}, n === 3 ? im() : null, n > 1 ? im() : null, im()); }
  if (p.startsWith('frame:')) return h('div.bp-ring.' + p.slice(6), {}, ico('bear'));
  return h('div.bp-sym', {}, ico(ICON[p] || 'gift'));
}
const xpDialog = () => modal((box, close) => { box.classList.add('bp-how'); box.append(h('h2.display.title', {}, 'So bekommst du XP'), h('div.bp-xp', {}, [['book', 'Sticker einkleben', '+10'], ['star', 'Spezial-Sticker einkleben', '+100'], ['pack', 'Päckli öffnen', '+5'], ['clover', 'Glückssticker ziehen', '+150'], ['pad', 'Mini-Spiele, pro Tag', 'bis +100'], ['swords', 'Quiz-Duell gewinnen', '+50'], ['trophy', 'Challenges und Tage in Folge', 'extra']].map(([i, t, x]) => h('div', {}, ico(i), h('span', {}, t), h('b', {}, x)))), h('button.btn', { onclick: close }, 'Alles klar')); });

export function passScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.bp'); root.append(header('Grizzly-Pass', { right: h('button.btn.ghost.small', { onclick: xpDialog }, 'So geht’s') }), body);
  firstTip('pass', '🎖️', 'So funktioniert der Pass', ['Mit XP steigst du Stufe für Stufe auf.', 'Jede Stufe bringt von selbst eine Belohnung: Päckli, Gold-Sticker, Legenden, Rahmen und mehr.', 'Fünf Kapitel, 50 Stufen. Danach gibt es alle 4000 XP ein Bonus-Päckli.']);
  async function render(from) {
    let t; try { t = await track(); } catch (e) { clear(body).append(h('div.page.muted', {}, errText(e))); return; }
    const lv = level(), claimed = S.state.levelClaimed || 0, king = lv >= 50, need = king ? BONUS_STEP : xpNeeded(lv + 1) - xpNeeded(lv), have = king ? (xp() - 49 * 49 * 40) % BONUS_STEP : xp() - xpNeeded(lv), k = Math.max(0, Math.min(1, have / need)), wishes = S.state.wishes || 0, gold = S.state.goldWishes || 0, c = CHAP[chapOf(lv)];
    root.style.setProperty('--c', c[1]); root.style.setProperty('--d', c[2]);
    const head = h('div.bp-head', {}, h('div.bp-badge', {}, h('b', {}, String(king ? passLevel() : lv)), h('small', {}, 'STUFE')),
      h('div.bp-mid', {}, h('div.bp-name', {}, h('b.display', {}, c[0]), h('span', {}, king ? `Noch ${need - have} XP bis zum Bonus-Päckli` : `Noch ${need - have} XP bis Stufe ${lv + 1}`)), h('div.bp-bar', { role: 'progressbar', 'aria-valuenow': Math.round(k * 100), 'aria-valuemin': 0, 'aria-valuemax': 100 }, h('i', { style: { transform: `scaleX(${k})` } }), h('span', {}, `${have} / ${need} XP`))),
      wishes || gold ? h('div.bp-wish', {}, wishes ? h('button.btn', { onclick: () => wishPicker('wish', () => render()) }, `Wunsch-Sticker wählen${wishes > 1 ? ` (${wishes})` : ''}`) : null, gold ? h('button.btn.gold', { onclick: () => wishPicker('gold', () => render()) }, `Gold wählen${gold > 1 ? ` (${gold})` : ''}`) : null) : null);
    const cells = t.map(({ level: l, plan }) => {
      const ps = plan.split('+'), st = l <= claimed || l <= lv ? 'done' : l === lv + 1 ? 'next' : 'locked', q = CHAP[chapOf(l)];
      return h('div.bp-cell.' + st + (l % 10 === 0 || ps.length > 2 ? '.big' : ''), { 'data-level': l, style: { '--c': q[1], '--d': q[2] } }, 
        h('div.bp-card', {}, l % 10 === 1 ? h('span.bp-chap', {}, q[0]) : null, h('div.bp-prizes', {}, ps.slice(0, 3).map((p) => prize(p))), h('div.bp-txt', {}, ps.map((p) => (PLAN_INFO[p] || ['', p])[1]).join(' + ')), st === 'done' ? h('span.bp-ok', {}, ico('check')) : st === 'locked' ? h('span.bp-lock', {}, ico('lock')) : null),
        h('div.bp-node', {}, h('i'), h('b', {}, String(l))));
    });
    const strip = h('div.bp-track', {}, cells), dots = h('div.bp-jump', {}, CHAP.map((q, i) => h('button' + (i === chapOf(lv) ? '.on' : ''), { style: { '--c': q[1] }, onclick: () => go(i * 10 + 1, true) }, q[0])));
    const go = (l, soft) => { const e = strip.querySelector(`[data-level="${Math.min(50, l)}"]`); if (e) strip.scrollTo({ left: Math.max(0, e.offsetLeft - (strip.clientWidth - e.offsetWidth) / 2), behavior: soft ? 'smooth' : 'auto' }); };
    const nx = t[Math.min(49, lv)], np = nx.plan.split('+'), show = h('div.bp-show', {}, h('div.bp-stage', {}, np.slice(0, 3).map((p) => prize(p, true))), h('div', {}, h('small', {}, king ? 'Alles geschafft' : `Als Nächstes auf Stufe ${lv + 1}`), h('div.display', {}, np.map((p) => (PLAN_INFO[p] || ['', p])[1]).join(' + ')), h('p', {}, 'Die Belohnung kommt von selbst, sobald du die Stufe erreichst.')));
    clear(body).append(head, show, strip, dots); if (from === undefined) requestAnimationFrame(() => go(lv + 1));
    // Kapitel unten mitführen, höchstens einmal pro Bild
    let raf = 0; strip.addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; const mid = strip.scrollLeft + strip.clientWidth / 2, w = cells.find((e) => e.offsetLeft + e.offsetWidth >= mid) || cells[49], n = chapOf(+w.dataset.level); [...dots.children].forEach((b, i) => b.classList.toggle('on', i === n)); }); }, { passive: true });
    strip.addEventListener('wheel', (e) => { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { strip.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
  }
  render(); return root;
}

/** Auswahl für Wunsch-Sticker (nur Album + Camp) oder Gold nach Wahl (nur Gold-Varianten). */
export function wishPicker(kind, done) {
  const gold = kind === 'gold';
  const pool = gold ? GOLDV_IDS.filter((id) => S.meta.has(id)) : [...ALBUM_IDS, ...CAMP_IDS].filter((id) => S.meta.has(id) && meta(id).has_image !== false);
  let onlyMissing = true;
  modal((box, close) => {
    box.classList.add('wish-box');
    const grid = h('div.pick-grid');
    const fill = () => {
      clear(grid);
      const ids = pool.filter((id) => !onlyMissing || count(id) === 0);
      if (!ids.length) { grid.append(h('div.muted', {}, 'Dir fehlt hier nichts mehr – schalte «Nur fehlende» aus.')); return; }
      for (const id of ids) {
        const t = stickerThumb(id, { forceShow: true, lazy: true });
        t.onclick = guard(async () => {
          const m = meta(id);
          const sec = sectionOf(gold ? id - 1000 : id);
          if (!(await confirmBox('Diesen Sticker wählen?', `${m.caption || 'Sticker ' + id}${sec >= 0 ? ' · ' + SECTIONS[sec].title : ''}`, 'Ja, wählen'))) return;
          try {
            const r = await rpc('use_wish', { p_kind: kind, p_id: id });
            apply(r); close(); sfx('win'); buzz([40, 30, 80]);
            sparks(innerWidth / 2, innerHeight / 2, { count: 90 });
            toast(gold ? '🌟 Gold-Sticker gewählt!' : '🎯 Wunsch-Sticker gewählt!');
            done && done(r.card);
          } catch (e) { toast(errText(e)); }
        });
        grid.append(t);
      }
    };
    const tg = h('label.wish-toggle', {}, h('input', { type: 'checkbox', checked: true, onchange: (e) => { onlyMissing = e.target.checked; fill(); } }), ' Nur fehlende');
    box.append(h('div.display', { style: { fontSize: '24px' } }, gold ? '🌟 GOLD NACH WAHL' : '🎯 WUNSCH-STICKER'),
      h('small.muted', {}, gold ? 'Wähle, welcher Spieler oder welches Trainer-Foto in Gold kommt.' : 'Wähle einen Album- oder Camp-Sticker. Raphael, Legenden und andere Spezial-Sticker kann man nicht wählen.'),
      tg, grid, h('button.btn.ghost', { onclick: close, style: { marginTop: '10px' } }, 'Später'));
    fill();
  });
}

/** Nach einem Level-Up: zeigt, was es gab, und öffnet Sticker als Belohnungs-Päckli. */
export function rewardDialog(r, nav, door = false) {
  if (!r || !r.rewards || !r.rewards.length) return;
  sfx('win'); buzz([40, 30, 80]);
  // Sticker sofort sicher ablegen: wer das Fenster wegklickt, findet das Päckli später unter «Päckli».
  const qid = r.cards && r.cards.length
    ? pushReward(r.cards, door === 'shop' ? r.rewards[0].title || 'Päckli' : door ? `Türchen ${r.rewards[0].level}` : `Pass-Stufe ${r.rewards.map((x) => x.level).join(', ')}`, (door === 'shop' ? 'shop:' + Date.now() : door ? 'door:' : 'pass:') + r.rewards.map((x) => x.level).join(','))
    : null;
  modal((box, close) => {
    box.classList.add('reward-box');
    box.append(h('div.display', { style: { fontSize: '28px' } }, door === 'shop' ? `${String(r.rewards[0].title || 'Päckli').toUpperCase()}!` : door ? `🎁 TÜRCHEN ${r.rewards[0].level}!` : r.rewards.length > 1 ? `🎁 ${r.rewards.length} PASS-STUFEN!` : `🎁 PASS-STUFE ${r.rewards[0].level}!`),
      h('div.reward-list', {}, r.rewards.map((x) => h('div.reward-row', {}, h('b', {}, door === 'shop' ? 'Neu' : (door ? 'Türchen ' : 'Stufe ') + x.level), h('span', {}, x.title)))),
      h('div', { style: { display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap' } },
        qid ? h('button.btn', { onclick: () => { close(); nav('packs', { rewardQ: qid }); } }, `Päckli aufreissen (${r.cards.length}) ⚡`) : null,
        door ? null : h('button.btn.ghost', { onclick: () => { close(); nav('pass'); } }, 'Zum Pass'),
        h('button.btn.ghost.reward-close', { onclick: close }, qid ? 'Später öffnen' : 'OK')),
      ...(qid ? [h('div.small.muted', { style: { marginTop: '10px' } }, 'Das Päckli wartet bei «Päckli» auf dich – es geht nicht verloren.')] : []));
  });
}
