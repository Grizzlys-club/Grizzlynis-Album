// Admin: Geschenke schicken (z. B. zum Geburtstag), Inhalt des nächsten Päckli festlegen, Übersicht.
// Alles läuft über Server-Funktionen, die bei jedem Aufruf Admin + Zwei-Faktor prüfen.
import { h, clear, toast, confirmBox, sfx, guard } from './ui.js?v=1798058852';
import { rpc } from './sb.js?v=1798058852';
import { S, meta, errText } from './store.js?v=1798058852';
import { stickerThumb } from './components.js?v=1798058852';
import { isAlbum, isGoldV, GOLDV, dispNo, ONE_OF_ONE } from './data.js?v=1798058852';

const KINDS = [
  ['gold', '⭐', 'Gold-Sticker', 'zufällig, zuerst solche, die fehlen', 10],
  ['holo', '🌈', 'Holo-Teamfoto', 'zufällig', 10],
  ['legend', '🔥', 'Legende', 'zufällig', 10],
  ['camp', '⛰️', 'Camp-Sticker', 'zufällig', 10],
  ['stickers', '🎴', 'Bestimmte Sticker', 'du wählst genau aus (bis 20)', 1],
  ['packs', '📦', 'Päckli', 'normale Päckli', 20],
  ['special', '👑', 'Spezial-Päckli', 'mit garantiertem Spezial-Sticker', 20],
  ['coins', '🪙', 'Grizzlys-Coins', 'Spielgeld für den Shop', 1000],
  ['wheel', '🎡', 'Glücksrad-Dreh', 'Extra-Dreh', 10],
  ['mega', '💎', 'Mega-Glücksrad', 'Mega-Dreh', 10],
];
const KIND_NAME = Object.fromEntries(KINDS.map((k) => [k[0], k[2]]));
const TEMPLATES = ['Alles Gute zum Geburtstag!', 'Danke für deinen Einsatz!', 'Gratuliere zum Sieg!', 'Eine kleine Überraschung für dich'];
const fmt = (d) => (d ? new Date(d).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '–');

/** Lesbarer Name eines Stickers für Admins: «Nr. 173 · Name», «Gold 84 · Name», «Raphael Moor» … */
export function stickerLabel(id) {
  const m = meta(id);
  if (isGoldV(id)) return `Gold ${dispNo(id - GOLDV)} · ${meta(id - GOLDV).caption || ''}`;
  if (isAlbum(id)) return `Nr. ${dispNo(id)} · ${m.caption || ''}`;
  return `${m.full_name || m.caption || 'Spezial'} (${m.kind})`;
}

/** Auswahl von Stickern mit Suche (Nummer oder Name). */
function picker(max, onChange) {
  const chosen = [];
  const input = h('input.input', { placeholder: 'Nummer oder Name suchen, z. B. 173, Gold 84, Raphael …', autocomplete: 'off' });
  const results = h('div.ag-results');
  const picked = h('div.ag-picked');
  function all() {
    return [...S.meta.values()].filter((m) => m.has_image !== false && m.kind !== 'retired').map((m) => m.id);
  }
  function search() {
    const q = input.value.trim().toLowerCase();
    clear(results);
    if (!q) return;
    const gold = /^g(old)?\s*(\d+)$/.exec(q), num = /^\d+$/.test(q) ? Number(q) : null;
    let ids = all().filter((id) => {
      if (gold) return isGoldV(id) && dispNo(id - GOLDV) === Number(gold[2]);
      if (num != null) return !isGoldV(id) && (isAlbum(id) ? dispNo(id) === num : id === num);
      return stickerLabel(id).toLowerCase().includes(q);
    }).slice(0, 18);
    if (!ids.length) { results.append(h('div.muted', {}, 'Nichts gefunden')); return; }
    results.append(...ids.map((id) => h('button.ag-res', { onclick: () => add(id) }, stickerThumb(id, { forceShow: true, number: false }), h('small', {}, stickerLabel(id)))));
  }
  function add(id) {
    if (chosen.length >= max) { toast(`Höchstens ${max}`); return; }
    chosen.push(id); draw(); onChange(chosen.slice());
  }
  function draw() {
    clear(picked).append(...chosen.map((id, k) => h('button.ag-chip', { onclick: () => { chosen.splice(k, 1); draw(); onChange(chosen.slice()); }, title: 'Entfernen' }, stickerLabel(id), h('b', {}, ' ✕'))),
      chosen.length ? null : h('span.muted', {}, 'Noch nichts gewählt'));
  }
  input.addEventListener('input', search);
  draw();
  return { el: h('div.ag-picker', {}, input, results, h('div.label', { style: { margin: '8px 0 4px' } }, `GEWÄHLT (max. ${max})`), picked), reset: () => { chosen.length = 0; draw(); input.value = ''; search(); } };
}

function memberSelect(members, onPick) {
  const sel = h('select.input', { onchange: () => onPick(sel.value) }, h('option', { value: '' }, '– Mitglied wählen –'),
    ...members.map((m) => h('option', { value: m.id }, `${m.name || 'Ohne Name'} · ${m.pasted} Sticker · ${m.coins || 0} Coins`)));
  return sel;
}

export async function giftsPanel(box) {
  const [ov, gifts] = await Promise.all([rpc('admin_overview'), rpc('admin_gift_overview')]);
  const members = ov.members || [];
  clear(box);

  // ---------------- Geschenk schicken
  let who = '', kind = 'gold', ids = [];
  const amount = h('input.input', { type: 'number', min: 1, max: 10, value: 1, style: { width: '110px' } });
  const msg = h('input.input', { maxlength: 200, placeholder: 'Nachricht (erscheint beim Auspacken)' });
  const pick = picker(20, (x) => { ids = x; });
  const pickWrap = h('div', { style: { display: 'none' } }, pick.el);
  const kindBox = h('div.ag-kinds');
  function drawKinds() {
    clear(kindBox).append(...KINDS.map(([k, ic, name, sub, max]) => h('button.ag-kind' + (k === kind ? '.on' : ''), {
      onclick: () => { kind = k; amount.max = max; if (Number(amount.value) > max) amount.value = max; pickWrap.style.display = k === 'stickers' ? '' : 'none'; amount.disabled = k === 'stickers'; drawKinds(); },
    }, h('span.ic', {}, ic), h('b', {}, name), h('small', {}, sub))));
  }
  drawKinds();
  const send = h('button.btn.gold', { onclick: guard(async () => {
    if (!who) return toast('Bitte zuerst ein Mitglied wählen');
    if (kind === 'stickers' && !ids.length) return toast('Bitte Sticker auswählen');
    const name = (members.find((m) => m.id === who) || {}).name || 'Mitglied';
    const what = kind === 'stickers' ? ids.map(stickerLabel).join(', ') : `${amount.value} × ${KIND_NAME[kind]}`;
    if (!(await confirmBox(`Geschenk an ${name}?`, `${what}${msg.value ? `\n«${msg.value}»` : ''}\nEs erscheint beim nächsten Öffnen der App als Überraschung.`, 'Schicken'))) return;
    try {
      await rpc('admin_gift', { p_user: who, p_kind: kind, p_amount: kind === 'stickers' ? 1 : Number(amount.value), p_ids: kind === 'stickers' ? ids : null, p_message: msg.value || null });
      sfx('win'); toast('Geschenk verschickt!'); pick.reset(); msg.value = ''; giftsPanel(box);
    } catch (e) { toast(errText(e)); }
  }) }, '🎁 Geschenk schicken');

  // ---------------- Nächstes Päckli festlegen
  let nWho = '', nIds = [];
  const nPick = picker(5, (x) => { nIds = x; });
  const nSave = h('button.btn', { onclick: guard(async () => {
    if (!nWho) return toast('Bitte ein Mitglied wählen');
    if (!nIds.length) return toast('Bitte 1 bis 5 Sticker wählen');
    try { await rpc('admin_set_next_pack', { p_user: nWho, p_ids: nIds }); sfx('pop'); toast('Gespeichert: kommt im nächsten Päckli'); giftsPanel(box); } catch (e) { toast(errText(e)); }
  }) }, 'Im nächsten Päckli verstecken');

  box.append(
    h('div.ag-grid', {},
      h('section.panel.ag-card', {},
        h('div.display', { style: { fontSize: '24px' } }, 'Geschenk schicken'),
        h('div.muted.small', {}, 'Zum Geburtstag, als Belohnung oder einfach so. Das Mitglied packt es beim nächsten Öffnen aus.'),
        h('div.label', {}, 'FÜR WEN'), memberSelect(members, (v) => { who = v; }),
        h('div.label', {}, 'WAS'), kindBox, pickWrap,
        h('div.ag-row', {}, h('div', {}, h('div.label', {}, 'ANZAHL'), amount), h('div.grow', {}, h('div.label', {}, 'NACHRICHT'), msg)),
        h('div.ag-tpl', {}, TEMPLATES.map((t) => h('button.chip', { onclick: () => { msg.value = t; } }, t))),
        send),
      h('section.panel.ag-card', {},
        h('div.display', { style: { fontSize: '24px' } }, 'Nächstes Päckli festlegen'),
        h('div.muted.small', {}, 'Die gewählten Sticker (max. 5) kommen garantiert im nächsten Päckli dieser Person – z. B. eine Gold-Variante. Danach wieder normal.'),
        h('div.label', {}, 'FÜR WEN'), memberSelect(members, (v) => { nWho = v; }),
        nPick.el, nSave,
        (gifts.next || []).length ? h('div', {}, h('div.label', { style: { marginTop: '14px' } }, 'WARTEN GERADE'),
          ...gifts.next.map((n) => h('div.ag-line', {}, h('b', {}, n.user), h('span.muted', {}, n.ids.map(stickerLabel).join(', ')),
            h('button.btn.ghost.small', { onclick: guard(async () => { await rpc('admin_set_next_pack', { p_user: n.userId, p_ids: [] }); toast('Entfernt'); giftsPanel(box); }) }, 'Entfernen')))) : null)),
    h('section.panel.ag-card', { style: { marginTop: '14px' } },
      h('div.display', { style: { fontSize: '22px' } }, 'Verschickte Geschenke'),
      (gifts.gifts || []).length ? h('div', {}, ...gifts.gifts.map((g) => h('div.ag-line', {},
        h('b', {}, g.user), h('span', {}, g.kind === 'stickers' ? g.ids.map(stickerLabel).join(', ') : `${g.amount} × ${KIND_NAME[g.kind] || g.kind}`),
        h('span.muted', {}, g.message ? `«${g.message}»` : ''), h('span.muted.small', {}, fmt(g.at)),
        g.opened ? h('span.chip.lime', {}, 'ausgepackt') : h('button.btn.ghost.small', { onclick: guard(async () => {
          if (!(await confirmBox('Geschenk zurückziehen?', 'Es wurde noch nicht ausgepackt.', 'Zurückziehen', true))) return;
          await rpc('admin_cancel_gift', { p_id: g.id }); toast('Zurückgezogen'); giftsPanel(box);
        }) }, 'Zurückziehen')))) : h('div.muted', {}, 'Noch keine Geschenke verschickt.')));
}

export async function overviewPanel(box) {
  const ov = await rpc('admin_overview');
  clear(box).append(
    h('div.ag-grid', {},
      h('section.panel.ag-card', {}, h('div.display', { style: { fontSize: '22px' } }, 'Seltenste Sticker'),
        h('div.muted.small', {}, 'So viele Mitglieder haben diesen Sticker'),
        ...(ov.rarest || []).map((r) => h('div.ag-line', {}, h('b', {}, `Nr. ${dispNo(r.id)}`), h('span', {}, r.caption || ''), h('span.chip', {}, String(r.owners))))),
      h('section.panel.ag-card', {}, h('div.display', { style: { fontSize: '22px' } }, 'Shop & Coins'),
        h('div.ag-line', {}, h('span', {}, 'Coins bei allen zusammen'), h('b', {}, String(ov.coinsTotal || 0))),
        h('div.ag-line', {}, h('span', {}, 'Offene Geschenke'), h('b', {}, String(ov.giftsOpen || 0))),
        h('div.label', { style: { marginTop: '10px' } }, 'GEKAUFT'),
        ...Object.entries(ov.shop || {}).sort((a, b) => b[1] - a[1]).map(([k, n]) => h('div.ag-line', {}, h('span', {}, k), h('b', {}, String(n)))))),
    h('section.panel.ag-card', { style: { marginTop: '14px' } }, h('div.display', { style: { fontSize: '22px' } }, 'Mitglieder'),
      h('div.ag-table', {}, h('div.ag-tr.head', {}, h('span', {}, 'Name'), h('span', {}, 'Eingeklebt'), h('span', {}, 'Päckli'), h('span', {}, 'Coins'), h('span', {}, 'Zuletzt da')),
        ...(ov.members || []).map((m) => h('div.ag-tr', {}, h('b', {}, m.name || '–'), h('span', {}, String(m.pasted)), h('span', {}, String(m.packs ?? 0)), h('span', {}, String(m.coins ?? 0)),
          h('span', {}, m.last_day ? new Date(m.last_day).toLocaleDateString('de-CH') : '–'))))));
}
void ONE_OF_ONE;
