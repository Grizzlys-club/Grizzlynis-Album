// Sammeln 2.0: Sticker aufwerten (Silber, Diamant), Vitrine im Profil (3D) und Sticker der Woche.
import { h, clear, toast, sfx, buzz, sparks, sleep, guard, modal, flash, confirmBox } from './ui.js?v=1798039208';
import { rpc } from './sb.js?v=1798039208';
import { S, apply, meta, count, isPasted, errText, tierOf } from './store.js?v=1798039208';
import { header, stickerThumb, showSticker, tierMark, TIERS, firstTip } from './components.js?v=1798039208';
import { stickerUrl } from './images.js?v=1798039208';
import { isAlbum, isGoldV, isWeek, weekNo, fxOf, GOLDV } from './data.js?v=1798039208';
import { holoCard } from './holo.js?v=1798039208';
import { ico } from './icons.js?v=1798039208';
import { avatar } from './social.js?v=1798039208';
import { canGL, lowPower, stage3d } from './gl.js?v=1798039208';

// ================================================================ Aufwerten
export async function upgrade(id) {
  const t = tierOf(id), need = (S.state.up || [3, 6])[t]; let r;
  if (!(await confirmBox(`Zu ${TIERS[t + 1]} aufwerten?`, `${need} deiner Doppelten werden eingeschmolzen. Der Sticker selbst bleibt dir und bekommt einen ${TIERS[t + 1]}-Rahmen. Dazu gibt es ${t ? 200 : 60} XP.`, 'Aufwerten'))) return false;
  try { r = await rpc('upgrade_sticker', { p_id: id }); } catch (e) { toast(errText(e)); return false; }
  const m = meta(id), card = h('div.up-card' + (m.landscape ? '.land' : ''), {}, stickerThumb(id, { forceShow: true, number: false, tier: t })), ov = h('div.up-ov.n' + (t + 1), {}, h('div.up-rays'), card, h('div.up-txt', {}, h('div.display', {}, TIERS[t + 1]), h('b', {}, m.full_name || m.caption || ''), h('small', {}, 'Tippen zum Schliessen')));
  document.body.append(ov); sfx('rip'); const n = Math.min(6, need), R = Math.min(innerWidth, innerHeight) * 0.62;
  await Promise.all(Array.from({ length: n }, async (_, i) => {
    const a = (i / n) * Math.PI * 2 - 1.2, g = h('div.up-ghost' + (m.landscape ? '.land' : ''), {}, stickerThumb(id, { forceShow: true, number: false, tier: t })); ov.append(g); await sleep(i * 90);
    await g.animate([{ transform: `translate(-50%,-50%) translate(${Math.cos(a) * R}px,${Math.sin(a) * R}px) rotate(${(i % 2 ? 1 : -1) * 60}deg) scale(.7)`, opacity: 0 }, { opacity: 1, offset: 0.35 }, { transform: 'translate(-50%,-50%) scale(.85)', opacity: 0.9 }], { duration: 620, easing: 'cubic-bezier(.5,0,.8,.4)', fill: 'forwards' }).finished.catch(() => 0); g.remove(); buzz(12); sfx('papier', 0.5);
  }));
  apply(r); flash(); sfx('legend'); buzz([40, 30, 120]); clear(card).append(stickerThumb(id, { forceShow: true, number: false, tier: t + 1 })); ov.classList.add('hit'); const s = card.firstChild; holoCard(s, t ? 'ultra' : fxOf(id) || 'camp');
  sparks(innerWidth / 2, innerHeight / 2, { count: 130, power: 15, colors: t ? ['#bfe9ff', '#fff', '#ffc9f2', '#d9ffe9'] : ['#e8eef5', '#fff', '#9fb0c2'] });
  await sleep(700); return new Promise((ok) => ov.addEventListener('click', () => { ov.classList.add('out'); setTimeout(() => { ov.remove(); ok(true); }, 240); dispatchEvent(new Event('grz:album-refresh')); }, { once: true }));
}

// ================================================================ Vitrine
export async function toShowcase(id) {
  const cur = S.state.showcase || [], has = cur.includes(id); if (!has && cur.length >= 6) return toast('Deine Vitrine ist voll (6 Sticker). Nimm zuerst einen heraus.');
  try { const next = has ? cur.filter((x) => x !== id) : [...cur, id]; await rpc('showcase_set', { p_ids: next }); S.state.showcase = next; sfx('paste'); toast(has ? 'Aus der Vitrine genommen' : `In deiner Vitrine (${next.length} von 6)`); } catch (e) { toast(errText(e)); }
}
const loadImg = (id) => stickerUrl(id, meta(id)).then((u) => u && new Promise((ok) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = u; })).catch(() => null);
/** Glasvitrine aus Holz und Messing mit zwei Böden; dreht sich leicht zum Finger. */
async function cabinet(host, items) {
  const st = await stage3d(host, { fov: 30, alpha: true }), { THREE, scene, camera } = st, imgs = await Promise.all(items.map(([id]) => loadImg(id)));
  if (!host.isConnected) { st.dispose(); return null; }
  scene.environmentIntensity = 0.55; const G = new THREE.Group(); scene.add(G);
  const wood = new THREE.MeshStandardMaterial({ color: 0x2a1409, roughness: 0.42, metalness: 0.05 }), back = new THREE.MeshStandardMaterial({ color: 0x17100e, roughness: 0.95 }), brass = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.25, metalness: 1 }), glass = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.03, transmission: 0, transparent: true, opacity: 0.07, metalness: 0, envMapIntensity: 2.2 });
  const box = (w, hh, d, x, y, z, m) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; G.add(o); return o; };
  const W = 5.5, H = 4.7; box(W, H, 0.12, 0, 0, -0.62, back); box(0.18, H + 0.36, 1.4, -W / 2 - 0.05, 0, 0, wood); box(0.18, H + 0.36, 1.4, W / 2 + 0.05, 0, 0, wood); box(W + 0.5, 0.24, 1.55, 0, H / 2 + 0.12, 0, wood); box(W + 0.7, 0.34, 1.7, 0, -H / 2 - 0.15, 0, wood);
  for (const y of [-0.02, -H / 2 + 0.05]) { const s = box(W, 0.06, 1.2, 0, y, 0, new THREE.MeshPhysicalMaterial({ color: 0xbfe6ea, roughness: 0.08, transparent: true, opacity: 0.35 })); s.castShadow = false; box(W, 0.025, 0.03, 0, y, 0.6, brass); }
  const pane = box(W, H, 0.02, 0, 0, 0.7, glass); pane.castShadow = false; pane.renderOrder = 9; for (const y of [H / 2 - 0.01, -H / 2 + 0.01]) box(W, 0.05, 0.05, 0, y, 0.7, brass);
  { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d'); x.fillStyle = '#d9a441'; x.fillRect(0, 0, 1024, 128); x.fillStyle = '#1a0d06'; x.font = '800 84px GrzCond, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('UNIHOCKEY AM GREIFENSEE', 512, 70, 960); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const p = new THREE.Mesh(new THREE.PlaneGeometry(2, 0.25), new THREE.MeshStandardMaterial({ map: t, metalness: 0.7, roughness: 0.35 })); p.position.set(0, -H / 2 - 0.15, 0.86); G.add(p); }
  const cards = items.map(([id, tier], i) => {
    const land = !!meta(id).landscape, w = land ? 1.62 : 1.34, hh = land ? 1.173 : 1.85, g = new THREE.Group(), row = i < 3 ? 0 : 1, n = i < 3 ? Math.min(3, items.length) : items.length - 3; g.position.set(((i % 3) - (n - 1) / 2) * 1.76, (row ? -H / 2 + 0.09 : 0.02) + hh / 2 + 0.06, -0.02); G.add(g);
    const edge = tier === 2 ? new THREE.MeshPhysicalMaterial({ color: 0xd8f2ff, metalness: 0.25, roughness: 0.04, iridescence: 1, iridescenceIOR: 1.9, emissive: 0x4a86a8, emissiveIntensity: 0.35 }) : tier === 1 ? new THREE.MeshStandardMaterial({ color: 0xdfe6ee, metalness: 1, roughness: 0.2 }) : new THREE.MeshStandardMaterial({ color: 0xf4f1ea, roughness: 0.5 });
    const b = new THREE.Mesh(new THREE.BoxGeometry(w + (tier ? 0.12 : 0.04), hh + (tier ? 0.12 : 0.04), 0.05), edge); b.castShadow = true; g.add(b);
    if (imgs[i]) { const t = new THREE.Texture(imgs[i]); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; const f = new THREE.Mesh(new THREE.PlaneGeometry(w, hh), new THREE.MeshPhysicalMaterial({ map: t, roughness: 0.32, clearcoat: tier || fxOf(id) ? 1 : 0.4, clearcoatRoughness: 0.12, envMapIntensity: 0.7 })); f.position.z = 0.027; f.userData.id = id; g.add(f); }
    const foot = new THREE.Mesh(new THREE.BoxGeometry(w * 0.7, 0.09, 0.3), brass); foot.position.y = -hh / 2 - 0.02; foot.castShadow = true; g.add(foot); return g;
  });
  for (const y of [H / 2 - 0.12, -0.12]) { const l = new THREE.Mesh(new THREE.BoxGeometry(W - 0.3, 0.03, 0.06), new THREE.MeshBasicMaterial({ color: 0xffe0b0 })); l.position.set(0, y, 0.5); G.add(l); for (const x of [-1.7, 0, 1.7]) { const p = new THREE.PointLight(0xffd9a6, 5, 4.2, 1.6); p.position.set(x, y - 0.1, 0.85); G.add(p); } }
  scene.add(new THREE.HemisphereLight(0xffffff, 0x442211, 0.55));
  st.onresize = (w, hh) => { const a = w / hh; camera.position.set(0, 0.15, Math.max(10.3, 12.4 / a)); camera.lookAt(0, -0.05, 0); camera.updateProjectionMatrix(); }; st.size();
  let tx = 0, ty = 0; const mv = (e) => { const r = host.getBoundingClientRect(); tx = ((e.clientX - r.left) / r.width - 0.5) * 0.5; ty = ((e.clientY - r.top) / r.height - 0.5) * 0.16; }; host.addEventListener('pointermove', mv, { passive: true });
  const ray = new THREE.Raycaster(); host.addEventListener('click', (e) => { const r = host.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camera); const hit = ray.intersectObjects(cards, true).find((x) => x.object.userData.id); if (hit) bigCard(hit.object.userData.id, (items.find((x) => x[0] === hit.object.userData.id) || [])[1]); });
  st.run((dt, t) => { if (!host.isConnected) { st.dispose(); return; } G.rotation.y += ((tx || Math.sin(t * 0.45) * 0.1) - G.rotation.y) * Math.min(1, dt * 4); G.rotation.x += (ty - G.rotation.x) * Math.min(1, dt * 4); cards.forEach((c, i) => { c.rotation.y = Math.sin(t * 0.8 + i * 1.3) * 0.09; }); });
  return st;
}
/** Fremder oder eigener Vitrinen-Sticker gross (ohne «Du hast ihn …») */
function bigCard(id, tier) {
  modal((box, close) => { box.classList.add('vt-big'); const c = stickerThumb(id, { forceShow: true, number: false, tier: tier || 0 }); holoCard(c, tier === 2 ? 'ultra' : fxOf(id) || (tier ? 'camp' : '')); box.append(c, h('div.display', {}, meta(id).full_name || meta(id).caption || ''), tier ? h('span.chip', {}, TIERS[tier]) : null, h('button.btn.ghost.small', { onclick: close }, 'Schliessen')); });
}
function shelf(items) { return h('div.vt-flat', {}, items.map(([id, t]) => stickerThumb(id, { forceShow: true, number: false, tier: t, onClick: () => bigCard(id, t) }))); }
function room(items) { const el = h('div.vt-room', {}); if (canGL() && !lowPower()) { el.classList.add('d3'); setTimeout(() => cabinet(el, items).catch(() => { el.classList.remove('d3'); clear(el).append(shelf(items)); }), 60); } else el.append(shelf(items)); return el; }

export function showcaseScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.vt-page', {}, h('div.muted', {}, 'Lade …')); let list = [], stages = [];
  let liking = false; const like = async (o, btn) => { if (liking) return; liking = true; try { const r = await rpc('showcase_like', { p_owner: o.id }); o.liked = r.liked; o.likes = r.likes; btn.classList.toggle('on', o.liked); btn.lastChild.textContent = String(o.likes); if (o.liked) { sfx('pop'); const q = btn.getBoundingClientRect(); sparks(q.left + q.width / 2, q.top, { count: 24, power: 6 }); } } catch (e) { toast(errText(e)); } liking = false; };
  const likeBtn = (o) => { const b = h('button.vt-like' + (o.liked ? '.on' : ''), { 'aria-label': 'Applaus', onclick: (e) => { e.stopPropagation(); like(o, b); } }, ico('thumb'), h('span', {}, String(o.likes))); return b; };
  function edit() {
    let sel = [...(S.state.showcase || [])]; const own = [...S.counts].filter(([id, v]) => v.c > 0 && v.p && !['retired', 'goldalt'].includes(meta(id).kind)).map(([id]) => id).sort((a, b) => tierOf(b) - tierOf(a) || (isAlbum(a) - isAlbum(b)) || b - a); let q = '';
    modal((box, close) => {
      box.classList.add('vt-edit'); const top = h('div.vt-sel'), grid = h('div.grid.vt-grid'), n = h('span.chip');
      const draw = () => { n.textContent = `${sel.length} von 6`; clear(top).append(...Array.from({ length: 6 }, (_, i) => sel[i] ? stickerThumb(sel[i], { forceShow: true, number: false, tier: tierOf(sel[i]), onClick: () => { sel.splice(i, 1); draw(); list2(); } }) : h('div.vt-free', {}, String(i + 1)))); };
      const list2 = () => { const L = own.filter((id) => !q || (meta(id).caption || '').toLowerCase().includes(q) || (meta(id).full_name || '').toLowerCase().includes(q)).slice(0, 90); clear(grid).append(...L.map((id) => { const el = stickerThumb(id, { lazy: true, tier: tierOf(id), onClick: () => { const k = sel.indexOf(id); if (k >= 0) sel.splice(k, 1); else if (sel.length >= 6) return toast('Es passen 6 Sticker hinein.'); else sel.push(id); sfx('tick', 0.4); el.classList.toggle('vt-on', sel.includes(id)); draw(); } }); if (sel.includes(id)) el.classList.add('vt-on'); return el; }), L.length ? null : h('div.muted', {}, own.length ? 'Nichts gefunden.' : 'Klebe zuerst Sticker ein.')); };
      box.append(h('div.vt-eh', {}, h('h2.display.title', {}, 'Meine Vitrine'), n), h('p.small.muted', {}, 'Wähle deine 6 besten eingeklebten Sticker. Freigegebene Mitglieder können deine Vitrine sehen.'), top, h('input.input', { placeholder: 'Name suchen', oninput: (e) => { q = e.target.value.trim().toLowerCase(); list2(); } }), grid,
        h('div.mk-foot', {}, h('button.btn.ghost', { onclick: close }, 'Abbrechen'), h('button.btn', { onclick: guard(async () => { try { list = await rpc('showcase_set', { p_ids: sel }); S.state.showcase = sel; sfx('win'); close(); render(); } catch (e) { toast(errText(e)); } }) }, 'Speichern'))); draw(); list2();
    });
  }
  function open(o) { modal((box, close) => { box.classList.add('vt-modal'); box.append(h('div.vt-mh', {}, avatar(o.avatar, 48), h('div.grow', {}, h('div.display', {}, o.name || 'Mitglied'), h('small.muted', {}, o.team || '')), likeBtn(o), h('button.btn.ghost.small', { onclick: close }, 'Schliessen')), room(o.items)); }); }
  function render() {
    const me = list.find((x) => x.me), rest = list.filter((x) => !x.me);
    clear(body).append(h('section.panel.vt-mine', {}, h('div.vt-mh', {}, h('div.grow', {}, h('div.display', {}, 'Meine Vitrine'), h('small.muted', {}, me ? `${me.items.length} von 6 Plätzen belegt · ${me.likes}× Applaus` : 'Zeig dem Verein deine 6 besten Sticker.')), h('button.btn.small', { onclick: edit }, me ? 'Umräumen' : 'Einrichten')), me ? room(me.items) : h('button.vt-empty', { onclick: edit }, Array.from({ length: 6 }, () => h('i')), h('span', {}, 'Tippe, um deine Vitrine einzurichten'))),
      h('div.sd-h', {}, h('div.display', {}, 'Vitrinen im Verein')), rest.length ? h('div.vt-list', {}, rest.map((o) => h('div.panel.vt-card', { role: 'button', tabindex: 0, onclick: () => open(o) }, h('div.vt-mh', {}, avatar(o.avatar, 40), h('div.grow', {}, h('b.ellip', {}, o.name || 'Mitglied'), h('small.muted', {}, o.team || '')), likeBtn(o)), h('div.vt-mini', {}, o.items.map(([id, t]) => stickerThumb(id, { forceShow: true, number: false, lazy: true, tier: t })))))) : h('div.muted', { style: { padding: '14px 2px' } }, 'Noch hat niemand sonst eine Vitrine eingerichtet.'));
  }
  async function load() { try { list = await rpc('showcases'); if (root.isConnected) render(); } catch (e) { clear(body).append(h('div.error', {}, errText(e))); } }
  root.append(header('Vitrinen'), body); void stages; load(); firstTip('vitrine', '🗄️', 'Deine Vitrine', ['Stell deine 6 besten Sticker hinter Glas aus.', 'Andere Mitglieder können sie ansehen und dir Applaus geben.', 'Aufgewertete Sticker glänzen mit Silber- oder Diamantrahmen.']); return root;
}

// ================================================================ Sticker der Woche
export function weekScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.wk-page');
  function render() {
    const w = S.state.week; if (!w) { clear(body).append(h('div.muted', {}, 'Gerade gibt es keinen Sticker der Woche.')); return; }
    const all = [...S.meta.values()].filter((m) => isWeek(m.id)).map((m) => m.id).sort((a, b) => b - a), have = count(w.id) > 0, left = Math.max(1, Math.round((new Date(w.ends + 'T00:00:00') - Date.now()) / 864e5 + 0.49)), card = h('div.wk-big', {}, stickerThumb(w.id, { forceShow: true, number: false, tier: tierOf(w.id), onClick: () => showSticker(w.id) })); holoCard(card.firstChild, 'woche');
    clear(body).append(h('section.wk-hero', {}, card, h('div.wk-txt', {}, h('div.label', {}, `KALENDERWOCHE ${weekNo(w.id)}`), h('div.display.wk-t', {}, meta(w.id).full_name || w.caption || ''), h('p', {}, `Diesen Sticker gibt es nur noch ${left === 1 ? 'heute' : left + ' Tage'}. Danach nie mehr aus dem Päckli – nur noch durch Tauschen.`),
      h('div.wk-act', {}, have ? h('span.chip.lime', {}, count(w.id) > 1 ? `Du hast ihn ${count(w.id)}×` : 'Du hast ihn') : h('span.chip', {}, 'Fehlt dir noch'), w.bought ? h('span.chip', {}, 'Diese Woche schon gekauft') : h('button.btn.gold', { disabled: (S.state.coins || 0) < w.price, onclick: guard(buy) }, `Holen für ${w.price} `, ico('coin')), h('button.btn.ghost', { onclick: () => nav('packs') }, 'Im Päckli suchen')), h('small.muted', {}, 'Mit Glück steckt er in jedem Päckli. Kaufen geht einmal pro Woche.'))),
      h('div.sd-h', {}, h('div.display', {}, 'Meine Wochen-Wand'), h('span', {}, `${all.filter((i) => count(i) > 0).length} von ${all.length}`)), h('div.grid.wk-wall', {}, all.map((id) => count(id) > 0 ? stickerThumb(id, { count: true, onClick: () => showSticker(id) }) : h('div.stk.empty.ec-lock', {}, ico('lock'), h('small', {}, 'KW ' + weekNo(id))))));
  }
  async function buy() { const w = S.state.week; if (!(await confirmBox('Sticker der Woche holen?', `Kostet ${w.price} Coins. Danach hast du noch ${(S.state.coins || 0) - w.price}.`, 'Holen'))) return; try { const r = await rpc('week_buy'); apply(r); sfx('legend'); buzz([40, 30, 80]); const { walkout } = await import('./packs.js?v=1798039208'); await walkout(r.sticker, meta(r.sticker)); render(); } catch (e) { toast(errText(e)); } }
  root.append(header('Sticker der Woche'), body); render(); void [isPasted, isGoldV, GOLDV, tierMark]; return root;
}
