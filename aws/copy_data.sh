#!/usr/bin/env bash
# Copies all of the app's data from the Supabase database to the new one.
#
#   OLD_URL='postgresql://...' NEW_URL='postgresql://...' aws/copy_data.sh
#
# OLD_URL  the Supabase database, as its "postgres" user. Only read from, in a
#          read-only transaction, as it was at one moment.
# NEW_URL  the new database, as the user who ran schema.sql. Its tables must be
#          empty. Everything is loaded in one transaction and compared with the
#          original before it is saved, so a failure leaves them empty.
#
# Needs psql. While it runs, the data is in a private temporary folder on this
# computer (readable only by you), which is deleted at the end.
set -euo pipefail

: "${OLD_URL:?Set OLD_URL to the Supabase connection string}"
: "${NEW_URL:?Set NEW_URL to the new database connection string}"
command -v psql >/dev/null || { echo "psql is not installed." >&2; exit 1; }

# Parents before the tables that point to them.
TABLES="profiles systems tasks expenses documents furniture energy_checks warranties
system_problems support_messages report_purchases ai_usage admin_users
property_lookup_cache mcp_oauth_clients mcp_oauth_codes mcp_oauth_tokens"

umask 077
dir=$(mktemp -d "${TMPDIR:-/tmp}/copy_data.XXXXXX")
trap 'rm -rf "$dir"' EXIT
trap 'exit 1' INT TERM

fail() { echo "$*" >&2; exit 1; }
old() { psql "$OLD_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }
new() { psql "$NEW_URL" -X -q -v ON_ERROR_STOP=1 "$@"; }

# 1. Compare the two structures, so no table or column is silently left behind.
columns="select c.relname || '.' || a.attname
  from pg_class c join pg_attribute a on a.attrelid = c.oid
  where c.relnamespace = 'public'::regnamespace and c.relkind in ('r', 'p')
    and a.attnum > 0 and not a.attisdropped
    and not exists (select 1 from pg_depend d where d.classid = 'pg_class'::regclass
                    and d.objid = c.oid and d.deptype = 'e')"
old -At -c "$columns" | LC_ALL=C sort > "$dir/old_columns"
new -At -c "$columns" | LC_ALL=C sort > "$dir/new_columns"

missing=$(LC_ALL=C comm -23 "$dir/old_columns" "$dir/new_columns")
[ -z "$missing" ] || fail "The old database has columns the new one doesn't. Add them to the new database first:
$missing"
added=$(LC_ALL=C comm -13 "$dir/old_columns" "$dir/new_columns")
[ -z "$added" ] || echo "Not in the old database, so left at their defaults:
$added"

unlisted=$(cut -d. -f1 "$dir/new_columns" | sort -u | grep -vxF -e "$(printf '%s\n' $TABLES)" || true)
[ -z "$unlisted" ] || fail "These tables aren't in this script's TABLES list: $unlisted"

# 2. Refuse to load on top of existing data.
for t in auth.users $TABLES; do
  [ "$(new -At -c "select exists (select 1 from $t)")" = f ] ||
    fail "$t in the new database already has data. This only fills an empty database."
done

# 3. Write the scripts that export, load and compare.
session="set local statement_timeout = 0;
set local idle_in_transaction_session_timeout = 0;
set local row_security = off;
set local timezone = 'UTC';
set local datestyle = 'ISO';
set local client_encoding = 'UTF8';"

{ echo "begin isolation level repeatable read read only;"; echo "$session"; } > "$dir/export.sql"
{
  echo "begin;"; echo "$session"
  # Existing users may be over the Free limit already; it applies to new systems only.
  echo "alter table public.systems disable trigger enforce_free_system_limit_trigger;"
} > "$dir/load.sql"

copy_table() { # table, columns
  local f="$dir/$1.data"
  echo "\\copy (select $2 from $1) to '$f'" >> "$dir/export.sql"
  {
    echo "\\copy $1 ($2) from '$f'"
    echo "\\copy (select $2 from $1) to '$f.check'"
    echo "\\set same \`LC_ALL=C sort '$f' > '$f.a' && LC_ALL=C sort '$f.check' > '$f.b' && cmp -s '$f.a' '$f.b' && echo true || echo false\`"
    echo "\\if :same"
    echo "\\else"
    echo "do \$\$ begin raise exception '$1 did not copy exactly'; end \$\$;"
    echo "\\endif"
  } >> "$dir/load.sql"
}

copy_table auth.users "id, email"
for t in $TABLES; do
  cols=$(grep "^$t\\." "$dir/old_columns" | cut -d. -f2 | sed 's/.*/"&"/' | paste -sd, -) || true
  if [ -n "$cols" ]; then copy_table "public.$t" "$cols"; fi
done

echo "commit;" >> "$dir/export.sql"
{
  echo "alter table public.systems enable trigger enforce_free_system_limit_trigger;"
  echo "commit;"
  echo "analyze auth.users$(printf ', public.%s' $TABLES);"
} >> "$dir/load.sql"

# 4. Copy.
echo "Reading the old database..."
old -f "$dir/export.sql"
echo "Loading the new database..."
new -f "$dir/load.sql"

echo "Done. Every row matches the original:"
for t in auth.users $TABLES; do
  f="$dir/$t.data"; [ -e "$f" ] || f="$dir/public.$t.data"
  [ ! -e "$f" ] || printf '  %-24s %s\n' "$t" "$(wc -l < "$f" | tr -d ' ')"
done
