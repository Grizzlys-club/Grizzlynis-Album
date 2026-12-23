// Mitteilungen: In-App-Meldungen + System-Mitteilungen (wenn erlaubt), mit Einstellungen pro Art.
// Prueft regelmaessig: neue Tausch-Angebote, angenommene Tausche, neue Paeckli, Club-News, Events.
import { h, clear, toast, sfx, modal } from './ui.js?v=1798044513';
import { rpc } from './sb.js?v=1798044513';
import { S, apply, meta } from './store.js?v=1798044513';
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=1798044513';

const KEY = 'grz.notify';
export const TYPES = [
  ['trade', '⇄', 'Tausch & Duelle', 'Angebote, Marktplatz, Auktionen und Quiz-Duelle'],
  ['packs', '🎁', 'Päckli-Erinnerung', 'Einmal am Morgen, nur wenn du noch nicht da warst'],
  ['events', '🎄', 'Events', 'Wenn ein neues Event startet'],
];
let prefs = { trade: true, packs: true, news: false, events: true, system: false };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch { /* */ }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* */ } };
export const getPrefs = () => ({ ...prefs });

let inbox = [];
try { inbox = JSON.parse(localStorage.getItem(KEY + '.inbox') || '[]'); } catch { /* */ }
const listeners = new Set();
export const onInbox = (fn) => { listeners.add(fn); return () => listeners.delete(fn); };
export const unread = () => inbox.filter((n) => !n.read).length;
function saveInbox() { inbox = inbox.slice(0, 40); try { localStorage.setItem(KEY + '.inbox', JSON.stringify(inbox)); } catch { /* */ } listeners.forEach((f) => f()); }

let swReg = null;
const swReady = 'serviceWorker' in navigator
  ? navigator.serviceWorker.register('sw.js').then((r) => { swReg = r; return r; }).catch(() => null) : Promise.resolve(null);
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'nav' && /^[a-z]{2,12}$/.test(e.data.route || '') && goTo) goTo(e.data.route);
});

// ---------------------------------------------------------------- Echte Push-Mitteilungen
export const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const b64 = (s) => { const p = '='.repeat((4 - (s.length % 4)) % 4); const r = atob((s + p).replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(r, (c) => c.charCodeAt(0)); };
const serverPrefs = () => ({ trade: prefs.trade, packs: prefs.packs, news: true, events: prefs.events });

export async function pushStatus() {
  if (!pushSupported()) return 'nein';
  const reg = await swReady; if (!reg) return 'nein';
  const sub = await reg.pushManager.getSubscription();
  return sub && Notification.permission === 'granted' ? 'an' : 'aus';
}
async function publicKey() {
  let k = await rpc('push_public_key');
  if (!k) {   // Beim allerersten Mal erzeugt der Versand-Dienst die Schluessel selbst
    await fetch(SUPABASE_URL + '/functions/v1/push', { method: 'POST', headers: { apikey: SUPABASE_KEY, 'Content-Type': 'application/json' }, body: '{}' }).catch(() => {});
    k = await rpc('push_public_key');
  }
  return k;
}
export async function enablePush() {
  if (!pushSupported()) throw new Error(/iPhone|iPad/.test(navigator.userAgent) ? 'ios_homescreen' : 'push_nicht_moeglich');
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') throw new Error('push_verboten');
  const reg = await swReady; if (!reg) throw new Error('push_nicht_moeglich');
  const key = await publicKey(); if (!key) throw new Error('push_server');
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options && sub.options.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey), want = b64(key);
    if (cur.length !== want.length || cur.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  await rpc('push_subscribe', { p_sub: sub.toJSON(), p_prefs: serverPrefs() });
  prefs.system = true; save();
  return true;
}
/** Wartende Personen: nur die Meldung «Zugang freigeschaltet». */
export async function waitingPush() {
  const perm = await Notification.requestPermission(); if (perm !== 'granted') throw new Error('push_verboten');
  const reg = await swReady; if (!reg) throw new Error('push_nicht_moeglich');
  const key = await publicKey(); if (!key) throw new Error('push_server');
  const sub = await reg.pushManager.getSubscription() || await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64(key) });
  await rpc('push_subscribe_waiting', { p_sub: sub.toJSON() });
}
export const pushError = (e) => { const m = String(e.message || e); return m.includes('push_verboten') ? 'Mitteilungen sind im Browser blockiert. Erlaube sie in den Einstellungen des Browsers.' : 'Mitteilungen gehen auf diesem Gerät gerade nicht. Diese Seite prüft trotzdem alle 20 Sekunden.'; };
export async function disablePush() {
  const reg = await swReady; const sub = reg && await reg.pushManager.getSubscription();
  if (sub) { try { await rpc('push_unsubscribe', { p_endpoint: sub.endpoint }); } catch { /* */ } await sub.unsubscribe(); }
  prefs.system = false; save();
}
async function syncPrefs() {
  try { const reg = await swReady; const sub = reg && await reg.pushManager.getSubscription(); if (sub) await rpc('push_subscribe', { p_sub: sub.toJSON(), p_prefs: serverPrefs() }); } catch { /* */ }
}

export function push(type, title, body, route) {
  if (!prefs[type]) return;
  inbox.unshift({ type, title, body, route, at: Date.now(), read: false });
  saveInbox();
  const icon = (TYPES.find((t) => t[0] === type) || [])[1] || '🔔';
  banner(icon, title, body, route);
  if (prefs.system && !pushOn && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    const opt = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: type, data: { route } };
    if (swReg && swReg.showNotification) swReg.showNotification(title, opt).catch(() => {});
    else try { new Notification(title, opt); } catch { /* */ }
  }
}

let goTo = null;
let pushOn = false;
pushStatus().then((s) => { pushOn = s === 'an'; if (pushOn) syncPrefs(); }).catch(() => {});
export function setNotifyNav(fn) { goTo = fn; }
function banner(icon, title, body, route) {
  const el = h('div.nbanner', { onclick: () => { el.remove(); if (route && goTo) goTo(route); } },
    h('div.nb-ic', {}, icon), h('div', {}, h('b', {}, title), h('small', {}, body)));
  document.body.append(el);
  sfx('pop', 0.5);
  el.animate([{ transform: 'translate(-50%,-120%)', opacity: 0 }, { transform: 'translate(-50%,0)', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,1.3,.4,1)' });
  setTimeout(() => el.animate([{ opacity: 1 }, { opacity: 0, transform: 'translate(-50%,-60%)' }], { duration: 300, fill: 'forwards' }).finished.then(() => el.remove()), 4800);
}

// ---------------------------------------------------------------- Pruefen
let timer = null, last = null;
export function startWatching() {
  if (timer) return;
  const check = async () => {
    if (!S.profile || S.profile.status !== 'approved') return;
    try {
      const st = await rpc('get_state');
      const prev = last || { incoming: st.incoming, duel: st.duelTurn || 0, event: st.event && st.event.id, inv: 0, tips: st.tipsOpen || 0 };
      // Nur das Wichtige: Angebote an mich, Duelle, angenommene Tausche, Event-Start
      if (st.incoming > prev.incoming) push('trade', 'Neues Tausch-Angebot! ⇄', 'Jemand möchte mit dir tauschen.', 'trade');
      if ((st.duelTurn || 0) > prev.duel) push('trade', 'Quiz-Duell', 'Du bist dran!', 'duel');
      if ((st.invites || 0) > (prev.inv || 0) && !document.querySelector('.sd')) push('trade', 'Penaltyduell!', 'Jemand fordert dich heraus. Du hast 3 Minuten.', 'shootout');
      if ((st.tipsOpen || 0) > (prev.tips || 0)) push('events', 'Neuer Match zum Tippen', 'Tippe das Resultat und gewinne Coins.', 'tips');
      if (st.event && st.event.id !== prev.event) push('events', `Event: ${st.event.title}!`, 'Der Event-Kalender ist offen. Jedes Türchen geht nur an seinem Tag auf!', 'calendar');
      last = { incoming: st.incoming, duel: st.duelTurn || 0, event: st.event && st.event.id, inv: st.invites || 0, tips: st.tipsOpen || 0 };
      apply(st);
      const trades = await rpc('my_trades');
      const seen = JSON.parse(localStorage.getItem(KEY + '.trades') || '{}');
      for (const t of trades) {
        if (!t.incoming && t.status === 'angenommen' && !seen[t.id]) {
          if (Object.keys(seen).length) push('trade', 'Tausch angenommen!', `${t.partner} hat getauscht. Deine neuen Sticker warten.`, 'stickers');
          seen[t.id] = 1;
        }
      }
      localStorage.setItem(KEY + '.trades', JSON.stringify(seen));
    } catch { /* still */ }
  };
  check();
  timer = setInterval(check, 45000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
}

// ---------------------------------------------------------------- Glocke + Einstellungen
export function bell() {
  const dot = h('span.bell-dot');
  const b = h('button.bell', { 'aria-label': 'Mitteilungen', onclick: openInbox }, '🔔', dot);
  const upd = () => { const n = unread(); dot.textContent = n ? String(n) : ''; dot.style.display = n ? '' : 'none'; };
  upd(); onInbox(upd);
  return b;
}

export function openInbox() {
  modal((box, close) => {
    box.classList.add('inbox');
    const list = inbox.length ? inbox.map((n) => h('button.ib-row' + (n.read ? '' : '.new'), { onclick: () => { close(); if (n.route && goTo) goTo(n.route); } },
      h('span', {}, (TYPES.find((t) => t[0] === n.type) || [])[1] || '🔔'),
      h('div', {}, h('b', {}, n.title), h('small', {}, n.body)),
      h('small.muted', {}, new Date(n.at).toLocaleString('de-CH', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }))))
      : [h('div.muted', { style: { padding: '20px 0' } }, 'Noch keine Mitteilungen.')];
    box.append(h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px' } },
      h('h2.display.title', { style: { flex: 1 } }, 'MITTEILUNGEN'),
      h('button.btn.ghost.small', { onclick: () => { close(); settings(); } }, '⚙︎ Einstellungen')),
    h('div.ib-list', {}, list));
    inbox.forEach((n) => { n.read = true; }); saveInbox();
  });
}

export function settings() {
  modal((box) => {
    const row = (k, ic, t, d) => {
      const sw = h('button.switch' + (prefs[k] ? '.on' : ''), { onclick: () => { prefs[k] = !prefs[k]; sw.classList.toggle('on', prefs[k]); save(); syncPrefs(); } }, h('i'));
      return h('div.set-row', {}, h('span', {}, ic), h('div', {}, h('b', {}, t), h('small', {}, d)), sw);
    };
    const state = h('small.muted', {}, '…');
    const sys = h('button.btn.small', {
      onclick: async () => {
        sys.disabled = true;
        try {
          if (pushOn) { await disablePush(); pushOn = false; toast('Push-Mitteilungen aus.'); }
          else { await enablePush(); pushOn = true; push('packs', 'Push-Mitteilungen sind an!', 'Du bekommst jetzt Infos – auch wenn die App zu ist.'); }
        } catch (e) {
          const m = String(e.message || e);
          toast(m.includes('ios_homescreen') ? 'Auf dem iPhone/iPad: zuerst unten auf «Teilen» → «Zum Home-Bildschirm», dann die App von dort öffnen und hier erlauben.'
            : m.includes('push_verboten') ? 'Mitteilungen sind im Browser blockiert. Erlaube sie in den Einstellungen des Browsers.'
            : 'Push-Mitteilungen gehen auf diesem Gerät gerade nicht.', 7000);
        }
        sys.disabled = false; upd();
      },
    });
    const upd = () => { sys.textContent = pushOn ? 'Push-Mitteilungen AUSschalten' : 'Push-Mitteilungen einschalten'; sys.classList.toggle('ghost', pushOn);
      state.textContent = pushOn ? '✔︎ Aktiv auf diesem Gerät – du bekommst Mitteilungen auch, wenn die App geschlossen ist.' : 'Aus – du siehst Mitteilungen nur, solange die App offen ist.'; };
    pushStatus().then((st) => { pushOn = st === 'an'; upd(); });
    box.append(h('h2.display.title', {}, 'MITTEILUNGEN'),
      h('p.muted', {}, 'Was soll dir das Album melden?'),
      ...TYPES.map(([k, ic, t, d]) => row(k, ic, t, d)),
      h('div', { style: { marginTop: '14px', display: 'grid', gap: '6px' } }, sys, state),
      h('p.muted.small', { style: { marginTop: '8px' } }, 'Auf dem iPhone: zuerst «Zum Home-Bildschirm» hinzufügen, dann erlauben.'));
  });
}
