-- Gives the room-photo onboarding scan (scan-room-photo) its own AI-use pool,
-- separate from "fill" (scan-system-label / scan-warranty-docs, 10 total).
-- Onboarding can call this once per room (~7-9 photos for a typical home),
-- which would otherwise exhaust a Free account's entire "fill" allowance
-- before they ever scan one real nameplate label.
--
-- Run this once in the Supabase SQL Editor. First verify the ai_usage.kind
-- check constraint's real name (it was left unnamed on the original
-- `create table`, so Postgres auto-named it — this assumes the default
-- "ai_usage_kind_check"; confirm before running the rest):
--
--   select conname from pg_constraint
--   where conrelid = 'public.ai_usage'::regclass and contype = 'c';
--
-- If the name differs, edit the `drop constraint` line below accordingly,
-- then deploy scan-room-photo.

alter table public.ai_usage drop constraint if exists ai_usage_kind_check;
alter table public.ai_usage add constraint ai_usage_kind_check
  check (kind in ('chat', 'fill', 'room_scan'));

create or replace function public.claim_ai_use(p_user_id uuid, p_kind text)
returns jsonb as $$
declare
  v_plan text;
  v_fill_limit constant integer := 10;
  v_chat_token_limit constant integer := 100000;
  v_room_scan_limit constant integer := 15; -- ~7-9 rooms + a retry buffer; adjust freely
  v_used bigint;
  v_resets timestamptz;
  v_id uuid;
begin
  if p_kind not in ('chat', 'fill', 'room_scan') then
    raise exception 'Unknown AI usage kind: %', p_kind;
  end if;

  select plan into v_plan from public.profiles where user_id = p_user_id;
  if v_plan is not null and v_plan <> 'free' then
    if p_kind = 'chat' then
      -- Recorded for monitoring only; never limited.
      insert into public.ai_usage (user_id, kind) values (p_user_id, 'chat') returning id into v_id;
      return jsonb_build_object('allowed', true, 'unlimited', true, 'claimId', v_id);
    end if;
    return jsonb_build_object('allowed', true, 'unlimited', true);
  end if;

  -- Serialize this user's claims so two requests sent at once can't both slip
  -- in under the limit.
  perform pg_advisory_xact_lock(hashtextextended(p_user_id::text || ':' || p_kind, 0));

  if p_kind = 'chat' then
    select coalesce(sum(coalesce(total_tokens, 0)), 0) into v_used
      from public.ai_usage
      where user_id = p_user_id and kind = 'chat' and used_at > now() - interval '24 hours';

    if v_used >= v_chat_token_limit then
      -- The oldest request whose expiry brings the total under the limit:
      -- the tokens of everything newer than it must be under the limit.
      select min(used_at) + interval '24 hours' into v_resets
      from (
        select used_at,
               coalesce(sum(coalesce(total_tokens, 0)) over (
                 order by used_at desc rows between unbounded preceding and 1 preceding
               ), 0) as newer_tokens
        from public.ai_usage
        where user_id = p_user_id and kind = 'chat' and used_at > now() - interval '24 hours'
      ) w
      where newer_tokens < v_chat_token_limit;

      return jsonb_build_object('allowed', false, 'limit', v_chat_token_limit, 'used', v_used, 'resetsAt', v_resets);
    end if;

    insert into public.ai_usage (user_id, kind) values (p_user_id, 'chat') returning id into v_id;
    return jsonb_build_object('allowed', true, 'limit', v_chat_token_limit, 'used', v_used, 'claimId', v_id);
  end if;

  if p_kind = 'room_scan' then
    select count(*) into v_used from public.ai_usage where user_id = p_user_id and kind = 'room_scan';
    if v_used >= v_room_scan_limit then
      return jsonb_build_object('allowed', false, 'limit', v_room_scan_limit, 'used', v_used, 'resetsAt', null);
    end if;
    insert into public.ai_usage (user_id, kind) values (p_user_id, 'room_scan') returning id into v_id;
    return jsonb_build_object('allowed', true, 'limit', v_room_scan_limit, 'used', v_used + 1, 'claimId', v_id);
  end if;

  -- p_kind = 'fill'
  select count(*) into v_used from public.ai_usage where user_id = p_user_id and kind = 'fill';
  if v_used >= v_fill_limit then
    return jsonb_build_object('allowed', false, 'limit', v_fill_limit, 'used', v_used, 'resetsAt', null);
  end if;
  insert into public.ai_usage (user_id, kind) values (p_user_id, 'fill') returning id into v_id;
  return jsonb_build_object('allowed', true, 'limit', v_fill_limit, 'used', v_used + 1, 'claimId', v_id);
end;
$$ language plpgsql security definer set search_path = public;

revoke all on function public.claim_ai_use(uuid, text) from public, anon, authenticated;
grant execute on function public.claim_ai_use(uuid, text) to service_role;
