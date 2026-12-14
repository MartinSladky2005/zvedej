-- Oznámení i pro webovou aplikaci (PWA na ploše telefonu) a oznámení o přátelství.
--
-- Web Push se musí šifrovat klíči VAPID, což databáze sama neumí: oznámení pro web se proto uloží
-- do fronty a databáze přes pg_net zavolá Edge Function `web-push`, která frontu odešle.
-- Mobilní aplikace dál dostává oznámení přímo přes Expo Push.

/* ------------------------------ Odběry z webu ------------------------------ */

alter table public.push_tokens drop constraint if exists push_tokens_platform_check;
alter table public.push_tokens add constraint push_tokens_platform_check check (platform in ('ios', 'android', 'web'));
-- u webu je token adresa odběru (endpoint) a tady jsou jeho šifrovací klíče
alter table public.push_tokens add column if not exists web_sub jsonb;

create or replace function public.register_web_push(p_sub jsonb, p_lang text, p_coach boolean, p_messages boolean)
returns void
language plpgsql security definer
set search_path = public
as $$
declare
  v_endpoint text := p_sub ->> 'endpoint';
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;
  if v_endpoint is null or v_endpoint !~ '^https://' or char_length(v_endpoint) > 1000
     or (p_sub -> 'keys' ->> 'p256dh') is null or (p_sub -> 'keys' ->> 'auth') is null then
    raise exception 'INVALID_SUBSCRIPTION';
  end if;
  insert into public.push_tokens (token, user_id, platform, lang, notify_coach, notify_messages, web_sub, updated_at)
  values (v_endpoint, auth.uid(), 'web', coalesce(nullif(p_lang, ''), 'cs'), p_coach, p_messages,
          jsonb_build_object('endpoint', v_endpoint, 'keys', jsonb_build_object(
            'p256dh', p_sub -> 'keys' ->> 'p256dh', 'auth', p_sub -> 'keys' ->> 'auth')),
          now())
  on conflict (token) do update
    set user_id = excluded.user_id, platform = 'web', lang = excluded.lang, notify_coach = excluded.notify_coach,
        notify_messages = excluded.notify_messages, web_sub = excluded.web_sub, updated_at = now();
end $$;
revoke execute on function public.register_web_push(jsonb, text, boolean, boolean) from public, anon;
grant execute on function public.register_web_push(jsonb, text, boolean, boolean) to authenticated;

/* ------------------------------ Fronta pro web ------------------------------ */

create table if not exists public.web_push_outbox (
  id          bigint generated always as identity primary key,
  endpoint    text not null,
  sub         jsonb not null,
  payload     jsonb not null,
  created_at  timestamptz not null default now()
);
-- jen pro server: klient k frontě nemá přístup
alter table public.web_push_outbox enable row level security;
revoke all on public.web_push_outbox from anon, authenticated;
grant all on public.web_push_outbox to service_role;

-- Edge Function si vyzvedne čekající oznámení (a zároveň je z fronty odebere)
create or replace function public.take_web_push_outbox()
returns table (id bigint, endpoint text, sub jsonb, payload jsonb)
language sql security definer
set search_path = public
as $$
  delete from public.web_push_outbox o
   where o.id in (select x.id from public.web_push_outbox x order by x.id limit 200 for update skip locked)
  returning o.id, o.endpoint, o.sub, o.payload
$$;
revoke execute on function public.take_web_push_outbox() from public, anon, authenticated;
grant execute on function public.take_web_push_outbox() to service_role;

-- neplatný odběr (aplikace smazaná z plochy, oznámení zakázaná) Edge Function smaže
create or replace function public.drop_web_push(p_endpoint text)
returns void
language sql security definer
set search_path = public
as $$ delete from public.push_tokens where token = p_endpoint and platform = 'web' $$;
revoke execute on function public.drop_web_push(text) from public, anon, authenticated;
grant execute on function public.drop_web_push(text) to service_role;

/* ------------------------------ Odeslání ------------------------------ */

create or replace function public.send_push(p_user uuid, p_kind text, p_title jsonb, p_body jsonb, p_data jsonb)
returns void
language plpgsql security definer
set search_path = public, extensions
as $$
declare
  msgs jsonb;
  n_web int;
begin
  -- mobilní aplikace: Expo Push
  select jsonb_agg(jsonb_build_object(
           'to', t.token,
           'title', coalesce(p_title ->> t.lang, p_title ->> 'cs'),
           'body', coalesce(p_body ->> t.lang, p_body ->> 'cs'),
           'data', coalesce(p_data, '{}'::jsonb),
           'sound', 'default',
           'channelId', 'social'))
    into msgs
    from public.push_tokens t
   where t.user_id = p_user and t.platform <> 'web'
     and case p_kind when 'coach' then t.notify_coach when 'message' then t.notify_messages else true end;
  if msgs is not null then
    perform net.http_post(
      url := 'https://exp.host/--/api/v2/push/send',
      body := msgs,
      headers := '{"Content-Type": "application/json", "Accept": "application/json"}'::jsonb
    );
  end if;

  -- webová aplikace: fronta + Edge Function
  insert into public.web_push_outbox (endpoint, sub, payload)
  select t.token, t.web_sub, jsonb_build_object(
           'title', coalesce(p_title ->> t.lang, p_title ->> 'cs'),
           'body', coalesce(p_body ->> t.lang, p_body ->> 'cs'),
           'url', coalesce(p_data ->> 'url', '/'),
           'tag', p_kind)
    from public.push_tokens t
   where t.user_id = p_user and t.platform = 'web' and t.web_sub is not null
     and case p_kind when 'coach' then t.notify_coach when 'message' then t.notify_messages else true end;
  get diagnostics n_web = row_count;
  if n_web > 0 then
    perform net.http_post(
      url := 'https://garpwfoocaolslxargee.supabase.co/functions/v1/web-push',
      body := '{}'::jsonb,
      headers := '{"Content-Type": "application/json"}'::jsonb
    );
  end if;
exception when others then
  -- selhání oznámení nikdy nezablokuje uložení zprávy nebo žádosti
  raise warning 'push: %', sqlerrm;
end;
$$;
revoke execute on function public.send_push(uuid, text, jsonb, jsonb, jsonb) from public, anon, authenticated;

/* ------------------------------ Přátelství ------------------------------ */

-- nová žádost → adresát; přijatá žádost → ten, kdo ji poslal
create or replace function public.notify_friendship() returns trigger
language plpgsql security definer
set search_path = public
as $$
declare
  who text;
begin
  if tg_op = 'INSERT' and new.status = 'pending' then
    who := coalesce(public.display_name(new.requester_id), 'Zvedej');
    perform public.send_push(new.addressee_id, 'message',
      jsonb_build_object('cs', 'Nová žádost o přátelství', 'sk', 'Nová žiadosť o priateľstvo', 'en', 'New friend request'),
      jsonb_build_object('cs', who || ' si tě chce přidat do přátel.', 'sk', who || ' si ťa chce pridať do priateľov.',
                         'en', who || ' wants to add you as a friend.'),
      jsonb_build_object('url', '/friends'));
  elsif tg_op = 'UPDATE' and old.status = 'pending' and new.status = 'accepted' then
    who := coalesce(public.display_name(new.addressee_id), 'Zvedej');
    perform public.send_push(new.requester_id, 'message',
      jsonb_build_object('cs', 'Žádost přijata', 'sk', 'Žiadosť prijatá', 'en', 'Friend request accepted'),
      jsonb_build_object('cs', who || ' a ty jste teď přátelé.', 'sk', who || ' a ty ste teraz priatelia.',
                         'en', 'You and ' || who || ' are now friends.'),
      jsonb_build_object('url', '/user/' || new.addressee_id));
  end if;
  return new;
end;
$$;
drop trigger if exists friendships_notify on public.friendships;
create trigger friendships_notify after insert or update of status on public.friendships
  for each row execute function public.notify_friendship();
revoke execute on function public.notify_friendship() from public, anon, authenticated;

/* ------------------------------ Klíče VAPID ------------------------------ */
-- Klíče si při prvním spuštění vygeneruje Edge Function web-push a uloží je do Supabase Vault,
-- soukromý klíč tak nikdy neopustí server. Aplikace si bere jen veřejný klíč (web_push_public_key).
create or replace function public.web_push_keys()
returns table (public_key text, private_key text)
language sql stable security definer
set search_path = public, vault
as $$
  select (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key' limit 1),
         (select decrypted_secret from vault.decrypted_secrets where name = 'vapid_private_key' limit 1)
$$;
revoke execute on function public.web_push_keys() from public, anon, authenticated;
grant execute on function public.web_push_keys() to service_role;

-- uloží klíče jen jednou (už vytvořené klíče nepřepíše – odběry by přestaly fungovat)
create or replace function public.set_web_push_keys(p_public text, p_private text)
returns void
language plpgsql security definer
set search_path = public, vault
as $$
begin
  if exists (select 1 from vault.secrets where name = 'vapid_private_key') then
    return;
  end if;
  perform vault.create_secret(p_public, 'vapid_public_key', 'Web Push: veřejný klíč VAPID');
  perform vault.create_secret(p_private, 'vapid_private_key', 'Web Push: soukromý klíč VAPID');
end $$;
revoke execute on function public.set_web_push_keys(text, text) from public, anon, authenticated;
grant execute on function public.set_web_push_keys(text, text) to service_role;

create or replace function public.web_push_public_key()
returns text
language sql stable security definer
set search_path = public, vault
as $$ select decrypted_secret from vault.decrypted_secrets where name = 'vapid_public_key' limit 1 $$;
revoke execute on function public.web_push_public_key() from public;
grant execute on function public.web_push_public_key() to anon, authenticated;
