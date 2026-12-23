// Admin 2.0, Teil 3: Matches und Resultate (kommen von selbst), Boss-Bär.
import { h, clear, toast, confirmBox, guard, sfx } from './ui.js?v=1798053086';
import { rpc } from './sb.js?v=1798053086';
import { errText } from './store.js?v=1798053086';
import { TEAMS } from './data.js?v=1798053086';

const local = (d) => { const x = new Date(d); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
const fmt = (d) => new Date(d).toLocaleString('de-CH', { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const card = (t, sub, ...c) => h('section.panel.ag-card', {}, h('div.display', { style: { fontSize: '22px' } }, t), sub ? h('div.muted.small', {}, sub) : null, ...c);
export async function playPanel(box) {
  let d = await rpc('admin_play'), edit = null; const go = async (fn, p, ok) => { try { d = await rpc(fn, p); sfx('pop'); toast(ok); edit = null; draw(); } catch (e) { toast(errText(e)); } };
  function form() {
    const m = edit || {}, team = h('select.input', { 'aria-label': 'Team' }, TEAMS.filter((t) => t !== 'Anderes').map((t) => h('option', { value: t, selected: t === (m.team || 'Herren') }, t))), op = h('input.input', { maxlength: 60, placeholder: 'Gegner', value: m.opponent || '' }), at = h('input.input', { type: 'datetime-local', value: m.kickoff ? local(m.kickoff) : '', 'aria-label': 'Anpfiff' }), pl = h('input.input', { maxlength: 60, placeholder: 'Halle oder Ort (freiwillig)', value: m.place || '' }), home = h('select.input', { 'aria-label': 'Heim oder auswärts' }, h('option', { value: '1', selected: m.home !== false }, 'Heimspiel'), h('option', { value: '', selected: m.home === false }, 'Auswärts')), push = h('input', { type: 'checkbox' });
    return card(edit ? 'Match ändern' : 'Neuer Match', 'Mitglieder können bis zum Anpfiff tippen.', h('div.eco-form', {}, team, op, at, home, pl, edit ? null : h('label.pl-check', {}, push, 'Allen eine Mitteilung schicken'), h('button.btn', { onclick: guard(() => { if (!at.value) return toast('Bitte Datum und Zeit wählen'); return go('admin_match_save', { p_id: edit ? edit.id : null, p_team: team.value, p_opponent: op.value, p_home: !!home.value, p_place: pl.value, p_kickoff: new Date(at.value).toISOString(), p_push: push.checked }, 'Match gespeichert'); }) }, edit ? 'Speichern' : 'Match eintragen'), edit ? h('button.btn.ghost', { onclick: () => { edit = null; draw(); } }, 'Abbrechen') : null));
  }
  function row(m) {
    const past = new Date(m.kickoff) <= new Date(), a = h('input.input', { type: 'number', min: 0, max: 60, value: m.us ?? '', 'aria-label': 'Tore Grizzlys' }), b = h('input.input', { type: 'number', min: 0, max: 60, value: m.them ?? '', 'aria-label': 'Tore Gegner' });
    return h('div.row.pl-adm', {}, h('div.grow', {}, h('b', {}, `${m.team} – ${m.opponent}`), h('div.small.muted', {}, `${fmt(m.kickoff)} · ${m.home ? 'Heim' : 'Auswärts'} · ${m.n} Tipps`)), past ? h('div.pl-res', {}, a, ':', b, h('button.btn.small', { onclick: guard(async () => { if (a.value === '' || b.value === '') return toast('Beide Zahlen eintragen'); if (!(await confirmBox(`${m.team} ${a.value}:${b.value} ${m.opponent}?`, m.us === null ? 'Alle Tipps werden sofort ausgewertet und Coins gutgeschrieben.' : 'Das Resultat wird korrigiert. Der Unterschied bei den Coins wird angepasst.', 'Ja, eintragen'))) return; await go('admin_match_result', { p_id: m.id, p_us: +a.value, p_them: +b.value }, 'Resultat eingetragen'); }) }, m.us === null ? 'Eintragen' : 'Korrigieren')) : h('button.btn.ghost.small', { onclick: () => { edit = m; draw(); box.scrollIntoView && box.scrollIntoView(); } }, 'Ändern'), h('button.btn.ghost.small', { onclick: guard(async () => { if (await confirmBox('Match löschen?', 'Alle Tipps dazu werden auch gelöscht. Schon gutgeschriebene Coins bleiben.', 'Löschen', true)) await go('admin_match_delete', { p_id: m.id }, 'Gelöscht'); }) }, 'Löschen'));
  }
  const ago = (t) => { if (!t) return 'noch nie'; const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 1 ? 'gerade eben' : m < 90 ? `vor ${m} Min.` : `vor ${Math.round(m / 60)} Std.`; };
  function auto() {
    const y = d.sync || {}, line = (k, t, s) => { const x = y[k] || {}, ok = x.ok && Date.now() - new Date(x.ok) < 864e5; return h('div.pl-sync', {}, h('i' + (ok ? '.ok' : '')), h('div.grow', {}, h('b', {}, t), h('small.muted', {}, s)), h('small', {}, ago(x.ok))); };
    return card('Resultate kommen von selbst', 'Du musst nichts eintragen. Matches, Resultate und Tipps laufen automatisch.', line('su', 'U18 und Herren', 'swiss unihockey, über die Grizzlys-Seite'), line('besj', 'U9 bis U16 und Open', `BESJ-Liga, ${d.besjN} Spiele geladen`), d.waiting ? h('small.muted', {}, `${d.waiting} gespielte Matches warten noch auf ein Resultat der Liga.`) : null, h('button.btn.ghost.small', { onclick: guard(() => go('admin_sync_now', {}, 'Abruf gestartet. In etwa 5 Minuten ist alles da.')) }, 'Jetzt abrufen'));
  }
  function draw() {
    const hp = h('input.input', { type: 'number', min: 1, value: d.boss.hp, 'aria-label': 'Leben' }), up = d.matches.filter((m) => m.us === null), old = d.matches.filter((m) => m.us !== null);
    clear(box).append(h('div.ag-grid', {}, auto(), card('Boss-Bär', `${d.boss.name}: ${d.boss.hp} von ${d.boss.max} Leben. ${d.boss.top.length} Mitglieder haben geholfen.`, d.boss.defeated ? h('span.chip.lime', {}, 'Besiegt') : h('div.pl-hp', {}, h('label.field', {}, h('span', {}, 'Leben setzen, falls er zu stark oder zu schwach ist'), hp), h('button.btn.small', { onclick: guard(() => go('admin_boss_hp', { p_hp: Math.floor(+hp.value) }, 'Boss angepasst')) }, 'Speichern'))),
      card('Zahlen', '', h('div.st-kpis', {}, h('div.st-kpi', {}, h('b', {}, String(d.tips)), h('small', {}, 'Tipps')), h('div.st-kpi', {}, h('b', {}, String(d.duels7)), h('small', {}, 'Penaltyduelle in 7 Tagen')), h('div.st-kpi', {}, h('b', {}, String(d.upgrades[0])), h('small', {}, 'Silber-Sticker')), h('div.st-kpi', {}, h('b', {}, String(d.upgrades[1])), h('small', {}, 'Diamant-Sticker'))))),
    h('div.sd-h', { style: { marginTop: '16px' } }, h('div.display', {}, 'Matches von U18 und Herren')), up.length ? h('div.list', {}, up.map(row)) : h('div.muted', {}, 'Gerade steht kein Match an.'), old.length ? h('details.pl-old', {}, h('summary', {}, `Gespielte Matches (${old.length})`), h('div.list', {}, old.map(row))) : null,
    h('details.pl-old', { open: !!edit }, h('summary', {}, edit ? 'Match ändern' : 'Zusätzlichen Match eintragen (z. B. Turnier)'), form()));
  }
  draw();
}
