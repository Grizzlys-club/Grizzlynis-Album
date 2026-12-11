// Versand-Dienst fuer echte Push-Mitteilungen (Supabase Edge Function «push», JWT-Pruefung AUS).
// - Wird von der Datenbank angestossen (Kopfzeile x-hook = geheimer Wert aus public.push_config).
// - Ohne gueltiges Geheimnis tut der Dienst nur eines: beim allerersten Aufruf die VAPID-Schluessel erzeugen.
//   So muss kein Mensch je einen Schluessel sehen oder abtippen.
// - Inhalt der Mitteilungen kommt nur aus der Warteschlange der Datenbank; Empfaenger nur aus push_subs.
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
const ok = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'apikey, content-type, x-hook', 'Access-Control-Allow-Methods': 'POST' } });
  if (req.method !== 'POST') return ok({ error: 'nur POST' }, 405);

  const { data: cfg, error } = await db.from('push_config').select('vapid_public, vapid_private, hook_secret').eq('id', 1).single();
  if (error || !cfg) return ok({ error: 'config' }, 500);

  // Schluessel einmalig erzeugen
  let pub = cfg.vapid_public, priv = cfg.vapid_private;
  if (!pub || !priv) {
    const k = webpush.generateVAPIDKeys();
    await db.rpc('push_service', { p_action: 'set_keys', p_hook: cfg.hook_secret, p_data: { public: k.publicKey, private: k.privateKey } });
    const again = await db.from('push_config').select('vapid_public, vapid_private').eq('id', 1).single();
    pub = again.data!.vapid_public; priv = again.data!.vapid_private;
  }

  if (req.headers.get('x-hook') !== cfg.hook_secret) return ok({ ready: true });

  webpush.setVapidDetails('mailto:barutti52@outlook.com', pub, priv);
  let sent = 0, gone = 0;
  for (let round = 0; round < 5; round++) {
    const { data: jobs, error: e2 } = await db.rpc('push_service', { p_action: 'take', p_hook: cfg.hook_secret });
    if (e2 || !jobs || !jobs.length) break;
    await Promise.all(jobs.flatMap((j: any) => (j.subs || []).map(async (s: any) => {
      try {
        await webpush.sendNotification(s, JSON.stringify({ title: j.title, body: j.body, route: j.route, tag: j.kind }), { TTL: 60 * 60 * 12, urgency: 'normal' });
        sent++;
      } catch (err: any) {
        if (err && (err.statusCode === 404 || err.statusCode === 410)) {
          gone++;
          await db.rpc('push_service', { p_action: 'gone', p_hook: cfg.hook_secret, p_data: { endpoint: s.endpoint } });
        }
      }
    })));
  }
  return ok({ sent, gone });
});
