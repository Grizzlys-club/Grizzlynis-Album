// Paeckli oeffnen: Aufreissen mit Blitz und Wackeln, dann jede Karte einzeln enthuellen.
import { h, clear, sfx, buzz, sparks, flash, sleep, toast, fmtCountdown, msToZurichMidnight } from './ui.js?v=1796582588';
import { S, meta, count, apply, pastedCount, errText } from './store.js?v=1796582588';
import { rpc } from './sb.js?v=1796582588';
import { stickerUrl, fill } from './images.js?v=1796582588';
import { stickerThumb } from './components.js?v=1796582588';
import { isShiny, TOTAL, SECTIONS, sectionOf } from './data.js?v=1796582588';

function packEl() {
  const logo = h('div.logo');
  logo.append(fill(h('img', { alt: '' }), stickerUrl(1, meta(1))));
  return h('div.foilpack.wiggle', {},
    h('div.body', {}, h('div.crimp.bottom'), logo, h('div.ptxt.display', {}, 'GRIZZLYS')),
    h('div.tear', {}, h('div.crimp.top', { style: { height: '44%' } }), h('div', { style: { height: '100%', background: 'linear-gradient(135deg,#ff9e2e,#ff6b00)' } })));
}

export function packsScreen(nav) {
  const root = h('div.screen.packs-screen');
  const stage = h('div', { style: { position: 'absolute', inset: 0 } });
  root.append(stage);
  let timer = null;

  function idle() {
    clear(stage);
    const pack = packEl();
    const countdown = h('span', {}, fmtCountdown(msToZurichMidnight()));
    timer = setInterval(() => { countdown.textContent = fmtCountdown(msToZurichMidnight()); }, 1000);
    stage.append(
      h('div.topbar', { style: { position: 'absolute', left: 0, right: 0, top: 0 } },
        h('button.iconbtn', { onclick: () => nav('home') }, '‹'),
        h('h2.display.title', {}, 'Päckli'), h('div.spacer'),
        h('span.chip', {}, 'NEUE IN ', countdown)),
      h('div', { style: { position: 'absolute', inset: '60px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8vw' } },
        h('div', { style: { position: 'relative' } }, pack),
        h('div', { style: { display: 'flex', flexDirection: 'column', gap: '14px', alignItems: 'flex-start' } },
          h('div.label', {}, 'Bereit zum Öffnen'),
          h('div.display.num', { style: { fontSize: '90px' } }, String(S.state.packs)),
          S.state.packs > 0
            ? h('button.btn', { onclick: () => open(pack) }, 'Aufreissen ⚡')
            : h('div.muted', {}, 'Keine Päckli mehr. Hol dir mehr mit Quiz, Glücksrad, Challenges oder einem Code!'),
          h('div', { style: { display: 'flex', gap: '8px', flexWrap: 'wrap' } },
            h('button.btn.ghost.small', { onclick: () => nav('quiz') }, 'Quiz +1'),
            h('button.btn.ghost.small', { onclick: () => nav('wheel') }, 'Glücksrad'),
            h('button.btn.ghost.small', { onclick: () => nav('challenges') }, 'Challenges')))));
    pack.addEventListener('click', () => S.state.packs > 0 && open(pack));
  }

  async function open(pack) {
    if (pack.dataset.busy) return;
    pack.dataset.busy = '1';
    let res;
    try { res = await rpc('open_pack'); }
    catch (e) { toast(errText(e)); pack.dataset.busy = ''; return; }
    apply(res.state);
    pack.classList.remove('wiggle');
    pack.classList.add('ripping');
    sfx('rip');
    buzz([30, 40, 60]);
    await sleep(380);
    flash();
    root.classList.add('shake');
    const r = pack.getBoundingClientRect();
    sparks(r.left + r.width / 2, r.top + r.height * 0.1, { count: 70 });
    await sleep(450);
    root.classList.remove('shake');
    reveal(res.cards);
  }

  function reveal(cards) {
    clearInterval(timer);
    clear(stage);
    let i = 0;
    const pile = h('div.pile');
    const who = h('div.display.who');
    const sub = h('div.muted');
    const counter = h('div.label');
    const holder = h('div', { style: { display: 'grid', placeItems: 'center' } });
    stage.append(h('div.reveal', {},
      h('div.info', {}, counter, who, sub),
      holder,
      h('div', { style: { display: 'flex', flexDirection: 'column', gap: '10px', alignItems: 'flex-end' } },
        h('button.btn.ghost.small', { onclick: () => summary(cards) }, 'Alle aufdecken ⏭'))),
    pile);

    function showCard() {
      const card = cards[i];
      const m = meta(card.id);
      const rare = card.id > TOTAL || isShiny(m.kind);
      counter.textContent = `KARTE ${i + 1}/${cards.length}`;
      who.textContent = '';
      sub.textContent = '';
      const back = h('div.side.cardback', {},
        h('div.cb-logo', {}, fill(h('img', { alt: '' }), stickerUrl(1, meta(1)))),
        h('div.cb-txt.display', {}, 'GRIZZLYS'));
      const front = h('div.side.front' + (isShiny(m.kind) ? '.shiny' : ''));
      if (m.has_image === false) front.append(h('div.missing-img', {}, 'Bild folgt'));
      else front.append(fill(h('img', { alt: '' }), stickerUrl(card.id, m)));
      const stamp = h('div.stamp.display.' + (card.id > TOTAL ? 'spe' : card.isNew ? 'neu' : 'dop'), {},
        card.id > TOTAL ? 'SPEZIAL!' : card.isNew ? 'NEU!' : 'DOPPELT');
      const big = h('div.bigcard' + (m.landscape ? '.land' : '') + (rare ? '.rare' : ''), {}, h('div.flip', {}, back, front), stamp);
      clear(holder).append(big);
      big.animate([{ transform: 'translateY(40px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      let opened = false;
      big.addEventListener('click', async () => {
        if (!opened) {
          opened = true;
          if (rare) {
            big.classList.add('tremble');
            sfx('tick');
            for (let k = 0; k < 6; k++) { buzz(20 + k * 15); await sleep(150); }
            big.classList.remove('tremble');
            sfx('legend');
          } else sfx('flip');
          big.classList.add('open');
          await sleep(380);
          const r = big.getBoundingClientRect();
          sparks(r.left + r.width / 2, r.top + r.height / 2, {
            count: rare ? 120 : 45, power: rare ? 13 : 8,
            colors: rare ? ['#ffcc4d', '#fff3c4', '#fff', '#ff9e2e'] : ['#ff6b00', '#fff', '#ffcc4d'],
          });
          stamp.classList.add('on');
          sfx(card.isNew || rare ? 'shine' : 'pop', 0.7);
          buzz(rare ? [60, 40, 120] : 25);
          who.textContent = m.caption;
          const sec = sectionOf(card.id);
          sub.textContent = card.id > TOTAL ? 'Spezial-Sticker' : `Nr. ${card.id} · ${sec >= 0 ? SECTIONS[sec].title : ''}`;
        } else {
          const r = big.getBoundingClientRect();
          const pr = pile.getBoundingClientRect();
          await big.animate([{ transform: 'none', opacity: 1 },
            { transform: `translate(${pr.left - r.left}px, ${pr.bottom - r.bottom}px) scale(.15) rotate(-20deg)`, opacity: 0.4 }],
          { duration: 380, easing: 'ease-in' }).finished;
          pile.append(stickerThumb(card.id, { number: false, forceShow: true }));
          i++;
          if (i < cards.length) showCard(); else summary(cards);
        }
      });
    }
    showCard();
  }

  function summary(cards) {
    clear(stage);
    sfx('fanfare');
    const neu = cards.filter((c) => c.isNew).length;
    const fan = h('div.fan', {}, cards.map((c, k) => {
      const t = stickerThumb(c.id, { forceShow: true });
      t.style.transform = `rotate(${(k - (cards.length - 1) / 2) * 7}deg) translateY(${Math.abs(k - 2) * 10}px)`;
      t.addEventListener('click', () => import('./components.js?v=1796582588').then((m) => m.showSticker(c.id)));
      return t;
    }));
    const pct = Math.round((pastedCount() / TOTAL) * 100);
    stage.append(h('div.summary', {},
      fan,
      h('div.stats', {},
        h('span.chip', {}, '✨ NEU ', String(neu)),
        h('span.chip', {}, '♻️ DOPPELT ', String(cards.length - neu)),
        h('span.chip', {}, '📒 ALBUM ', pct + '%')),
      h('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' } },
        h('button.btn.gold', { onclick: () => nav('album', { pasteAll: true }) }, 'Alle einkleben'),
        S.state.packs > 0 ? h('button.btn', { onclick: idle }, `Nächstes Päckli (${S.state.packs})`) : null,
        h('button.btn.ghost', { onclick: () => nav('home') }, 'Fertig'))));
    fan.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }

  root.cleanup = () => clearInterval(timer);
  idle();
  return root;
}
