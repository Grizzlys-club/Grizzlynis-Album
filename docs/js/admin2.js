// Admin 2.0: Wirtschaft, Shop-Artikel, Coins, Marktplatz, Buchungen, Sicherheits-Protokoll und Update-Modus.
// Jede Aktion prüft der Server (Admin + Zwei-Faktor); heikle Aktionen fragen hier zusätzlich nach.
import { h, clear, toast, confirmBox, modal, guard, sfx } from './ui.js?v=1798027651';
import { rpc } from './sb.js?v=1798027651';
import { errText, meta } from './store.js?v=1798027651';
import { memberNo } from './components.js?v=1798027651';
import { label } from './market.js?v=1798027651';

const fmt = (d) => (d ? new Date(d).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '–');
const NUM = [['coin_rate', 'Coins pro gesammeltem Punkt', '0 bis 5, z. B. 0.5'], ['game_rounds', 'Bezahlte Spielrunden pro Spiel und Tag', '0 bis 20'], ['game_coins', 'Höchste Belohnung pro Spielrunde', '0 bis 500'], ['dup_chance', 'Mehr Doppelte gegen Ende (%)', '0 bis 80; 0 = aus. Gilt voll erst bei fast vollem Album'], ['fusion_coins', 'Coins als Belohnung pro Fusion', '0 bis 500'], ['deal_percent', 'Rabatt der Tagesangebote (%)', '0 bis 90'], ['market_fee', 'Marktplatz-Gebühr (%)', '0 bis 50'], ['market_max', 'Offene Angebote pro Person', '1 bis 50'], ['market_min_price', 'Tiefster Preis', 'ab 1'], ['market_max_price', 'Höchster Preis', 'bis 20000']];
const FLAGS = [['shop_on', 'Shop offen'], ['market_on', 'Marktplatz offen'], ['fusion_on', 'Sticker-Fusion offen']];
const CAT = { theme: 'App-Design', homebg: 'Startseite', cover: 'Album', packfx: 'Aufreiss-Effekt', wrap: 'Folie', frame2: 'Rahmen', sound: 'Klang', effect: 'Fingereffekt', item: 'Extra' };
/** Heikle Aktion: Wort eintippen. */
export function typeConfirm(title, text, word) { return new Promise((ok) => modal((box, close) => { const i = h('input.input', { placeholder: word, autocomplete: 'off' }), b = h('button.btn.red', { disabled: true, onclick: () => { close(); ok(true); } }, 'Bestätigen'); i.addEventListener('input', () => { b.disabled = i.value.trim().toUpperCase() !== word; }); box.append(h('h2.display.title', {}, title), h('p.muted', {}, text), h('p.small', {}, 'Tippe zur Bestätigung ', h('b', {}, word), ' ein.'), i, h('div.mk-foot', {}, h('button.btn.ghost', { onclick: () => { close(); ok(false); } }, 'Abbrechen'), b)); setTimeout(() => i.focus(), 50); }, { closable: false })); }
const card = (t, sub, ...c) => h('section.panel.ag-card', {}, h('div.display', { style: { fontSize: '22px' } }, t), sub ? h('div.muted.small', {}, sub) : null, ...c);
const tile = (n, l) => h('div.st-kpi', {}, h('b', {}, String(n)), h('small', {}, l));

export async function economyPanel(box) {
  let d; const set = async (k, v) => { try { d = await rpc('admin_set', { p_key: k, p_value: String(v) }); sfx('pop'); toast('Gespeichert'); draw(); } catch (e) { toast(errText(e)); } };
  const status = await rpc('app_status').catch(() => ({})); d = await rpc('admin_v2');
  function draw() {
    const e = d.economy, on = status.maintenance;
    clear(box).append(
      card('Update-Modus', on ? 'Gerade sehen alle ausser dir «Neues Update wird gemacht».' : 'Die App ist für alle freigegebenen Mitglieder offen.', h('button.btn' + (on ? '.green' : '.red'), { onclick: guard(async () => { if (!(await typeConfirm(on ? 'Version 2.0 für alle öffnen?' : 'App für alle sperren?', on ? 'Alle freigegebenen Mitglieder kommen sofort wieder hinein und sehen zuerst die Neuigkeiten.' : 'Nur noch du kommst hinein. Alle anderen sehen den Update-Bildschirm.', on ? 'ÖFFNEN' : 'SPERREN'))) return; try { await rpc('admin_set_maintenance', { p_on: !on }); status.maintenance = !on; toast(on ? 'Version 2.0 ist für alle offen' : 'App ist gesperrt'); draw(); } catch (x) { toast(errText(x)); } }) }, on ? 'Für alle öffnen' : 'Update-Modus einschalten')),
      h('div.st-kpis', {}, tile(e.coins, 'Coins im Umlauf'), tile(e.earned7, 'verdient in 7 Tagen'), tile(e.spent7, 'ausgegeben in 7 Tagen'), tile(e.sales7, 'Marktverkäufe in 7 Tagen')),
      h('div.ag-grid', {}, card('Schalter', 'Wirken sofort für alle.', ...FLAGS.map(([k, l]) => h('div.set-row', {}, h('span'), h('div', {}, h('b', {}, l)), h('button.switch' + (d.settings[k] ? '.on' : ''), { 'aria-label': l, onclick: guard(() => set(k, !d.settings[k])) }, h('i'))))),
        card('Preise und Belohnungen', 'Wirkt sofort für alle.', ...NUM.map(([k, l, tip]) => { const i = h('input.input', { value: d.settings[k], inputmode: 'decimal', 'aria-label': l }); return h('div.eco-row', {}, h('div', {}, h('b', {}, l), h('small.muted', {}, tip)), i, h('button.btn.small', { onclick: guard(() => set(k, i.value.trim().replace(',', '.'))) }, 'Speichern')); }))));
  }
  draw();
}
export async function shopPanel(box) {
  let d = await rpc('admin_v2'), cat = 'theme';
  const save = async (i, p, a, u, s) => { try { d = await rpc('admin_shop_item', { p_id: i.id, p_price: p, p_active: a, p_until: u, p_stock: s }); sfx('pop'); toast('Gespeichert'); draw(); } catch (e) { toast(errText(e)); } };
  function draw() {
    clear(box).append(h('div.seg', { style: { marginBottom: '10px', flexWrap: 'wrap' } }, Object.entries(CAT).map(([k, l]) => h('button' + (k === cat ? '.on' : ''), { onclick: () => { cat = k; draw(); } }, l))), h('div.muted.small', { style: { margin: '0 0 8px' } }, '«Bis» und «Stück» leer lassen = unbegrenzt. Mit Datum oder Stückzahl wird der Artikel als limitiert angezeigt.'),
      h('div.list', {}, d.items.filter((i) => i.cat === cat).map((i) => { const p = h('input.input', { type: 'number', min: 1, value: i.price, 'aria-label': 'Preis' }), u = h('input.input', { type: 'date', value: i.until ? String(i.until).slice(0, 10) : '', 'aria-label': 'Bis' }), s = h('input.input', { type: 'number', min: 0, value: i.stock ?? '', placeholder: '∞', 'aria-label': 'Stück' }); const go = (a) => save(i, Math.floor(+p.value), a, u.value ? new Date(u.value + 'T23:59:59').toISOString() : null, s.value === '' ? null : Math.floor(+s.value));
        return h('div.row.shopadm' + (i.active ? '' : '.off'), {}, h('div.grow', {}, h('b', {}, i.name), h('div.small.muted', {}, `${i.sold}× verkauft${i.active ? '' : ' · ausgeblendet'}`)), h('label', {}, h('small', {}, 'Preis'), p), h('label', {}, h('small', {}, 'Bis'), u), h('label', {}, h('small', {}, 'Stück'), s), h('button.btn.small', { onclick: guard(() => go(i.active)) }, 'Speichern'), h('button.btn.ghost.small', { onclick: guard(() => go(!i.active)) }, i.active ? 'Ausblenden' : 'Einblenden')); })));
  }
  draw();
}
const WHY = { shop: 'Shop', xp: 'Punkte', spiel: 'Mini-Spiel', verkauf: 'Verkauf', kauf: 'Kauf', gebot: 'Gebot', 'gebot-zurueck': 'Gebot zurück', admin: 'Admin', geschenk: 'Geschenk', fusion: 'Fusion', start: 'Start' };
export async function coinsPanel(box) {
  const [a, ov] = await Promise.all([rpc('admin_v2'), rpc('admin_overview')]); let d = a, q = '';
  const who = h('select.input', {}, h('option', { value: '' }, '– Mitglied wählen –'), (ov.members || []).map((m) => h('option', { value: m.id }, `${m.name || 'Ohne Name'} · ${m.coins || 0} Coins`))), n = h('input.input', { type: 'number', placeholder: 'z. B. 200 oder -50' }), note = h('input.input', { maxlength: 80, placeholder: 'Grund (steht im Protokoll)' }), list = h('div.hist');
  const drawL = () => clear(list).append(...d.log.filter((r) => !q || (r.name || '').toLowerCase().includes(q) || (WHY[r.reason] || r.reason).toLowerCase().includes(q)).map((r) => h('div', {}, h('div', {}, h('b', {}, r.name || 'Mitglied'), h('div.small.muted', {}, `${WHY[r.reason] || r.reason}${r.ref ? ' · ' + r.ref : ''} · ${fmt(r.at)}`)), h('span.' + (r.delta > 0 ? 'plus' : 'minus'), {}, (r.delta > 0 ? '+' : '−') + Math.abs(r.delta)), h('span.small.muted', {}, `Stand ${r.balance}`))));
  clear(box).append(card('Coins geben oder abziehen', 'Höchstens 5000 auf einmal. Die Person sieht es in ihrem Verlauf.', h('div.eco-form', {}, who, n, note, h('button.btn', { onclick: guard(async () => { const v = Math.trunc(+n.value); if (!who.value || !v) return toast('Mitglied und Menge angeben'); if (!(await confirmBox(`${v > 0 ? v + ' Coins geben' : -v + ' Coins abziehen'}?`, who.selectedOptions[0].textContent, 'Ja', v < 0))) return; try { d = await rpc('admin_coins', { p_user: who.value, p_delta: v, p_note: note.value }); toast('Gebucht'); n.value = ''; note.value = ''; drawL(); } catch (e) { toast(errText(e)); } }) }, 'Buchen'))),
    h('div', { style: { height: '14px' } }), card('Alle Buchungen', 'Die letzten 150.', h('input.input', { placeholder: 'Name oder Art suchen', oninput: (e) => { q = e.target.value.trim().toLowerCase(); drawL(); } }), list)); drawL();
}
export async function marketPanel(box) {
  let d = await rpc('admin_v2'); const ST = { offen: 'offen', verkauft: 'verkauft', zurueck: 'zurückgezogen', abgelaufen: 'abgelaufen' };
  const draw = () => clear(box).append(card('Marktplatz', 'Die letzten 80 Angebote. Beim Entfernen gehen Sticker und reservierte Coins zurück.', h('div.hist', {}, d.market.length ? d.market.map((l) => h('div', {}, h('div', {}, h('b', {}, `${label(l.sticker)} · ${meta(l.sticker).caption || ''}`), h('div.small.muted', {}, `${l.seller} · ${l.mode === 'fix' ? 'Festpreis' : 'Auktion'} · ${ST[l.status]} · ${fmt(l.at)}`)), h('b', {}, `${l.sold || l.bid || l.price}`), l.status === 'offen' ? h('button.btn.red.small', { onclick: guard(async () => { if (!(await confirmBox('Angebot entfernen?', 'Sticker und Gebote gehen zurück.', 'Entfernen', true))) return; try { d = await rpc('admin_market_remove', { p_id: l.id }); toast('Entfernt'); draw(); } catch (e) { toast(errText(e)); } }) }, 'Entfernen') : h('span'))) : h('span.muted', {}, 'Noch keine Angebote.'))));
  draw();
}
const ACT = { konto_erstellt: 'Konto erstellt', alles_zurueckgesetzt: 'Alles zurückgesetzt', admin: 'Admin', status: 'Status geändert', code: 'Code gespeichert', event: 'Event geändert', einstellung: 'Einstellung geändert', shop: 'Shop-Artikel geändert', coins: 'Coins gebucht', markt: 'Angebot entfernt', profil: 'Profil ergänzt', wartung: 'Update-Modus', approved: 'Freigegeben', blocked: 'Gesperrt', geschenk: 'Geschenk' };
export async function auditPanel(box) {
  const [d, u] = await Promise.all([rpc('admin_v2'), rpc('admin_users')]); let q = ''; const res = h('div.hist');
  const find = () => { const k = q.replace(/^GR-?/i, '').toUpperCase(); clear(res); if (k.length < 2) return; res.append(...u.filter((x) => memberNo(x.id).slice(3).startsWith(k) || (x.name || '').toUpperCase().includes(k)).slice(0, 8).map((x) => h('div', {}, h('div', {}, h('b', {}, x.name || x.email), h('div.small.muted', {}, x.team || '–')), h('b', {}, memberNo(x.id)), h('span')))); };
  clear(box).append(card('Wasserzeichen zuordnen', 'Auf grossen Stickern steht die Mitgliedsnummer statt des Namens. Taucht ein Foto irgendwo auf, findest du hier heraus, von welchem Konto es kommt.', h('input.input', { placeholder: 'z. B. GR-4F0A12', oninput: (e) => { q = e.target.value.trim(); find(); } }), res), h('div', { style: { height: '14px' } }),
    card('Sicherheits-Protokoll', 'Die letzten 80 Admin-Aktionen.', h('div.hist', {}, d.audit.map((a) => h('div', {}, h('div', {}, h('b', {}, ACT[a.action] || a.action), h('div.small.muted', {}, [a.wen, a.detail && Object.keys(a.detail).length ? Object.entries(a.detail).filter(([, v]) => v !== null && v !== '').map(([k, v]) => `${k}: ${typeof v === 'object' ? JSON.stringify(v) : v}`).join(', ') : ''].filter(Boolean).join(' · '))), h('span.small.muted', {}, fmt(a.at || a.created_at)), h('span'))))));
}
