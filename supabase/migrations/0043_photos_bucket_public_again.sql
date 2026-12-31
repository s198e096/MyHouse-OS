-- The photos bucket was switched to private ahead of schedule: 0042's own
-- comment says that step is meant to wait until both apps load photos with
-- the user's sign-in, which hasn't happened. Until then, mobile and web both
-- build avatar/system/document photo URLs with getPublicUrl(), which only
-- works against a public bucket (it bypasses RLS entirely rather than
-- sending an auth token). With the bucket private, every one of those links
-- - existing avatars and freshly-uploaded ones alike - failed to load.
--
-- Run this once in the Supabase SQL Editor.
update storage.buckets set public = true where id = 'photos';
