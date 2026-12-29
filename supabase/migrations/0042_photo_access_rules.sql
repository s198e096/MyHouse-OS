-- Who can read files in the photos bucket through the signed-in storage API:
--   - the owner, for everything in their own folder
--   - admins (public.admin_users), only for photos attached to a support message
-- Replaces "Anyone can view photos", which also let anyone list every file.
--
-- The bucket itself is still public after this, so existing public links keep
-- working. That is switched off separately, once both apps load photos with
-- the user's sign-in.
--
-- Needs 0036_support_message_photos.sql and 0040_admin_token_dashboard.sql.
-- Run this once in the Supabase SQL Editor.

-- 1. Admin check ---------------------------------------------------------------
-- admin_users can't be read through the API, so policies ask this instead.
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

revoke all on function public.is_admin() from public, anon;
grant execute on function public.is_admin() to authenticated;

-- 2. Support messages: readable by their sender and by admins -------------------
-- Used by support-photos.html, the page GitHub issues and emails link to.
drop policy if exists "Users read their own support messages" on public.support_messages;
create policy "Users read their own support messages" on public.support_messages
  for select to authenticated
  using (auth.uid() = user_id);

drop policy if exists "Admins read support messages" on public.support_messages;
create policy "Admins read support messages" on public.support_messages
  for select to authenticated
  using (public.is_admin());

-- 3. Which files an admin may open ----------------------------------------------
-- The file must also be in the sender's own folder: users insert their own
-- support_messages rows, so photo_urls alone could name someone else's file.
create or replace function public.admin_can_view_photo(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    return false;
  end if;
  return exists (
    select 1
    from public.support_messages m, unnest(m.photo_urls) as u(url)
    where m.user_id::text = split_part(p_name, '/', 1)
      and substring(u.url from '/storage/v1/object/public/photos/(.+)$') = p_name
  );
end;
$$;

revoke all on function public.admin_can_view_photo(text) from public, anon;
grant execute on function public.admin_can_view_photo(text) to authenticated;

-- 4. Storage policies -----------------------------------------------------------
drop policy if exists "Anyone can view photos" on storage.objects;

drop policy if exists "Users view their own files" on storage.objects;
create policy "Users view their own files" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and auth.uid()::text = (storage.foldername(name))[1]);

drop policy if exists "Admins view support message photos" on storage.objects;
create policy "Admins view support message photos" on storage.objects
  for select to authenticated
  using (bucket_id = 'photos' and public.admin_can_view_photo(name));
