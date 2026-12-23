// Tauschen – einfach und übersichtlich:
//  1. Partner wählen (oben die, mit denen es am besten passt, mit Vorschau)
//  2. Antippen, was du willst und was du gibst (passende zuerst, Rest eingeklappt)
//  3. Unten siehst du immer deine Auswahl, prüfst sie und sendest
// Beim Antippen wird nichts neu aufgebaut: kein Flackern, die Liste bleibt, wo sie ist.
import { h, clear, toast, sfx, buzz, guard, confirmBox, modal } from './ui.js?v=1798053443';
import { rpc } from './sb.js?v=1798053443';
import { S, apply, meta, count, errText } from './store.js?v=1798053443';
import { stickerThumb, header } from './components.js?v=1798053443';
import { TOTAL, ONE_OF_ONE, isAlbum, dispNo } from './data.js?v=1798053443';

const MAX = 5;
const myDoubles = () => [...S.counts].filter(([id, v]) => v.c > 1 && id !== ONE_OF_ONE).map(([id]) => id).sort((a, b) => a - b);
const nameOf = (id) => !isAlbum(id) ? (meta(id).caption || 'Spezial') : `#${dispNo(id)}`;

export function tradeScreen(nav) {
  const root = h('div.screen.with-tabs');
  const body = h('div.page.trade-page');
  let market = [], partners = [], trades = [], tab = 'partner';

  async function load() {
    try {
      [partners, market, trades] = await Promise.all([rpc('trade_partners'), rpc('trade_market').catch(() => []), rpc('my_trades')]);
    } catch (e) { toast(errText(e)); }
    render();
  }

  function render() {
    const inc = trades.filter((t) => t.incoming && t.status === 'offen').length;
    const tabs = h('div.seg.trade-tabs', {},
      h('button' + (tab === 'partner' ? '.on' : ''), { onclick: () => { tab = 'partner'; render(); } }, '🔄 Tauschen'),
      h('button' + (tab === 'offers' ? '.on' : ''), { onclick: () => { tab = 'offers'; render(); } }, 'Angebote', inc ? h('span.badge-dot', {}, String(inc)) : null));
    body.classList.remove('building');
    clear(body).append(tabs, tab === 'partner' ? partnerList(inc) : offerList());
    body.scrollTop = 0;
  }

  // ------------------------------------------------------------------ 1. Partner
  function partnerList(inc) {
    const m = new Map(market.map((x) => [x.id, x]));
    const good = [], rest = [];
    for (const p of partners) {
      const x = m.get(p.id);
      ((x && (x.they_have.length || x.i_have.length)) ? good : rest).push({ p, x });
    }
    good.sort((a, b) => (Math.min(b.x.they_have.length, b.x.i_have.length) - Math.min(a.x.they_have.length, a.x.i_have.length)) || (b.x.they_have.length - a.x.they_have.length));
    const mini = (ids) => h('div.tp-strip', {}, ids.slice(0, 5).map((id) => stickerThumb(id, { forceShow: true, height: 40, number: false })), ids.length > 5 ? h('span.more', {}, '+' + (ids.length - 5)) : null);
    const row = ({ p, x }) => h('button.trade-partner', { onclick: () => openBuilder(p) },
      h('div.tp-avatar', {}, (p.name || '?').slice(0, 1).toUpperCase()),
      h('div.tp-main', {},
        h('div.tp-name', {}, h('b', {}, p.name || 'Mitglied'), p.team ? h('small', {}, p.team) : null),
        x ? h('div.tp-rows', {},
          x.they_have.length ? h('div.tp-line.get', {}, h('span', {}, `🎁 ${x.they_have.length} für dich`), mini(x.they_have)) : null,
          x.i_have.length ? h('div.tp-line', {}, h('span', {}, `🤝 du hast ${x.i_have.length} für ${p.name ? p.name.split(' ')[0] : 'sie/ihn'}`)) : null) : null),
      h('span.tp-go', {}, '›'));
    return h('div.trade-partners', {},
      inc ? h('button.trade-inbox', { onclick: () => { tab = 'offers'; render(); } }, `📥 Du hast ${inc} neue${inc === 1 ? 's' : ''} Angebot${inc === 1 ? '' : 'e'} – jetzt ansehen ›`) : null,
      h('div.label', {}, good.length ? 'PASST AM BESTEN' : 'MITGLIEDER'),
      good.length ? good.map(row) : h('div.muted', { style: { padding: '6px 0 12px' } }, myDoubles().length ? 'Gerade hat niemand Doppelte, die dir fehlen. Du kannst trotzdem jemandem ein Angebot machen.' : 'Du hast noch keine doppelten Sticker. Öffne Päckli, dann kannst du tauschen.'),
      rest.length ? h('details.tp-more', {}, h('summary', {}, `Alle anderen Mitglieder (${rest.length})`), rest.map(row)) : null);
  }

  // ------------------------------------------------------------------ Angebote
  function offerList() {
    const st = { offen: 'offen', angenommen: 'getauscht ✓', abgelehnt: 'abgelehnt', zurueckgezogen: 'zurückgezogen', ungueltig: 'nicht mehr möglich', gegenangebot: 'Gegenangebot gemacht' };
    const strip = (ids) => h('div.offer-strip', {}, ids.map((id) => stickerThumb(id, { forceShow: true, height: 70 })));
    if (!trades.length) return h('div.muted', { style: { padding: '20px 0' } }, 'Noch keine Angebote. Unter «Tauschen» findest du passende Partner.');
    const order = (t) => (t.status === 'offen' ? (t.incoming ? 0 : 1) : 2);
    const list = [...trades].sort((a, b) => order(a) - order(b) || new Date(b.at) - new Date(a.at));
    return h('div.offers', {}, list.map((t) => {
      const youGet = t.incoming ? t.give : t.want, youGive = t.incoming ? t.want : t.give;
      return h('div.panel.offer.' + (t.status === 'offen' ? (t.incoming ? 'in' : 'out') : 'done'), {},
        h('div.offer-head', {},
          h('b', {}, (t.incoming ? '📥 ' : '📤 an ') + (t.partner || 'Mitglied')),
          t.counter ? h('span.chip', {}, 'Gegenangebot') : null,
          h('span.offer-st', {}, st[t.status] || t.status)),
        h('div.offer-body', {},
          h('div.offer-side.get', {}, h('small.label', {}, 'DU BEKOMMST'), strip(youGet)),
          h('div.offer-arrow', {}, '⇄'),
          h('div.offer-side', {}, h('small.label', {}, 'DU GIBST'), strip(youGive))),
        t.status === 'offen' ? h('div.offer-actions', {},
          t.incoming ? [
            h('button.btn.green.small', { onclick: guard(() => respond(t, true)) }, '✓ Annehmen'),
            h('button.btn.small', { onclick: () => openBuilder({ id: t.partnerId, name: t.partner }, { give: t.want, want: t.give, parent: t.id }) }, '↺ Ändern & zurückschicken'),
            h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Ablehnen'),
          ] : h('button.btn.ghost.small', { onclick: guard(() => respond(t, false)) }, 'Zurückziehen')) : null);
    }));
  }

  async function respond(t, accept) {
    if (accept && !(await confirmBox('Tausch annehmen?', `Du gibst ${t.want.length} und bekommst ${t.give.length} Sticker.`, 'Annehmen'))) return;
    try {
      trades = await rpc('respond_trade', { p_id: t.id, p_accept: accept });
      if (accept && t.incoming) { sfx('win'); toast('Getauscht! Die neuen Sticker liegen zum Einkleben bereit.'); }
      apply(await rpc('get_state'));
      market = await rpc('trade_market').catch(() => market);
    } catch (e) { toast(errText(e)); trades = await rpc('my_trades').catch(() => trades); }
    render();
  }

  // ------------------------------------------------------------------ 2. Auswählen
  async function openBuilder(p, preset) {
    const view = h('div.builder', {}, h('div.muted', { style: { padding: '30px 0' } }, 'Lade …'));
    clear(body).append(view);
    body.classList.add('building');
    body.scrollTop = 0;
    let ov;
    try { ov = await rpc('partner_overview', { p_partner: p.id }); } catch (e) { toast(errText(e)); render(); return; }

    const give = [], want = [];            // Reihenfolge, wie angetippt
    const parent = preset ? preset.parent : null;
    const first = (p.name || 'Mitglied').split(' ')[0];
    const theirs = ov.doubles.map((d) => d[0]);
    const theyMiss = new Set(ov.missing);
    const mine = myDoubles();
    // Reihenfolge: vorausgewählte zuerst, dann Spezial-Sticker (selten und begehrt), dann nach Nummer
    const pre = new Set(preset ? [...preset.give, ...preset.want] : []);
    const rank = (id) => (pre.has(id) ? 0 : !isAlbum(id) ? 1 : 2);
    const order = (ids) => ids.sort((a, b) => rank(a) - rank(b) || a - b);
    const getTop = order(theirs.filter((id) => count(id) === 0)), getRest = order(theirs.filter((id) => count(id) > 0));
    const giveTop = order(mine.filter((id) => theyMiss.has(id))), giveRest = order(mine.filter((id) => !theyMiss.has(id)));
    const cells = { give: new Map(), want: new Map() };
    if (preset) { give.push(...preset.give.filter((id) => mine.includes(id))); want.push(...preset.want.filter((id) => theirs.includes(id))); }

    const cell = (id, side) => {
      const t = stickerThumb(id, { forceShow: true, count: side === 'give', lazy: true });
      t.classList.add('pick');
      t.append(h('span.pick-check', {}, '✓'));
      if (side === 'want' && count(id) === 0) t.append(h('span.tag', {}, 'fehlt dir'));
      if (side === 'give' && theyMiss.has(id)) t.append(h('span.tag', {}, `fehlt ${first}`));
      t.onclick = () => toggle(side, id);
      cells[side].set(id, t);
      t.classList.toggle('picked', (side === 'give' ? give : want).includes(id));
      return t;
    };
    // Schrittweise aufbauen: erst 24 Sticker, der Rest kommt beim Scrollen (weniger Last beim Öffnen)
    const grid = (ids, side) => {
      const g = h('div.pick-grid');
      let i = 0;
      const more = () => { const end = Math.min(ids.length, i + 24); for (; i < end; i++) g.append(cell(ids[i], side)); if (i < ids.length) g.append(sentinel); else { sentinel.remove(); io.disconnect(); } };
      const sentinel = h('div.pick-more', {}, '…');
      const io = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { sentinel.remove(); more(); } }, { rootMargin: '300px' });
      io.observe(sentinel);
      more();
      return g;
    };
    const section = (title, sub, top, rest, side, restLabel, emptyText) => h('section.panel.bsec.' + side, {},
      h('div.bsec-head', {}, h('div', {}, h('div.bsec-title', {}, title), h('small.muted', {}, sub)), h('span.bsec-count', { 'data-side': side }, `0 / ${MAX}`)),
      top.length ? grid(top, side) : h('div.muted.small', { style: { padding: '8px 0' } }, emptyText),
      rest.length ? h('details.bmore', {}, h('summary', {}, restLabel + ` (${rest.length})`), grid(rest, side)) : null);

    function toggle(side, id) {
      const arr = side === 'give' ? give : want, other = side === 'give' ? want : give;
      const i = arr.indexOf(id);
      if (i >= 0) arr.splice(i, 1);
      else {
        if (arr.length >= MAX) { toast(`Höchstens ${MAX} Sticker pro Seite.`); buzz(30); return; }
        if (other.includes(id)) { toast('Den gleichen Sticker kannst du nicht geben und bekommen.'); return; }
        arr.push(id);
      }
      sfx('tick', 0.45); buzz(8);
      update();
    }

    // Auswahl-Leiste unten
    const barGive = h('div.bb-list'), barWant = h('div.bb-list'), fair = h('span.bb-fair'), sendBtn = h('button.btn', { onclick: guard(review) });
    const bar = h('div.builder-bar', {},
      h('div.bb-sides', {},
        h('div.bb-side', {}, h('small.label', {}, 'DU GIBST'), barGive),
        h('div.bb-arrow', {}, '⇄'),
        h('div.bb-side.get', {}, h('small.label', {}, 'DU BEKOMMST'), barWant)),
      h('div.bb-actions', {}, fair, sendBtn));

    function update() {
      for (const side of ['give', 'want']) {
        const arr = side === 'give' ? give : want;
        for (const [id, el] of cells[side]) el.classList.toggle('picked', arr.includes(id));
        view.querySelectorAll(`.bsec-count[data-side=${side}]`).forEach((x) => { x.textContent = `${arr.length} / ${MAX}`; x.classList.toggle('full', arr.length >= MAX); });
      }
      const chips = (arr, side) => arr.length ? arr.map((id) => {
        const t = stickerThumb(id, { forceShow: true, height: 46, number: false });
        t.title = 'Entfernen'; t.onclick = () => toggle(side, id);
        return t;
      }) : [h('span.bb-empty', {}, side === 'give' ? 'rechts antippen' : 'links antippen')];
      clear(barGive).append(...chips(give, 'give'));
      clear(barWant).append(...chips(want, 'want'));
      const ready = give.length > 0 && want.length > 0;
      fair.textContent = !ready ? '' : give.length === want.length ? 'fair' : give.length > want.length ? 'du gibst mehr' : 'du bekommst mehr';
      fair.className = 'bb-fair' + (ready && give.length === want.length ? ' ok' : '');
      sendBtn.disabled = !ready;
      sendBtn.classList.toggle('ghost', !ready);
      sendBtn.textContent = ready ? 'Weiter: prüfen ›' : 'Wähle auf beiden Seiten';
    }

    function suggest() {
      const n = Math.min(MAX, getTop.length, giveTop.length);
      if (!n) { toast(getTop.length ? `${first} braucht keinen deiner Doppelten. Wähl selbst aus.` : `${first} hat nichts, was dir fehlt.`); return; }
      give.splice(0, give.length, ...giveTop.slice(0, n));
      want.splice(0, want.length, ...getTop.slice(0, n));
      sfx('shine', 0.5); update();
    }

    async function review() {
      const ok = await new Promise((res) => modal((box, close) => {
        const hgt = innerHeight < 520 ? 58 : 92;
        const row = (ids) => h('div.offer-strip.big', {}, ids.map((id) => stickerThumb(id, { forceShow: true, height: hgt })));
        box.classList.add('trade-review');
        box.append(
          h('div.tr-scroll', {},
            h('div.display', { style: { fontSize: '24px' } }, parent ? 'Gegenangebot senden?' : 'Angebot senden?'),
            h('small.muted', {}, `an ${p.name || 'Mitglied'} · getauscht wird erst, wenn ${first} annimmt`),
            h('div.tr-sides', {},
              h('div', {}, h('div.label', {}, `DU GIBST (${give.length})`), row(give)),
              h('div', {}, h('div.label', { style: { color: 'var(--lime, #8cff6b)' } }, `DU BEKOMMST (${want.length})`), row(want)))),
          h('div.tr-actions', {},
            h('button.btn.ghost', { onclick: () => { close(); res(false); } }, 'Ändern'),
            h('button.btn', { onclick: () => { close(); res(true); } }, 'Jetzt senden')));
      }, { closable: false }));
      if (!ok) return;
      try {
        trades = await rpc('create_trade_multi', { p_to: p.id, p_give: give, p_want: want, p_parent: parent });
        toast(parent ? 'Gegenangebot gesendet!' : 'Angebot gesendet!'); sfx('pop');
        tab = 'offers'; render();
      } catch (e) { toast(errText(e)); }
    }

    clear(view).append(
      h('div.builder-top', {},
        h('button.iconbtn', { onclick: render, 'aria-label': 'Zurück' }, '‹'),
        h('div.grow', {}, h('div.display', { style: { fontSize: '24px' } }, (parent ? 'Gegenangebot an ' : 'Tausch mit ') + (p.name || 'Mitglied')),
          h('small.muted', {}, 'Tippe an, was du willst und was du gibst – je bis zu 5.')),
        getTop.length && giveTop.length && !parent ? h('button.btn.small', { onclick: suggest }, '✨ Vorschlag') : null),
      h('div.bcols', {}, section(`1 · Was willst du von ${first}?`, `Doppelte von ${first}`, getTop, getRest, 'want', 'Weitere Doppelte, die du schon hast',
        `${first} hat keine Doppelten, die dir fehlen.`),
      section('2 · Was gibst du dafür?', 'Deine Doppelten', giveTop, giveRest, 'give', 'Deine weiteren Doppelten',
        mine.length ? `${first} hat schon alle deine Doppelten – du kannst trotzdem bei «weitere» welche wählen.` : 'Du hast keine doppelten Sticker.')),
      bar);
    // Vorbelegte, die eingeklappt sind, sichtbar machen
    if (preset) for (const [side, arr] of [['give', give], ['want', want]]) for (const id of arr) { const d = cells[side].get(id)?.closest('details'); if (d) d.open = true; }
    update();
  }

  root.append(header('Tauschen', { right: h('button.btn.ghost.small', { onclick: load }, '↻') }), body);
  load();
  return root;
}
