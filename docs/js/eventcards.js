// Eventkarten-Galerie: Sammelkarten der Events (Weihnachten, Silvester, Fasnacht, Ostern, Sechseläuten, Auffahrt, Sommer, 1. August, Räbeliechtli).
// Sie zählen NICHT fürs Album-Prozent – man sammelt sie hier in einer eigenen Galerie.
// Es gibt sie nur während des Events: selten im Päckli und hinter Kalender-Türchen.
import { h, clear } from './ui.js?v=1798053086';
import { S, count, meta } from './store.js?v=1798053086';
import { EVENT_ORDER, EVENT_IDS, EVENT_TITLES } from './data.js?v=1798053086';
import { header, stickerThumb, showSticker } from './components.js?v=1798053086';
import { EVENT_LOOK } from './calendar.js?v=1798053086';
import { ico } from './icons.js?v=1798053086';

export function eventCardsScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll.ec-page');
  function render() {
    const active = S.state.event && S.state.event.id;
    const all = EVENT_ORDER.flatMap((e) => EVENT_IDS[e]).filter((id) => meta(id).kind === 'event');
    const have = all.filter((id) => count(id) > 0).length;
    clear(body).append(
      h('div.panel.ec-hero', {},
        h('div.ec-hero-ic', {}, '🎴'),
        h('div.grow', {},
          h('div.label', { style: { fontSize: '11px' } }, 'SAMMEL-GALERIE'),
          h('div.display', { style: { fontSize: '30px' } }, 'Event-Sticker'),
          h('div.small.muted', {}, 'Eigene Seiten im Album, zählen nicht zu den 100 %. Es gibt sie nur während eines Events: im Kalender und selten im Päckli.')),
        h('div.ec-total', {}, h('div.display', {}, `${have}/${all.length}`), h('div.ec-bar', {}, h('i', { style: { width: (all.length ? Math.round((have / all.length) * 100) : 0) + '%' } })))),
      ...EVENT_ORDER.map((ev) => {
        const ids = EVENT_IDS[ev].filter((id) => meta(id).kind === 'event');
        if (!ids.length) return null;
        const L = EVENT_LOOK[ev] || { icon: '🏆', glow: '#ffcc4d', door: '#ff6b00' };
        const got = ids.filter((id) => count(id) > 0).length;
        const grid = h('div.grid.ec-grid', { style: { minHeight: '140px' } });
        const sec = h('section.ec-sec' + (ev === active ? '.ec-live' : ''), {},
          h('div.ec-head', {},
            h('span.ec-ic', {}, L.icon),
            h('div.grow', {}, h('div.display', { style: { fontSize: '22px' } }, EVENT_TITLES[ev] || ev),
              h('div.small.muted', {}, got === ids.length ? 'Komplett gesammelt!' : `${got} von ${ids.length} Stickern`)),
            ev === active ? h('button.chip.event', { onclick: () => nav('calendar') }, 'LÄUFT JETZT') : h('span.chip', {}, got === ids.length ? '✅' : '🔒')),
          grid);
        // Sticker erst zeichnen, wenn der Abschnitt in die Nähe kommt (sonst ruckelt es bei voller Sammlung)
        const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { io.disconnect(); grid.style.minHeight = ''; grid.append(...ids.map((id) => count(id) > 0
            ? stickerThumb(id, { count: true, number: false, onClick: () => showSticker(id) })
            : h('div.stk.empty.ec-lock', { title: 'Noch nicht gesammelt' }, ico('lock'), h('small', {}, ev === active ? 'Jetzt sammelbar' : 'Gesperrt')))); } }, { root: body, rootMargin: '250px' }); io.observe(sec);
        sec.style.setProperty('--ec', L.door); sec.style.setProperty('--ec2', L.glow);
        return sec;
      }));
  }
  root.append(header('Event-Sticker'), body);
  render();
  return root;
}
