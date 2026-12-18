-- =====================================================================
--  Bezpečnostní audit 2026-12-18 – zpevnění databáze (bez změny chování aplikace)
--   A) triggerové funkce nejdou volat přes /rest/v1/rpc (revoke EXECUTE)
--   B) věk / nezletilost cizího uživatele nejde zjistit přes RPC (user_age, is_minor)
--   C) is_blocked / are_friends / is_coach_of odpoví jen účastníkovi vztahu (ne třetí osobě)
--   D) pevný search_path u funkcí, které ho neměly (Supabase advisor 0011)
--   E) video do výzvy smí odkazovat jen na vlastní soubor v bucketu challenge-videos
--  Spuštění požadovaných funkcí uvnitř SECURITY DEFINER funkcí (vlastník postgres) a triggerů
--  se nemění: triggery při spuštění právo EXECUTE nekontrolují.
-- =====================================================================

-- A) triggerové a event-trigger funkce: nikdo je nemá volat přímo
revoke execute on function public.challenge_videos_before_insert() from public, anon, authenticated;
revoke execute on function public.content_reports_after_decision() from public, anon, authenticated;
revoke execute on function public.dsa_report_email_limit() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.messages_before_insert() from public, anon, authenticated;
revoke execute on function public.messages_only_read_at() from public, anon, authenticated;
revoke execute on function public.notify_assigned_plan() from public, anon, authenticated;
revoke execute on function public.notify_friendship() from public, anon, authenticated;
revoke execute on function public.notify_message() from public, anon, authenticated;
revoke execute on function public.notify_workout_comment() from public, anon, authenticated;
revoke execute on function public.profile_private_sync() from public, anon, authenticated;
revoke execute on function public.profiles_before_write() from public, anon, authenticated;
revoke execute on function public.user_blocks_after_insert() from public, anon, authenticated;
revoke execute on function public.video_likes_count() from public, anon, authenticated;
revoke execute on function public.video_reports_after_insert() from public, anon, authenticated;
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;

-- B) přesný věk (z neveřejného data narození) a příznak nezletilosti jen pro interní kontroly
revoke execute on function public.user_age(uuid) from public, anon, authenticated;
revoke execute on function public.is_minor(uuid) from public, anon, authenticated;

-- C) vztahové funkce: odpověď jen pro účastníka (nebo správce / server bez přihlášení)
create or replace function public.is_blocked(a uuid, b uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select (auth.uid() is null or auth.uid() in (a, b) or public.is_admin())
     and exists (
       select 1 from public.user_blocks
        where (blocker_id = a and blocked_id = b) or (blocker_id = b and blocked_id = a)
     )
$$;

create or replace function public.are_friends(a uuid, b uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select (auth.uid() is null or auth.uid() in (a, b) or public.is_admin())
     and exists (
       select 1 from public.friendships f
        where f.status = 'accepted'
          and ((f.requester_id = a and f.addressee_id = b) or (f.requester_id = b and f.addressee_id = a))
     )
$$;

create or replace function public.is_coach_of(p_coach uuid, p_athlete uuid)
returns boolean language sql stable security definer
set search_path = public
as $$
  select (auth.uid() is null or auth.uid() in (p_coach, p_athlete) or public.is_admin())
     and exists (
       select 1 from public.coach_links
        where coach_id = p_coach and athlete_id = p_athlete and status = 'accepted'
     )
$$;

revoke execute on function public.is_blocked(uuid, uuid) from public, anon;
revoke execute on function public.are_friends(uuid, uuid) from public, anon;
revoke execute on function public.is_coach_of(uuid, uuid) from public, anon;
revoke execute on function public.is_banned(uuid) from public, anon;
grant execute on function public.is_blocked(uuid, uuid) to authenticated;
grant execute on function public.are_friends(uuid, uuid) to authenticated;
grant execute on function public.is_coach_of(uuid, uuid) to authenticated;
grant execute on function public.is_banned(uuid) to authenticated;

-- D) pevný search_path
alter function public.accept_coach_guard() set search_path = public;
alter function public.age_of(date) set search_path = public;
alter function public.assigned_plans_before_write() set search_path = public;
alter function public.consent_age(text) set search_path = public;
alter function public.current_challenge_month() set search_path = public;
alter function public.is_anon() set search_path = public;
alter function public.messages_only_read_at() set search_path = public;
alter function public.min_age() set search_path = public;
alter function public.strip_bodyweight(jsonb) set search_path = public;
alter function public.strip_for_coach(jsonb, boolean) set search_path = public;
alter function public.workout_comments_before_insert() set search_path = public;

-- E) video do výzvy: jen vlastní soubor; adresy videa a náhledu skládá databáze sama
--    (dřív šlo vložit libovolnou adresu, např. javascript: nebo sledovací server)
create or replace function public.challenge_videos_before_insert()
returns trigger language plpgsql
set search_path = public
as $$
declare
  v_prefix constant text := 'https://garpwfoocaolslxargee.supabase.co/storage/v1/object/public/challenge-videos/';
begin
  if public.is_banned(new.user_id) then
    raise exception 'BANNED';
  end if;
  if new.storage_path is null
     or new.storage_path !~ ('^' || new.user_id::text || '/[A-Za-z0-9._-]{1,120}\.(mp4|mov|webm|m4v)$') then
    raise exception 'INVALID_VIDEO_PATH';
  end if;
  new.video_url := v_prefix || new.storage_path;
  if new.thumbnail_url is not null then
    new.thumbnail_url := v_prefix || regexp_replace(new.storage_path, '\.[A-Za-z0-9]+$', '') || '.jpg';
  end if;
  new.month := public.current_challenge_month();
  new.likes_count := 0;
  new.reports_count := 0;
  new.hidden := false;
  new.created_at := now();
  return new;
end $$;
revoke execute on function public.challenge_videos_before_insert() from public, anon, authenticated;
