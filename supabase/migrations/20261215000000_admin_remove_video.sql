-- Přímé odstranění videa správcem (bez předchozího nahlášení).
-- Video se skryje, autor dostane oznámení s odůvodněním (DSA čl. 17) a zásah se zapíše
-- do content_reports jako vyřízený, aby byl dohledatelný v přehledu nahlášení.
create or replace function public.admin_remove_video(p_video uuid, p_reason text)
returns void language plpgsql security definer
set search_path = public
as $$
declare
  v public.challenge_videos%rowtype;
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
begin
  if not public.is_admin() then
    raise exception 'FORBIDDEN';
  end if;
  if v_reason is null then
    raise exception 'REASON_REQUIRED';
  end if;
  if char_length(v_reason) > 500 then
    raise exception 'REASON_TOO_LONG';
  end if;
  select * into v from public.challenge_videos where id = p_video for update;
  if v.id is null then
    raise exception 'NOT_FOUND';
  end if;

  update public.challenge_videos set hidden = true where id = v.id;

  insert into public.moderation_notices (user_id, kind, reason)
  values (v.user_id, 'content_removed', v_reason);

  -- záznam o zásahu + uzavření případných otevřených nahlášení téhož videa
  insert into public.content_reports (reporter_id, kind, target_user_id, video_id, reason, status, resolution, handled_by, handled_at)
  values (auth.uid(), 'video', v.user_id, v.id, 'Zásah správce', 'actioned', v_reason, auth.uid(), now());
  update public.content_reports
     set status = 'actioned', resolution = v_reason, handled_by = auth.uid(), handled_at = now()
   where status = 'open' and video_id = v.id;
end $$;
revoke execute on function public.admin_remove_video(uuid, text) from public, anon;
grant execute on function public.admin_remove_video(uuid, text) to authenticated;
