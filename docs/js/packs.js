// Paeckli oeffnen: Aufreissen mit Blitz und Wackeln, dann jede Karte einzeln enthuellen.
import { h, clear, sfx, buzz, sparks, flash, sleep, toast, fmtCountdown, msToZurichMidnight } from './ui.js?v=1798035938';
import { S, meta, count, apply, pastedCount, fieldCount, FIELD_TOTAL, errText } from './store.js?v=1798035938';
import { rpc } from './sb.js?v=1798035938';
import { stickerUrl, fill } from './images.js?v=1798035938';
import { stickerThumb, packArt, rewardTheme, tvBackground, header } from './components.js?v=1798035938';
import { isShiny, TOTAL, SECTIONS, sectionOf, fxOf, isAlbum, dispNo } from './data.js?v=1798035938';
import { peekReward, takeReward, rewardCount } from './rewardq.js?v=1798035938';
import { openPack3d, packStill, warmPack } from './pack3d.js?v=1798035938';
import { holoCard } from './holo.js?v=1798035938';
import { walkStage } from './walkstage.js?v=1798035938';
import { duck } from './music.js?v=1798035938';
import { playPackFx } from './looks.js?v=1798035938';
const SHOP_PACKFX = { konfetti: ['#ff5c9e', '#ffcc4d', '#4dd9ff', '#7dff5a', '#fff'], blitz: ['#ffffff', '#bff3ff', '#4dd9ff'], schnee: ['#ffffff', '#dff6ff', '#bff3ff'], funken: ['#ffcc4d', '#ff9e2e', '#fff'], feuer: ['#ff2a00', '#ff6b00', '#ff9e2e', '#ffcc4d'], kralle: ['#ff6b00', '#2a0e00', '#ffb36a'], tor: ['#ffffff', '#e2231a', '#ff6b00'], rauch: ['#ff6b00', '#dddddd', '#777777'], galaxie: ['#8b7bff', '#ff2bd6', '#29f0ff', '#fff'], gold: ['#ffcc4d', '#fff1b8', '#c98a12'] };

export function packsScreen(nav, opts = {}) {
  const root = h('div.screen.packs-screen');
  const stage = h('div', { style: { position: 'absolute', inset: 0 } });
  root.append(tvBackground({ embers: true }), stage);
  let timer = null;
  // Aktuelles Belohnungs-Päckli (aus der Warteschlange) – wird nach dem Öffnen wieder geleert,
  // damit «Nächstes Päckli» nie dasselbe Belohnungs-Päckli nochmals zeigt.
  let cur = opts && opts.rewardQ ? peekReward(opts.rewardQ) : opts && opts.reward && opts.reward.length ? { qid: null, cards: opts.reward } : null;
  let autoOpen = !!cur || !!(opts && opts.special);

  function idle() {
    clear(stage);
    clearInterval(timer);
    const reward = cur && cur.cards && cur.cards.length ? cur.cards : null;
    const queued = rewardCount();
    const n = reward ? 1 : S.state.packs || (queued ? 1 : 0);
    const mid = h('div.pk.m');
    const stillTheme = reward ? rewardTheme(reward) : 'normal';
    packStill(stillTheme, reward ? reward.length : 5).then((u) => { if (u) for (const p of fan.querySelectorAll('.pk')) { const a = p.querySelector('.packart, svg'); if (a) a.style.display = 'none'; p.append(h('img.packstill', { src: u, alt: 'Päckli' })); } });
    const art = reward ? packArt({ theme: rewardTheme(reward), count: reward.length }) : packArt();
    mid.append(art);
    const fan = h('div.fan3', {}, h('div.glow'),
      !reward && n > 1 ? h('div.pk.l', {}, packArt()) : null, !reward && n > 2 ? h('div.pk.r', {}, packArt()) : null, mid);
    if (!n) fan.style.opacity = '.4';
    else fan.animate([{ transform: 'translateY(4px)' }, { transform: 'translateY(-8px)' }], { duration: 1800, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    const countdown = h('span', {}, fmtCountdown(msToZurichMidnight()));
    timer = setInterval(() => { countdown.textContent = fmtCountdown(msToZurichMidnight()); }, 1000);
    const more = (ic, t, sub, c, go) => h('button', { onclick: go, style: { '--c': c } }, h('span.ic', {}, ic), h('div', {}, h('b', {}, t), h('small', {}, sub)));
    stage.append(
      header(''),
      h('div.packs2', { style: { top: '50px' } },
        fan,
        reward ? h('div.side', {},
          h('div.label', { style: { fontSize: '12px' } }, cur.title ? 'BELOHNUNG · ' + cur.title.toUpperCase() : 'DEINE BELOHNUNG'),
          h('div.cnt', {}, h('div.display', {}, String(reward.length)), h('div.display', {}, reward.length === 1 ? 'STICKER' : 'STICKER')),
          h('div', { style: { color: 'rgba(255,255,255,.8)', fontSize: '16px' } }, 'Tippe aufs Päckli oder auf «Aufreissen».'),
          h('button.btn', { style: { fontSize: '17px', padding: '14px 34px' }, onclick: () => open(mid, art, false, reward) }, 'Aufreissen'))
        : h('div.side', {},
          h('div.label', { style: { fontSize: '12px' } }, 'DEINE PÄCKLI'),
          h('div.cnt', {}, h('div.display', {}, String(n)), h('div.display', {}, n ? 'BEREIT' : 'LEER')),
          h('div', { style: { color: 'rgba(255,255,255,.8)', fontSize: '16px' } },
            n ? 'Jedes Päckli hat 5 Sticker. Mit Glück steckt ein Spezial-Sticker drin.' : 'Neue Gratis-Päckli gibt es in ', n ? null : h('b', { style: { color: 'var(--orange-hot)' } }, countdown)),
          n ? h('button.btn', { style: { fontSize: '17px', padding: '14px 34px' }, onclick: () => open(mid, art) }, 'Päckli öffnen ⚡') : null,
          n > 1 && S.state.packs > 1 ? h('button.btn.ghost.many-btn', { onclick: () => openMany(Math.min(10, S.state.packs)) }, `Alle ${Math.min(10, S.state.packs)} schnell öffnen`) : null,
          queued ? h('button.btn.gold.reward-pack-btn', { onclick: () => { cur = peekReward(); idle(); } }, `🎁 Belohnungs-Päckli öffnen (${queued})`) : null,
          S.state.specialPacks > 0 ? h('button.btn.gold.special-pack-btn', { onclick: () => open(mid, art, true) },
            `★ Spezial-Päckli öffnen (${S.state.specialPacks})`) : null,
          h('div.label', { style: { fontSize: '11px', color: 'var(--text2)', marginTop: '6px' } }, 'MEHR PÄCKLI HOLEN'),
          h('div.getmore', {},
            more('❓', 'Quiz', S.state.quizDone ? 'Erledigt' : '+1', 'var(--cyan)', () => nav('quiz')),
            more('🎡', 'Glücksrad', S.state.wheelDone ? 'Morgen' : 'Gratis', 'var(--gold)', () => nav('wheel')),
            more('🏆', 'Challenges', 'Belohnungen', 'var(--gold)', () => nav('challenges'))))));
    mid.addEventListener('click', () => (reward ? open(mid, art, false, reward) : S.state.packs > 0 ? open(mid, art) : queued ? (cur = peekReward(), idle()) : null));
    if (autoOpen) {
      autoOpen = false;
      if (reward) setTimeout(() => open(mid, art, false, reward), 300);
      else if (opts && opts.special && S.state.specialPacks > 0) setTimeout(() => open(mid, art, true), 400);
    }
  }

  async function open(mid, art, special = false, given = null) {
    if (mid.dataset.busy) return;
    mid.dataset.busy = '1';
    let res;
    if (special && !given) { mid.classList.add('special-pk'); }
    if (given) { res = { cards: given }; if (cur && cur.qid) takeReward(cur.qid); cur = null; }
    else {
      try { res = await rpc(special ? 'open_special_pack' : 'open_pack'); }
      catch (e) { toast(errText(e)); mid.dataset.busy = ''; return; }
      apply(res.state);
    }
    const unduck = duck(); setTimeout(unduck, 5200);
    // Leuchtfarbe nach dem seltensten Sticker im Päckli
    const kinds = res.cards.map((c) => meta(c.id).kind), best = kinds.includes('oneofone') ? 'ultra' : kinds.includes('legend') ? 'legend' : kinds.includes('goldv') || kinds.includes('gold') ? 'gold' : kinds.includes('holo') ? 'holo' : kinds.includes('camp') ? 'camp' : 'normal';
    const fxName = document.documentElement.dataset.packfx;
    if (await openPack3d({ theme: given ? rewardTheme(given) : special ? 'special' : 'normal', count: res.cards.length, rarity: best, fxColors: fxName && SHOP_PACKFX[fxName] })) {
      if (!stage.isConnected) return;
      burst(fxName, innerWidth / 2, innerHeight * 0.35);
      reveal(res.cards); return;
    }
    stage.querySelectorAll('.pk.l, .pk.r').forEach((p) => p.animate([{ opacity: 0.75 }, { opacity: 0, transform: 'scale(.7)' }], { duration: 300, fill: 'forwards' }));
    mid.animate([{ transform: 'none' }, { transform: 'scale(1.06) rotate(-2deg)' }, { transform: 'scale(1.06) rotate(2deg)' }, { transform: 'scale(1.08)' }], { duration: 380, fill: 'forwards' });
    await sleep(300);
    art.tear();
    sfx('rip');
    buzz([30, 40, 60]);
    await sleep(380);
    flash();
    root.classList.add('shake');
    const r = mid.getBoundingClientRect();
    const fx = document.documentElement.dataset.packfx;
    sparks(r.left + r.width / 2, r.top + r.height * 0.1, fx && SHOP_PACKFX[fx] ? { count: 170, power: 14, colors: SHOP_PACKFX[fx] } : { count: 80 });
    if (fx) playPackFx(fx);
    await sleep(450);
    root.classList.remove('shake');
    reveal(res.cards);
  }

  function burst(fx, x, y) {
    sparks(x, y, fx && SHOP_PACKFX[fx] ? { count: 170, power: 14, colors: SHOP_PACKFX[fx] } : { count: 70 });
    if (fx) playPackFx(fx);
  }
  // Mehrere Päckli auf einmal: alle Sticker direkt in der Übersicht
  async function openMany(n) {
    const all = [];
    const bar = h('div.p-many', {}, h('div.display', {}, 'Päckli werden geöffnet'), h('div.upd-bar', {}, h('i')), h('div.muted', {}, `0 von ${n}`)); clear(stage).append(bar);
    for (let k = 0; k < n; k++) {
      try { const r = await rpc('open_pack'); apply(r.state); all.push(...r.cards); sfx('crackle'); bar.lastChild.textContent = `${k + 1} von ${n}`; } catch (e) { toast(errText(e)); break; }
    }
    if (!stage.isConnected) return;
    const best = all.filter((c) => !isAlbum(c.id) && meta(c.id).kind !== 'camp');
    for (const c of best) await walkout(c.id, meta(c.id));
    if (all.length) summary(all); else idle();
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
      const rare = !isAlbum(card.id) || isShiny(m.kind);
      counter.textContent = `KARTE ${i + 1}/${cards.length}`;
      who.textContent = '';
      sub.textContent = '';
      const back = h('div.side.cardback', {},
        h('div.cb-logo', {}, h('img', { alt: '', src: 'icons/icon-512.png' })),
        h('div.cb-txt.display', {}, 'GRIZZLYS'));
      const front = h('div.side.front' + (isShiny(m.kind) ? '.shiny' : ''));
      if (fxOf(card.id)) { front.dataset.fx = fxOf(card.id); holoCard(front, fxOf(card.id)); }
      if (m.has_image === false) front.append(h('div.missing-img', {}, 'Bild folgt'));
      else front.append(fill(h('img', { alt: '' }), stickerUrl(card.id, m)));
      const stamp = h('div.stamp.display.' + (!isAlbum(card.id) ? 'spe' : card.isNew ? 'neu' : 'dop'), {},
        m.kind === 'goldv' ? 'GOLD!' : !isAlbum(card.id) ? 'SPEZIAL!' : card.isNew ? 'NEU!' : 'DOPPELT');
      const big = h('div.bigcard' + (m.landscape ? '.land' : '') + (rare ? '.rare' : ''), {}, h('div.flip', {}, back, front), stamp);
      clear(holder).append(big);
      big.animate([{ transform: 'translateY(40px) scale(.9)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 300, easing: 'ease-out' });
      let opened = false;
      big.addEventListener('click', async () => {
        if (!opened) {
          opened = true;
          if (!isAlbum(card.id) && m.kind !== 'camp') {
            big.classList.add('tremble');
            for (let k = 0; k < 4; k++) { buzz(20 + k * 15); await sleep(130); }
            big.classList.remove('tremble');
            await walkout(card.id, m);
          } else if (rare) {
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
          who.textContent = !isAlbum(card.id) ? (m.full_name || m.caption) : m.caption;
          if (card.lucky) {
            stamp.textContent = 'GLÜCKSSTICKER';
            stamp.className = 'stamp display lucky on';
            sparks(r.left + r.width / 2, r.top + r.height / 2, { count: 140, power: 12, colors: ['#7dff5a', '#d9ffb0', '#fff', '#ffcc4d'] });
            setTimeout(() => { sfx('win'); toast('🍀 Glückssticker des Tages! +150 XP', 3500); }, 450);
          }
          const sec = sectionOf(card.id);
          sub.textContent = !isAlbum(card.id) ? 'Spezial-Sticker' : `Nr. ${dispNo(card.id)} · ${sec >= 0 ? SECTIONS[sec].title : ''}`;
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
    const many = cards.length > 8;
    if (many) cards = [...cards].sort((a, b) => (isAlbum(a.id) - isAlbum(b.id)) || (b.isNew - a.isNew));
    const fan = h(many ? 'div.fan.many' : 'div.fan', {}, cards.map((c, k) => {
      const t = stickerThumb(c.id, { forceShow: true });
      if (many) { if (c.isNew) t.classList.add('isnew'); t.addEventListener('click', () => import('./components.js?v=1798035938').then((m) => m.showSticker(c.id))); return t; }
      t.style.transform = `rotate(${(k - (cards.length - 1) / 2) * 7}deg) translateY(${Math.abs(k - 2) * 10}px)`;
      t.addEventListener('click', () => import('./components.js?v=1798035938').then((m) => m.showSticker(c.id)));
      return t;
    }));
    const pct = Math.round((fieldCount() / FIELD_TOTAL) * 100);
    stage.append(h('div.summary', {},
      fan,
      h('div.stats', {},
        h('span.chip', {}, '✨ NEU ', String(neu)),
        h('span.chip', {}, '♻️ DOPPELT ', String(cards.length - neu)),
        h('span.chip', {}, '📒 ALBUM ', pct + '%')),
      h('div', { style: { display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' } },
        h('button.btn.gold', { onclick: () => nav('album', { pasteAll: true }) }, 'Alle einkleben'),
        rewardCount() ? h('button.btn', { onclick: () => { cur = peekReward(); idle(); } }, `Nächstes Belohnungs-Päckli (${rewardCount()})`)
          : S.state.packs > 0 ? h('button.btn', { onclick: () => { cur = null; idle(); } }, `Nächstes Päckli (${S.state.packs})`) : null,
        h('button.btn.ghost', { onclick: () => nav('home') }, 'Fertig'))));
    fan.animate([{ transform: 'scale(.6)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 500, easing: 'cubic-bezier(.2,1.4,.4,1)' });
  }

  root.cleanup = () => clearInterval(timer);
  warmPack();
  idle();
  return root;
}

/** Spezial-Enthuellung wie in der App (SpecialRevealView): Lichtstrahlen, Drehung, Funken, Titel. */
export function walkout(id, m) {
  return new Promise((done) => {
    const K = {
      gold: ['#ffcc4d', 'GOLD-STICKER!', 'Spezial-Sticker · nur ganz selten im Päckli'],
      goldv: ['#ffcc4d', 'GOLD-VARIANTE!', 'Über den normalen Sticker oder auf die Gold-Seite kleben'],
      holo: ['#7df9ff', 'HOLO-TEAMFOTO!', 'Kleb es über das echte Teamfoto im Album'],
      legend: ['#ff7a1a', 'LEGENDE!', 'Eine Grizzlys-Legende · mega selten'],
      oneofone: ['#bfe6ff', 'ULTRA-STICKER!', 'Etwa 1 von 2000 Päckli – oder mit Glück im Mega-Glücksrad'],
      camp: ['#ff8a1f', 'TRAININGSCAMP!', 'Ein Moment aus dem Trainingscamp 2026'],
      woche: ['#ffb27a', 'STICKER DER WOCHE!', 'Nur diese Woche im Päckli · kommt an deine Wochen-Wand'],
      event: ['#ffffff', 'EVENT-STICKER!', 'Kommt auf die Event-Seite im Album · gibt es nur während des Events'],
    }[m.kind] || ['#ffcc4d', 'SPEZIAL!', 'Spezial-Sticker'];
    const [color, head, subline] = K;
    const gold = m.kind === 'gold' || m.kind === 'goldv';
    const img = fill(h('img', { alt: '' }), stickerUrl(id, m));
    const card = h('div.wo-card' + (m.landscape ? '.land' : ''), { style: { '--c': color } }, img, h('div.wo-foil'));
    if (fxOf(id)) { card.dataset.fx = fxOf(id); holoCard(card, fxOf(id)); }
    const txt = h('div.wo-txt', {},
      h('div.wo-title', { style: { color, textShadow: `0 0 24px ${color}` } }, head),
      h('div.wo-name', {}, m.full_name || m.caption),
      h('div.wo-sub', {}, subline),
      h('div.wo-tap', {}, 'Tippen zum Weitermachen'));
    const ov = h('div.walkout' + (m.kind === 'oneofone' ? '.ultra' : ''), { style: { '--c': color } }, h('div.wo-rays'), h('div.wo-row', {}, card, txt));
    document.body.append(ov);
    const show = walkStage(ov, color, m.kind); 
    sfx('legend');
    for (let n = 0; n < 6; n++) setTimeout(() => buzz(15 + n * 8), n * 220);
    requestAnimationFrame(() => ov.classList.add('s1'));
    let ready = false;
    setTimeout(() => {
      ov.classList.add('s2'); show.hit();
      const r = card.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      sparks(cx, cy, { count: 90, power: 15, colors: [color, '#fff', gold ? '#fff3c4' : '#ff5c9e'] });
      sparks(cx, cy, { count: 60, power: 10, colors: [gold ? '#ff9e2e' : '#ff5c9e', '#fff'] });
      sfx('shine'); buzz([60, 40, 140]);
    }, 1400);
    setTimeout(() => { ov.classList.add('s3'); ready = true; }, 1700);
    ov.addEventListener('click', () => {
      if (!ready) return;
      ov.classList.add('out');
      setTimeout(() => { show.stop(); ov.remove(); done(); }, 260);
    });
  });
}
