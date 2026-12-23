// Schlanker Supabase-Client ohne fremde Bibliotheken.
// Spricht direkt mit Auth (GoTrue), Datenbank-Funktionen (PostgREST /rpc) und dem privaten Bilderspeicher.
import { SUPABASE_URL, SUPABASE_KEY } from './config.js?v=1798053443';

const STORE = 'grz.session';
const VERIFIER = 'grz.pkce';
let session = null;
let refreshing = null;
const listeners = new Set();

export class ApiError extends Error {
  constructor(message, code, status) { super(message); this.code = code; this.status = status; }
}

function b64url(bytes) {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeJwt(token) {
  try {
    const part = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    return JSON.parse(decodeURIComponent(escape(atob(part))));
  } catch { return {}; }
}

function save(s) {
  session = s;
  try {
    if (s) localStorage.setItem(STORE, JSON.stringify(s));
    else localStorage.removeItem(STORE);
  } catch { /* privater Modus */ }
  listeners.forEach((fn) => fn(session));
}

function load() {
  try { session = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch { session = null; }
  return session;
}

function toSession(data) {
  if (!data || !data.access_token) throw new ApiError('Keine Sitzung erhalten', 'no_session');
  return {
    access_token: data.access_token,
    refresh_token: data.refresh_token,
    expires_at: data.expires_at || Math.floor(Date.now() / 1000) + (data.expires_in || 3600),
    user: data.user || null,
  };
}

async function raw(path, { method = 'GET', body, auth = true, headers = {}, raw: rawBody = false } = {}) {
  const h = { apikey: SUPABASE_KEY, ...headers };
  if (auth) {
    const token = await accessToken();
    if (!token) throw new ApiError('Nicht angemeldet', 'not_signed_in', 401);
    h.Authorization = 'Bearer ' + token;
  }
  if (body !== undefined && !rawBody) h['Content-Type'] = 'application/json';
  const res = await fetch(SUPABASE_URL + path, {
    method, headers: h, body: body === undefined ? undefined : (rawBody ? body : JSON.stringify(body)),
    credentials: 'omit', cache: 'no-store', referrerPolicy: 'no-referrer',
  });
  if (!res.ok) {
    let msg = res.statusText, code = String(res.status);
    try {
      const j = await res.json();
      msg = j.message || j.msg || j.error_description || j.error || msg;
      code = j.code || j.error_code || j.error || code;
    } catch { /* kein JSON */ }
    if (res.status === 401 && auth) {
      // Sitzung ungueltig (z. B. Nutzer geloescht) -> abmelden
      if (/jwt|token|session/i.test(msg)) save(null);
    }
    throw new ApiError(msg, code, res.status);
  }
  return res;
}

async function json(path, opts) {
  const res = await raw(path, opts);
  const t = await res.text();
  return t ? JSON.parse(t) : null;
}

// ---------------------------------------------------------------- Sitzung
export function onAuth(fn) { listeners.add(fn); return () => listeners.delete(fn); }
export function currentSession() { return session; }
export function claims() { return session ? decodeJwt(session.access_token) : {}; }

export async function accessToken() {
  if (!session) return null;
  if (session.expires_at - 60 > Date.now() / 1000) return session.access_token;
  await refresh();
  return session ? session.access_token : null;
}

export async function refresh() {
  if (!session) return null;
  if (!refreshing) {
    refreshing = (async () => {
      try {
        const data = await json('/auth/v1/token?grant_type=refresh_token', {
          method: 'POST', auth: false, body: { refresh_token: session.refresh_token },
        });
        save(toSession(data));
      } catch (e) {
        if (e.status && e.status < 500) save(null);
        throw e;
      } finally { refreshing = null; }
    })();
  }
  return refreshing;
}

export async function init() {
  load();
  // Rueckkehr vom Google-Login (PKCE)
  const url = new URL(location.href);
  const code = url.searchParams.get('code');
  const err = url.searchParams.get('error_description');
  if (code || err) {
    url.searchParams.delete('code');
    url.searchParams.delete('error');
    url.searchParams.delete('error_code');
    url.searchParams.delete('error_description');
    history.replaceState(null, '', url.pathname + url.search + url.hash);
  }
  if (err) throw new ApiError(err, 'oauth');
  if (code) {
    let verifier = null;
    try { verifier = sessionStorage.getItem(VERIFIER); sessionStorage.removeItem(VERIFIER); } catch { /* */ }
    if (!verifier) throw new ApiError('Anmeldung abgelaufen, bitte nochmals versuchen.', 'pkce');
    const data = await json('/auth/v1/token?grant_type=pkce', {
      method: 'POST', auth: false, body: { auth_code: code, code_verifier: verifier },
    });
    save(toSession(data));
  }
  if (session) {
    try { await accessToken(); } catch { /* offline: spaeter */ }
  }
  return session;
}

// E-Mail-Code (ohne Passwort)
export async function sendEmailCode(email) {
  await json('/auth/v1/otp', { method: 'POST', auth: false, body: { email, create_user: true } });
}

export async function verifyEmailCode(email, token) {
  const data = await json('/auth/v1/verify', { method: 'POST', auth: false, body: { type: 'email', email, token } });
  save(toSession(data));
  return session;
}

export async function signInWithGoogle() {
  const bytes = crypto.getRandomValues(new Uint8Array(48));
  const verifier = b64url(bytes);
  const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier)));
  try { sessionStorage.setItem(VERIFIER, verifier); } catch { /* */ }
  const redirect = location.origin + location.pathname;
  const q = new URLSearchParams({
    provider: 'google', redirect_to: redirect,
    code_challenge: b64url(digest), code_challenge_method: 's256',
  });
  location.assign(SUPABASE_URL + '/auth/v1/authorize?' + q.toString());
}

export async function signOut(everywhere = false) {
  try {
    if (session) await raw('/auth/v1/logout' + (everywhere ? '?scope=global' : ''), { method: 'POST' });
  } catch { /* trotzdem lokal abmelden */ }
  save(null);
}

export async function getUser() { return json('/auth/v1/user'); }

// ---------------------------------------------------------------- Zwei-Faktor (TOTP)
export async function mfaEnroll() {
  // alte, nie bestaetigte Faktoren aufraeumen
  const user = await getUser();
  for (const f of user.factors || []) {
    if (f.status !== 'verified') await raw('/auth/v1/factors/' + f.id, { method: 'DELETE' }).catch(() => {});
  }
  return json('/auth/v1/factors', {
    method: 'POST', body: { factor_type: 'totp', friendly_name: 'Grizzlys Admin ' + new Date().toISOString().slice(0, 10) },
  });
}

export async function mfaVerify(factorId, code) {
  const ch = await json(`/auth/v1/factors/${factorId}/challenge`, { method: 'POST', body: {} });
  const data = await json(`/auth/v1/factors/${factorId}/verify`, {
    method: 'POST', body: { challenge_id: ch.id, code },
  });
  save(toSession({ ...data, user: data.user || session.user }));
  return session;
}

// ---------------------------------------------------------------- Datenbank
/** Öffentliche Abfrage ohne Anmeldung (nur der Update-Status). */
export const appStatus = () => json('/rest/v1/rpc/app_status', { method: 'POST', body: {}, auth: false });
export function rpc(fn, params = {}) {
  return json('/rest/v1/rpc/' + encodeURIComponent(fn), { method: 'POST', body: params });
}

export function select(table, query) {
  return json(`/rest/v1/${table}?${query}`);
}

// ---------------------------------------------------------------- Bilder (privat)
export async function downloadImage(path) {
  const res = await raw('/storage/v1/object/authenticated/album/' + path.split('/').map(encodeURIComponent).join('/'));
  return res.blob();
}

export async function uploadImage(path, file) {
  await raw('/storage/v1/object/album/' + path.split('/').map(encodeURIComponent).join('/'), {
    method: 'POST', body: file, raw: true,
    headers: { 'Content-Type': file.type || 'image/jpeg', 'x-upsert': 'true', 'cache-control': 'private, max-age=3600' },
  });
}

export async function listImages(prefix) {
  return json('/storage/v1/object/list/album', {
    method: 'POST', body: { prefix, limit: 1000, offset: 0, sortBy: { column: 'name', order: 'asc' } },
  });
}
