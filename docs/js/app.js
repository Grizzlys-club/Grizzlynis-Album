// Grizzlys Stickeralbum 2026/27 – Web-App
import * as sb from './sb.js?v=1798326152';
import { GOOGLE_LOGIN } from './config.js?v=1798326152';
import { h, clear, toast, sfx, buzz, sparks, guard, fmtCountdown, msToZurichMidnight } from './ui.js?v=1798326152';
import { S, loadAll, apply, onChange, pastedCount, fieldCount, FIELD_TOTAL, missingFields, passLevel, collectedCount, trayIds, errText, level, levelProgress, duplicateTotal } from './store.js?v=1798326152';
import { TOTAL, CHALLENGES, dispNo, TEAMS } from './data.js?v=1798326152';
import { spreadUrl, fill, clearImages } from './images.js?v=1798326152';
import { levelRing, tvBackground, tvTicker, liveDot, packArt, setNav } from './components.js?v=1798326152';
import { albumScreen, openAt } from './album.js?v=1798326152';
import { packsScreen } from './packs.js?v=1798326152';
import { playIntro } from './intro.js?v=1798326152';
import * as screens from './screens.js?v=1798326152';
import { adminScreen } from './admin.js?v=1798326152';
import { dailyReward, badgesScreen, badgeCount, BADGES } from './extras.js?v=1798326152';
import { skillScreen } from './skill.js?v=1798326152';
import { tradeScreen } from './trade.js?v=1798326152';
import { passScreen, rewardDialog } from './pass.js?v=1798326152';
import { gamesScreen, luckyDialog } from './games.js?v=1798326152';
import { calendarScreen, EVENT_LOOK } from './calendar.js?v=1798326152';
import { eventCardsScreen } from './eventcards.js?v=1798326152';
import * as social from './social.js?v=1798326152';
import { bell, startWatching, setNotifyNav, waitingPush, pushSupported, pushError } from './notify.js?v=1798326152';
import { musicEnabled, setMusic, onMusicChange } from './music.js?v=1798326152';
import { rewardCount } from './rewardq.js?v=1798326152';
import { checkGifts } from './gifts.js?v=1798326152';
import { shopScreen, coinChip } from './shop.js?v=1798326152';
import { liveBg, homePhoto } from './homefx.js?v=1798326152';
import { applyLook } from './looks.js?v=1798326152';
import { marketScreen } from './market.js?v=1798326152';
import { matchdayScreen, tourScreen, titlesScreen, recapScreen, checkPages, count as cdown } from './mitspielen.js?v=1798326152';
import { whatsNew } from './whatsnew.js?v=1798326152';
import { earnScreen, quickScreen } from './earn.js?v=1798326152';
import { showcaseScreen } from './collect.js?v=1798326152';
import { shootScreen, tipsScreen, bossScreen } from './play.js?v=1798326152';
import { fusionScreen } from './fusion.js?v=1798326152';
import { PROTECTED } from './protect.js?v=1798326152';
void PROTECTED;
import { maintenanceOn, updateScreen } from './update.js?v=1798326152';
import { ico } from './icons.js?v=1798326152';

/** Kleiner Musik-Knopf oben (an/aus). */
function musicChip() {
  const b = h('button.chip.music-chip', { 'aria-label': 'Musik an oder aus', title: 'Musik' });
  const draw = (on) => { clear(b).append(ico(on ? 'music' : 'musicoff')); b.classList.toggle('off', !on); b.setAttribute('aria-pressed', on ? 'true' : 'false'); };
  b.onclick = () => setMusic(!musicEnabled());
  draw(musicEnabled());
  const off = onMusicChange(draw);
  new MutationObserver((_, mo) => { if (!b.isConnected && b.dataset.seen) { off(); mo.disconnect(); } else if (b.isConnected) b.dataset.seen = '1'; }).observe(document.body, { childList: true, subtree: true });
  return b;
}

// Schutz gegen Einbetten in fremde Seiten (Clickjacking)
if (window.top !== window.self) { document.documentElement.innerHTML = ''; throw new Error('framed'); }

const app = document.getElementById('app');
let current = null;
let tabbar = null;
let pendingPoll = null;

let adminLogin = false;   // während eines Updates: Admin hat «Admin-Anmeldung» gedrückt

// ================================================================ Start
async function boot() {
  splash('Lade …');
  try { await sb.init(); }
  catch (e) { return loginScreen(errText(e)); }
  route();
}

async function route() {
  clearInterval(pendingPoll);
  const s = sb.currentSession();
  const updating = await maintenanceOn();
  if (!s) return updating && !adminLogin ? updateScreen(app, { onAdmin: () => { adminLogin = true; loginScreen(); } }) : loginScreen();
  let profile;
  try {
    const uid = sb.claims().sub;
    [profile] = await sb.select('profiles', 'select=*&id=eq.' + encodeURIComponent(uid));
  } catch (e) {
    if (!sb.currentSession()) return loginScreen();
    return errorScreen(errText(e));
  }
  if (!profile) return errorScreen('Dein Profil wurde nicht gefunden. Bitte melde dich neu an.', true);
  S.profile = profile;
  if (profile.status === 'blocked') return blockedScreen();
  if (updating && !profile.is_admin) return updateScreen(app);
  if (profile.status === 'pending') return pendingScreen(profile);
  if (profile.is_admin && sb.claims().aal !== 'aal2') return mfaScreen();
  if (!complete(profile)) return gateScreen(profile);
  let first;
  try { first = await loadAll(); } catch (e) { return errorScreen(errText(e)); }
  document.body.classList.add('in-app');
  let introShown = false;
  try { introShown = sessionStorage.getItem('grz.intro') === '1'; sessionStorage.setItem('grz.intro', '1'); } catch { /* */ }
  applyLook();
  const admTab = () => { const m = /^#admin-([a-z]{2,12})$/.exec(location.hash); return profile.is_admin && m ? m[1] : null; };   // Direktlink vom Home-Bildschirm-Widget
  const adm = admTab();
  if (!introShown && !adm) await playIntro();
  if (!adm) await whatsNew((to) => { location.hash = to; });
  const want = (location.hash || '').slice(1);
  if (adm) { history.replaceState(null, '', location.pathname); nav('home', { quiet: true }); nav('admin', { tab: adm }); }
  else if (/^[a-z]{2,12}$/.test(want) && want !== 'admin') { history.replaceState(null, '', location.pathname); nav('home', { quiet: true }); nav(want); } else nav('home');
  if (first && first.message) setTimeout(() => dailyReward(nav), 700);
  whenFree(() => checkGifts(nav), first && first.message ? 2400 : 1200); whenFree(() => { if (['home', 'more'].includes(curScreen)) checkPages(); }, first && first.message ? 5200 : 2600);
  window.onhashchange = () => { const k = admTab(); if (k) { history.replaceState(null, '', location.pathname); nav('admin', { tab: k }); } };
  startWatching();
  if (!profile.is_admin) setInterval(async () => { if (!document.hidden && await maintenanceOn()) location.reload(); }, 90000);
}

function splash(text) {
  clear(app).append(h('div.screen', { style: { display: 'grid', placeItems: 'center' } }, h('div.backdrop'),
    h('div', { style: { textAlign: 'center' } }, h('div.display', { style: { fontSize: '48px' } }, 'GRIZZLYS'), h('div.label', {}, text))));
}

function errorScreen(msg, logout = false) {
  clear(app).append(h('div.screen', { style: { display: 'grid', placeItems: 'center', padding: '20px' } }, h('div.backdrop'),
    h('div.panel', { style: { padding: '24px', maxWidth: '480px', textAlign: 'center' } },
      h('div.display', { style: { fontSize: '30px' } }, 'Hoppla'), h('p', {}, msg),
      h('div', { style: { display: 'flex', gap: '10px', justifyContent: 'center' } },
        h('button.btn', { onclick: () => location.reload() }, 'Nochmals'),
        logout ? h('button.btn.ghost', { onclick: async () => { await sb.signOut(); location.reload(); } }, 'Abmelden') : null))));
}

// ================================================================ Anmelden
// Bremse gegen dauernd verschickte Codes: 1, 2, 5, dann 15 Minuten Pause (der Server begrenzt zusätzlich)
const codeLog = () => { try { return JSON.parse(localStorage.getItem('grz.codes') || '{}'); } catch { return {}; } };
function nextCode(mail) { const l = (codeLog()[mail] || []).filter((t) => Date.now() - t < 36e5); return l.length ? l[l.length - 1] + [60, 120, 300, 900][Math.min(3, l.length - 1)] * 1000 : 0; }
function codeSent(mail) { const o = codeLog(); o[mail] = [...(o[mail] || []).filter((t) => Date.now() - t < 36e5), Date.now()]; try { localStorage.setItem('grz.codes', JSON.stringify(o)); } catch { /* */ } }
function loginScreen(err = '') {
  document.body.classList.remove('in-app');
  const email = h('input.input', { type: 'email', autocomplete: 'email', inputmode: 'email', placeholder: 'name@beispiel.ch', required: true });
  const code = h('input.input.code-input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 10, placeholder: '••••••' });
  const error = h('div.error', {}, err);
  const box = h('div.box.panel');
  let sentTo = '';

  function step1() {
    clear(box).append(
      h('div.label', {}, 'Anmelden'),
      h('h2.display.title', { style: { margin: '6px 0 14px' } }, 'Willkommen'),
      h('label.field', {}, h('span', {}, 'E-Mail'), email),
      error,
      h('button.btn.block', { onclick: send }, 'Code per E-Mail senden'),
      GOOGLE_LOGIN ? h('div.divider', {}, 'oder') : null,
      !GOOGLE_LOGIN ? null : h('button.gbtn', { onclick: () => sb.signInWithGoogle().catch((e) => { error.textContent = errText(e); }) }, h('b', { style: { color: '#4285f4', fontSize: '18px' } }, 'G'), 'Mit Google anmelden'),
      h('div.lock', {}, '🔒', h('div', {}, 'Nur für Mitglieder der Grizzlys. Jeder neue Zugang wird zuerst vom Admin geprüft und freigegeben. Vorher sind keine Fotos oder Namen sichtbar.')));
    email.addEventListener('keydown', (e) => e.key === 'Enter' && send());
    setTimeout(() => email.focus(), 50);
  }
  function step2() {
    clear(box).append(
      h('div.label', {}, 'Code eingeben'),
      h('h2.display.title', { style: { margin: '6px 0 6px' } }, 'Schau in dein Postfach'),
      h('p.muted', {}, 'Wir haben einen Code an ', h('b', { style: { color: '#fff' } }, sentTo), ' geschickt. Er gilt ein paar Minuten. Schau auch im Spam-Ordner nach.'),
      code, error,
      h('button.btn.block', { style: { marginTop: '10px' }, onclick: verify }, 'Anmelden'),
      h('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: '12px' } },
        h('button.small.muted', { onclick: () => { error.textContent = ''; step1(); } }, '‹ Andere E-Mail'),
        h('button.small.muted', { onclick: send }, 'Neuen Code senden')));
    code.value = '';
    code.addEventListener('input', () => { code.value = code.value.replace(/\D/g, ''); if (code.value.length >= 6) verify(); });
    setTimeout(() => code.focus(), 50);
  }
  async function send() {
    const v = email.value.trim().toLowerCase();
    error.textContent = '';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) { error.textContent = 'Bitte eine gültige E-Mail-Adresse eingeben.'; return; }
    const wait = Math.ceil((nextCode(v) - Date.now()) / 1000);
    if (wait > 0) { error.textContent = `Du hast eben einen Code bekommen. Einen neuen gibt es in ${wait > 90 ? Math.ceil(wait / 60) + ' Minuten' : wait + ' Sekunden'}.`; return; }
    try {
      try { await sb.sendEmailCode(v); } catch (e) { if (!/sending|magic link/i.test(String(e.message))) throw e; error.textContent = 'Einen Moment …'; await new Promise((r) => setTimeout(r, 2500)); await sb.sendEmailCode(v); error.textContent = ''; }
      sentTo = v; codeSent(v);
      step2();
    } catch (e) { error.textContent = errText(e); }
  }
  let verifying = false;
  async function verify() {
    if (verifying) return;
    const c = code.value.trim();
    if (c.length < 6) { error.textContent = 'Der Code hat 6 Ziffern.'; return; }
    verifying = true; error.textContent = '';
    try { await sb.verifyEmailCode(sentTo, c); route(); }
    catch (e) { error.textContent = errText(e); buzz([30, 30, 30]); verifying = false; }
  }

  clear(app).append(h('div.screen', {}, h('div.backdrop'),
    h('div.auth', {},
      h('div.hero', {},
        h('img.hero-logo', { src: 'icons/grizzlys-badge.png', alt: 'Grizzlys' }),
        h('div.label', {}, 'Unihockey am Greifensee'),
        h('div.display', {}, 'Grizzlys'),
        h('div.display', { style: { fontSize: '26px', color: 'var(--champagne)' } }, 'Stickeralbum · Saison 26/27'),
        h('p.muted', { style: { maxWidth: '420px' } }, 'Päckli öffnen, Sticker einkleben, tauschen und das Album komplett machen – das offizielle digitale Album der Grizzlys.')),
      box)));
  step1();
}

// ================================================================ Name und Mannschaft sind Pflicht
const teamSelect = (cur) => h('select.input', { required: true }, ['', ...TEAMS].map((t) => h('option', { value: t, selected: t === (cur || '') }, t || 'Bitte wählen')));
const complete = (p) => String(p.display_name || '').trim().length >= 2 && TEAMS.includes(String(p.team || '').trim());
const profileError = (n, t) => (n.trim().length < 2 ? 'Bitte gib deinen Vor- und Nachnamen ein.' : !TEAMS.includes(t) ? 'Bitte wähle deine Mannschaft.' : '');
function gateScreen(p) {
  document.body.classList.remove('in-app');
  const name = h('input.input', { maxlength: 40, placeholder: 'Vorname Nachname', value: p.display_name || '', autocomplete: 'name' }), team = teamSelect(p.team), error = h('div.error', { role: 'alert' });
  const go = guard(async () => { error.textContent = profileError(name.value, team.value); if (error.textContent) return; try { await sb.rpc('complete_profile', { p_name: name.value, p_team: team.value }); route(); } catch (e) { error.textContent = errText(e); } });
  clear(app).append(h('div.screen', {}, h('div.backdrop'), h('div.auth', {}, h('div.hero', {}, h('div.label', {}, 'Kurz ergänzen'), h('div.display', {}, 'Grizzlys'), h('p.muted.gate-lead', {}, 'Damit alle wissen, mit wem sie tauschen, braucht jedes Mitglied einen Namen und eine Mannschaft. Deine Sammlung bleibt, wie sie ist.')),
    h('div.box.panel', {}, h('h2.display.title', {}, 'Name und Mannschaft'), h('label.field', {}, h('span', {}, 'Name'), name), h('label.field', {}, h('span', {}, 'Mannschaft'), team), error, h('button.btn.block', { onclick: go }, 'Weiter zum Album')))));
}

// ================================================================ Zugang beantragen / warten
function pendingScreen(profile) {
  document.body.classList.remove('in-app');
  const name = h('input.input', { maxlength: 40, placeholder: 'Vorname Nachname', value: profile.display_name || '' });
  const team = teamSelect(profile.team);
  const rel = h('select.input', {}, [['spieler', 'Ich spiele selbst'], ['eltern', 'Ich bin Elternteil'], ['trainer', 'Ich bin Trainer/in'], ['andere', 'Anderes']]
    .map(([v, l]) => h('option', { value: v, selected: v === profile.relation }, l)));
  const note = h('textarea.input', { rows: 2, maxlength: 300, placeholder: 'z. B. «Mutter von Lea, U11 Schwerzi»' }, profile.note || '');
  const error = h('div.error');
  const box = h('div.box.panel');

  function waiting() {
    clear(box).append(
      h('div', { style: { fontSize: '46px' } }, '⏳'),
      h('h2.display.title', {}, 'Warte auf Freigabe'),
      h('p.muted', {}, 'Deine Anfrage ist beim Admin. Sobald er dich freigibt, kannst du loslegen. Diese Seite schaut alle 20 Sekunden nach.'),
      h('div', { style: { display: 'flex', gap: '10px', flexWrap: 'wrap' } },
        h('button.btn', { onclick: () => route() }, 'Jetzt prüfen'),
        pushSupported() ? h('button.btn.gold', { onclick: guard(async (e) => { const b = e.currentTarget; try { await waitingPush(); b.textContent = 'Wir melden uns bei dir'; toast('Du bekommst eine Mitteilung, sobald du freigegeben bist.'); } catch (x) { toast(pushError(x), 6000); } }) }, 'Benachrichtige mich') : null,
        h('button.btn.ghost', { onclick: form }, 'Angaben ändern'),
        h('button.btn.ghost', { onclick: async () => { clearInterval(pendingPoll); await sb.signOut(); location.reload(); } }, 'Abmelden')));
    clearInterval(pendingPoll);
    pendingPoll = setInterval(async () => {
      try {
        const [p] = await sb.select('profiles', 'select=status&id=eq.' + encodeURIComponent(sb.claims().sub));
        if (p && p.status !== 'pending') route();
      } catch { /* */ }
    }, 20000);
  }
  function form() {
    clearInterval(pendingPoll);
    clear(box).append(
      h('div.label', {}, 'Zugang beantragen'),
      h('h2.display.title', { style: { margin: '6px 0 12px' } }, 'Wer bist du?'),
      h('label.field', {}, h('span', {}, 'Name'), name),
      h('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' } },
        h('label.field', {}, h('span', {}, 'Team'), team),
        h('label.field', {}, h('span', {}, 'Ich bin'), rel)),
      h('label.field', {}, h('span', {}, 'Nachricht an den Admin (optional)'), note),
      error,
      h('button.btn.block', { onclick: submit }, 'Anfrage senden'),
      h('p.small.muted', { style: { marginTop: '10px' } }, `Angemeldet als ${profile.email}. Dein Name ist später für andere Mitglieder beim Tauschen und in der Rangliste sichtbar.`));
  }
  async function submit() {
    error.textContent = profileError(name.value, team.value);
    if (error.textContent) return;
    try {
      await sb.rpc('request_access', { p_name: name.value, p_team: team.value, p_relation: rel.value, p_note: note.value });
      profile.requested_at = new Date().toISOString();
      waiting();
    } catch (e) { error.textContent = errText(e); }
  }
  clear(app).append(h('div.screen', {}, h('div.backdrop'), h('div.auth', {},
    h('div.hero', {}, h('div.label', {}, 'Fast geschafft'), h('div.display', {}, 'Grizzlys'),
      h('p.muted', { style: { maxWidth: '420px' } }, 'Zum Schutz der Kinder sieht man Fotos und Namen erst, wenn der Admin deinen Zugang freigegeben hat.')),
    box)));
  if (profile.requested_at) waiting(); else form();
}

function blockedScreen() {
  document.body.classList.remove('in-app');
  clear(app).append(h('div.screen', { style: { display: 'grid', placeItems: 'center', padding: '20px' } }, h('div.backdrop'),
    h('div.panel', { style: { padding: '24px', maxWidth: '460px', textAlign: 'center' } },
      h('div', { style: { fontSize: '46px' } }, '🔒'), h('h2.display.title', {}, 'Kein Zugang'),
      h('p.muted', {}, 'Dein Zugang wurde vom Admin gesperrt. Wenn das ein Fehler ist, melde dich beim Verein.'),
      h('button.btn.ghost', { onclick: async () => { await sb.signOut(); location.reload(); } }, 'Abmelden'))));
}

// ================================================================ Zwei-Faktor fuer den Admin
async function mfaScreen() {
  document.body.classList.remove('in-app');
  const box = h('div.box.panel');
  const code = h('input.input.code-input', { inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: 6, placeholder: '••••••' });
  const error = h('div.error');
  clear(app).append(h('div.screen', {}, h('div.backdrop'), h('div.auth', {},
    h('div.hero', {}, h('div.label', {}, 'Admin-Schutz'), h('div.display', {}, 'Zwei-Faktor'),
      h('p.muted', { style: { maxWidth: '420px' } }, 'Das Admin-Konto ist doppelt geschützt: E-Mail-Code UND ein Code aus deiner Authenticator-App (z. B. Passwörter-App vom iPhone, Google Authenticator oder Microsoft Authenticator). Ohne diesen zweiten Code kann niemand Zugänge freigeben.')),
    box)));
  let user;
  try { user = await sb.getUser(); } catch (e) { error.textContent = errText(e); }
  const verified = (user && user.factors || []).find((f) => f.factor_type === 'totp' && f.status === 'verified');
  let factorId = verified && verified.id;
  const go = async () => {
    error.textContent = '';
    if (code.value.length !== 6) return;
    try { await sb.mfaVerify(factorId, code.value); route(); }
    catch (e) { error.textContent = errText(e); code.value = ''; buzz([30, 30, 30]); }
  };
  code.addEventListener('input', () => { code.value = code.value.replace(/\D/g, ''); if (code.value.length === 6) go(); });
  const logout = h('button.small.muted', { style: { marginTop: '12px' }, onclick: async () => { await sb.signOut(); location.reload(); } }, 'Abmelden');
  if (verified) {
    clear(box).append(h('div.label', {}, 'Admin-Anmeldung'), h('h2.display.title', {}, 'Code aus der App'),
      h('p.muted', {}, 'Öffne deine Authenticator-App und gib den 6-stelligen Code für «Grizzlys Album» ein.'), code, error, logout);
  } else {
    let enroll;
    try { enroll = await sb.mfaEnroll(); } catch (e) { error.textContent = errText(e); }
    if (enroll) factorId = enroll.id;
    const qr = h('img', { alt: 'QR-Code', style: { width: '180px', height: '180px', background: '#fff', borderRadius: '10px', padding: '8px', pointerEvents: 'auto' } });
    if (enroll) {
      const raw = String(enroll.totp.qr_code || '');
      const svg = raw.startsWith('data:') ? decodeURIComponent(raw.slice(raw.indexOf(',') + 1)) : raw;
      if (raw.includes(';base64,')) qr.src = raw;
      else qr.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }
    clear(box).append(h('div.label', {}, 'Einmalig einrichten'), h('h2.display.title', {}, 'Zweiten Faktor einrichten'),
      h('ol.muted', { style: { paddingLeft: '18px' } },
        h('li', {}, 'Öffne auf dem Handy die Kamera oder deine Authenticator-App.'),
        h('li', {}, 'Scanne diesen QR-Code und speichere den Eintrag.'),
        h('li', {}, 'Gib den 6-stelligen Code ein, den die App jetzt zeigt.')),
      h('div', { style: { display: 'flex', gap: '16px', alignItems: 'center', flexWrap: 'wrap' } }, qr,
        h('div', { style: { flex: 1, minWidth: '160px' } }, h('div.small.muted', {}, 'Kein QR-Scan möglich? Schlüssel von Hand eingeben:'),
          h('div', { style: { fontFamily: 'monospace', fontSize: '13px', wordBreak: 'break-all', userSelect: 'text', WebkitUserSelect: 'text', margin: '6px 0 12px' } }, enroll ? enroll.totp.secret : ''), code)),
      error, logout);
  }
  setTimeout(() => code.focus(), 50);
}

// ================================================================ Navigation
const TABS = [
  ['home', '🏟️', 'Halle'], ['album', '📒', 'Album'], ['packs', '📦', 'Päckli'], ['stickers', '🗂️', 'Sticker'],
  ['trade', '🔁', 'Tauschen'], ['challenges', '🎯', 'Challenges'], ['more', '☰', 'Mehr'],
];
const NO_TABS = new Set(['album', 'packs', 'quiz', 'wheel', 'admin']);

let curScreen = 'home';
function nav(name, opts = {}) {
  if (current && current.cleanup) current.cleanup();
  document.querySelectorAll('body > .walkout').forEach((x) => x.remove());
  document.querySelectorAll('body > .p3d .p3d-skip').forEach((x) => x.click());   // offenes 3D-Päckli sauber beenden
  curScreen = name;   // nie eine alte Einblendung stehen lassen
  const map = {
    home: homeScreen, album: albumScreen, packs: packsScreen, stickers: screens.stickersScreen, trade: tradeScreen, games: gamesScreen, pass: passScreen, calendar: calendarScreen,
    challenges: screens.challengesScreen, more: screens.moreScreen, quiz: screens.quizScreen, wheel: screens.wheelScreen,
    leader: social.leaderScreen, duel: social.duelScreen, badges: badgesScreen, skill: skillScreen, dream: screens.dreamScreen, cert: screens.certScreen, myteam: screens.myTeamScreen,
    admin: adminScreen, eventcards: eventCardsScreen, shop: shopScreen, market: marketScreen, fusion: fusionScreen,
    showcase: showcaseScreen, earn: earnScreen, quick: quickScreen, shootout: shootScreen, tips: tipsScreen, boss: bossScreen, matchday: matchdayScreen, tour: tourScreen, titles: titlesScreen, recap: recapScreen,
  };
  if (name === 'album' && opts.spread !== undefined) openAt(opts.spread);
  current = (map[name] || homeScreen)(nav, opts);
  if (!current.querySelector('.tvbg') && name !== 'album') current.prepend(tvBackground({ embers: false }));
  clear(app).append(current);
  if (name === 'album' && opts.pasteAll && current.api) setTimeout(() => current.api.pasteAll(), 400);
}

function renderTabbar(active) {
  const tray = trayIds().length;
  const ready = S.state.incoming;
  tabbar = h('nav.tabbar', {}, TABS.map(([k, ico, label]) => h('button.tab' + (k === active ? '.active' : ''), { onclick: () => { sfx('tick', 0.2); nav(k); } },
    h('span.ico', {}, ico), h('span.txt', {}, label),
    k === 'album' && tray ? h('span.dot', {}, String(tray)) : null,
    k === 'packs' && (S.state.packs + rewardCount()) ? h('span.dot', {}, String(S.state.packs + rewardCount())) : null,
    k === 'trade' && ready ? h('span.dot', {}, String(ready)) : null)));
  return tabbar;
}

// ================================================================ Halle (Startseite) – 1:1 wie HomeView.swift
function homeScreen(nav, opts = {}) {
  const opts_quiet = !!opts.quiet; let mdT = 0;
  const root = h('div.screen.home');
  const pct = Math.round((fieldCount() / FIELD_TOTAL) * 100);
  const tray = trayIds().length;
  const missingN = missingFields();
  const countdown = h('span', {}, fmtCountdown(msToZurichMidnight()));
  const t = setInterval(() => { countdown.textContent = fmtCountdown(msToZurichMidnight()); }, 1000);

  const hint = tray ? `${tray} neue Sticker warten aufs Einkleben`
    : S.state.packs > 0 ? `${S.state.packs} Päckli bereit zum Öffnen`
      : rewardCount() ? `${rewardCount()} Belohnungs-Päckli warten auf dich`
      : !S.state.wheelDone ? 'Glücksrad dreht heute noch gratis' : 'Hol dir Päckli mit Quiz und Challenges';
  const oo = (S.state.oneOfOne || [])[0], tk = S.state.tour || {};
  const ticker = [hint, S.state.streak > 1 ? `${S.state.streak} Tage in Folge dabei` : null, tk.pick ? 'Turnier: Deine Partie wartet auf dich!' : tk.signed ? null : 'Wochenend-Turnier: Jetzt anmelden und den Pokal holen',
    S.state.event ? `${(EVENT_LOOK[S.state.event.id] || { name: 'Event-Kalender' }).name}: jeden Tag ein Türchen!` : null,
    oo && oo.mine ? 'DU hast den ultra-seltenen Raphael Moor!' : 'Raphael Moor: nur in etwa 1 von 2000 Päckli',
    S.state.lucky ? (S.state.luckyGot ? '🍀 Glückssticker heute schon gezogen – +150 XP!' : `🍀 Glückssticker heute: Nr. ${dispNo(S.state.lucky)} – wer ihn zieht, bekommt +150 XP`) : null,
    S.state.tipsOpen ? `${S.state.tipsOpen} ${S.state.tipsOpen === 1 ? 'Match wartet' : 'Matches warten'} auf deinen Tipp` : null, S.state.boss && S.state.boss.hp ? `${S.state.boss.name} greift an – hilf mit!` : null,
    `${badgeCount()}/${BADGES.length} Abzeichen`, 'Marktplatz: Verkaufe deine Doppelten für Coins', 'Grizzly-Pass: jede Stufe bringt eine Belohnung', 'Skill-Challenge bringt +1 Päckli', 'Quiz bringt +1 Päckli', 'Shop: jeden Tag drei Angebote', 'Spezial-Sticker: nur in ca. 1 von 25 Päckli', 'Doppelte mit Kollegen tauschen']
    .filter(Boolean).join('     ●     ');

  const top = h('div.topbar', {},
    h('div.brand', {}, h('div.display', {}, 'GRIZZLYS'), h('i.slash'),
      h('div', {}, h('div.label', { style: { fontSize: '9px', color: 'var(--text2)' } }, 'STICKERALBUM'), h('div.label', { style: { fontSize: '11px' } }, 'SAISON 26/27'))),
    tvTicker(ticker),
    S.state.streak > 1 ? h('button.chip.hot', { onclick: () => dailyInfo(), 'aria-label': 'Deine Serie' }, '🔥 ', String(S.state.streak)) : null,
    S.state.event ? h('button.chip.event.top-x', { onclick: () => nav('calendar'), 'aria-label': 'Event-Kalender' }, (EVENT_LOOK[S.state.event.id] || { icon: '🏆' }).icon, h('span.chip-t', {}, ' ' + S.state.event.title.toUpperCase())) : null,
    S.state.lucky ? h('button.chip.lucky' + (S.state.luckyGot ? '.got' : ''), { onclick: luckyDialog, title: 'Glückssticker des Tages' }, '🍀', h('span.chip-t', {}, ' ' + (S.state.luckyGot ? '✓' : '#' + dispNo(S.state.lucky)))) : null,
    h('button.chip.lime.top-x', { onclick: screens.redeemDialog }, '🎟 CODE'),
    coinChip(nav),
    musicChip(),
    bell(),
    h('button', { onclick: () => nav('more'), 'aria-label': 'Profil' }, levelRing(level(), levelProgress())));

  const cover = h('div.cv', {}, h('div.bk', {}, fill(h('img', { alt: '' }), () => spreadUrl('cover'))));
  const albumCard = h('button.card.panel.albumcard', { onclick: () => nav('album') },
    cover,
    h('div.info', {},
      h('div.ac-top', {}, h('div.label', {}, 'MEIN ALBUM'), tray ? liveDot('NEU') : null),
      h('div.pct', {}, h('div.display.num', {}, String(pct)), h('div.display', {}, '%')),
      h('div.bar', {}, h('i', { style: { width: pct + '%' } })),
      h('small.ac-sub', {}, `${fieldCount()} von ${FIELD_TOTAL} Stickern`),
      h('div.ac-st', {}, h('span', {}, h('b', {}, String(missingN)), ' fehlen'), h('span', {}, h('b', {}, String(duplicateTotal())), ' doppelt')),
      h('span.btn.ac-go', {}, tray ? `${tray} einkleben` : 'Zum Album')));

  const n = Math.min(3, Math.max(S.state.packs, 1));
  const fan = h('div.fan', {}, h('div.bobber', {}, ...Array.from({ length: n }, (_, i) => {
    const k = i - (n - 1) / 2;
    const p = h('div.pk', { style: { transform: `translate(${k * 16}px, ${Math.abs(k) * 4}px) rotate(${k * 10}deg)`, opacity: S.state.packs ? 1 : 0.35 } });
    const wr = document.documentElement.dataset.wrap; p.append(h('img.pk3', { alt: '', src: `icons/packs/${wr ? 'wrap-' + wr : 'normal'}.webp` }));
    return p;
  })));
  const packCard = h('button.card.panel.lime.packcard', { onclick: () => nav('packs', { special: S.state.specialPacks > 0 && !S.state.packs && !rewardCount() }) },
    h('div.ac-top', {}, h('div.label', {}, 'PÄCKLI'), S.state.specialPacks > 0 ? h('span.pc-sp', {}, ico('star'), String(S.state.specialPacks)) : null),
    fan,
    S.state.packs ? h('span.btn.ac-go', {}, S.state.packs === 1 ? '1 öffnen' : `${S.state.packs} öffnen`)
      : h('div.pc-wait', {}, h('small', {}, 'Neue in'), h('b', {}, countdown)));

  const tile = (title, sub, done, accent, icon, onclick) => h('button.panel.small-cut.tile2' + (done ? '.done' : ''), { onclick, style: { '--accent': accent } },
    h('div.top', {}, h('div.ic', {}, icon), done ? h('span.ok', {}, ico('check')) : h('span.dot')),
    h('div.t', {}, title), h('div.s', {}, sub));
  // Matchtag: Countdown bis zum nächsten Anpfiff, nach einem Sieg wartet hier die Siegprämie
  const M = S.state.md || {}, md = M.n > 0 || M.bonus; let mdTile = null;
  if (md) { const sub = h('span', {}, ''), upd = () => { sub.textContent = M.bonus ? 'Siegprämie abholen!' : M.next && new Date(M.next) > Date.now() ? `${M.team} in ${cdown(new Date(M.next) - Date.now())}` : M.live ? 'Es wird gespielt!' : 'Resultate von heute'; }; upd(); mdT = setInterval(upd, 1000); mdTile = tile('Matchtag', sub, false, M.bonus ? 'var(--gold)' : 'var(--orange)', ico('scoreboard'), () => nav('matchday')); mdTile.classList.add('md-tile'); root.classList.add('md-day'); }
  const tiles = h('div.tiles', {},
    tile('Glücksrad', S.state.wheelDone ? 'Morgen wieder' : '1× gratis drehen', S.state.wheelDone, 'var(--gold)', '🎡', () => nav('wheel')),
    tile('Quiz', S.state.quizDone ? 'Erledigt' : '+1 Päckli', S.state.quizDone, 'var(--cyan)', '❓', () => nav('quiz')),
    tile('Skill', S.state.skillDone ? 'Morgen wieder' : '+1 Päckli', S.state.skillDone, 'var(--lime)', '🏑', () => nav('skill')),
    md && !S.state.invites ? mdTile : S.state.invites ? tile('Penaltyduell', 'Jemand wartet auf dich!', false, 'var(--orange)', '🥅', () => nav('shootout'))
      : S.state.duelTurn ? tile('Quiz-Duell', `${S.state.duelTurn} wartet auf dich`, false, 'var(--orange)', '⚔️', () => nav('duel'))
        : S.state.boss ? tile('Boss-Bär', S.state.boss.claim ? 'Belohnung abholen' : !S.state.boss.hp ? 'Besiegt!' : S.state.boss.left ? 'Jetzt kämpfen' : 'Morgen wieder', !S.state.boss.claim && (!S.state.boss.hp || !S.state.boss.left), 'var(--orange)', '👹', () => nav('boss')) : tile('Quiz-Duell', 'Fordere jemanden heraus', false, 'var(--orange)', '⚔️', () => nav('duel')));

  const claimable = CHALLENGES.filter((c) => !S.state.claimed.includes(c.id) && screens.challengeReady(c)).length;
  const tab = (title, icon, route, dot) => h('button.htab', { onclick: () => { sfx('tick', 0.2); nav(route); } },
    h('i.i', {}, icon), h('span', {}, title), dot ? h('i.tdot') : null);
  const calTab = S.state.event ? tab(EVENT_LOOK[S.state.event.id] ? (S.state.event.id === 'weihnachten' ? 'Advent' : 'Kalender') : 'Kalender', (EVENT_LOOK[S.state.event.id] || { icon: '🎁' }).icon, 'calendar') : null;
  const list = [calTab, tab('Sticker', '▦', 'stickers'), tab('Tauschen', '⇄', 'trade', S.state.incoming > 0), tab('Markt', '🪙', 'market'), tab('Shop', '🛍️', 'shop'),
    tab('Spiele', '🎮', 'games', !!S.state.games && Object.keys(S.state.games).length < 3 || (S.state.tipsOpen || 0) + (S.state.invites || 0) > 0 || !!(S.state.tour || {}).pick), tab('Aufgaben', '🏆', 'challenges', claimable > 0), tab('Rang', '≡', 'leader'), tab('Mehr', '☰', 'more', (S.state.wishes || 0) + (S.state.goldWishes || 0) > 0)].filter(Boolean);
  const tabs = h('div.hometabs', { style: { gridTemplateColumns: `repeat(${list.length}, 1fr)` } }, list);

  const bg = tvBackground({ photo: true, embers: true }), hb = document.documentElement.dataset.homebg || ''; if (hb.startsWith('live-')) liveBg(bg, hb); else homePhoto(bg).catch(() => {});
  root.append(bg, top, h('div.home-cols', {}, albumCard, packCard, tiles), tabs);
  // Punkt am Kalender, wenn ein Türchen wartet
  if (calTab) sb.rpc('calendar_state').then((c) => { if (c) S.state.calOpened = c.total || 0; if (c && c.doors && c.doors.some((d) => !d.open && d.day === c.today) && !calTab.querySelector('.tdot')) calTab.append(h('i.tdot')); }).catch(() => {});
  // Einflug wie nach dem Intro
  if (!opts_quiet) [[top, 0, -30, 0], [albumCard, -60, 0, 50], [packCard, 0, 40, 120], [tiles, 60, 0, 180], [tabs, 0, 40, 250]].forEach(([el, x, y, d]) =>
    el.animate([{ opacity: 0, transform: `translate(${x}px,${y}px)` }, { opacity: 1, transform: 'none' }], { duration: 550, delay: d, easing: 'cubic-bezier(.2,1.2,.4,1)', fill: 'backwards' }));

  let pending = 0;
  const off = onChange(() => {
    if (pending) return;
    pending = requestAnimationFrame(() => { pending = 0; if (current === root && !document.querySelector('.modal')) nav('home', { quiet: true }); });
  });
  root.cleanup = () => { clearInterval(t); clearInterval(mdT); off(); cancelAnimationFrame(pending); };
  return root;
}

// Sitzung laeuft ab oder wird ungueltig -> zurueck zum Login
sb.onAuth((s) => {
  if (!s) {
    clearImages();
    document.body.classList.remove('in-app');
    // Sitzung abgelaufen oder Konto geloescht -> sauber zur Anmeldung
    if (S.profile) { S.profile = null; setTimeout(() => location.reload(), 300); }
  }
});

// Wenn das Fenster wieder sichtbar wird: Stand neu laden (neuer Tag, Tausch-Angebote)
document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible' || !S.profile || S.profile.status !== 'approved' || !sb.currentSession()) return;
  try {
    const st = await sb.rpc('get_state');
    apply(st);
    if (st.message) import('./extras.js?v=1798326152').then((m) => m.dailyReward(nav));
  } catch (e) {
    if (/nicht_freigegeben/.test(String(e.message))) location.reload();
  }
});

// Level-Up erkennen
let lastLevel = null;
onChange(() => {
  const l = level();
  if (lastLevel !== null && l > lastLevel) {
    sfx('win'); buzz([40, 30, 80]);
    sparks(innerWidth / 2, innerHeight / 2, { count: 100, colors: ['#ffcc4d', '#fff', '#ff9e2e'] });
    toast(`LEVEL UP! Level ${l}`, 3000);
  }
  lastLevel = l;
  applyLook();
  claimLevelReward(passLevel());
  if (S.state && S.state.gifts > 0 && curScreen === 'home' && !document.querySelector('.modal')) checkGifts(nav);
});

// Grizzly-Pass: jede neue Stufe bringt eine Belohnung – der Server rechnet nach und gibt sie nur einmal
/** Wartet, bis kein anderes Fenster offen ist (nie zwei Belohnungen übereinander) */
function whenFree(fn, ms) { setTimeout(() => (document.querySelector('.modal, .p3d, .walkout, .g3, .up-ov, .v2-box, .intro') ? whenFree(fn, 900) : fn()), ms); }
let claiming = false;
async function claimLevelReward(l) {
  if (claiming || typeof S.state.levelClaimed !== 'number' || l <= S.state.levelClaimed) return;
  claiming = true;
  try {
    const r = await sb.rpc('claim_level_reward');
    apply(r);
    if (r.rewards && r.rewards.length) whenFree(() => rewardDialog(r, nav), 1400);
  } catch { /* später nochmals */ }
  claiming = false;
}

setNav(nav);
setNotifyNav(nav);
if (location.hostname === '127.0.0.1') window.__nav = nav;   // nur fuer lokale Tests
boot().catch((e) => errorScreen(errText(e)));

// ---------------------------------------------------------------- Neue Version erkennen
// Holt die Startseite ohne Zwischenspeicher. Ist eine neuere Version online, lädt die App neu
// (nur auf der Startseite, damit niemand mitten im Päckli oder Quiz unterbrochen wird).
(() => {
  const mine = new URL(document.querySelector('script[type=module]').src).searchParams.get('v');
  let pending = false;
  async function check() {
    try {
      const html = await (await fetch('./index.html?nc=' + Date.now(), { cache: 'no-store' })).text();
      const v = (html.match(/app\.js\?v=(\d+)/) || [])[1];
      if (v && v !== mine) pending = true;
    } catch { /* offline */ }
    if (pending && curScreen === 'home' && !document.querySelector('.code-input, .auth input:focus, .p3d, .g3, .v2-box, .intro') && !document.querySelector('.walkout, .modal-back, .overlay')) location.reload();
  }
  setInterval(check, 5 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  setTimeout(check, 15000);
})();

function dailyInfo() { import('./extras.js?v=1798326152').then((m) => m.dailyReward(nav, true)); }
