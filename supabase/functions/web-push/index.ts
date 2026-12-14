// Supabase Edge Function: odešle čekající oznámení pro webovou aplikaci (Web Push).
// POST /functions/v1/web-push – volá ji databáze (public.send_push) po vložení do fronty.
//
// Oznámení si funkce bere z fronty sama (public.take_web_push_outbox), takže z požadavku nic nečte:
// cizí volání může nanejvýš urychlit odeslání toho, co už ve frontě je.
// Klíče VAPID jsou v Supabase Vault; při prvním spuštění je funkce sama vygeneruje a uloží
// (soukromý klíč tak nikdy neopustí server). Aplikace si veřejný klíč bere z public.web_push_public_key().
import webpush from 'npm:web-push@3.6.7';
import { createClient } from 'npm:@supabase/supabase-js@2';

let keys: { publicKey: string; privateKey: string } | null = null;
const subject = Deno.env.get('VAPID_SUBJECT') ?? 'https://martinsladky2005.github.io/zvedej/';

const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

type Row = { id: number; endpoint: string; sub: webpush.PushSubscription; payload: Record<string, unknown> };

Deno.serve(async () => {
  if (!keys) keys = await loadKeys();
  if (!keys) return new Response('VAPID keys missing', { status: 500 });
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);

  let sent = 0;
  let dropped = 0;
  // fronta se může během odesílání doplnit – vybíráme, dokud je co
  for (let round = 0; round < 5; round++) {
    const { data, error } = await sb.rpc('take_web_push_outbox');
    if (error) return new Response(`outbox: ${error.message}`, { status: 500 });
    const rows = (data ?? []) as Row[];
    if (!rows.length) break;
    await Promise.all(
      rows.map(async (r) => {
        try {
          await webpush.sendNotification(r.sub, JSON.stringify(r.payload), { TTL: 60 * 60 * 24, urgency: 'high' });
          sent++;
        } catch (e) {
          const code = (e as { statusCode?: number }).statusCode;
          // odběr už neplatí (aplikace odebraná z plochy, oznámení zakázaná)
          if (code === 404 || code === 410) {
            dropped++;
            await sb.rpc('drop_web_push', { p_endpoint: r.endpoint });
          } else {
            console.error('web push failed', code, (e as Error).message);
          }
        }
      }),
    );
  }
  return new Response(JSON.stringify({ sent, dropped }), { headers: { 'content-type': 'application/json' } });
});

/** Klíče z Vaultu; když ještě nejsou, vytvoří je (jen poprvé – set_web_push_keys nic nepřepíše). */
async function loadKeys() {
  const read = async () => {
    const { data } = await sb.rpc('web_push_keys');
    const row = (Array.isArray(data) ? data[0] : data) as { public_key?: string; private_key?: string } | null;
    return row?.public_key && row?.private_key ? { publicKey: row.public_key, privateKey: row.private_key } : null;
  };
  const have = await read();
  if (have) return have;
  const fresh = webpush.generateVAPIDKeys();
  const { error } = await sb.rpc('set_web_push_keys', { p_public: fresh.publicKey, p_private: fresh.privateKey });
  if (error) {
    console.error('set keys', error.message);
    return null;
  }
  // kdyby je mezitím uložilo souběžné volání, platí ty uložené
  return await read();
}
