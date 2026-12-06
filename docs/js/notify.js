// Mitteilungen: In-App-Meldungen + System-Mitteilungen (wenn erlaubt), mit Einstellungen pro Art.
// Prueft regelmaessig: neue Tausch-Angebote, angenommene Tausche, neue Paeckli, Club-News, Events.
import { h, clear, toast, sfx, modal } from './ui.js?v=1796587851';
import { rpc } from './sb.js?v=1796587851';
import { S, apply, meta } from './store.js?v=1796587851';

const KEY = 'grz.notify';
export const TYPES = [
  ['trade', '⇄', 'Tausch', 'Neue Angebote und angenommene Tausche'],
  ['packs', '🎁', 'Päckli', 'Neue Gratis-Päckli und Spezial-Päckli'],
  ['news', '📣', 'Club-News', 'Wenn jemand etwas Seltenes zieht'],
  ['events', '🎄', 'Events', 'Wenn ein Event startet'],
];
let prefs = { trade: true, packs: true, news: true, events: true, system: false };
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
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => { swReg = r; }).catch(() => {});

export function push(type, title, body, route) {
  if (!prefs[type]) return;
  inbox.unshift({ type, title, body, route, at: Date.now(), read: false });
  saveInbox();
  const icon = (TYPES.find((t) => t[0] === type) || [])[1] || '🔔';
  banner(icon, title, body, route);
  if (prefs.system && 'Notification' in window && Notification.permission === 'granted' && document.visibilityState !== 'visible') {
    const opt = { body, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', tag: type, data: { route } };
    if (swReg && swReg.showNotification) swReg.showNotification(title, opt).catch(() => {});
    else try { new Notification(title, opt); } catch { /* */ }
  }
}

let goTo = null;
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
      const prev = last || { incoming: st.incoming, packs: st.packs, specialPacks: st.specialPacks, event: st.event && st.event.id, today: st.today };
      if (st.incoming > prev.incoming) push('trade', 'Neues Tausch-Angebot!', `Du hast ${st.incoming} offene${st.incoming === 1 ? 's' : ''} Angebot${st.incoming === 1 ? '' : 'e'}.`, 'trade');
      if (st.today !== prev.today && st.packs > 0) push('packs', 'Neue Gratis-Päckli! 🎁', `${st.packs} Päckli warten auf dich.`, 'packs');
      if ((st.specialPacks || 0) > (prev.specialPacks || 0)) push('packs', '★ Spezial-Päckli!', '7 Tage in Folge – öffne dein Spezial-Päckli!', 'packs');
      if (st.event && st.event.id !== prev.event) push('events', `Event: ${st.event.title}!`, 'Jetzt gibt es Event-Sticker in den Päckli.', 'packs');
      last = { incoming: st.incoming, packs: st.packs, specialPacks: st.specialPacks, event: st.event && st.event.id, today: st.today };
      apply(st);
      // angenommene Tausche
      const trades = await rpc('my_trades');
      const seen = JSON.parse(localStorage.getItem(KEY + '.trades') || '{}');
      for (const t of trades) {
        if (!t.incoming && t.status === 'angenommen' && !seen[t.id]) {
          if (Object.keys(seen).length) push('trade', 'Tausch angenommen! ⇄', `${t.partner} hat getauscht: du bekommst #${t.want}.`, 'stickers');
          seen[t.id] = 1;
        }
      }
      localStorage.setItem(KEY + '.trades', JSON.stringify(seen));
      // Club-News
      const news = await rpc('club_news');
      const lastNews = +(localStorage.getItem(KEY + '.news') || 0);
      const fresh = news.filter((n) => new Date(n.at).getTime() > lastNews && !n.me);
      if (lastNews) for (const n of fresh.slice(0, 3)) {
        const m = meta(n.sticker);
        push('news', n.kind === 'oneofone' ? '💎 DIE 1-VON-1-KARTE IST WEG!' : 'Seltener Zug! ✨',
          n.kind === 'oneofone' ? `${n.name} hat ${m.full_name || m.caption} gezogen – die einzige im Club!` : `${n.name} hat ${m.full_name || m.caption} gezogen.`, 'home');
      }
      if (news.length) localStorage.setItem(KEY + '.news', String(Math.max(lastNews, ...news.map((n) => new Date(n.at).getTime()))));
      else if (!lastNews) localStorage.setItem(KEY + '.news', String(Date.now()));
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
      const sw = h('button.switch' + (prefs[k] ? '.on' : ''), { onclick: () => { prefs[k] = !prefs[k]; sw.classList.toggle('on', prefs[k]); save(); } }, h('i'));
      return h('div.set-row', {}, h('span', {}, ic), h('div', {}, h('b', {}, t), h('small', {}, d)), sw);
    };
    const sys = h('button.btn.small' + (prefs.system ? '.ghost' : ''), {
      onclick: async () => {
        if (!('Notification' in window)) { toast('Dein Browser kann keine Mitteilungen. Tipp: Seite zum Home-Bildschirm hinzufügen.', 5000); return; }
        const p = await Notification.requestPermission();
        prefs.system = p === 'granted'; save();
        sys.textContent = prefs.system ? 'System-Mitteilungen AN ✔︎' : 'Nicht erlaubt';
        if (prefs.system) push('packs', 'Mitteilungen sind an! 🔔', 'Du bekommst jetzt Infos zu Tausch, Päckli und News.');
      },
    }, prefs.system ? 'System-Mitteilungen AN ✔︎' : 'System-Mitteilungen erlauben');
    box.append(h('h2.display.title', {}, 'MITTEILUNGEN'),
      h('p.muted', {}, 'Was soll dir das Album melden?'),
      ...TYPES.map(([k, ic, t, d]) => row(k, ic, t, d)),
      h('div', { style: { marginTop: '14px' } }, sys),
      h('p.muted.small', { style: { marginTop: '8px' } }, 'Auf dem iPhone: zuerst «Zum Home-Bildschirm» hinzufügen, dann erlauben.'));
  });
}
