# Moving the app's tables from Supabase to AWS RDS

Nothing here has been run against the live project or deployed, and no app or function code has been changed. This file lists the changes still to make.

## What goes where

| Stays in Supabase | Moves to RDS |
|---|---|
| Accounts and sign-in | All 17 `public` tables, with their rules, triggers and functions |
| The `photos` bucket and its owner-only rules | The `monitoring` views |
| Edge functions (hosting) | |
| The monthly `refresh-property-values` schedule (0014); it only calls the function over HTTP, and RDS lacks the `pg_net` and Vault it uses | |

**The new API is [PostgREST](https://docs.postgrest.org)**, the program behind Supabase's own data API. The apps' existing `.from()` and `.rpc()` calls work with it. It connects as `app_login` and sets the role and `request.jwt.claims` from each request's token, as `access.json` describes.

- `postgrest.conf` has the settings. The database address and token keys are passed as environment variables, described in that file.
- Host it inside your AWS network, behind an HTTPS address the phones, browsers and edge functions can reach. RDS itself can then stay private.
- `PGRST_JWT_SECRET` must hold Supabase's public signing keys plus one secret key of your own for the server token. Update it whenever Supabase's signing keys change, or sign-ins stop working. If the project still signs with the older shared secret, that secret goes in the list instead (as an `oct` key).

## Must be right before going live

1. **`auth.users` in RDS must follow Supabase.** It holds each account's id and email, and every table's `user_id` points to it. Without a row there, a new user can't save anything.
   - Add an edge function, for example `sync-account`, that calls Supabase `auth.getUser(token)` and, if that succeeds, calls `sync_account(p_user_id, p_email)` as the server. The apps call it after sign-in and at launch, **before** loading any data, and again after an email change.
   - Don't use the token's contents without `getUser`. A deleted user's token works until it expires, and would bring the account back.
   - `mcp-oauth` must also call `sync_account` after sign-in, because that user may never have opened the app.
   - Accounts deleted or changed in the Supabase dashboard won't reach RDS. Add a Supabase database webhook on `auth.users`, or a regular comparison job.

2. **Deleting an account must delete it in both places.** Today Supabase's delete removes all the data by cascade. It won't reach RDS, so personal data would be left behind. See `delete-account` below.

3. **Admins will lose access to new support photos** unless this is replaced. The storage rule "Admins view support message photos" (0042) reads `support_messages` and `admin_users` in Supabase, which will no longer be updated.
   - Add an edge function that takes a photo path, calls `admin_can_view_photo(path)` on RDS **as the signed-in user**, and only if true returns the file using the Supabase service key.
   - Then drop that storage rule. Otherwise someone removed as admin in RDS keeps their access.
   - Drop the rule **before** dropping the old tables. If it stays, it errors, and that can break photo reads for every user.

4. **Installed copies of the mobile app keep using Supabase.** They would read and write the old tables after the switch, and those changes would be lost. The app has no `expo-updates`, so users must install a new version. Decide between a forced update, or removing write access to the old tables so old versions fail visibly.

5. **Change the `app_login` password.** `demo` is in this repo, and this login can act as the server, so it opens every user's data. Run `alter role app_login password '...'` before copying real data, and keep the database off the public internet.

## App changes

Add a second client for data, and keep the current one for `auth`, `storage` and `functions`. Use `PostgrestClient` from `@supabase/postgrest-js`, which supabase-js already includes; add it as a direct dependency (`npx expo install` in `mobile/`):

```js
export const data = new PostgrestClient(DATA_URL, {
  fetch: async (url, init) => {
    const { data: { session } } = await supabase.auth.getSession();
    const headers = new Headers(init?.headers);
    if (session) headers.set("Authorization", `Bearer ${session.access_token}`);
    return fetch(url, { ...init, headers }); // mobile: fetchWithSkewRetry
  },
});
```

Send no `Authorization` header when signed out. Supabase's publishable key is not a token here and is refused. Each app needs a new address variable, such as `VITE_DATA_URL` and `EXPO_PUBLIC_DATA_URL`.

| File | Change |
|---|---|
| `mobile/src/lib/supabase.js` | Create the data client. Give it `fetchWithSkewRetry` too: clock differences between Supabase and the new API cause the same `PGRST303` error. |
| `mobile/src/lib/db.js` | Use the data client for every `.from("table")` and `.rpc()`: lines 282-300, 448, 459, 536, 577-591, 653-663, 719-791. Leave `.auth`, `.functions` and `.storage` alone. |
| `src/lib/supabase.js`, `src/lib/db.js` | The same: lines 232-250, 317, 399, 411-425, 480, 504-519. |
| `src/support-photos.js` | Line 52 (`support_messages`) uses the data client. Line 29 (photo download) works as is for the sender; admins need the new function from point 3. |
| `admin/token-dashboard.html` | Line 478 (`admin_ai_token_usage`) uses the data client. The setup form (line 145) also needs the API address. |

`public/mcp-login.html`, sign-in, password reset and change-email screens need no change.

## Edge function changes

Add a shared helper that makes two data clients: one with the caller's token, and one as the server. The server one needs a token with `"role": "service_role"`, signed (HS256) with your own secret key from `PGRST_JWT_SECRET`. Supabase's `sb_secret_...` keys won't work. Add the API address and this token as function secrets.

| Function | Move to RDS |
|---|---|
| `ask-assistant` | As server: `claim_ai_use` (82), `ai_usage` (158, 175). As user: 100-105 and every `.from`/`.rpc` in `tools.ts`. |
| `mcp-server` | As server: everything in `executeTool`, `updateById`, `deleteById`, and the token lookup (817). |
| `mcp-oauth` | As server: all `mcp_oauth_*` queries. Sign-in stays. |
| `scan-system-label`, `scan-warranty-docs` | As server: `claim_ai_use` (239 / 173), `ai_usage` (324 / 259). Photos stay. |
| `submit-support-message` | As user: the insert (165). |
| `create-checkout-session`, `create-portal-session`, `cancel-subscription` | As server: `profiles`. |
| `stripe-webhook` | As server: `report_purchases` (56), `profiles` (71, 86, 91). The `profiles` updates ignore errors today, so a failed connection to RDS would lose a paid plan while telling Stripe all is well. Check the error and throw, so Stripe retries. |
| `property-lookup`, `refresh-property-values` | As server: `property_lookup_cache`, `profiles`. |
| `delete-account` | Read `profiles` (95) from RDS. For the last step: call `delete_account_data(p_user_id)` as the server, then Supabase `deleteUser`, then `delete_account_data` again in case the app re-created the row in between. If `deleteUser` fails the data is already gone, but the user can still sign in and retry. The other order could leave data behind with nobody able to delete it. Reword that error, which now says the account was not deleted. |
| `check-signup-availability` | Only the `public.profiles` phone check (79) moves. Its `auth.users` queries stay on `SUPABASE_DB_URL`: the RDS copy has no phone numbers. |
| `check-password-reuse`, `checkout-redirect` | No change. |

**Easy to miss:** `ask-assistant/tools.ts` (45) and `mcp-server` (128) use one client for both tables and files, as `client.storage?.from("photos")`. With a client that has no storage, the `?.` skips the delete without an error and photos are never removed. Pass both clients. `ask-assistant/eval/fake-supabase.ts` must follow the new shape.

## Differences in `schema.sql`

Everything else matches the migrations.

- **Server access:** Supabase's `service_role` skips row rules (`BYPASSRLS`). I couldn't confirm that RDS lets you grant that, so each table has a "Server has full access" policy instead. The result is the same.
- **`protect_billing_columns`** also checks the database role. Supabase's version trusts only the `role` claim, so an API that forgot to set it would let users give themselves a paid plan.
- **Table permissions** are read, insert, update and delete only. Supabase also grants `TRUNCATE`, `REFERENCES` and `TRIGGER`, which its API never exposed.
- **New:** `sync_account` and `delete_account_data`, which only the server can call.
- **Time limits:** Supabase's defaults, set on the roles: 3 seconds for visitors, 8 for users and the server.
- **Trigger functions** can't be called directly. They never usefully could be.
- **New tables are closed by default.** Supabase grants access automatically; here each new table needs grants, row level security and a server policy.
- **`auth.uid()` and `auth.role()`** read only `request.jwt.claims`, not the older `request.jwt.claim.*` settings.

## Switching over

1. Create the RDS Postgres 16 database, then run `psql "$NEW_URL" -v ON_ERROR_STOP=1 -f aws/schema.sql` as the master user.
2. Rehearse with `copy_data.sh` into a separate database. It only reads from Supabase, but it does need your live connection string.
3. Deploy and test the API, functions and apps against the rehearsal copy.
4. Stop writes: the apps, MCP, the Stripe webhook (Stripe retries later) and the monthly job (1st, 06:00 UTC). Anything written after the copy starts isn't copied.
5. Run the real copy into an empty database, switch everything over, then allow writes again.
6. Remove API access to the old tables. Drop them only once you're sure, and after point 3 above.

`copy_data.sh` stops if Supabase has a column or table that `schema.sql` lacks. It compares every row before saving. It copies only id and email from accounts, never passwords.

## What was tested

Locally, with a stand-in for Supabase (Postgres 17, all 45 migration files, made-up data) and a real Postgres 16.16, set up by a master user that isn't a superuser:

- 564 identical requests on both databases, as three ordinary users, an admin, a visitor and the server, using `access.json`. Every result matched, including refusals.
- Tables, columns, constraints, indexes, rules, triggers and permissions compared. Only the differences above, internal column numbering, and the email type in two monitoring views (`text`, was `varchar`) came up.
- PostgREST 16.8 with `postgrest.conf`, over HTTP, using a copy of `mobile/src/lib/db.js`: loading, saving, limits, admin and server calls, refused tokens (expired, forged, publishable key), time limits and the row limit. All passed. The newest release (18) has no build for this Mac, so test the version you deploy.
- The copy: special characters, a Free user already over 10 systems, a second run, a mismatched row, a failed load, and a login that can't see every row. Each failure left the new database empty.

Not tested: RDS itself, real Supabase tokens, or any app or function change.

## Not sure about

- **The live database may differ from the migrations**, since they are run by hand. Column differences stop the copy, but changed functions, rules, grants or indexes would go unnoticed. Compare a schema-only dump before switching.
- **Time limits and row limit.** I used Supabase's default time limits and the 1,000 rows in `config.toml`. The live project may have been changed.
- **Unfiltered updates.** Supabase loads an extension (`safeupdate`) that refuses an update or delete with no filter; I don't believe RDS offers it. No current code does this, but such a bug in a server function would now hit the whole table.
- **Which JWT signing keys the project uses** (older shared secret or newer key pairs). `PGRST_JWT_SECRET` depends on it.
- **Connection details.** RDS normally requires SSL: add `?sslmode=require` to `NEW_URL`. For `OLD_URL`, use Supabase's direct or session connection.
- **Backups.** Supabase's will no longer cover this data. Turn on RDS backups.
