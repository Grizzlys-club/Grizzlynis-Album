// Extras: Tagesbelohnung, Abzeichen, Skill-Challenge (Kamera bleibt auf dem Geraet), Live-Tauschboerse.
import { h, clear, toast, modal, sfx, buzz, sparks, guard } from './ui.js?v=1798145466';
import { rpc } from './sb.js?v=1798145466';
import { S, apply, isPasted, count, pastedCount, level, errText, meta, eventCardCount } from './store.js?v=1798145466';
import { header, stickerThumb } from './components.js?v=1798145466';
import { ico } from './icons.js?v=1798145466';
import { SECTIONS, secIds, TOTAL, GOLD_IDS, HOLO_IDS, LEGEND_IDS, ONE_OF_ONE, EVENT_IDS, dispNo } from './data.js?v=1798145466';

// ---------------------------------------------------------------- Tagesbelohnung
const SERIE = [[3, 'coin', '15 Coins'], [7, 'pack', '2 Päckli'], [14, 'star', 'Spezial-Päckli'], [30, 'gem', 'Gold-Sticker']];
export function dailyReward(nav, info = false) {
  const st = S.state.streak || 1, pos = ((st - 1) % 30) + 1, next = SERIE.find(([d]) => d > pos);
  modal((box, close) => {
    box.classList.add('daily');
    box.append(
      h('div.label', { style: { color: 'var(--orange-hot)' } }, info ? 'DEINE SERIE' : 'TÄGLICHE BELOHNUNG'),
      h('h2.display.title', {}, st > 1 ? `TAG ${st} IN FOLGE 🔥` : 'TAG 1'),
      h('div.se-line', {}, h('i', { style: { width: Math.min(100, pos / 30 * 100) + '%' } }), SERIE.map(([d]) => h('b' + (d <= pos ? '.on' : ''), { style: { left: d / 30 * 100 + '%' } }))),
      h('div.se-row', {}, SERIE.map(([d, ic, t]) => h('div.se-day' + (d < pos ? '.done' : d === pos ? '.now' : ''), {}, h('small', {}, `TAG ${d}`), ico(d < pos ? 'check' : ic), h('span', {}, t)))),
      h('p.muted', {}, (info ? '' : 'Dein Gratis-Päckli von heute ist da. ') + (next ? `Noch ${next[0] - pos} ${next[0] - pos === 1 ? 'Tag' : 'Tage'} bis zur nächsten Belohnung. ` : 'Morgen beginnt die nächste Runde. ') + (S.state.freeDay ? 'Ein Tag pro Woche ist frei, deine Serie bleibt trotzdem.' : 'Deinen freien Tag hast du diese Woche schon gebraucht.')),
      h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', flexWrap: 'wrap' } },
        S.state.specialPacks > 0 ? h('button.btn.gold', { onclick: () => { close(); nav('packs', { special: true }); } }, '★ Spezial-Päckli öffnen') : null,
        info && !S.state.packs ? h('button.btn', { onclick: close }, 'OK') : h('button.btn', { onclick: () => { close(); nav('packs'); } }, 'Päckli öffnen ⚡')));
    if (!info) { sfx('win', 0.6); setTimeout(() => { const r = box.getBoundingClientRect(); sparks(r.left + r.width / 2, r.top + 40, { count: 60 }); }, 200); }
  });
}

// ---------------------------------------------------------------- Abzeichen
const has = (ids) => ids.filter(isPasted).length;
const sectionDone = () => SECTIONS.slice(1).filter((s, k) => secIds(k + 1).every((i) => isPasted(i) || isPasted(i + 1000))).length;
export const BADGES = [
  ['🎁', 'Erstes Päckli', 'Öffne dein erstes Päckli', () => [Math.min(1, S.state.opened), 1]],
  ['📒', 'Sammler', '50 Sticker eingeklebt', () => [Math.min(50, pastedCount()), 50]],
  ['📗', 'Profi-Sammler', '100 Sticker eingeklebt', () => [Math.min(100, pastedCount()), 100]],
  ['🏆', 'Alle Teams komplett', `Alle ${TOTAL} Team-Sticker`, () => [pastedCount(), TOTAL]],
  ['👥', 'Team komplett', 'Eine Mannschaft vollständig', () => [Math.min(1, sectionDone()), 1]],
  ['⭐', 'Gold-Jäger', 'Ein Gold-Sticker eingeklebt', () => [Math.min(1, has(GOLD_IDS)), 1]],
  ['👑', 'Gold-König', 'Alle Gold-Sticker', () => [has(GOLD_IDS), GOLD_IDS.length]],
  ['🎄', 'Event-Sammler', '5 Eventkarten in der Galerie', () => [Math.min(5, eventCardCount()), 5]],
  ['🌈', 'Holo-Held', 'Ein Holo-Teamfoto', () => [Math.min(1, has(HOLO_IDS)), 1]],
  ['🔥', 'Legenden-Fan', 'Eine Legende eingeklebt', () => [Math.min(1, has(LEGEND_IDS)), 1]],
  ['💎', 'Ultra-selten', 'Raphael Moor gezogen (1 von 2000)', () => [has([ONE_OF_ONE]), 1]],
  ['🎁', 'Kalender-Fan', '10 Kalender-Türchen geöffnet', () => [Math.min(S.state.calOpened || 0, 10), 10]],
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
        h('div.mk-ids', {}, p.they_have.slice(0, 12).map((id) => h('span.mk-id.get', {}, '#' + dispNo(id))))),
      h('div.mk-col', {}, h('small', {}, `DU HAST DOPPELT, IHM FEHLT (${p.i_have.length})`),
        h('div.mk-ids', {}, p.i_have.slice(0, 12).map((id) => h('span.mk-id.give', {}, '#' + dispNo(id))))),
      p.they_have.length && p.i_have.length
        ? h('button.btn.small', { onclick: guard(() => onOffer(p.id, p.i_have[0], p.they_have[0])) }, `#${dispNo(p.i_have[0])} ⇄ #${dispNo(p.they_have[0])}`)
        : h('span.muted.small', {}, 'kein direkter Tausch'))));
  })();
  return box;
}
