// Spielstand im Browser. Die Wahrheit liegt immer auf dem Server: jede Aenderung geht ueber eine
// gepruefte Datenbank-Funktion, und der Server schickt den neuen Stand zurueck.
import { rpc, select } from './sb.js?v=1798722646';
import { showEvents, EVENT_ORDER, EVENT_IDS, ALL_EVENT_IDS, TOTAL, SPECIAL_IDS, BONUS_IDS, SECTIONS, ALBUM_IDS, isAlbum, GOLDV, GOLDV_IDS, FIELD_IDS, FIELD_TOTAL, GOLD_FREE, secIds } from './data.js?v=1798722646';

export const S = {
  profile: null,
  meta: new Map(),     // id -> { kind, caption, landscape, has_image }
  counts: new Map(),   // id -> { c, p }
  state: { packs: 0, streak: 0, opened: 0, team: 0, quizDone: false, wheelDone: false, bonusXP: 0, dreamTeam: [0, 0, 0, 0, 0, 0], claimed: [], incoming: 0, specialPacks: 0, skillDone: false, event: null, oneOfOne: null, duelTurn: 0, avatar: null },
};

const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit() { [...listeners].forEach((fn) => { try { fn(); } catch (e) { console.error(e); } }); }

/** Events, die schon begonnen haben oder von denen man etwas besitzt */
export const eventsOpen = () => new Set(EVENT_ORDER.filter((e) => !S.state.eventsOn || S.state.eventsOn.includes(e) || EVENT_IDS[e].some((id) => (S.counts.get(id) || { c: 0 }).c > 0)));

export function apply(st) {
  if (!st) return;
  const s = st.state || st;
  if (s.stickers) {
    S.counts = new Map(s.stickers.map(([id, c, p, g, t]) => [id, { c, p, g: !!g, t: t || 0 }]));
  }
  for (const k of ['packs', 'streak', 'opened', 'team', 'quizDone', 'wheelDone', 'bonusXP', 'dreamTeam', 'claimed', 'incoming', 'specialPacks', 'skillDone', 'event', 'oneOfOne', 'duelTurn', 'avatar', 'lucky', 'luckyGot', 'levelClaimed', 'games', 'wheelBonus', 'frame', 'wishes', 'goldWishes', 'coins', 'owned', 'equip', 'gifts', 'market', 'megaSpins', 'tasks', 'quickLeft', 'showcase', 'up', 'eventsOn', 'invites', 'boss', 'md', 'tour', 'title', 'cups', 'crown', 'best', 'freeDay', 'no']) {
    if (k in s) S.state[k] = s[k];
  }
  if (S.state.eventsOn && !document.querySelector('.book')) showEvents(eventsOpen());
  emit();
}

export async function loadAll() {
  const [meta, st] = await Promise.all([select('stickers', 'select=id,kind,caption,full_name,landscape,has_image,base_id&order=id'), rpc('get_state')]);
  S.meta = new Map(meta.map((m) => [m.id, m]));
  apply(st);
  return st;
}

export const meta = (id) => S.meta.get(id) || { id, kind: 'player', caption: '#' + id, landscape: false, has_image: true };
export const count = (id) => (S.counts.get(id) || { c: 0 }).c;
/** Stufe: 0 normal, 1 Silber, 2 Diamant */
export const tierOf = (id) => (S.counts.get(id) || {}).t || 0;
export const isPasted = (id) => !!(S.counts.get(id) || {}).p;

/** Ein Feld gilt als gefüllt, wenn der normale Sticker ODER seine Gold-Variante eingeklebt ist. */
/** Liegt diese Gold-Variante auf der Gold-Seite (statt über dem normalen Sticker)? */
export const onGoldPage = (id) => !!(S.counts.get(id) || {}).g;
const slotPasted = (id) => isPasted(id) || (isPasted(id + GOLDV) && !onGoldPage(id + GOLDV));
const slotHave = (id) => count(id) > 0 || count(id + GOLDV) > 0;
export function pastedCount() { let n = 0; for (const id of ALBUM_IDS) if (slotPasted(id)) n++; return n; }
export function collectedCount() { let n = 0; for (const id of ALBUM_IDS) if (slotHave(id)) n++; return n; }
/** Sticker, die noch eingeklebt werden können (auch Event-Sticker). */
export function trayIds() { return [...S.counts].filter(([id, v]) => v.c > 0 && !v.p && meta(id).kind !== 'retired').map(([id]) => id).sort((a, b) => a - b); }
export function duplicates() { return [...S.counts].filter(([id, v]) => isAlbum(id) && v.c > 1).map(([id, v]) => ({ id, extra: v.c - 1 })); }
/** Alle Felder, für die man noch keinen Sticker hat (Teams, Camp, Gold-Seite, Legenden, Hologramme, Events). */
export function missing() { return FIELD_IDS.filter((i) => isAlbum(i) ? !slotHave(i) : count(i) === 0); }
/** Freie Felder der Gold-Seite, für die man noch keine Gold-Variante übrig hat. */
export function goldMissing() {
  let free = 0; for (const id of GOLDV_IDS) if (count(id) > 0 && !(isPasted(id) && !onGoldPage(id))) free++;
  return Math.max(0, GOLD_FREE.length - free);
}
export const missingFields = () => missing().length + goldMissing();
export function duplicateTotal() { return duplicates().reduce((a, d) => a + d.extra, 0); }
/** Gefüllte Felder im ganzen Album (Teams, Spezial, Camp, Legenden, Events, Gold-Seite). */
export function fieldCount() {
  let n = 0; for (const id of FIELD_IDS) if (isAlbum(id) ? slotPasted(id) : isPasted(id)) n++;
  let g = 0; for (const id of GOLDV_IDS) if (isPasted(id) && onGoldPage(id)) g++;
  return n + Math.min(g, GOLD_FREE.length);
}
export { FIELD_TOTAL };
export function progress() { return pastedCount() / TOTAL; }
export function ownedIn(section) { let n = 0; for (const i of secIds(section)) if (slotPasted(i)) n++; return n; }

export function xp() {
  const specials = BONUS_IDS.filter(isPasted).length;
  return pastedCount() * 10 + specials * 100 + S.state.opened * 5 + S.state.claimed.length * 25 + S.state.streak * 10 + S.state.bonusXP;
}
export const level = () => Math.min(50, 1 + Math.floor(Math.sqrt(xp() / 40)));
/** Nach Stufe 50: alle 4000 XP eine Bonus-Stufe (51, 52, …). */
export const BONUS_STEP = 4000;
export const passLevel = () => level() < 50 ? level() : 50 + Math.max(0, Math.floor((xp() - (49 * 49 * 40)) / BONUS_STEP));
export const xpNeeded = (l) => (l - 1) * (l - 1) * 40;
export function levelProgress() {
  const l = level();
  if (l >= 50) return 1;
  return (xp() - xpNeeded(l)) / Math.max(1, xpNeeded(l + 1) - xpNeeded(l));
}
export function levelTitle() {
  const l = level();
  return l < 5 ? 'Rookie' : l < 10 ? 'Sammler' : l < 20 ? 'Profi' : l < 30 ? 'Star' : l < 40 ? 'Legende' : 'Grizzly-König';
}

/** Lokal sofort einkleben (fuer fluessige Animation), der Server bestaetigt danach. */
export function markPasted(ids) {
  for (const id of ids) { const v = S.counts.get(id); if (v && v.c > 0) v.p = true; }
  emit();
}

/** Nur beim Server einkleben; das Ergebnis wird erst mit commit() angezeigt (fuer «Alle einkleben»). */
export function pasteDeferred(ids) {
  const p = rpc('paste_stickers', { p_ids: ids });
  p.catch(() => {});
  return {
    async commit() {
      markPasted(ids);
      try { apply(await p); } catch (e) { apply(await rpc('get_state')); throw e; }
    },
  };
}

export async function paste(ids) {
  markPasted(ids);
  try { apply(await rpc('paste_stickers', { p_ids: ids })); }
  catch (e) { apply(await rpc('get_state')); throw e; }
}

// Fehlermeldungen der Datenbank verstaendlich machen
const MSG = {
  runde_vorbei: 'Diese Runde ist schon vorbei.', schon_gewaehlt: 'Du hast deine Ecken schon gewählt.', nicht_dein_titel: 'Diesen Titel trägt gerade jemand anderes.', genug_paeckli: 'Du hast heute schon genug Päckli gekauft. Morgen geht es weiter.', paeckli_voll: 'Du hast schon sehr viele Päckli. Reiss zuerst ein paar auf.', genug_geschenkt: 'Du hast diese Woche schon zweimal etwas verschenkt. Am Montag geht es weiter.', hat_es_schon: 'Das hat die Person schon.', empfaenger_voll: 'Diese Person hat diese Woche schon drei Geschenke bekommen.',
  zu_geschlossen: 'Das ist gerade geschlossen.', schon_diamant: 'Dieser Sticker ist schon Diamant – mehr geht nicht.', zu_wenig_doppelte: 'Dafür brauchst du mehr Doppelte von diesem Sticker.', ungueltige_vitrine: 'In die Vitrine passen höchstens 6 verschiedene Sticker.',
  schon_im_spiel: 'Du bist noch in einem Duell.', gegner_spielt: 'Dein Gegner spielt gerade ein anderes Duell.', boss_besiegt: 'Der Boss ist schon besiegt. Bald kommt ein neuer!', boss_morgen: 'Du hast heute schon gekämpft. Morgen geht es weiter!', genug_heute: 'Für heute ist genug gespielt. Morgen geht es weiter!', bot_genug: 'Heute hast du schon 3× gegen den Bot gespielt. Spiel gegen andere!', joker_weg: 'Deine Joker für diesen Monat sind schon gesetzt.', verkauf_limit: 'Heute hast du dem Verein schon genug verkauft. Morgen geht es weiter.', tipp_ungueltig: 'Dieses Resultat geht nicht.', tipp_zu_spaet: 'Zu spät – der Match hat schon begonnen.', match_ungueltig: 'Bitte Team, Gegner und Zeit angeben.', match_nicht_gespielt: 'Der Match hat noch nicht begonnen.', kein_event: 'Gerade läuft kein Event. Event-Päckli gibt es nur während eines Events.',
  tuer_verpasst: 'Dieses Türchen war nur an seinem Tag offen.', team_fehlt: 'Bitte wähle deine Mannschaft.', schon_vollstaendig: 'Deine Angaben sind schon vollständig.',
  fusion_zu: 'Die Fusion ist gerade geschlossen.', shop_zu: 'Der Shop ist gerade geschlossen.', markt_zu: 'Der Marktplatz ist gerade geschlossen.', preis_ungueltig: 'Dieser Preis ist nicht erlaubt.', nicht_handelbar: 'Diesen Sticker kann man nicht verkaufen.',
  angebot_weg: 'Dieses Angebot gibt es nicht mehr.', eigenes_angebot: 'Das ist dein eigenes Angebot.', zu_oft_gleiche_person: 'Heute schon 5 Geschäfte mit dieser Person. Morgen geht es wieder.', schon_vorne: 'Du bist schon Höchstbietender.', gebot_zu_tief: 'Dein Gebot ist zu tief.', gebot_vorhanden: 'Es gibt schon ein Gebot – jetzt kann man nicht mehr zurückziehen.', kein_spiel: 'Dieses Spiel ist schon abgerechnet.',
  zu_wenig_coins: 'Dafür hast du noch zu wenig Grizzly-Coins.', schon_gekauft: 'Das hast du schon gekauft.', nicht_gekauft: 'Das musst du zuerst kaufen.',
  kein_mega_dreh: 'Du hast keinen Mega-Dreh mehr.', genau_5: 'Wähle genau 5 doppelte Sticker.', keine_doppelten: 'Du brauchst diese Sticker doppelt (einer bleibt immer).',
  anzahl_ungueltig: 'Diese Anzahl geht nicht.', art_ungueltig: 'Unbekanntes Geschenk.',
  keine_paeckli: 'Keine Päckli mehr. Morgen gibt es neue!',
  schon_abgeholt: 'Schon abgeholt.',
  noch_nicht_erreicht: 'Das Ziel ist noch nicht erreicht.',
  ungueltig: 'Diesen Code gibt es nicht.',
  schon_benutzt: 'Diesen Code hast du schon eingelöst.',
  aufgebraucht: 'Dieser Code ist aufgebraucht.',
  heute_schon_gedreht: 'Du hast heute schon gedreht. Morgen wieder!',
  kein_doppelter: 'Du kannst nur doppelte Sticker tauschen.',
  zu_viele: 'Zu viele Versuche heute. Morgen wieder!',
  partner_kein_doppelter: 'Die andere Person hat einen dieser Sticker nicht mehr doppelt.',
  sticker_ungueltig: 'Diese Auswahl geht nicht (je 1 bis 5 verschiedene Sticker).',
  nicht_gefunden: 'Dieses Angebot gibt es nicht mehr.',
  nicht_mehr_doppelt: 'Der Tausch geht nicht mehr: ein Sticker ist nicht mehr doppelt.',
  zu_viele_angebote: 'Du hast schon 10 offene Angebote.',
  nicht_freigegeben: 'Dein Zugang ist (noch) nicht freigegeben.',
  kein_admin_oder_2fa_fehlt: 'Nur für den Admin mit Zwei-Faktor-Anmeldung.',
  bestaetigung_falsch: 'Bestätigungswort stimmt nicht.',
  sticker_nicht_eingeklebt: 'Nur eingeklebte Spieler können ins Traumteam.',
  keine_spezial_paeckli: 'Du hast kein Spezial-Päckli. Komm 7 Tage in Folge!',
  nicht_eingeklebt: 'Diesen Sticker hast du noch nicht eingeklebt.',
  zu_viele_duelle: 'Heute hast du schon 5 Duelle gestartet. Morgen wieder!',
  duell_laeuft: 'Mit dieser Person läuft schon ein Duell.',
  kein_duell: 'Dieses Duell ist schon vorbei.',
  falsche_reihenfolge: 'Bitte lade die Seite neu.',
  heute_schon_skill: 'Die Skill-Aufgabe hast du heute schon geschafft. Morgen wieder!',
  keine_versuche: 'Heute keine Versuche mehr (3 pro Tag). Morgen wieder!',
  schon_geprueft: 'Dieser Versuch wurde schon geprüft.',
  name_ungueltig: 'Bitte gib deinen Namen ein (mindestens 2 Zeichen).',
  nicht_dich_selbst: 'Das geht nicht mit deinem eigenen Konto.',
  code_ungueltig: 'Code: 4–30 Zeichen, nur A–Z, 0–9 und Bindestrich.',
};
export function errText(e) {
  const m = String((e && e.message) || e || '');
  // Zugang wurde waehrend der Nutzung gesperrt -> Seite neu laden (zeigt dann «Kein Zugang»)
  if (m.includes('nicht_freigegeben') && S.profile && S.profile.status === 'approved') setTimeout(() => location.reload(), 1500);
  for (const k of Object.keys(MSG)) if (m.includes(k)) return MSG[k];
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Keine Verbindung. Bist du online?';
  if (/sending .*email|magic link/i.test(m)) return 'Der E-Mail-Dienst antwortet gerade nicht. Bitte versuch es in ein paar Minuten nochmals.';
  if (/rate limit|too many/i.test(m)) return 'Zu viele Versuche. Bitte kurz warten.';
  if (/expired|invalid.*otp|Token has expired/i.test(m)) return 'Der Code ist falsch oder abgelaufen.';
  return m || 'Etwas ist schiefgelaufen.';
}

/** Eventkarten in der Galerie (zählen nicht fürs Album). */
export const eventCardCount = () => ALL_EVENT_IDS.filter((id) => count(id) > 0 && meta(id).kind === 'event').length;
