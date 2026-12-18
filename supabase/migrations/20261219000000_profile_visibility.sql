-- =====================================================================
--  Viditelnost profilů (audit 2026-12-18, nález V-01)
--  Dřív četl každý přihlášený (i anonymní host) všechny profily včetně nezletilých a skrytých.
--  Nově cizí profil vidí:
--   • sám vlastník a správce,
--   • kdo s ním má vztah: přátelství nebo žádost (oba směry), vazba trenér–svěřenec (i pozvánka),
--     společná konverzace, nebo ho sám zablokoval (aby šel odblokovat),
--   • ostatní jen u profilu, který je „veřejně viditelný“: zapnutý veřejný profil, trenér,
--     nebo autor neskrytého videa ve výzvě (video je veřejný obsah);
--     host (anonymní přihlášení) takový profil uvidí jen u dospělého – nezletilé hostům nikdy.
--  Minimalizace údajů (čl. 5 odst. 1 písm. c) a čl. 25 GDPR), ochrana dětí (čl. 8 GDPR, čl. 28 DSA).
-- =====================================================================

create or replace function public.can_see_profile(p_id uuid, p_public boolean, p_coach boolean)
returns boolean language sql stable security definer
set search_path = public
as $$
  select
    auth.uid() is not null and (
      p_id = auth.uid()
      or public.is_admin()
      or exists (select 1 from public.friendships f
                  where (f.requester_id = auth.uid() and f.addressee_id = p_id)
                     or (f.addressee_id = auth.uid() and f.requester_id = p_id))
      or exists (select 1 from public.coach_links c
                  where (c.coach_id = auth.uid() and c.athlete_id = p_id)
                     or (c.athlete_id = auth.uid() and c.coach_id = p_id))
      or exists (select 1 from public.messages m
                  where (m.sender_id = auth.uid() and m.recipient_id = p_id)
                     or (m.recipient_id = auth.uid() and m.sender_id = p_id))
      or exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p_id)
      or (
        (p_public or p_coach
          or exists (select 1 from public.challenge_videos v where v.user_id = p_id and not v.hidden))
        and (not public.is_anon() or not public.is_minor(p_id))
      )
    )
$$;
revoke execute on function public.can_see_profile(uuid, boolean, boolean) from public, anon;
grant execute on function public.can_see_profile(uuid, boolean, boolean) to authenticated;

drop policy if exists "profiles are visible to signed-in users" on public.profiles;
drop policy if exists "profiles visible by relationship or public" on public.profiles;
create policy "profiles visible by relationship or public" on public.profiles
  for select to authenticated
  using (public.can_see_profile(id, is_public, is_coach));
