-- =====================================================================
--  Skrytá videa ve výzvě už nejsou veřejně stažitelná (audit, nález S-04)
--  Skrytím (správce, 5 nahlášení, zablokování autora) se soubor videa i náhledu přesune
--  z veřejného bucketu challenge-videos do neveřejného moderated-videos (stejná cesta).
--  Přesun dělá Edge Function moderation-sync se service role: hned po skrytí (trigger)
--  a pro jistotu každou hodinu (cron). Zviditelněné video se vrátí zpět.
--  Soubory skrytých videí se po 365 dnech smažou (zásady: záznamy o moderaci nejvýše 1 rok).
--  Správce si skryté video přehraje přes dočasný podepsaný odkaz.
-- =====================================================================

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('moderated-videos', 'moderated-videos', false, 83886080,
        array['video/mp4', 'video/quicktime', 'video/webm', 'image/jpeg'])
on conflict (id) do nothing;

-- číst smí jen správce; nahrávat, přesouvat a mazat jen server (service role) – žádná další politika
drop policy if exists "admins read moderated videos" on storage.objects;
create policy "admins read moderated videos" on storage.objects
  for select to authenticated
  using (bucket_id = 'moderated-videos' and public.is_admin());

alter table public.challenge_videos
  add column if not exists quarantined_at timestamptz,
  add column if not exists file_purged_at timestamptz;

-- po změně příznaku hidden hned spustí přesun souborů
create or replace function public.challenge_videos_moderation_sync()
returns trigger language plpgsql security definer
set search_path = public
as $$
begin
  perform net.http_post(
    url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/moderation-sync',
    body := '{}'::jsonb,
    headers := '{"Content-Type": "application/json"}'::jsonb
  );
  return null;
exception when others then
  raise warning 'moderation-sync: %', sqlerrm;
  return null;
end $$;
revoke execute on function public.challenge_videos_moderation_sync() from public, anon, authenticated;

drop trigger if exists challenge_videos_moderation_sync on public.challenge_videos;
create trigger challenge_videos_moderation_sync
after update of hidden on public.challenge_videos
for each row when (old.hidden is distinct from new.hidden)
execute function public.challenge_videos_moderation_sync();

-- záloha: každou hodinu (také úklid souborů po smazaných videích a mazání po 365 dnech)
select cron.schedule(
  'zvedej-moderation-sync', '29 * * * *',
  $$ select net.http_post(
       url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/moderation-sync',
       body := '{}'::jsonb,
       headers := '{"Content-Type": "application/json"}'::jsonb) $$
);
