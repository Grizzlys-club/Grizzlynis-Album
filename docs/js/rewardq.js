// Belohnungs-Päckli (Kalender, Pass, Wünsche): Die Sticker gehören dir schon (der Server hat sie gutgeschrieben).
// Damit das Aufdecken nicht verloren geht, wenn man das Fenster wegklickt, liegt jedes Belohnungs-Päckli
// hier in einer Warteschlange (pro Benutzer, auf diesem Gerät) und kann später bei «Päckli» geöffnet werden.
import { claims } from './sb.js?v=1798103515';

const KEY = () => 'grz.rewardq.' + (claims().sub || 'anon');
const MAX = 40;

function read() {
  try { const a = JSON.parse(localStorage.getItem(KEY()) || '[]'); return Array.isArray(a) ? a.filter((x) => x && Array.isArray(x.cards) && x.cards.length) : []; }
  catch { return []; }
}
function write(a) { try { localStorage.setItem(KEY(), JSON.stringify(a.slice(-MAX))); } catch { /* voll/privat: dann eben nur jetzt */ } }

/** Neues Belohnungs-Päckli ablegen; gibt seine id zurück. Gleiche Herkunft wird nicht doppelt abgelegt. */
export function pushReward(cards, title = 'Belohnung', origin = '') {
  const clean = (cards || []).map((c) => ({ id: Number(c.id), isNew: !!c.isNew, lucky: !!c.lucky })).filter((c) => Number.isFinite(c.id));
  if (!clean.length) return null;
  const a = read();
  if (origin) { const have = a.find((x) => x.origin === origin); if (have) return have.qid; }
  const qid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  a.push({ qid, origin, title, cards: clean, at: Date.now() });
  write(a);
  return qid;
}
export const rewardQueue = () => read();
export const rewardCount = () => read().length;
export function peekReward(qid) { const a = read(); return (qid && a.find((x) => x.qid === qid)) || a[0] || null; }
export function takeReward(qid) { const a = read(); const k = a.findIndex((x) => x.qid === qid); if (k >= 0) { a.splice(k, 1); write(a); } }
