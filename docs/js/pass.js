import { pushReward } from './rewardq.js?v=1798038261';
// Grizzly-Pass: 50 Stufen, jede Stufe bringt eine Belohnung (kommt automatisch beim Level-Up).
// Wunsch-Sticker: nur normale Album-Sticker und Camp-Sticker (Raphael, Legenden usw. sind gesperrt – auch auf dem Server).
import { h, clear, toast, sfx, buzz, sparks, modal, guard, confirmBox } from './ui.js?v=1798038261';
import { rpc } from './sb.js?v=1798038261';
import { S, apply, meta, count, level, xp, xpNeeded, errText, passLevel, BONUS_STEP } from './store.js?v=1798038261';
import { header, stickerThumb, firstTip } from './components.js?v=1798038261';
import { ALBUM_IDS, CAMP_IDS, GOLDV_IDS, SECTIONS, sectionOf } from './data.js?v=1798038261';

export const PLAN_INFO = {
  pack1: ['📦', '1 Päckli'], pack2: ['📦', '2 Päckli'], gold1: ['⭐', 'Gold-Sticker'], gold2: ['⭐', '2 Gold-Sticker'],
  sticker: ['🎴', 'Sticker'], sticker2: ['🎴', '2 Sticker'], event1: ['🎴', 'Eventkarte'], event2: ['🎴', 'Eventkarte + Sticker'], ev3: ['🎴', '3 Event-Sticker'], xp60: ['✨', '+60 XP'], legend: ['🔥', 'Legende'], special: ['👑', 'Spezial-Päckli'],
  holo: ['🌈', 'Holo-Teamfoto'], camp: ['⛰️', 'Camp-Sticker'], wheel: ['🎡', 'Extra-Glücksrad'], wish: ['🎯', 'Wunsch-Sticker'],
  goldwish: ['🌟', 'Gold nach Wahl'], mega: ['💥', 'Mega-Päckli'], booster: ['💎', 'Raphael-Booster'], king: ['👑', 'Grizzly-König'],
  bonus: ['🎁', 'Bonus-Päckli'], bonusspecial: ['👑', 'Bonus-Spezial-Päckli'],
  'frame:bronze': ['🥉', 'Bronze-Rahmen'], 'frame:silber': ['🥈', 'Silber-Rahmen'], 'frame:gold': ['🥇', 'Gold-Rahmen'], 'frame:flamme': ['🔥', 'Flammen-Rahmen'],
};
const parts = (plan) => plan.split('+').map((p) => PLAN_INFO[p] || ['🎁', p]);
export const FRAME_NAMES = { bronze: 'Bronze', silber: 'Silber', gold: 'Gold', flamme: 'Flammen', krone: 'Königskrone' };

let TRACK = null;
async function track() {
  if (!TRACK) TRACK = await rpc('pass_track');
  return TRACK;
}

export function passScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.pass-page');
  root.append(header('Grizzly-Pass'), body);
  firstTip('pass', '🎖️', 'So funktioniert der Pass', [
    'Mit XP steigst du Stufe für Stufe auf – XP gibt es fürs Einkleben, Päckli, Challenges, Mini-Spiele und den Glückssticker.',
    'Jede Stufe bringt automatisch eine Belohnung: Päckli, Gold-Sticker, Legenden, Rahmen und mehr.',
    'Wunsch-Sticker: Du suchst dir selbst einen fehlenden Sticker aus.',
    'Nach Stufe 50 gibt es alle 4000 XP eine Bonus-Stufe.']);

  async function render() {
    let t;
    try { t = await track(); } catch (e) { clear(body).append(h('div.muted', {}, errText(e))); return; }
    const lv = level(), claimed = S.state.levelClaimed || 0;
    const nextXp = lv < 50 ? xpNeeded(lv + 1) - xp() : 0;
    const wishes = S.state.wishes || 0, goldWishes = S.state.goldWishes || 0;
    const head = h('div.panel.pass-head', {},
      h('div', {}, h('div.label', {}, 'DEINE STUFE'), h('div.display', { style: { fontSize: '44px', lineHeight: 1 } }, String(lv)),
        h('small.muted', {}, lv < 50 ? `noch ${nextXp} XP bis Stufe ${lv + 1}` : (() => { const b = passLevel() - 50, rest = 49 * 49 * 40 + (b + 1) * BONUS_STEP - xp();
          return `Grizzly-König! Bonus-Stufe ${b} · noch ${rest} XP bis zur nächsten (1 Päckli, jede 5. ein Spezial-Päckli)`; })())),
      h('div.pass-how', {},
        h('b', {}, 'So bekommst du XP'),
        h('small', {}, 'Sticker einkleben (+10) · Spezial einkleben (+100) · Päckli öffnen (+5) · Challenges · Tage in Folge · Glückssticker (+150) · Mini-Spiele (bis +100 pro Tag) · Duell gewinnen (+50)')),
      (wishes || goldWishes) ? h('div.pass-wishes', {},
        wishes ? h('button.btn', { onclick: () => wishPicker('wish', () => render()) }, `🎯 Wunsch-Sticker auswählen (${wishes})`) : null,
        goldWishes ? h('button.btn.gold', { onclick: () => wishPicker('gold', () => render()) }, `🌟 Gold-Sticker auswählen (${goldWishes})`) : null) : null,
      S.state.frame ? h('div.pass-frame', {}, h('span.frame-dot.' + S.state.frame), `Dein Rahmen: ${FRAME_NAMES[S.state.frame] || S.state.frame}`) : null);

    const strip = h('div.pass-track', {}, t.map(({ level: l, plan }) => {
      const st = l <= claimed ? 'done' : l === lv + 1 || (l === claimed + 1 && l > lv) ? 'next' : l <= lv ? 'done' : 'locked';
      const ps = parts(plan);
      return h('div.pass-step.' + st + (l % 10 === 0 ? '.big' : ''), { 'data-level': l },
        h('div.pass-no', {}, String(l)),
        h('div.pass-ic', {}, ps.map((p) => p[0]).join('')),
        h('div.pass-txt', {}, ps.map((p) => p[1]).join(' + ')),
        st === 'done' ? h('div.pass-ok', {}, '✓') : null);
    }));
    clear(body).append(head, h('div.label', { style: { margin: '6px 2px' } }, 'DIE STRECKE · Belohnungen kommen automatisch beim Level-Up'), strip);
    const cur = strip.querySelector(`[data-level="${Math.min(50, lv + 1)}"]`);
    if (cur) requestAnimationFrame(() => cur.scrollIntoView({ inline: 'center', block: 'nearest' }));
  }
  render();
  return root;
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
    ? pushReward(r.cards, door === 'shop' ? 'Event-Päckli' : door ? `Türchen ${r.rewards[0].level}` : `Pass-Stufe ${r.rewards.map((x) => x.level).join(', ')}`, (door === 'shop' ? 'shop:' + Date.now() : door ? 'door:' : 'pass:') + r.rewards.map((x) => x.level).join(','))
    : null;
  modal((box, close) => {
    box.classList.add('reward-box');
    box.append(h('div.display', { style: { fontSize: '28px' } }, door === 'shop' ? 'EVENT-PÄCKLI!' : door ? `🎁 TÜRCHEN ${r.rewards[0].level}!` : r.rewards.length > 1 ? `🎁 ${r.rewards.length} PASS-STUFEN!` : `🎁 PASS-STUFE ${r.rewards[0].level}!`),
      h('div.reward-list', {}, r.rewards.map((x) => h('div.reward-row', {}, h('b', {}, door === 'shop' ? 'Neu' : (door ? 'Türchen ' : 'Stufe ') + x.level), h('span', {}, x.title)))),
      h('div', { style: { display: 'flex', gap: '10px', marginTop: '14px', flexWrap: 'wrap' } },
        qid ? h('button.btn', { onclick: () => { close(); nav('packs', { rewardQ: qid }); } }, `Päckli aufreissen (${r.cards.length}) ⚡`) : null,
        door ? null : h('button.btn.ghost', { onclick: () => { close(); nav('pass'); } }, 'Zum Pass'),
        h('button.btn.ghost.reward-close', { onclick: close }, qid ? 'Später öffnen' : 'OK')),
      ...(qid ? [h('div.small.muted', { style: { marginTop: '10px' } }, 'Das Päckli wartet bei «Päckli» auf dich – es geht nicht verloren.')] : []));
  });
}
