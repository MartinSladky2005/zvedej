// Supabase Edge Function: skrytá videa z výzvy přesune z veřejného bucketu do neveřejného (DSA – odstranění obsahu).
// POST /functions/v1/moderation-sync – volá ji databáze po skrytí videa (trigger) a každou hodinu (cron).
//
// Z požadavku nic nečte a řídí se jen stavem databáze, takže cizí volání může nanejvýš urychlit synchronizaci.
//   • hidden a ještě nepřesunuté  → soubory do moderated-videos, quarantined_at = now()
//   • znovu viditelné              → soubory zpět do challenge-videos
//   • skryté déle než 365 dní     → soubory smazat (zásady: záznamy o moderaci nejvýše 1 rok)
//   • soubory v moderated-videos, ke kterým už není video (smazaný účet / video) → smazat
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodává Supabase automaticky.
import { createClient } from 'npm:@supabase/supabase-js@2';

const PUB = 'challenge-videos';
const MOD = 'moderated-videos';
const RETAIN_DAYS = 365;
const BATCH = 50;

const sb = createClient(Deno.env.get('SUPABASE_URL') ?? '', Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
  auth: { persistSession: false },
});

type Row = { id: string; storage_path: string; thumbnail_url: string | null };

const thumbOf = (path: string) => path.replace(/\.[A-Za-z0-9]+$/, '') + '.jpg';
const filesOf = (r: Row) => (r.thumbnail_url ? [r.storage_path, thumbOf(r.storage_path)] : [r.storage_path]);

async function exists(bucket: string, path: string) {
  const i = path.lastIndexOf('/');
  const { data } = await sb.storage.from(bucket).list(path.slice(0, i), { search: path.slice(i + 1), limit: 10 });
  return !!data?.some((f) => f.name === path.slice(i + 1));
}

/** Přesune soubor mezi buckety; true = soubor je (už) v cíli nebo nikde není (není co přesouvat). */
async function move(path: string, from: string, to: string): Promise<boolean> {
  const { error } = await sb.storage.from(from).move(path, path, { destinationBucket: to });
  if (!error) return true;
  if (await exists(to, path)) {
    await sb.storage.from(from).remove([path]);
    return true;
  }
  if (!(await exists(from, path))) return true;
  // záložní cesta: stáhnout, nahrát, smazat
  const { data: blob } = await sb.storage.from(from).download(path);
  if (!blob) return false;
  const up = await sb.storage.from(to).upload(path, blob, { contentType: blob.type || undefined, upsert: true });
  if (up.error) return false;
  await sb.storage.from(from).remove([path]);
  return true;
}

async function moveAll(r: Row, from: string, to: string) {
  let ok = true;
  for (const p of filesOf(r)) ok = (await move(p, from, to)) && ok;
  return ok;
}

Deno.serve(async () => {
  const out = { quarantined: 0, restored: 0, purged: 0, orphans: 0, failed: 0 };
  const now = new Date();

  // 1) skrytá → neveřejný bucket
  const { data: toHide, error: e1 } = await sb
    .from('challenge_videos')
    .select('id, storage_path, thumbnail_url')
    .eq('hidden', true)
    .is('quarantined_at', null)
    .is('file_purged_at', null)
    .limit(BATCH);
  if (e1) {
    console.error('select hidden', e1.message);
    return new Response('error', { status: 500 });
  }
  for (const r of (toHide ?? []) as Row[]) {
    if (await moveAll(r, PUB, MOD)) {
      await sb.from('challenge_videos').update({ quarantined_at: now.toISOString() }).eq('id', r.id);
      out.quarantined++;
    } else out.failed++;
  }

  // 2) znovu viditelná → zpět do veřejného bucketu
  const { data: toShow } = await sb
    .from('challenge_videos')
    .select('id, storage_path, thumbnail_url')
    .eq('hidden', false)
    .not('quarantined_at', 'is', null)
    .is('file_purged_at', null)
    .limit(BATCH);
  for (const r of (toShow ?? []) as Row[]) {
    if (await moveAll(r, MOD, PUB)) {
      await sb.from('challenge_videos').update({ quarantined_at: null }).eq('id', r.id);
      out.restored++;
    } else out.failed++;
  }

  // 3) skrytá déle než RETAIN_DAYS → smazat soubory (řádek zůstane jako záznam o moderaci)
  const limit = new Date(now.getTime() - RETAIN_DAYS * 86400_000).toISOString();
  const { data: toPurge } = await sb
    .from('challenge_videos')
    .select('id, storage_path, thumbnail_url')
    .eq('hidden', true)
    .lt('quarantined_at', limit)
    .is('file_purged_at', null)
    .limit(BATCH);
  for (const r of (toPurge ?? []) as Row[]) {
    const { error } = await sb.storage.from(MOD).remove(filesOf(r));
    if (!error) {
      await sb.from('challenge_videos').update({ file_purged_at: now.toISOString() }).eq('id', r.id);
      out.purged++;
    } else out.failed++;
  }

  // 4) úklid: soubory v moderated-videos bez videa (smazané video nebo účet), starší než hodina
  const { data: folders } = await sb.storage.from(MOD).list('', { limit: 1000 });
  const old = now.getTime() - 3600_000;
  for (const f of folders ?? []) {
    if (f.id) continue; // jen složky (uživatelé)
    const { data: files } = await sb.storage.from(MOD).list(f.name, { limit: 1000 });
    if (!files?.length) continue;
    const { data: rows } = await sb
      .from('challenge_videos')
      .select('id, storage_path, thumbnail_url')
      .like('storage_path', `${f.name}/%`);
    const known = new Set(((rows ?? []) as Row[]).flatMap(filesOf));
    const gone = files
      .filter((x) => x.id && !known.has(`${f.name}/${x.name}`) && new Date(x.created_at ?? now).getTime() < old)
      .map((x) => `${f.name}/${x.name}`);
    if (gone.length) {
      const { error } = await sb.storage.from(MOD).remove(gone);
      if (!error) out.orphans += gone.length;
    }
  }

  return new Response(JSON.stringify(out), { headers: { 'content-type': 'application/json' } });
});
