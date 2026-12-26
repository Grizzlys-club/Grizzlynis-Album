// Sticker-Fusion: 5 doppelte Sticker -> 1 neuer Sticker (zuerst einer, der dir fehlt; mit Glück Gold) + 10 Coins.
// Von jedem Sticker bleibt immer mindestens einer übrig – das prüft auch der Server.
import { h, clear, toast, sfx, buzz, sparks, sleep, guard } from './ui.js?v=1798286819';
import { rpc } from './sb.js?v=1798286819';
import { S, apply, duplicates, errText, meta } from './store.js?v=1798286819';
import { header, stickerThumb } from './components.js?v=1798286819';
import { walkout } from './packs.js?v=1798286819';
import { isShiny } from './data.js?v=1798286819';

export function fusionScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.scroll.fu-page');
  let chosen = [];
  function left(id) { const d = duplicates().find((x) => x.id === id); return (d ? d.extra : 0) - chosen.filter((x) => x === id).length; }
  function render() {
    const dups = duplicates().sort((a, b) => b.extra - a.extra || a.id - b.id);
    const slots = h('div.fu-slots', {}, Array.from({ length: 5 }, (_, k) => chosen[k]
      ? h('button.fu-slot.full', { onclick: () => { chosen.splice(k, 1); sfx('tick', 0.4); render(); } }, stickerThumb(chosen[k], { forceShow: true }))
      : h('div.fu-slot', {}, h('span', {}, String(k + 1)))));
    clear(body).append(
      h('div.panel.fu-hero', {},
        h('div.grow', {}, h('div.label', {}, 'STICKER-FUSION'), h('div.display', { style: { fontSize: '30px' } }, '5 Doppelte → 1 Neuer'),
          h('div.small.muted', {}, 'Lege 5 doppelte Sticker in den Reaktor. Du bekommst einen Sticker, der dir noch fehlt – mit etwas Glück eine Gold-Variante – und 10 Coins.')),
        h('div.fu-reactor' + (chosen.length === 5 ? '.ready' : ''), {}, h('div.fu-core'), slots),
        h('div.fu-actions', {},
          h('button.btn.gold', { disabled: chosen.length !== 5, onclick: guard(fuse) }, 'Verschmelzen ⚡'),
          h('button.btn.ghost.small', { disabled: !dups.length, onclick: () => { autofill(dups); render(); } }, 'Automatisch füllen'),
          chosen.length ? h('button.btn.ghost.small', { onclick: () => { chosen = []; render(); } }, 'Leeren') : null)),
      h('div.label', { style: { margin: '6px 2px' } }, `DEINE DOPPELTEN (${dups.reduce((a, d) => a + d.extra, 0)})`),
      dups.length ? h('div.grid.fu-grid', {}, dups.map((d) => {
        const n = left(d.id);
        const t = stickerThumb(d.id, { count: false, onClick: () => { if (n <= 0) return toast('Einer bleibt immer bei dir.'); if (chosen.length >= 5) return toast('Der Reaktor ist voll.'); chosen.push(d.id); sfx('pop', 0.5); render(); } });
        t.append(h('span.cnt', {}, '+' + n)); if (n <= 0) t.classList.add('used');
        return t;
      })) : h('div.panel', { style: { padding: '20px' } }, 'Du hast noch keine doppelten Sticker. Öffne Päckli!'));
  }
  function autofill(dups) {
    chosen = [];
    for (const d of dups) for (let i = 0; i < d.extra && chosen.length < 5; i++) chosen.push(d.id);
  }
  async function fuse() {
    const reactor = body.querySelector('.fu-reactor');
    reactor.classList.add('go'); sfx('rip'); buzz([30, 30, 30, 30, 80]);
    let r;
    try { r = await rpc('fuse', { p_ids: chosen }); } catch (e) { reactor.classList.remove('go'); toast(errText(e)); return; }
    await sleep(1100);
    apply(r);
    const rr = reactor.getBoundingClientRect();
    sparks(rr.left + rr.width / 2, rr.top + rr.height / 2, { count: 160, power: 15, colors: ['#ff6b00', '#ffcc4d', '#7df9ff', '#fff'] });
    sfx('legend');
    chosen = [];
    const m = meta(r.sticker);
    if (isShiny(m.kind)) await walkout(r.sticker, m);
    else toast(r.isNew ? 'NEU! Ein Sticker, der dir gefehlt hat. +10 Coins' : 'Fusion geschafft! +10 Coins', 3500);
    render();
    const nt = body.querySelector('.fu-reactor');
    nt.append(h('div.fu-result', {}, stickerThumb(r.sticker, { forceShow: true })));
  }
  root.append(header('Sticker-Fusion'), body);
  render();
  return root;
}
