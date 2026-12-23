// Event-Kalender: Während eines Events gibt es jeden Tag ein Türchen (Weihnachten = Adventskalender).
// Jedes Türchen geht nur an seinem Tag auf. Was drin ist, bestimmt der Server – jedes Türchen nur einmal.
import { h, clear, toast, sfx, buzz, sparks } from './ui.js?v=1798038261';
import { rpc } from './sb.js?v=1798038261';
import { S, apply, errText } from './store.js?v=1798038261';
import { header, firstTip } from './components.js?v=1798038261';
import { PLAN_INFO, rewardDialog } from './pass.js?v=1798038261';

export const EVENT_LOOK = {
  weihnachten: { icon: '🎄', name: 'Adventskalender', door: '#b3121f', door2: '#7c0a14', glow: '#ffd27a', snow: true },
  fasnacht: { icon: '🎭', name: 'Fasnachts-Kalender', door: '#6b2bd1', door2: '#3d147f', glow: '#ffe14d' },
  ostern: { icon: '🐣', name: 'Oster-Kalender', door: '#2f9e57', door2: '#17673a', glow: '#fff1a8' },
  sommer: { icon: '☀️', name: 'Sommer-Kalender', door: '#ff8a1f', door2: '#c04f00', glow: '#fff3b0' },
  silvester: { icon: '🎆', name: 'Silvester-Countdown', door: '#2a2f8f', door2: '#10133f', glow: '#ffd45e' },
  sechselaeuten: { icon: '🔔', name: 'Sechseläuten-Kalender', door: '#1467b3', door2: '#0a3a6b', glow: '#ffffff' },
  auffahrt: { icon: '⛰️', name: 'Auffahrts-Kalender', door: '#2b8a6b', door2: '#12503c', glow: '#ffe9a0' },
  august: { icon: '🇨🇭', name: '1.-August-Kalender', door: '#c8141c', door2: '#7a080d', glow: '#ffffff' },
  raebeliechtli: { icon: '🏮', name: 'Räbeliechtli-Kalender', door: '#7a1f6d', door2: '#3d0c3a', glow: '#ffb84d' },
};
const vars = (el, L) => { el.style.setProperty('--door', L.door); el.style.setProperty('--door2', L.door2); el.style.setProperty('--glow', L.glow); return el; };
const look = (id) => EVENT_LOOK[id] || { icon: '🎁', name: 'Event-Kalender', door: '#ff6b00', door2: '#a64200', glow: '#ffd27a' };

export function calendarScreen(nav) {
  const root = h('div.screen');
  const body = h('div.content.cal-wrap.scroll', {}, h('div.muted', { style: { padding: '30px' } }, 'Lade …'));
  root.append(header('Event-Kalender'), body);
  let st = null, busy = false;
  async function load() {
    try { st = await rpc('calendar_state'); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); return; }
    S.state.calOpened = st.total || 0;
    render();
  }
  function render() {
    clear(body);
    if (!st.event) {
      body.append(h('div.panel.cal-empty', {}, h('div', { style: { fontSize: '54px' } }, '📅'),
        h('div.display', { style: { fontSize: '26px' } }, 'Gerade läuft kein Event'),
        h('button.btn.ghost', { style: { marginTop: '10px' }, onclick: () => nav('eventcards') }, '🎴 Event-Sticker'),
        h('p.muted', {}, st.next ? `Nächstes Event: ${st.next.title} ab ${new Date(st.next.starts).toLocaleDateString('de-CH')} – dann gibt es wieder jeden Tag ein Türchen.` : 'Sobald ein Event startet, gibt es hier jeden Tag ein Türchen.')));
      return;
    }
    const L = look(st.event.id);
    const openN = st.doors.filter((d) => d.open).length, ready = st.doors.some((d) => !d.open && d.day === st.today);
    firstTip('calendar', L.icon, L.name, [
      'Jeden Tag geht ein neues Türchen auf – darin sind Päckli, Sticker, Gold, XP und mehr.',
      'Jedes Türchen geht nur an seinem Tag auf. Schau also jeden Tag vorbei!',
      'Das letzte Türchen ist das grösste: Spezial-Päckli und Legende!']);
    body.append(
      vars(h('div.panel.cal-head' + (L.snow ? '.snow' : ''), {},
        h('div.cal-ic', {}, L.icon),
        h('div.grow', {}, h('div.display', { style: { fontSize: '28px' } }, `${L.name} · ${st.event.title}`),
          h('div.small.muted', {}, `${openN} von ${st.len} Türchen geöffnet` + (ready ? ' · das heutige wartet auf dich!' : st.today >= st.len ? '' : ' · morgen geht das nächste auf'))),
        h('button.btn.ghost', { onclick: () => nav('eventcards') }, '🎴 Event-Sticker')), L),
      vars(h('div.cal-grid' + (st.len < 7 ? '.few' : ''), { style: { '--n': st.len } }, st.doors.map((d) => door(d, L))), L));
  }
  function door(d, L) {
    const locked = d.day > st.today, missed = !d.open && d.day < st.today, info = PLAN_INFO[d.plan.split('+')[0]] || ['🎁', 'Überraschung'];
    const big = d.day === st.len;
    const el = h('button.cal-door' + (d.open ? '.open' : '') + (locked ? '.locked' : '') + (missed ? '.missed' : '') + (big ? '.big' : '') + (d.day === st.today && !d.open ? '.today' : ''),
      { 'aria-label': `Türchen ${d.day}`, onclick: () => { if (missed) { toast(`Türchen ${d.day} war nur an seinem Tag offen.`); return; } if (locked) { toast(`Türchen ${d.day} geht erst später auf.`); return; } if (!d.open) openDoor(d.day, el); } },
      h('span.cal-no', {}, String(d.day)),
      d.open ? h('span.cal-in', {}, h('span.cal-in-ic', {}, info[0]), h('small', {}, big ? 'Grosses Finale' : info[1]))
        : missed ? h('span.cal-lock', {}, h('small', {}, 'verpasst')) : locked ? h('span.cal-lock', {}, '🔒') : h('span.cal-bow', {}, big ? '👑' : L.icon));
    return el;
  }
  async function openDoor(day, el) {
    if (busy) return; busy = true;
    if (el) { el.classList.add('opening'); sfx('flip'); }
    try {
      const r = await rpc('calendar_open', { p_day: day });
      apply(r);
      const box = el && el.getBoundingClientRect();
      sparks(box ? box.left + box.width / 2 : innerWidth / 2, box ? box.top + box.height / 2 : innerHeight / 2, { count: 70 });
      buzz(30);
      st.doors.find((d) => d.day === day).open = true; st.total = (st.total || 0) + 1; S.state.calOpened = st.total;
      render();
      setTimeout(() => rewardDialog(r, nav, true), 350);
    } catch (e) { toast(errText(e)); if (el) el.classList.remove('opening'); }
    busy = false;
  }
  load();
  return root;
}
