-- Temporarily lifts the Free plan's system limit (previously 10, enforced by
-- enforce_free_system_limit_trigger since 0005/0031) so Free accounts can add
-- unlimited systems. Run this once in the Supabase SQL Editor.
--
-- To restore the 10-system limit later, re-run the body of
-- enforce_free_system_limit() from 0031_plan_gating.sql (lines 133-150).

create or replace function public.enforce_free_system_limit()
returns trigger as $$
begin
  return new;
end;
$$ language plpgsql security definer set search_path = public;
