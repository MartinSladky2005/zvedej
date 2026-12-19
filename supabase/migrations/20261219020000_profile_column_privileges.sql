-- Audit N-03: is_admin, banned_at a ban_reason nesmí číst ostatní uživatelé.
-- Klient vybírá sloupce výslovně (PROFILE_COLS v src/lib/api/supabase.ts) a vlastní
-- správcovství zjišťuje přes public.is_admin(). Funkce SECURITY DEFINER a service role
-- (edge funkce) mají dál přístup ke všem sloupcům.
-- Zápis: navíc jen sloupce, které uživatel smí měnit (trigger profiles_protect zůstává
-- jako druhá pojistka).

revoke all on public.profiles from anon;
revoke select, insert, update, truncate, references, trigger on public.profiles from authenticated;

grant select (
  id, first_name, last_name, avatar_url, motto, club_id, gender, birth_year, age_group,
  weight_category, pr_snatch, pr_clean_jerk, bodyweight, is_public, search_text,
  created_at, updated_at, show_bodyweight, is_coach, show_activity
) on public.profiles to authenticated;

grant insert (
  id, first_name, last_name, avatar_url, motto, club_id, gender, birth_year, age_group,
  weight_category, pr_snatch, pr_clean_jerk, show_bodyweight, show_activity, is_coach, is_public
) on public.profiles to authenticated;

-- id kvůli upsertu (ON CONFLICT … DO UPDATE SET id = excluded.id); změnu id brání politika
grant update (
  id, first_name, last_name, avatar_url, motto, club_id, gender, birth_year, age_group,
  weight_category, pr_snatch, pr_clean_jerk, show_bodyweight, show_activity, is_coach, is_public
) on public.profiles to authenticated;
