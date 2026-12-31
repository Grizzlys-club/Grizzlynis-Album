// Admin-Bereich: nur mit Zwei-Faktor-Anmeldung. Die Datenbank prueft das bei JEDEM Aufruf selbst.
import { h, clear, toast, confirmBox, modal, sfx, guard } from './ui.js?v=1798722646';
import { rpc, uploadImage, listImages } from './sb.js?v=1798722646';
import { errText } from './store.js?v=1798722646';
import { header } from './components.js?v=1798722646';
import { clearImages } from './images.js?v=1798722646';
import { statsPanel, eventsPanel } from './social.js?v=1798722646';
import { economyPanel, shopPanel, coinsPanel, marketPanel, auditPanel } from './admin2.js?v=1798722646';
import { ico } from './icons.js?v=1798722646';
import { giftsPanel, overviewPanel } from './admingifts.js?v=1798722646';

const P2 = { play: (b) => import('./admin3.js?v=1798722646').then((m) => m.playPanel(b)), economy: economyPanel, shop: shopPanel, coins: coinsPanel, market: marketPanel, audit: auditPanel };
const REL = { spieler: 'Spieler/in', eltern: 'Elternteil', trainer: 'Trainer/in', andere: 'Andere', '': '–' };
const fmt = (d) => d ? new Date(d).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }) : '–';

export function adminScreen(nav, opts = {}) {
  const root = h('div.screen');
  let tab = 'requests';
  const seg = h('nav.adm-nav', { 'aria-label': 'Admin-Bereiche' });
  const body = h('div.page.scroll');
  root.append(header('Admin', { back: () => nav('more') }), h('div.adm', {}, seg, body));
  body.classList.add('admin-body');
  let users = [], changes = [];

  const tabs = [['Mitglieder', [['requests', 'inbox', 'Anfragen'], ['members', 'team', 'Mitglieder'], ['gifts', 'gift', 'Geschenke'], ['codes', 'ticket', 'Codes']]],
    ['Spiel', [['economy', 'gear', 'Steuerung'], ['events', 'calendar', 'Events'], ['play', 'scoreboard', 'Matches & Boss'], ['images', 'image', 'Bilder']]],
    ['Coins', [['shop', 'shop', 'Shop'], ['coins', 'coin', 'Coins'], ['market', 'scale', 'Marktplatz']]],
    ['Einblick', [['overview', 'eye', 'Übersicht'], ['stats', 'trophy', 'Statistik'], ['audit', 'shield', 'Sicherheit'], ['log', 'scroll', 'Protokoll']]]];
  if (tabs.some(([, L]) => L.some(([k]) => k === opts.tab))) tab = opts.tab;
  function renderTabs() {
    const pending = users.filter((u) => u.status === 'pending').length + changes.length, x = seg.scrollLeft, y = seg.scrollTop;
    clear(seg).append(...tabs.map(([g, L]) => h('div.adm-g', {}, h('small', {}, g), L.map(([k, i, l]) => h('button' + (tab === k ? '.on' : ''), { 'data-tab': k, 'aria-current': tab === k ? 'page' : null, onclick: () => { tab = k; body.scrollTop = 0; render(); } }, ico(i), h('span', {}, l), k === 'requests' && pending ? h('b.adm-n', {}, String(pending)) : null)))));
    seg.scrollLeft = x; seg.scrollTop = y; const on = seg.querySelector('.on'); if (on && seg.isConnected) { const a = on.getBoundingClientRect(), b = seg.getBoundingClientRect(); if (a.left < b.left || a.right > b.right) seg.scrollLeft += a.left - b.left - 20; if (a.top < b.top || a.bottom > b.bottom) seg.scrollTop += a.top - b.top - 20; }
  }

  let seq = 0;
  async function render() {
    const my = ++seq, t = tab;
    renderTabs();
    clear(body).append(h('div.muted', {}, 'Lade …'));
    try {
      if (t === 'requests' || t === 'members') {
        const [u, ch] = await Promise.all([rpc('admin_users'), t === 'requests' ? rpc('admin_profile_changes').catch(() => []) : []]);
        if (my !== seq) return; users = u; changes = ch; renderTabs(); renderUsers();
      }
      else if (t === 'codes') { const c = await rpc('admin_codes'); if (my === seq) renderCodes(c); }
      else if (t === 'images') renderImages();
      else if (t === 'stats') { if (my === seq) await statsPanel(body); }
      else if (t === 'events') { if (my === seq) await eventsPanel(body); }
      else if (t === 'gifts') { if (my === seq) await giftsPanel(body); }
      else if (P2[t]) { if (my === seq) await P2[t](body); }
      else if (t === 'overview') { if (my === seq) await overviewPanel(body); }
      else { const l = await rpc('admin_log'); if (my === seq) renderLog(l); }
    } catch (e) { if (my === seq) clear(body).append(h('div.error', {}, errText(e))); }
  }

  async function setStatus(u, status) {
    const verb = { approved: 'freigeben', blocked: 'sperren', pending: 'zurück auf wartend setzen' }[status];
    if (status !== 'approved' && !(await confirmBox(`${u.name || u.email} ${verb}?`, status === 'blocked' ? 'Die Person sieht sofort keine Bilder und Namen mehr.' : '', 'Ja', status === 'blocked'))) return;
    try { users = await rpc('admin_set_status', { p_user: u.id, p_status: status }); sfx('pop'); toast('Gespeichert'); renderUsers(); renderTabs(); }
    catch (e) { toast(errText(e)); }
  }

  async function decide(c, ok) {
    try { changes = await rpc('admin_decide_profile_change', { p_id: c.id, p_ok: ok }); toast(ok ? 'Name/Team geändert' : 'Abgelehnt'); sfx('pop'); users = await rpc('admin_users'); renderUsers(); renderTabs(); }
    catch (e) { toast(errText(e)); }
  }

  async function del(u) {
    if (!(await confirmBox('Konto endgültig löschen?', `${u.email} wird mit Sammlung und Angeboten gelöscht. Das kann nicht rückgängig gemacht werden.`, 'Löschen', true))) return;
    try { users = await rpc('admin_delete_user', { p_user: u.id }); toast('Gelöscht'); renderUsers(); renderTabs(); }
    catch (e) { toast(errText(e)); }
  }

  function userRow(u) {
    return h('div.row', { style: { alignItems: 'flex-start' } },
      h('div.grow', {},
        h('div', { style: { display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' } },
          h('span', { style: { fontWeight: 900 } }, u.name || '(noch kein Name)'),
          h('span.badge.' + u.status, {}, { pending: 'wartet', approved: 'freigegeben', blocked: 'gesperrt' }[u.status]),
          u.admin ? h('span.badge.approved', {}, 'Admin') : null),
        h('div.small', {}, u.email),
        h('div.small.muted', {}, `${REL[u.relation] || u.relation} · Team: ${u.team || '–'} · Anfrage: ${fmt(u.requested)} · ${u.pasted} eingeklebt`),
        u.note ? h('div.small', { style: { marginTop: '4px', fontStyle: 'italic' } }, '«' + u.note + '»') : null,
        !u.requested && u.status === 'pending' ? h('div.small.muted', {}, 'Hat das Formular noch nicht ausgefüllt.') : null),
      u.admin ? null : h('div', { style: { display: 'flex', gap: '6px', flexWrap: 'wrap', justifyContent: 'flex-end' } },
        u.status !== 'approved' ? h('button.btn.green.small', { onclick: guard(() => setStatus(u, 'approved')) }, 'Freigeben') : null,
        u.status !== 'blocked' ? h('button.btn.red.small', { onclick: () => setStatus(u, 'blocked') }, 'Sperren') : null,
        h('button.btn.ghost.small', { onclick: () => del(u) }, 'Löschen')));
  }

  function renderUsers() {
    const list = tab === 'requests' ? users.filter((u) => u.status === 'pending') : users.filter((u) => u.status !== 'pending');
    const changeBox = tab === 'requests' && changes.length ? h('div.panel', { style: { padding: '12px 14px', marginBottom: '14px' } },
      h('div.label', {}, `NAME / TEAM ÄNDERN · ${changes.length}`),
      h('div.list', { style: { marginTop: '8px' } }, changes.map((c) => h('div.row', {},
        h('div.grow', {},
          h('div', {}, h('s.muted', {}, c.old_name || '–'), ' → ', h('b', {}, c.new_name)),
          h('div.small.muted', {}, `Team: ${c.old_team || '–'} → ${c.new_team || '–'} · ${c.email}`)),
        h('button.btn.green.small', { onclick: guard(() => decide(c, true)) }, 'Freigeben'),
        h('button.btn.ghost.small', { onclick: guard(() => decide(c, false)) }, 'Ablehnen'))))) : null;
    clear(body).append(changeBox,
      tab === 'requests' ? h('p.muted', {}, 'Gib nur Personen frei, die du kennst (Spieler/innen, Eltern, Trainer/innen der Grizzlys). Erst nach der Freigabe sehen sie Fotos und Namen.') : null,
      list.length ? h('div.list', {}, list.map(userRow)) : h('div.muted', { style: { padding: '20px' } }, tab === 'requests' ? 'Keine offenen Anfragen. 👍' : 'Noch keine Mitglieder.'),
      h('button.btn.ghost.small', { style: { marginTop: '14px' }, onclick: render }, 'Aktualisieren'),
      tab === 'members' ? resetCard() : null);
  }

  // Gefahrenzone: alle Sammlungen auf 0 (Konten und Freigaben bleiben)
  function resetCard() {
    return h('div.panel.danger-zone', {},
      h('div', {},
        h('div.label', { style: { color: '#ff5a4f' } }, 'Gefahrenzone'),
        h('div', { style: { fontWeight: 900, fontSize: '17px', margin: '4px 0' } }, 'Alles zurücksetzen'),
        h('div.small.muted', {}, 'Alle starten wieder bei 0: Sticker, Päckli, Level, Challenges, Quiz, Glücksrad und Tausch-Angebote werden gelöscht. Konten und Freigaben bleiben.')),
      h('button.btn.red', { onclick: resetAll }, 'Zurücksetzen …'));
  }

  function resetAll() {
    const WORD = 'ALLES ZURÜCKSETZEN';
    modal((box, close) => {
      const inp = h('input.input', { placeholder: WORD, autocomplete: 'off', spellcheck: false, style: { textTransform: 'uppercase', marginTop: '10px' } });
      const err = h('div.error.small');
      const go = h('button.btn.red', { disabled: true }, 'Endgültig zurücksetzen');
      inp.addEventListener('input', () => { go.disabled = inp.value.trim().toUpperCase() !== WORD; });
      go.addEventListener('click', guard(async () => {
        err.textContent = '';
        try {
          const r = await rpc('admin_reset_all', { p_confirm: WORD });
          close(); sfx('pop');
          toast(`Fertig: ${r.konten} Sammlungen auf 0 gesetzt`);
          setTimeout(() => location.reload(), 1200);
        } catch (e) { err.textContent = errText(e); }
      }));
      box.append(
        h('h2.display.title', { style: { color: '#ff5a4f' } }, 'Wirklich alles zurücksetzen?'),
        h('p.muted', {}, 'Das löscht die Sammlungen ALLER Mitglieder (auch deine). Das kann nicht rückgängig gemacht werden.'),
        h('p.small', {}, 'Tippe zur Bestätigung ', h('b', {}, WORD), ' ein:'),
        inp, err,
        h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'flex-end', marginTop: '16px' } },
          h('button.btn.ghost', { onclick: close }, 'Abbrechen'), go));
      setTimeout(() => inp.focus(), 50);
    });
  }

  function renderCodes(codes) {
    const code = h('input.input', { placeholder: 'CODE z. B. MATCH-0912', maxlength: 30, style: { textTransform: 'uppercase' } });
    const packs = h('input.input', { type: 'number', min: 1, max: 10, value: 2 });
    const max = h('input.input', { type: 'number', min: 1, placeholder: 'unbegrenzt' });
    const gen = () => { const a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; const r = crypto.getRandomValues(new Uint8Array(8)); code.value = 'GRZ-' + [...r].map((x) => a[x % a.length]).join(''); };
    const save = async (c, p, active, m) => {
      try { renderCodes(await rpc('admin_save_code', { p_code: c, p_packs: +p, p_active: active, p_max: m ? +m : null })); toast('Code gespeichert'); }
      catch (e) { toast(errText(e)); }
    };
    clear(body).append(
      h('div.panel', { style: { padding: '16px', marginBottom: '14px' } },
        h('div.label', {}, 'Neuer Code'),
        h('div', { style: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr auto auto', gap: '10px', alignItems: 'end', marginTop: '10px' } },
          h('label.field', { style: { margin: 0 } }, h('span', {}, 'Code'), code),
          h('label.field', { style: { margin: 0 } }, h('span', {}, 'Päckli'), packs),
          h('label.field', { style: { margin: 0 } }, h('span', {}, 'Max. Nutzungen'), max),
          h('button.btn.ghost', { onclick: gen }, 'Zufall'),
          h('button.btn', { onclick: guard(() => save(code.value, packs.value, true, max.value)) }, 'Speichern'))),
      h('div.list', {}, codes.map((c) => h('div.row', {},
        h('div.grow', {}, h('div', { style: { fontWeight: 900, letterSpacing: '.1em' } }, c.code),
          h('div.small.muted', {}, `${c.packs} Päckli · ${c.uses}${c.max_uses ? '/' + c.max_uses : ''} eingelöst`)),
        h('span.badge.' + (c.active ? 'approved' : 'blocked'), {}, c.active ? 'aktiv' : 'aus'),
        h('button.btn.ghost.small', { onclick: () => save(c.code, c.packs, !c.active, c.max_uses) }, c.active ? 'Ausschalten' : 'Einschalten')))));
  }

  async function renderImages() {
    const status = h('div.muted', {}, 'Prüfe vorhandene Bilder …');
    const input = h('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png', style: { display: 'none' } });
    const folder = h('input', { type: 'file', multiple: true, style: { display: 'none' } });
    folder.setAttribute('webkitdirectory', '');
    const pick = h('button.btn', { onclick: () => folder.click() }, 'Ordner auswählen');
    const pick2 = h('button.btn.ghost', { onclick: () => input.click(), style: { marginLeft: '8px' } }, 'Einzelne Bilder');
    const log = h('div.small', { style: { marginTop: '10px', whiteSpace: 'pre-wrap' } });
    clear(body).append(
      h('div.panel', { style: { padding: '16px' } },
        h('div.label', {}, 'Stickerbilder hochladen'),
        h('p.muted', {}, 'Klick auf «Ordner auswählen» und wähle auf deinem Mac den Ordner «Grizzlys Album Bilder» (im Ordner «Apps Xcode/GrizzlysAlbum»). Alle 170 Bilder werden automatisch richtig einsortiert. Sie landen nur im privaten Speicher und sind nur für freigegebene Konten sichtbar.'),
        h('p.muted.small', {}, 'Für U18, Herren und das Vereinsfoto in den Event-Stickern: «Ordner auswählen» und den Ordner «_upload_rc3» nehmen. Für die Clubfotos auf der Startseite: den Ordner «_upload_start» nehmen.'),
        pick, pick2, input, folder, h('div', { style: { marginTop: '10px' } }, status), log));
    try {
      const [a, b, c] = await Promise.all([listImages('stickers/'), listImages('spreads/'), listImages('specials/')]);
      const d = await listImages('rc3/').catch(() => []), st = await listImages('start/').catch(() => []);
      status.textContent = `Im Speicher: ${a.length} Sticker, ${b.length} Albumseiten, ${c.length} Spezialbilder (Soll: 150, 16, 4) und ${d.length} Bilder für U18, Herren und das Vereinsfoto (Soll: 44), ${st.length} Clubfotos für die Startseite (Soll: 11).`;
    } catch (e) { status.textContent = errText(e); }
    const upload = async (files) => {
      let ok = 0, skip = 0, fail = 0;
      pick.disabled = true;
      for (const f of files) {
        const n = f.name.toLowerCase();
        let path = null;
        const inStart = /(^|\/)(_upload_)?start\//.test(f.webkitRelativePath || '');   // Clubfotos für die Startseite
        const inRc3 = /(^|\/)(_upload_)?rc3\//.test(f.webkitRelativePath || '');   // Porträts U18/Herren und Vereinsfoto
        if (inStart) { if (/^\d{2}\.jpe?g$/.test(n) && !n.startsWith('02')) path = 'start/' + n.replace('.jpeg', '.jpg'); }
        else if (inRc3) { if (/^(\d{3}|club)\.jpe?g$/.test(n)) path = 'rc3/' + n.replace('.jpeg', '.jpg'); }
        else if (/^\d{3}\.jpe?g$/.test(n)) path = 'stickers/' + n.replace('.jpeg', '.jpg');
        else if (/^(spread\d+|cover|back|hall)\.jpe?g$/.test(n)) path = 'spreads/' + n.replace('.jpeg', '.jpg');
        if (!path) { skip++; continue; }
        try { await uploadImage(path, f); ok++; } catch (e) { fail++; log.textContent += `${f.name}: ${errText(e)}\n`; }
        status.textContent = `Hochgeladen: ${ok} · übersprungen: ${skip} · Fehler: ${fail} · (${ok + skip + fail}/${files.length})`;
      }
      pick.disabled = false;
      clearImages();
      toast(`${ok} Bilder hochgeladen`);
      try {
        const [a, b, c] = await Promise.all([listImages('stickers/'), listImages('spreads/'), listImages('specials/')]);
        status.textContent = `Fertig! Im Speicher: ${a.length} Sticker, ${b.length} Albumseiten, ${c.length} Spezialbilder (Soll: 150, 16, 4).`;
      } catch { /* */ }
    };
    input.addEventListener('change', () => upload([...input.files]));
    folder.addEventListener('change', () => upload([...folder.files]));
  }

  function renderLog(rows) {
    clear(body).append(h('div.list', {}, rows.map((r) => h('div.row', {},
      h('div.small.muted', { style: { width: '120px' } }, fmt(r.at)),
      h('div.grow', {}, h('b', {}, r.action), ' ', h('span.small', {}, [r.target, r.detail ? JSON.stringify(r.detail) : ''].filter(Boolean).join(' · '))),
      h('div.small.muted', {}, r.actor || '')))));
  }

  render();
  return root;
}
