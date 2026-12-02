# TripMate Supabase setup and release checks

Phase 01B uses an isolated Supabase project for testing. The local authentication code has already passed offline checks. Use this guide to verify email delivery, account creation, sign-in, and access rules against a real staging database.

## 1. Inspect the existing project safely

1. Open your existing project in the Supabase Dashboard. Note its project name and reference so you can distinguish it from staging later.
2. Open **SQL Editor → New query**. Run each `SELECT` block below separately. These queries read database information. They do not read passwords, tokens, or registration intent contents.
3. Save the results privately. The earlier inspection is useful background, but use your new results to decide what is actually installed. [Project database notes](backend/database/README.md)

### Migration history and tables

```sql
select name, to_regclass(name) as found
from (values
  ('supabase_migrations.schema_migrations'),
  ('auth.users'), ('storage.buckets'), ('storage.objects'),
  ('public.profiles'), ('public.notification_preferences'),
  ('public.driver_profiles'), ('public.provider_verifications'),
  ('public.destinations'), ('public.trips'), ('public.trip_destinations'),
  ('public.restaurants'), ('public.food_items'), ('public.buffet_packages'),
  ('public.accommodations'), ('public.registration_intents'),
  ('public.registration_intents_expires_at_idx')
) as objects(name);
```

If the migration history table was found, run this query. Compare the versions and names with the local migration files and any maintainer records. A missing table or row can mean SQL was run manually. A history entry alone cannot confirm the installed definitions. [Supabase migration documentation](https://supabase.com/docs/guides/deployment/database-migrations)

```sql
select version, to_jsonb(m)->>'name' as name
from supabase_migrations.schema_migrations m
order by version;
```

Check for 042 by name as well as version because the project runner may use timestamped versions. Before 042, the intent table, index, and registration RPC below should be absent. If only some are present, or the history and objects disagree, stop and have the maintainer reconcile them.

### Functions, triggers, and constraints

```sql
select p.oid::regprocedure as function_name,
       pg_get_userbyid(p.proowner) as owner,
       p.prosecdef as runs_as_owner, p.proacl as grants,
       pg_get_functiondef(p.oid) as definition
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.prokind = 'f'
  and p.proname in (
    'handle_new_user', 'create_default_notification_preferences',
    'prevent_profile_role_change', 'validate_driver_profile_role',
    'is_admin_user', 'is_provider_approved', 'prepare_registration'
  )
order by function_name;
```

```sql
select tgrelid::regclass as table_name, tgname, tgenabled,
       pg_get_triggerdef(oid) as definition
from pg_trigger
where not tgisinternal and tgrelid in (
  to_regclass('auth.users'), to_regclass('public.profiles'),
  to_regclass('public.driver_profiles')
)
order by table_name, tgname;

select conrelid::regclass as table_name, conname, pg_get_constraintdef(oid) as definition
from pg_constraint
where conrelid in (to_regclass('public.profiles'),
  to_regclass('public.notification_preferences'), to_regclass('public.driver_profiles'))
order by table_name, conname;

select table_name, column_name, data_type, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'notification_preferences', 'driver_profiles')
order by table_name, ordinal_position;
```

Confirm there is one enabled `AFTER INSERT FOR EACH ROW` trigger on `auth.users` that calls `public.handle_new_user()`. Confirm the enabled `create_default_notification_preferences_trigger` runs after each profile insert, with one preference row allowed per profile. `O` or `A` indicates a trigger enabled for ordinary inserts. Review the existing profile role guard and compare the old signup function’s side effects with 042 before replacing it. Confirm the driver table accepts the three values in 042 and that its other required fields have defaults. [TripMate trigger review and rollback notes](docs/AUTHENTICATION.md)

### Grants and row-level security

RLS means row-level security. Grants control which actions a role can attempt. RLS policies control which rows it can access. The SQL Editor runs with elevated permissions, so follow up with the account tests below.

```sql
select r.role_name, c.relname as table_name, c.relrowsecurity as rls_on,
       c.relacl as table_grants,
       has_any_column_privilege(r.role_name::name, c.oid, 'SELECT') as can_read,
       has_any_column_privilege(r.role_name::name, c.oid, 'INSERT') as can_insert,
       has_any_column_privilege(r.role_name::name, c.oid, 'UPDATE') as can_update,
       has_table_privilege(r.role_name::name, c.oid, 'DELETE, TRUNCATE') as can_delete_or_truncate
from pg_class c join pg_namespace n on n.oid = c.relnamespace
cross join (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
where n.nspname = 'public' and c.relname in (
  'profiles', 'notification_preferences', 'registration_intents',
  'driver_profiles', 'provider_verifications', 'trips', 'restaurants', 'accommodations'
)
order by table_name, r.role_name;

select r.role_name, a.attname as column_name, a.attacl as direct_grants,
       has_column_privilege(r.role_name::name, c.oid, a.attnum, 'UPDATE') as can_update
from pg_class c join pg_attribute a on a.attrelid = c.oid
cross join (values ('anon'), ('authenticated'), ('service_role')) as r(role_name)
where c.oid = to_regclass('public.profiles') and a.attnum > 0 and not a.attisdropped
order by r.role_name, column_name;

select tablename, policyname, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public' and tablename in (
  'profiles', 'notification_preferences', 'registration_intents',
  'driver_profiles', 'provider_verifications', 'trips', 'restaurants', 'accommodations'
)
order by tablename, policyname;

select r.role_name, has_function_privilege(r.role_name::name,
  to_regprocedure('public.prepare_registration(uuid,text,text,text,text)'), 'EXECUTE') as can_prepare
from (values ('anon'), ('authenticated'), ('service_role')) as r(role_name);
```

After 042, expect `can_prepare` to be true only for `service_role` among those three roles, and both client roles to have no direct intent access. On `profiles`, authenticated users should have column updates only for `full_name` and `phone`, with policies restricting personal edits to their own row. The `role` column must show false for both client roles. Review policies for trip and provider ownership and admin-only review. Ask the maintainer about any unexpected grants or missing policies before proceeding.

## 2. Apply 042 in staging only

1. Create or obtain access to a separate Supabase project, for example **TripMate Staging**. Ask the maintainer for the approved baseline schema and migration records. The numbered files depend on tables that predate the repository migrations. Use the approved schema and synthetic test data. A fresh empty project needs the baseline and compatible earlier migrations first.
2. Repeat section 1 in staging. Confirm the driver schema and policies from 014 onward, the profile and notification triggers, and the absence of 042. Record the current signup function definition, owner, grants, profile column grants, and existing profile role counts. Save the orphan profile count for comparison. [Baseline and dependency notes](backend/database/README.md)

```sql
select role, count(*) from public.profiles group by role order by role;

select count(*) as orphan_profiles
from public.profiles p
where not exists (select 1 from auth.users u where u.id = p.id);
```

3. Use the maintainer’s staging migration runner if the team already has one. For a disposable staging project with no runner, open **SQL Editor** in staging, verify its project reference again, paste the entire [042 SQL file](backend/database/migrations/042_secure_auth_registration.sql) from `begin;` through `commit;`, and click **Run** once. This step changes staging. The executing role must be able to replace the signup function and modify grants. The function owner must be able to consume registration intents under RLS and insert driver profiles.
4. If it errors, save the error message and stop. Have the maintainer resolve the failed prerequisite, then recheck the state. If it succeeds, record the staging project reference, file name and date. A manual SQL Editor run does not create a CLI migration-history entry. Tell the maintainer before using a runner on that same project.
5. Rerun section 1 and compare the profile counts before creating test accounts. The new function should be installed, the existing triggers should still be enabled, and existing roles and orphan counts should match. Keep the original definitions for a reviewed rollback if needed. [Rollback procedure](docs/AUTHENTICATION.md#staging-and-rollback)

## 3. Configure staging Auth and email

In the **staging** Dashboard, use these settings.

| Where | Setting |
|---|---|
| **Authentication → Sign In / Providers** | Turn on **Allow new users to sign up**. Keep anonymous sign-ins off for this email/password test. |
| **Authentication → Sign In / Providers → Email** | Enable the Email provider and **Confirm email**. Use a minimum password length of at least 8. Keep any stronger approved password policy and use test passwords that satisfy it. |
| **Authentication → URL Configuration** | Set **Site URL** to `http://127.0.0.1:5173` with no trailing slash. Add the two exact **Redirect URLs** below. |

Supabase describes these controls in its [Auth configuration guide](https://supabase.com/docs/guides/auth/general-configuration) and [redirect URL guide](https://supabase.com/docs/guides/auth/redirect-urls).

```text
http://127.0.0.1:5173/auth/verify
http://127.0.0.1:5173/auth/reset
```

Open email links on the same computer as the frontend. For a deployed HTTPS staging app, use its real frontend origin for the Site URL and both paths, and serve the React app when either path is opened directly. Keep the frontend and API on the same site and preserve the API’s external `/auth` prefix. If both share an origin, route callback page `GET` requests to React and authentication `POST` requests to FastAPI.

1. In **Authentication → Emails**, open **SMTP Settings** or **Custom SMTP**. Enable custom SMTP for ordinary test inboxes. Enter your approved mail provider’s SMTP host, port, username, password, verified sender address, and sender name. Use the provider’s connection settings and disable link tracking for these messages. Supabase’s built-in sender is limited to project-team addresses and is rate-limited. Keep SMTP credentials in the Dashboard. [Supabase SMTP guide](https://supabase.com/docs/guides/auth/auth-smtp)
2. Under **Email Templates**, open **Confirm signup** and replace the confirmation link with the one below. Save. Open **Reset password**, make the corresponding change and save. The app exchanges the token hash when you click the button on its callback page. [Supabase email templates](https://supabase.com/features/email-templates)

```html
<!-- Confirm signup -->
<a href="{{ .SiteURL }}/auth/verify#token_hash={{ .TokenHash }}">Verify your email</a>

<!-- Reset password -->
<a href="{{ .SiteURL }}/auth/reset#token_hash={{ .TokenHash }}">Reset your password</a>
```

## 4. Configure and start TripMate on Windows

If your existing backend file points to the live project, use a separate local workspace copy for staging verification so the live configuration stays intact. Open the staging workspace in VS Code and use **Terminal → New Terminal** with PowerShell. From the project root, create local files only if absent, then open them in Notepad.

```powershell
if (-not (Test-Path backend/.env)) { Copy-Item backend/.env.example backend/.env }
if (-not (Test-Path frontend/.env.local)) { Copy-Item frontend/.env.example frontend/.env.local }
notepad.exe backend/.env
notepad.exe frontend/.env.local
```

Get the **staging** Project URL from **Connect** and the publishable and secret keys from **Project Settings → API Keys**. Keep the secret in the backend file. Use the keys from the same project as the URL. Keep both environment files out of version control. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

| File | Variable | Value |
|---|---|---|
| `backend/.env` | `SUPABASE_URL` | Staging Project URL, without a trailing slash |
| `backend/.env` | `SUPABASE_PUBLISHABLE_KEY` | Staging publishable key |
| `backend/.env` | `SUPABASE_SECRET_KEY` | Staging secret key |
| `backend/.env` | `AUTH_FRONTEND_URL` | `http://127.0.0.1:5173` |
| `backend/.env` | `CORS_ORIGINS` | `["http://127.0.0.1:5173"]` |
| `backend/.env` | `AUTH_COOKIE_SECURE` | `false` for local HTTP, `true` for deployed HTTPS |
| `frontend/.env.local` | `VITE_API_BASE_URL` | `http://127.0.0.1:8000` |

`APP_NAME` and `APP_ENV` can keep their example values. Vite makes `VITE_` values available to the browser. Keep keys and SMTP credentials out of frontend files and screenshots. If PowerShell already has an environment override, use a clean terminal and verify it uses the staging configuration without printing secrets.

In the **first** terminal, start the API. The setup command runs only if the backend virtual environment is absent.

```powershell
Set-Location backend
if (-not (Test-Path .\.venv\Scripts\python.exe)) {
    python -m venv .venv
    .\.venv\Scripts\python.exe -m pip install -r requirements.txt
}
.\.venv\Scripts\python.exe -m uvicorn app.main:app --host 127.0.0.1 --port 8000
```

Open `http://127.0.0.1:8000/health` and expect `{"status":"healthy"}`. This confirms the local API started. If Uvicorn cannot import a dependency, run `./.venv/Scripts/python.exe -m pip install -r requirements.txt` from `backend`, then start it again.

In a **second** terminal opened at the project root, start the frontend. The current Vite package requires Node 20.19 or later in the 20.x series, or Node 22.12 or later. Check with `node --version` if Vite reports an engine error.

```powershell
Set-Location frontend
if (-not (Test-Path node_modules)) { npm.cmd ci }
npm.cmd run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173`. Use `127.0.0.1` consistently. If a port is busy, stop the old server you started with **Ctrl+C** in its terminal. Restart the relevant server after changing an environment file.

## 5. Browser checklist

Use staging inboxes you control and a private browser window. Sign out before switching accounts. In **Developer Tools → Network**, use the request name and HTTP status to diagnose failures. Keep cookies, request bodies, headers and tokens private.

| Test | Expected result | If it fails |
|---|---|---|
| Signed out, open `/admin` and `/traveler/create-trip` directly. | Both go to sign-in. Signing in as a traveler from the latter returns to the trip form. | Check that you are on port 5173 and the frontend served the direct route. A session-service error calls for checking the API and CORS. |
| On `/register`, enter a short password, then mismatched passwords. Submit valid traveler details, then repeat signup. | Invalid passwords are rejected. Valid and duplicate submissions give inbox instructions. Only one Auth user and profile exist for the email. | A signup 503 calls for checking the staging keys, 042, and Supabase Auth logs. For missing mail, check spam, SMTP permissions and send limits. An inbox instruction alone does not prove delivery. |
| Attempt sign-in before confirming. Open `/auth/resend` if needed. Follow the newest confirmation link and click **Verify email**. | Unverified sign-in is blocked. The link opens `/auth/verify` locally. After verification, the correct password signs in and a wrong password is rejected. | Check **Confirm email**, Site URL, the confirmation template and link tracking. If a link is expired or used, request a fresh one after the rate-limit window. |
| Sign in as each account in the role table below. Then open a dashboard for a different role. | Each lands on its own route. The other dashboard redirects back to the correct role home. | Check the Auth user’s UUID against the database profile and verify the exact role. For admin, ask the maintainer to check trusted provisioning. |
| Reload a protected page after sign-in. For expiry, leave a protected session open until its access token expires, then perform an action that calls the API. | Reload restores the session. With a valid refresh cookie, an expired access token triggers a refresh and one retry. An invalid refresh session requires sign-in. | Check the `/auth/refresh` status, same hostname, allowed CORS origin and cookie settings. A refresh 503 indicates a temporary backend or Supabase issue. Record expiry as pending if you only tested reload. |
| Click **Sign out**, reload, then reopen a protected URL. | Sign-in is required. | For a server revocation error, check the logout request and Auth logs. Retry after the service recovers and verify that reloading stays signed out. |
| Open **Forgot your password?**. Try a known and an unknown staging address. Open the known account’s link and set a new password. Reopen the used link. | Both email requests give the same general message. The reset page opens, the new password works, the old password fails, and the used link is rejected. | Check the recovery template and exact `/auth/reset` path. If password update consumed the link before failing, request a new one and use a password that meets the project policy. |

| Account | How to get it | Expected home and profile |
|---|---|---|
| Traveler | Public signup as Traveler | `/traveler`, role `traveler` |
| Restaurant owner | Public signup as Restaurant owner | `/restaurant-owner`, role `restaurant_owner` |
| Accommodation owner | Public signup as Accommodation owner | `/accommodation-owner`, role `accommodation_owner` |
| Driver | Public signup as Driver | `/driver`, role `driver`, one matching driver workspace profile with availability off |
| Administrator | Ask the maintainer for a dedicated, pre-provisioned staging admin through the trusted process | `/admin`, role `admin`; the public form has no administrator option |

In **Authentication → Users**, compare each test user’s UUID with the `id` in **Table Editor → profiles**. Check one matching row in `notification_preferences` for each newly registered account, and one in `driver_profiles` for the new driver. A missing driver row calls for checking the installed signup function against the current 042 and confirming the account was created after 042. Keep provider approval separate from signup. The dashboard routing test covers access to the page. The provider and admin shells may have limited features.

Ask the maintainer to validate server-side permissions with dedicated staging accounts. Confirm no token → **401**, a traveler on an admin or provider API → **403**, and a traveler opening another traveler’s seeded trip → **404**. Check that a driver can read their own `GET /driver/me` and that personal profile edits are restricted to the owner. Verify that a public registration request for admin is rejected and that roles are unaffected by user-editable metadata. If a forbidden action succeeds or an expected owner request is denied, review role wiring, grants and live policies before sign-off. [Extended staging test cases](docs/AUTHENTICATION.md#manual-smoke-test-in-staging)

## 6. Before starting Phase 02

Phase 01B is pending until you have a verified staging baseline, a successful 042 application with unchanged existing roles and orphan counts, working confirmation and recovery emails, a trusted admin fixture, and passing checks for the five role routes, session expiry, and resource ownership. Record each check as **Passed**, **Failed**, or **Blocked** with a date and a short observation. The existing offline results do not cover these staging checks. Keep any production rollout for a separate maintainer review.
