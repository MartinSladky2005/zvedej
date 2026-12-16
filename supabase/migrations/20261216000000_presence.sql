-- Aktivita přátel („Aktivní teď“ / „Aktivní před 5 min“).
-- Kdy byl uživatel naposledy v aplikaci, vidí jen jeho přijatí přátelé,
-- a to jen když si aktivitu nevypnul v Nastavení (profiles.show_activity).

alter table public.profiles add column if not exists show_activity boolean not null default true;

create table if not exists public.presence (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

alter table public.presence enable row level security;

drop policy if exists "presence own or friends" on public.presence;
create policy "presence own or friends" on public.presence
  for select to authenticated using (
    user_id = auth.uid()
    or (
      exists (
        select 1 from public.friendships f
         where f.status = 'accepted'
           and ((f.requester_id = auth.uid() and f.addressee_id = presence.user_id)
             or (f.addressee_id = auth.uid() and f.requester_id = presence.user_id))
      )
      and exists (select 1 from public.profiles p where p.id = presence.user_id and p.show_activity)
      and not public.is_blocked(auth.uid(), presence.user_id)
    )
  );

grant select on public.presence to authenticated;
grant all on public.presence to service_role;

-- zápis jen přes funkci: každý může posunout jen svůj vlastní čas
create or replace function public.touch_presence()
returns void language sql security definer
set search_path = public
as $$
  insert into public.presence (user_id, last_seen_at)
  select auth.uid(), now()
   where auth.uid() is not null
     and exists (select 1 from public.profiles where id = auth.uid())
  on conflict (user_id) do update set last_seen_at = excluded.last_seen_at
$$;

revoke all on function public.touch_presence() from public, anon;
grant execute on function public.touch_presence() to authenticated;
