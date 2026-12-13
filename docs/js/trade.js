// Tauschen: genau auswählen (bis 5 gegen 5), Gegenangebot, passende Partner zuerst.
import { h, clear, toast, sfx, buzz, guard, confirmBox } from './ui.js?v=1797193502';
import { rpc } from './sb.js?v=1797193502';
import { S, apply, meta, count, errText } from './store.js?v=1797193502';
import { stickerThumb, header } from './components.js?v=1797193502';
import { TOTAL, ONE_OF_ONE } from './data.js?v=1797193502';

const MAX = 5;
const myDoubles = () => [...S.counts].filter(([id, v]) => v.c > 1 && id !== ONE_OF_ONE).map(([id]) => id).sort((a, b) => a - b);
const label = (id) => (id > TOTAL ? '★ ' : '#') + (id > TOTAL ? (meta(id).caption || 'Spezial') : id);

export function tradeScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.trade-page');
  let partners = [], market = [], trades = [], tab = 'partner';
  let sel = null, overview = null, give = new Set(), want = new Set(), parent = null, onlyMatch = true;

  async function load() {
    try {
      [partners, market, trades] = await Promise.all([rpc('trade_partners'), rpc('trade_market').catch(() => []), rpc('my_trades')]);
    } catch (e) { toast(errText(e)); }
    render();
  }

  // ------------------------------------------------------------------ Ansicht
  function render() {
    const inc = trades.filter((t) => t.incoming && t.status === 'offen').length;
    const tabs = h('div.seg', {},
      h('button' + (tab === 'partner' ? '.on' : ''), { onclick: () => { tab = 'partner'; render(); } }, '🔎 Partner finden'),
      h('button' + (tab === 'offers' ? '.on' : ''), { onclick: () => { tab = 'offers'; render(); } }, `📬 Angebote${inc ? ` (${inc})` : ''}`));
    clear(body).append(tabs, sel ? builder() : tab === 'partner' ? partnerList() : offerList());
  }

  function partnerList() {
    const m = new Map(market.map((x) => [x.id, x]));
    const rows = partners.map((p) => ({ p, m: m.get(p.id) }))
      .sort((a, b) => ((b.m && b.m.score) || 0) - ((a.m && a.m.score) || 0) || (a.p.name || '').localeCompare(b.p.name || ''));
    return h('div.trade-partners', {},
      h('p.muted', {}, 'Wähle jemanden aus. Oben stehen die, mit denen du am besten tauschen kannst.'),
      rows.length ? rows.map(({ p, m: x }) => {
        const get = x ? x.they_have.length : 0, gv = x ? x.i_have.length : 0;
        return h('button.trade-partner', { onclick: () => pick(p) },
          h('div.grow', {}, h('b', {}, p.name || 'Mitglied'), h('small.muted', {}, p.team || '')),
          get || gv ? h('div.tp-match', {},
            get ? h('span.chip.good', {}, `+${get} für dich`) : null,
            gv ? h('span.chip', {}, `${gv} braucht er/sie`) : null) : h('small.muted', {}, 'keine Treffer'),
          h('span', { style: { fontSize: '22px', opacity: .6 } }, '›'));
      }) : h('div.muted', {}, 'Noch keine anderen freigegebenen Mitglieder.'));
  }

  function offerList() {
    const st = { offen: 'offen', angenommen: 'getauscht ✓', abgelehnt: 'abgelehnt', zurueckgezogen: 'zurückgezogen', ungueltig: 'nicht mehr möglich', gegenangebot: 'Gegenangebot gemacht' };
    const strip = (ids) => h('div.offer-strip', {}, ids.map((id) => stickerThumb(id, { forceShow: true, height: 64 })));
    if (!trades.length) return h('div.muted', { style: { padding: '20px 0' } }, 'Noch keine Angebote. Such dir unter «Partner finden» jemanden aus.');
    return h('div.offers', {}, trades.map((t) => {
      const youGet = t.incoming ? t.give : t.want, youGive = t.incoming ? t.want : t.give;
      return h('div.panel.offer.' + (t.status === 'offen' ? (t.incoming ? 'in' : 'out') : 'done'), {},
        h('div.offer-head', {},
          h('b', {}, (t.incoming ? '📥 von ' : '📤 an ') + (t.partner || 'Mitglied')),
          t.counter ? h('span.chip', {}, 'Gegenangebot') : null,
          h('span.offer-st', {}, st[t.status] || t.status)),
        h('div.offer-body', {},
          h('div', {}, h('small.label', {}, 'DU BEKOMMST'), strip(youGet)),
          h('div.offer-arrow', {}, '⇄'),
          h('div', {}, h('small.label', {}, 'DU GIBST'), strip(youGive))),
        t.status === 'offen' ? h('div.offer-actions', {},
          t.incoming ? [
            h('button.btn.green.small', { onclick: guard(() => respond(t, true)) }, '✓ Annehmen'),
            h('button.btn.small', { onclick: () => counter(t) }, '↺ Gegenangebot'),
            h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Ablehnen'),
          ] : h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Zurückziehen')) : null);
    }));
  }

  // ------------------------------------------------------------------ Angebot zusammenstellen
  function builder() {
    const mine = myDoubles();
    const theirs = overview ? overview.doubles.map((d) => d[0]) : [];
    const theyMiss = new Set(overview ? overview.missing : []);
    const giveList = onlyMatch && overview ? mine.filter((id) => theyMiss.has(id) || give.has(id)) : mine;
    const getList = onlyMatch ? theirs.filter((id) => count(id) === 0 || want.has(id)) : theirs;

    const grid = (ids, set, hint) => ids.length ? h('div.pick-grid', {}, ids.map((id) => {
      const t = stickerThumb(id, { forceShow: true, height: 92, count: set === give });
      t.classList.toggle('picked', set.has(id));
      if (hint(id)) t.append(h('span.tag', {}, hint(id)));
      t.onclick = () => {
        if (set.has(id)) set.delete(id);
        else if (set.size >= MAX) { toast(`Höchstens ${MAX} Sticker pro Seite.`); return; }
        else set.add(id);
        sfx('tick', 0.5); buzz(8); render();
      };
      return t;
    })) : h('div.muted.small', { style: { padding: '12px 0' } }, onlyMatch ? 'Nichts Passendes. Schalte «Nur passende» aus, um alles zu sehen.' : 'Keine doppelten Sticker.');

    const ready = give.size > 0 && want.size > 0;
    return h('div.builder', {},
      h('div.builder-top', {},
        h('button.iconbtn', { onclick: () => { sel = null; parent = null; render(); } }, '‹'),
        h('div.grow', {}, h('div.display', { style: { fontSize: '24px' } }, (parent ? 'Gegenangebot an ' : 'Tausch mit ') + (sel.name || 'Mitglied')),
          h('small.muted', {}, 'Tippe die Sticker an, die du tauschen willst (je bis zu 5).')),
        h('label.switch-row', {}, h('input', { type: 'checkbox', checked: onlyMatch, onchange: (e) => { onlyMatch = e.target.checked; render(); } }), 'Nur passende')),
      !overview ? h('div.muted', {}, 'Lade …') : h('div.builder-cols', {},
        h('div.panel.bcol', {}, h('div.label', {}, `DU GIBST · ${give.size}/${MAX}`), h('small.muted', {}, 'Deine Doppelten'),
          grid(giveList, give, (id) => theyMiss.has(id) ? 'fehlt ihm/ihr' : '')),
        h('div.panel.bcol', {}, h('div.label', {}, `DU BEKOMMST · ${want.size}/${MAX}`), h('small.muted', {}, 'Doppelte von ' + (sel.name || 'Mitglied')),
          grid(getList, want, (id) => count(id) === 0 ? 'fehlt dir' : ''))),
      h('div.builder-bar', {},
        h('div.bb-sel', {}, [...give].map((id) => h('span.chip', {}, label(id))), h('b', {}, ' ⇄ '), [...want].map((id) => h('span.chip.good', {}, label(id)))),
        h('button.btn' + (ready ? '' : '.ghost'), { disabled: !ready, onclick: guard(send) },
          ready ? `${parent ? 'Gegenangebot' : 'Angebot'} senden (${give.size} ⇄ ${want.size})` : 'Wähle auf beiden Seiten')));
  }

  async function pick(p, preset) {
    sel = p; overview = null; give = new Set(preset ? preset.give : []); want = new Set(preset ? preset.want : []); parent = preset ? preset.parent : null;
    render();
    try { overview = await rpc('partner_overview', { p_partner: p.id }); } catch (e) { toast(errText(e)); sel = null; }
    render();
  }

  function counter(t) {
    // Gegenangebot: Ausgangslage = sein Angebot aus meiner Sicht, frei änderbar
    pick({ id: t.partnerId, name: t.partner }, { give: t.want, want: t.give, parent: t.id });
  }

  async function send() {
    try {
      trades = await rpc('create_trade_multi', { p_to: sel.id, p_give: [...give], p_want: [...want], p_parent: parent });
      toast(parent ? 'Gegenangebot gesendet!' : 'Angebot gesendet!'); sfx('pop');
      sel = null; parent = null; give = new Set(); want = new Set(); tab = 'offers'; render();
    } catch (e) { toast(errText(e)); }
  }

  async function respond(t, accept) {
    if (accept) {
      const ok = await confirmBox('Tausch annehmen?', `Du gibst ${t.want.length} und bekommst ${t.give.length} Sticker.`, 'Annehmen');
      if (!ok) return;
    }
    try {
      trades = await rpc('respond_trade', { p_id: t.id, p_accept: accept });
      if (accept && t.incoming) { sfx('win'); toast('Getauscht! Die neuen Sticker liegen zum Einkleben bereit.'); }
      apply(await rpc('get_state'));
    } catch (e) { toast(errText(e)); trades = await rpc('my_trades').catch(() => trades); }
    render();
  }

  root.append(header('Tauschen', { right: h('button.btn.ghost.small', { onclick: load }, '↻') }), body);
  load();
  return root;
}
