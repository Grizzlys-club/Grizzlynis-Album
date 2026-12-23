// Coins verdienen: drei Tagesaufgaben, alle Wege zu Coins auf einen Blick und der Schnellverkauf an den Verein.
import { h, clear, toast, sfx, buzz, sparks, guard } from './ui.js?v=1798058852';
import { rpc } from './sb.js?v=1798058852';
import { S, apply, meta, count, errText } from './store.js?v=1798058852';
import { header, stickerThumb } from './components.js?v=1798058852';
import { ONE_OF_ONE } from './data.js?v=1798058852';
import { ico } from './icons.js?v=1798058852';

const TASK = {
  pack: ['pack', 'Öffne ein Päckli', 'packs'], paste: ['book', 'Klebe 3 Sticker ein', 'album'], game: ['pad', 'Spiele 2 Coin-Spiele', 'games'], quiz: ['question', 'Mach das Quiz', 'quiz'], wheel: ['wheel', 'Dreh das Glücksrad', 'wheel'],
  duel: ['goal', 'Spiele ein Penaltyduell', 'shootout'], trade: ['swap', 'Mach ein Tausch- oder Marktangebot', 'market'], memory: ['brain', 'Spiele Penalty, Memory oder Wer ist das?', 'games'],
};
/** Preise wie auf dem Server (private.quick_price) */
export const quickPrice = (id) => { const k = meta(id).kind; return id === ONE_OF_ONE || k === 'retired' ? 0 : { camp: 4, event: 4, holo: 8, goldv: 12, gold: 15, legend: 20 }[k] || 1; };
export const quickList = () => [...S.counts].filter(([id, v]) => v.c > 1 && quickPrice(id)).map(([id, v]) => [id, v.c - 1]).sort((a, b) => quickPrice(a[0]) - quickPrice(b[0]) || a[0] - b[0]);

export function earnScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.earn'); root.append(header('Coins verdienen'), body);
  const claim = (k, el) => guard(async () => { try { const r = await rpc('task_claim', { p_key: k }); apply(r); const b = el.getBoundingClientRect(); sfx('muenze'); buzz([20, 30, 40]); sparks(b.left + b.width / 2, b.top + b.height / 2, { count: 60 }); toast(`+${r.won} Coins`); render(); } catch (e) { toast(errText(e)); } });
  function render() {
    const T = S.state.tasks || { list: [], coins: 0, bonus: 0 }, got = T.list.filter((t) => t.got).length, tot = quickList().reduce((a, [id, n]) => a + quickPrice(id) * n, 0), b = S.state.boss;
    const task = (t) => { const [ic, txt, to] = TASK[t.key] || ['star', t.key, 'home'], ok = t.n >= t.goal, el = h('div.panel.ea-task' + (t.got ? '.got' : ok ? '.ok' : ''), {}, h('div.ea-ic', {}, ico(ic)), h('b', {}, txt), h('div.ea-bar', {}, h('i', { style: { width: (t.n / t.goal) * 100 + '%' } })), h('small', {}, t.got ? 'Abgeholt' : `${t.n} von ${t.goal}`)); el.append(t.got ? h('span.ea-done', {}, ico('check')) : ok ? h('button.btn.green', { onclick: claim(t.key, el) }, `+${T.coins} abholen`) : h('button.btn.ghost', { onclick: () => nav(to) }, 'Los')); return el; };
    const bonus = h('div.panel.ea-task.bonus' + (T.all ? '.got' : got === 3 ? '.ok' : ''), {}, h('div.ea-ic', {}, ico('trophy')), h('b', {}, 'Alle drei geschafft'), h('div.ea-bar', {}, h('i', { style: { width: (got / 3) * 100 + '%' } })), h('small', {}, T.all ? 'Abgeholt' : `${got} von 3`)); bonus.append(T.all ? h('span.ea-done', {}, ico('check')) : h('button.btn' + (got === 3 ? '.green' : '.ghost'), { disabled: got < 3, onclick: claim('alle', bonus) }, `+${T.bonus} Bonus`));
    const way = (ic, t, s, to, tag) => h('button.panel.ea-way', { onclick: () => nav(to) }, h('div.ea-ic', {}, ico(ic)), h('div.grow', {}, h('b', {}, t), h('small', {}, s)), tag ? h('span.ea-tag', {}, tag) : null, h('span.ea-go', { 'aria-hidden': 'true' }, '›'));
    clear(body).append(
      h('div.ea-head', {}, ico('coin'), h('b.display', {}, String(S.state.coins || 0)), h('span', {}, 'Coins'), h('button.btn.ghost', { onclick: () => nav('shop') }, 'Zum Shop')),
      h('div.sd-h', {}, h('div.display', {}, 'Heute für dich'), h('span', {}, 'Morgen gibt es neue Aufgaben')), h('div.ea-tasks', {}, T.list.map(task), bonus),
      h('div.sd-h', {}, h('div.display', {}, 'Weitere Wege')), h('div.ea-ways', {},
        way('bear', 'Boss-Bär', 'Bis 120 Coins und zwei Päckli pro Boss', 'boss', b && b.claim ? 'Abholen!' : b && b.hp && b.left ? 'Bereit' : ''),
        way('scoreboard', 'Matchtag-Tipps', 'U18 und Herren bringen am meisten', 'tips', S.state.tipsOpen ? `${S.state.tipsOpen} offen` : ''),
        way('goal', 'Penaltyduell', 'Live gegen andere, für jeden Sieg Coins', 'shootout', S.state.invites ? 'Einladung' : ''),
        way('pad', 'Mini-Spiele', 'Je besser du spielst, desto mehr', 'games'),
        way('recycle', 'Schnellverkauf', tot ? `Deine Doppelten sind ${tot} Coins wert` : 'Doppelte sofort an den Verein verkaufen', 'quick'),
        way('scale', 'Marktplatz', 'Doppelte teurer an andere verkaufen', 'market'),
        way('book', 'Sammeln', 'Jeder eingeklebte Sticker bringt Punkte und Coins', 'album')));
  }
  render(); rpc('tasks_state').then((t) => { S.state.tasks = t; if (root.isConnected) render(); }).catch(() => 0); return root;
}

export function quickScreen(nav) {
  const root = h('div.screen.with-tabs'), body = h('div.page.scroll.qs'), foot = h('div.qs-foot'); root.append(header('Schnellverkauf'), body, foot); const sel = new Map();
  const left = () => S.state.quickLeft ?? 15, n = () => [...sel.values()].reduce((a, b) => a + b, 0), sum = () => [...sel].reduce((a, [id, k]) => a + quickPrice(id) * k, 0);
  const num = h('b.display'), info = h('small'), go = h('button.btn.gold', { onclick: guard(sell) }, 'Verkaufen'), draw = () => { num.textContent = `+${sum()}`; info.textContent = left() ? `${n()} von ${left()} Stickern heute` : 'Heute hast du genug verkauft. Morgen wieder.'; go.disabled = !n(); };
  async function sell() { const ids = [...sel].flatMap(([id, k]) => Array(k).fill(id)); try { const r = await rpc('quick_sell', { p_ids: ids }); apply(r); const L = [...body.querySelectorAll('.qs-c.on')].slice(0, 24); L.forEach((e, i) => e.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${(innerWidth / 2 - e.getBoundingClientRect().left) * 0.8}px, ${innerHeight - e.getBoundingClientRect().top}px) scale(.2) rotate(${i % 2 ? 40 : -40}deg)`, opacity: 0 }], { duration: 420, delay: i * 22, easing: 'cubic-bezier(.5,0,.9,.5)', fill: 'forwards' })); sfx('papier'); await new Promise((ok) => setTimeout(ok, 380 + L.length * 22)); sel.clear(); sfx('muenze'); sfx('win'); buzz([30, 30, 60]); sparks(innerWidth / 2, innerHeight - 60, { count: 90 }); toast(`+${r.won} Coins`); render(); } catch (e) { toast(errText(e)); render(); } }
  function render() {
    const L = quickList(), chg = (id, max, k) => { const v = Math.max(0, Math.min(max, (sel.get(id) || 0) + k)); if (k > 0 && n() >= left()) return toast('Mehr geht heute nicht.'); if (v) sel.set(id, v); else sel.delete(id); sfx(k > 0 ? 'pop' : 'tick', 0.5); cards.get(id)(); draw(); }, cards = new Map();
    clear(body).append(h('div.qs-head', {}, h('div.grow', {}, h('div.display', {}, 'Doppelte weg, Coins da'), h('p', {}, 'Der Verein kauft sofort. Einer bleibt immer bei dir. Auf dem Marktplatz bekommst du oft mehr.')), h('div.pl-act', {}, h('button.btn.ghost', { onclick: () => { sel.clear(); for (const [id, k] of L) { if (quickPrice(id) > 1) break; const f = left() - n(); if (f <= 0) break; sel.set(id, Math.min(k, f)); } sfx('pop'); render(); } }, 'Alle normalen'), h('button.btn.ghost', { onclick: () => { sel.clear(); render(); } }, 'Keine'))),
      L.length ? h('div.qs-grid', {}, L.map(([id, max]) => { const q = h('b'), minus = h('button', { 'aria-label': 'Weniger', onclick: () => chg(id, max, -1) }, '−'), el = h('div.qs-c', {}, h('button.qs-p', { 'aria-label': `${meta(id).caption || 'Sticker'} auswählen`, onclick: () => chg(id, max, (sel.get(id) || 0) >= max ? -max : 1) }, stickerThumb(id, { forceShow: true, height: 118, lazy: true })), h('div.qs-pr', {}, ico('coin'), `${quickPrice(id)}`), h('div.qs-st', {}, minus, q, h('button', { 'aria-label': 'Mehr', onclick: () => chg(id, max, 1) }, '+'))); const up = () => { const v = sel.get(id) || 0; el.classList.toggle('on', v > 0); q.textContent = `${v}/${max}`; minus.disabled = !v; }; cards.set(id, up); up(); return el; })) : h('div.panel.pl-info', {}, 'Du hast gerade keine Doppelten.'));
    clear(foot).append(h('div', {}, num, info), go); draw(); void count;
  }
  render(); return root;
}
