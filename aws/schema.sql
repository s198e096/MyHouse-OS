-- MyHouse OS on standard Postgres 16 (AWS RDS): the app's tables, functions,
-- access rules and roles, equal to supabase/migrations 0001-0042.
--
-- Run once on an empty database, as the RDS master user, who then owns
-- everything. It doesn't need a real superuser:
--   psql "$NEW_URL" -v ON_ERROR_STOP=1 -f aws/schema.sql
-- It is one transaction, so a failure leaves nothing behind.
-- Then load the data with aws/copy_data.sh. See aws/NOTES.md.
--
-- Not here because they stay in Supabase: sign-in accounts, photo storage and
-- its policies, and the monthly refresh-property-values schedule.

begin;

-- 1. Roles ---------------------------------------------------------------------
-- Roles belong to the whole server, so ones that exist already are kept (for
-- example when a second database is created for a rehearsal).
-- The time limits are Supabase's defaults. PostgREST applies the limit of the
-- role a request runs as; service_role has none of its own, so it gets
-- app_login's.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then
    create role anon nologin;
    alter role anon set statement_timeout = '3s';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then
    create role authenticated nologin;
    alter role authenticated set statement_timeout = '8s';
  end if;
  if not exists (select 1 from pg_roles where rolname = 'service_role') then
    create role service_role nologin;
  end if;
  if not exists (select 1 from pg_roles where rolname = 'app_login') then
    -- Change this password before the database holds real data.
    create role app_login login noinherit password 'demo';
    alter role app_login set statement_timeout = '8s';
    alter role app_login set lock_timeout = '8s';
  end if;
end;
$$;

-- app_login can do nothing itself: each request must switch to one of these
-- (see access.json).
grant anon, authenticated, service_role to app_login with inherit false, set true;

-- 2. Who is asking ---------------------------------------------------------------
-- Stands in for the parts of Supabase's "auth" schema that the app's tables and
-- rules use, so those stay word for word the same.
create schema auth;
grant usage on schema auth to anon, authenticated, service_role;

-- A copy of each Supabase account's id and email, nothing else. Every table's
-- user_id points here, so deleting a row deletes all of that user's data. The
-- server must keep it in step with Supabase (see NOTES.md).
create table auth.users (
  id uuid primary key,
  email text
);
grant select, insert, update, delete on auth.users to service_role;

create function auth.uid() returns uuid
language sql stable
as $$
  select (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')::uuid;
$$;

create function auth.role() returns text
language sql stable
as $$
  select nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'role';
$$;

-- 3. Tables ----------------------------------------------------------------------
create table public.profiles (
  user_id uuid primary key references auth.users(id) on delete cascade default auth.uid(),
  name text not null default '',
  address text not null default '',
  property_value numeric,
  property_value_source text,
  plan text not null default 'free',
  updated_at timestamptz not null default now(),
  stripe_customer_id text,
  stripe_subscription_id text,
  property_name text,
  onboarding_completed boolean not null default false,
  bedrooms integer,
  year_built integer,
  purchase_price numeric,
  bathrooms numeric,
  square_footage integer,
  lot_size integer,
  property_type text,
  room_count integer,
  floor_count integer,
  roof_type text,
  heating_type text,
  cooling_type text,
  foundation_type text,
  exterior_type text,
  architecture_type text,
  has_garage boolean,
  garage_type text,
  garage_spaces integer,
  has_pool boolean,
  pool_type text,
  has_fireplace boolean,
  fireplace_type text,
  hoa_fee numeric,
  property_value_updated_at timestamptz,
  property_value_pending numeric,
  property_value_pending_fetched_at timestamptz,
  avatar_type text,
  first_name text,
  last_name text,
  phone text,
  tutorial_completed boolean not null default false,
  avatar_photo_url text
);
create index profiles_stripe_customer_id_idx on public.profiles (stripe_customer_id);
create index profiles_stripe_subscription_id_idx on public.profiles (stripe_subscription_id);

create table public.systems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  brand text,
  model text,
  category text,
  location text,
  purchase_date date,
  purchase_price numeric,
  expected_life_years integer,
  replacement_cost numeric,
  warranty_expiration date,
  created_at timestamptz not null default now(),
  photo_url text,
  filter_size text,
  serial_number text,
  warranty_registered boolean not null default false,
  archived boolean not null default false,
  system_type text,
  gutter_type text,
  downspout_type text,
  condition text,
  size text
);

create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  system_id uuid references public.systems(id) on delete set null,
  title text not null,
  due_date date,
  completed boolean not null default false,
  duration text,
  difficulty text,
  reopened_at timestamptz,
  created_at timestamptz not null default now(),
  recurrence text,
  completed_date date,
  notes text
);

create table public.expenses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  system_id uuid references public.systems(id) on delete set null,
  amount numeric not null,
  date date not null,
  category text,
  note text,
  created_at timestamptz not null default now(),
  task_id uuid references public.tasks(id) on delete set null,
  parts_cost numeric,
  labor_cost numeric,
  diy boolean,
  time_spent_hours numeric,
  vendor text
);

create table public.documents (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  system_id uuid references public.systems(id) on delete set null,
  type text,
  label text,
  photo_url text,
  created_at timestamptz not null default now(),
  task_id uuid references public.tasks(id) on delete set null,
  expense_id uuid references public.expenses(id) on delete set null
);
create index documents_expense_id_idx on public.documents (expense_id);

create table public.furniture (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  name text,
  room text,
  value numeric,
  note text,
  photo_url text,
  created_at timestamptz not null default now()
);

create table public.energy_checks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  key text not null,
  label text not null,
  status text not null default 'unknown' check (status in ('pass', 'fail', 'unknown')),
  last_updated timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table public.warranties (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  system_id uuid not null references public.systems(id) on delete cascade,
  warranty_type text not null,
  expiration_date date,
  estimated boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.system_problems (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  system_id uuid not null references public.systems(id) on delete cascade,
  description text not null,
  created_at timestamptz not null default now()
);

create table public.support_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade default auth.uid(),
  type text not null check (type in ('bug', 'feedback')),
  message text not null,
  app_version text,
  platform text,
  created_at timestamptz not null default now(),
  photo_urls text[] not null default '{}'
);

-- Written only by the server; users can read their own rows.
create table public.report_purchases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  report_type text not null check (report_type in ('home_sale', 'insurance_inventory')),
  -- Unique so a retried Stripe webhook can't record a purchase twice.
  stripe_session_id text not null unique,
  amount_cents integer,
  purchased_at timestamptz not null default now(),
  expires_at timestamptz not null
);
create index report_purchases_user_idx on public.report_purchases (user_id, report_type, expires_at desc);

create table public.ai_usage (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('chat', 'fill')),
  used_at timestamptz not null default now(),
  model text,
  input_tokens integer,
  cached_input_tokens integer,
  output_tokens integer,
  reasoning_tokens integer,
  total_tokens integer
);
create index ai_usage_user_kind_idx on public.ai_usage (user_id, kind, used_at desc);
create index ai_usage_used_at_idx on public.ai_usage (used_at desc);

-- Server only from here on.
create table public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

create table public.property_lookup_cache (
  address text primary key,
  response jsonb not null,
  created_at timestamptz not null default now()
);

create table public.mcp_oauth_clients (
  client_id uuid primary key default gen_random_uuid(),
  client_name text,
  redirect_uris text[] not null,
  created_at timestamptz not null default now()
);

create table public.mcp_oauth_codes (
  code text primary key,
  client_id uuid not null references public.mcp_oauth_clients(client_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  redirect_uri text not null,
  code_challenge text not null,
  code_challenge_method text not null default 'S256',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz
);

create table public.mcp_oauth_tokens (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.mcp_oauth_clients(client_id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  access_token_hash text not null unique,
  refresh_token_hash text not null unique,
  access_token_expires_at timestamptz not null,
  created_at timestamptz not null default now(),
  revoked_at timestamptz
);
create index mcp_oauth_tokens_access_hash_idx on public.mcp_oauth_tokens (access_token_hash);
create index mcp_oauth_tokens_refresh_hash_idx on public.mcp_oauth_tokens (refresh_token_hash);

-- 4. Functions and triggers ------------------------------------------------------
-- Unchanged from the migrations, except protect_billing_columns (see inside).

-- Free plan: 10 active systems.
create function public.enforce_free_system_limit()
returns trigger as $$
declare
  user_plan text;
  system_count integer;
begin
  select plan into user_plan from public.profiles where user_id = new.user_id;

  if user_plan is null or user_plan = 'free' then
    select count(*) into system_count from public.systems where user_id = new.user_id and not archived;
    if system_count >= 10 then
      raise exception 'Free plan is limited to 10 systems. Upgrade to add more.';
    end if;
  end if;

  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger enforce_free_system_limit_trigger
  before insert on public.systems
  for each row execute function public.enforce_free_system_limit();

-- Users can't change their own plan or Stripe ids.
create function public.protect_billing_columns()
returns trigger as $$
begin
  -- Only requests made for a signed-in user or a visitor are restricted. The
  -- server and direct database sessions may change billing columns.
  -- Supabase's version checks auth.role() alone. The database role is checked
  -- too, so an API that forgets the "role" claim can't open up billing.
  if coalesce(auth.role(), '') not in ('authenticated', 'anon')
     and coalesce(current_setting('role', true), '') not in ('authenticated', 'anon') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.plan := 'free';
    new.stripe_customer_id := null;
    new.stripe_subscription_id := null;
  else
    -- Quietly keep the stored values rather than raising an error, so a
    -- stale copy of the profile in the app (e.g. saved just after a purchase
    -- completed) can never overwrite the plan either.
    new.plan := old.plan;
    new.stripe_customer_id := old.stripe_customer_id;
    new.stripe_subscription_id := old.stripe_subscription_id;
  end if;
  return new;
end;
$$ language plpgsql security definer set search_path = public;

create trigger protect_billing_columns_trigger
  before insert or update on public.profiles
  for each row execute function public.protect_billing_columns();

-- Free plan AI limits (migration 0039).
create function public.claim_ai_use(p_user_id uuid, p_kind text)
returns jsonb as $$
declare
  v_plan text;
  v_fill_limit constant integer := 10;
  v_chat_token_limit constant integer := 100000;
  v_used bigint;
  v_resets timestamptz;
  v_id uuid;
begin
  if p_kind not in ('chat', 'fill') then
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

  select count(*) into v_used from public.ai_usage where user_id = p_user_id and kind = 'fill';
  if v_used >= v_fill_limit then
    return jsonb_build_object('allowed', false, 'limit', v_fill_limit, 'used', v_used, 'resetsAt', null);
  end if;
  insert into public.ai_usage (user_id, kind) values (p_user_id, 'fill') returning id into v_id;
  return jsonb_build_object('allowed', true, 'limit', v_fill_limit, 'used', v_used + 1, 'claimId', v_id);
end;
$$ language plpgsql security definer set search_path = public;

-- Completing a task, and scheduling the next one (migration 0037).
create function public.next_task_due_date(
  p_due_date date,
  p_recurrence text,
  p_completed_on date
) returns date
language plpgsql
immutable
set search_path = public
as $$
declare
  step interval;
  next_due date;
begin
  step := case p_recurrence
    when 'daily' then interval '1 day'
    when 'weekly' then interval '7 days'
    when 'monthly' then interval '1 month'
    when 'quarterly' then interval '3 months'
    when 'semiannually' then interval '6 months'
    when 'annually' then interval '12 months'
  end;
  if step is null or p_due_date is null then
    return null;
  end if;

  next_due := (p_due_date + step)::date;
  if p_completed_on is not null and next_due <= p_completed_on then
    next_due := (p_completed_on + step)::date;
  end if;
  return next_due;
end;
$$;

create function public.complete_task(
  p_task_id uuid,
  p_completed_date date default current_date,
  p_user_id uuid default null
) returns jsonb
language plpgsql
security invoker
set search_path = public
as $$
declare
  t public.tasks;
  next_t public.tasks;
  next_due date;
  completed_on date := coalesce(p_completed_date, current_date);
begin
  select * into t
  from public.tasks
  where id = p_task_id
    and (p_user_id is null or user_id = p_user_id)
  for update;

  if not found then
    raise exception 'No task found with id "%".', p_task_id using errcode = 'P0002';
  end if;

  if t.completed then
    return jsonb_build_object('task', to_jsonb(t), 'next_task', null, 'already_completed', true);
  end if;

  update public.tasks
  set completed = true, completed_date = completed_on, reopened_at = null
  where id = t.id
  returning * into t;

  if t.recurrence is not null then
    next_due := public.next_task_due_date(t.due_date, t.recurrence, completed_on);
    if next_due is not null then
      -- user_id is set explicitly: its column default is auth.uid(), which
      -- is null when the service role calls this.
      insert into public.tasks (user_id, title, due_date, system_id, completed, recurrence)
      values (t.user_id, t.title, next_due, t.system_id, false, t.recurrence)
      returning * into next_t;
    end if;
  end if;

  return jsonb_build_object(
    'task', to_jsonb(t),
    'next_task', case when next_t.id is null then null else to_jsonb(next_t) end,
    'already_completed', false
  );
end;
$$;

-- Admins (migrations 0040 and 0042).
create function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.admin_users a where a.user_id = auth.uid());
$$;

-- Which support photos an admin may open. The photos are in Supabase, so the
-- server has to ask this before handing one over (see NOTES.md).
create function public.admin_can_view_photo(p_name text)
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

create function public.admin_ai_token_usage(p_from date, p_to date)
returns table (
  day date,
  user_id uuid,
  email text,
  plan text,
  requests bigint,
  input_tokens bigint,
  cached_input_tokens bigint,
  output_tokens bigint,
  reasoning_tokens bigint,
  total_tokens bigint
)
language plpgsql
stable
security definer
set search_path = public
as $$
begin
  if auth.uid() is null or not exists (select 1 from public.admin_users a where a.user_id = auth.uid()) then
    raise exception 'Not allowed' using errcode = '42501';
  end if;
  if p_from is null or p_to is null or p_to < p_from then
    raise exception 'Give a valid date range (from <= to)';
  end if;
  if p_to - p_from > 366 then
    raise exception 'Date range is limited to one year';
  end if;

  return query
  select
    (u.used_at at time zone 'utc')::date as day,
    u.user_id,
    au.email::text,
    coalesce(p.plan, 'free') as plan,
    count(*) as requests,
    coalesce(sum(u.input_tokens), 0)::bigint,
    coalesce(sum(u.cached_input_tokens), 0)::bigint,
    coalesce(sum(u.output_tokens), 0)::bigint,
    coalesce(sum(u.reasoning_tokens), 0)::bigint,
    coalesce(sum(u.total_tokens), 0)::bigint
  from public.ai_usage u
  left join auth.users au on au.id = u.user_id
  left join public.profiles p on p.user_id = u.user_id
  where u.kind = 'chat'
    and u.used_at >= (p_from::timestamp at time zone 'utc')
    and u.used_at < ((p_to + 1)::timestamp at time zone 'utc')
  group by 1, 2, 3, 4
  order by 1 desc, 10 desc;
end;
$$;

-- New here: let the server keep auth.users in step with Supabase through the API,
-- which doesn't expose the "auth" schema (see NOTES.md).
create function public.sync_account(p_user_id uuid, p_email text)
returns void
language sql
set search_path = ''
as $$
  insert into auth.users (id, email) values (p_user_id, p_email)
  on conflict (id) do update set email = excluded.email;
$$;

-- Deletes the account's row and, by cascade, all of its data.
create function public.delete_account_data(p_user_id uuid)
returns void
language sql
set search_path = ''
as $$
  delete from auth.users where id = p_user_id;
$$;

-- 5. Row access rules ------------------------------------------------------------
create policy "Users manage their own profile" on public.profiles
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own systems" on public.systems
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own tasks" on public.tasks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own expenses" on public.expenses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own documents" on public.documents
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own furniture" on public.furniture
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own energy checks" on public.energy_checks
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own warranties" on public.warranties
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "Users manage their own system problems" on public.system_problems
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

create policy "Users read their own report purchases" on public.report_purchases
  for select using (auth.uid() = user_id);
create policy "Users read their own AI usage" on public.ai_usage
  for select using (auth.uid() = user_id);

create policy "Users submit their own support messages" on public.support_messages
  for insert with check (auth.uid() = user_id);
create policy "Users read their own support messages" on public.support_messages
  for select to authenticated using (auth.uid() = user_id);
create policy "Admins read support messages" on public.support_messages
  for select to authenticated using (public.is_admin());

-- Row level security goes on for every table; a table with no user policy above
-- is closed to users. In Supabase service_role skips these rules (BYPASSRLS),
-- which an RDS master user may not be able to grant, so here a policy on each
-- table gives the server the same full access.
do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
    execute format('create policy "Server has full access" on public.%I for all to service_role using (true) with check (true)', t.tablename);
  end loop;
end;
$$;

-- 6. Grants ----------------------------------------------------------------------
-- As in Supabase, users and visitors may address every table except
-- admin_users, and the rules above decide which rows they get.
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on all tables in schema public to anon, authenticated, service_role;
revoke all on public.admin_users from anon, authenticated;

revoke all on all functions in schema public from public;
grant execute on function public.next_task_due_date(date, text, date) to anon, authenticated, service_role;
grant execute on function public.complete_task(uuid, date, uuid) to authenticated, service_role;
grant execute on function public.is_admin() to authenticated, service_role;
grant execute on function public.admin_can_view_photo(text) to authenticated, service_role;
grant execute on function public.admin_ai_token_usage(date, date) to authenticated, service_role;
grant execute on function public.claim_ai_use(uuid, text) to service_role;
grant execute on function public.sync_account(uuid, text) to service_role;
grant execute on function public.delete_account_data(uuid) to service_role;

-- 7. Monitoring views (migration 0039) -------------------------------------------
-- For the database owner only: no role the API uses can open this schema.
create schema monitoring;

-- Tokens per user per day (UTC), newest day first. One row per user and day
-- with any Ask Anything request.
create view monitoring.ai_tokens_daily as
select
  (u.used_at at time zone 'utc')::date as day,
  u.user_id,
  au.email,
  coalesce(p.plan, 'free') as plan,
  count(*) as requests,
  coalesce(sum(u.input_tokens), 0) as input_tokens,
  coalesce(sum(u.cached_input_tokens), 0) as cached_input_tokens,
  coalesce(sum(u.output_tokens), 0) as output_tokens,
  coalesce(sum(u.reasoning_tokens), 0) as reasoning_tokens,
  coalesce(sum(u.total_tokens), 0) as total_tokens,
  round(coalesce(sum(u.total_tokens), 0)::numeric / count(*)) as avg_tokens_per_request
from public.ai_usage u
left join auth.users au on au.id = u.user_id
left join public.profiles p on p.user_id = u.user_id
where u.kind = 'chat'
group by 1, 2, 3, 4
order by day desc, total_tokens desc;

-- Each user's tokens over the last rolling 24 hours: what the Free limit is
-- checked against, and how close they are to it.
create view monitoring.ai_tokens_last_24h as
select
  u.user_id,
  au.email,
  coalesce(p.plan, 'free') as plan,
  count(*) as requests,
  coalesce(sum(u.total_tokens), 0) as total_tokens,
  case when coalesce(p.plan, 'free') = 'free'
    then round(100.0 * coalesce(sum(u.total_tokens), 0) / 100000, 1)
  end as pct_of_free_limit,
  max(u.used_at) as last_request_at
from public.ai_usage u
left join auth.users au on au.id = u.user_id
left join public.profiles p on p.user_id = u.user_id
where u.kind = 'chat' and u.used_at > now() - interval '24 hours'
group by 1, 2, 3
order by total_tokens desc;

-- All users together, per day: the whole app's token use.
create view monitoring.ai_tokens_daily_total as
select
  (used_at at time zone 'utc')::date as day,
  count(distinct user_id) as users,
  count(*) as requests,
  coalesce(sum(input_tokens), 0) as input_tokens,
  coalesce(sum(cached_input_tokens), 0) as cached_input_tokens,
  coalesce(sum(output_tokens), 0) as output_tokens,
  coalesce(sum(total_tokens), 0) as total_tokens
from public.ai_usage
where kind = 'chat'
group by 1
order by day desc;

commit;
