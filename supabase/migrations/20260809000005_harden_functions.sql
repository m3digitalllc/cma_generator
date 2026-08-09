-- Lock down helper/trigger functions flagged by the Supabase security linter.
-- Triggers still fire with the table owner's rights regardless of these grants;
-- is_admin() must stay executable by signed-in users because RLS policies call it.
revoke execute on function public.set_updated_at() from public, anon, authenticated;
revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.protect_profile_role() from public, anon, authenticated;
revoke execute on function public.sync_equipment_meter() from public, anon, authenticated;

revoke execute on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;
