# TripMate authentication setup and verification

## Staging database

The existing project passed all ten baseline relation existence checks. Phase 02 adds `042_secure_auth_registration.sql` for review and controlled staging deployment. It reuses the existing `auth.users` trigger and replaces the body of `public.handle_new_user()`. It consumes a short-lived, service-only registration intent in the same transaction as Auth creates the user and profile. Direct Supabase signup defaults to traveler. Both existing profile triggers are retained. Existing profile rows and roles are preserved, including the two orphan profiles. Migration 042 adds no foreign key.

### Production inspection results

The project maintainer reported these results from read-only inspection of the existing **production** Supabase project.

- All ten baseline relations exist. The `on_auth_user_created` trigger is enabled (`O`) and calls `public.handle_new_user()` after each insert into `auth.users`.
- `public.handle_new_user()`, `public.create_default_notification_preferences()`, and `public.prevent_profile_role_change()` are owned by `postgres`. The notification preference and role protection triggers are enabled. Their complete installed function bodies still need review.
- `notification_preferences.user_id` is the primary key and references `profiles.id` with `ON DELETE CASCADE`.
- Object lookups returned NULL for `public.registration_intents`, `public.prepare_registration(uuid,text,text,text,text)`, and `public.guard_client_profile_role()`. The intent index and migration history remain separate checks before staging application.
- `profiles.id` has no foreign key to `auth.users.id`. Exactly two profiles have no matching Auth user. Preserve both rows and all existing data.

| Database role | Effective profile SELECT | Effective profile UPDATE | Effective UPDATE on role |
|---|---|---|---|
| `anon` | No | No | No |
| `authenticated` | Yes | Yes | Yes |
| `service_role` | Yes | Yes | Yes |

These are privilege results. Row policies and trigger behavior still determine whether a particular update succeeds.

**Migration 042 remains pending.** Review the complete notification and role protection function bodies, check the migration history and remaining object lookup, then verify the migration and authentication workflow in isolated staging. Migration 042 requires the driver schema from migration 014 and its security policies. A new TripMate driver signup creates a driver workspace profile in the same transaction, with request availability off and provider approval still required. Existing driver accounts are unaffected.

Run these read-only queries in the target SQL editor and review the returned definitions before scheduling the migration. Compare any extra side effects in the installed profile trigger with 042. The migration stops if the expected enabled AFTER INSERT row trigger is absent or registered more than once.

```sql
select tgname, tgenabled, pg_get_triggerdef(oid)
from pg_trigger
where tgrelid in ('auth.users'::regclass, 'public.profiles'::regclass)
  and not tgisinternal;

select pg_get_functiondef(oid)
from pg_proc
where oid in (
  to_regprocedure('public.handle_new_user()'),
  to_regprocedure('public.prevent_profile_role_change()'),
  to_regprocedure('public.create_default_notification_preferences()')
);
```

Confirm the notification trigger is an enabled `AFTER INSERT FOR EACH ROW` trigger and its dependency `notification_preferences.user_id` supports a single row per profile. Review the current role guard for whether it permits unchanged roles on personal-field updates and how it treats trusted service operations. Migration 042 relies on column privileges to block client role changes and leaves the existing role guard in place. Authenticated users retain their own-row RLS policies and can update `full_name` and `phone`. Existing administrators remain provisioned through the trusted operational process.

### Staging and rollback

1. Use an isolated project with the existing schema and equivalent owners, ACLs, and email settings. Capture the original `handle_new_user()` definition, owner and ACL, plus the table and column ACLs on `profiles`. Save a baseline count of the orphan profiles and confirm version 042 has not already been applied.
2. Apply only 042 through the approved staging migration runner. Use a role able to replace the existing function and change profile grants. The existing function owner must be able to read and delete intents and pass the new table's RLS. An error in the transaction rolls back the migration.
3. Run the auth smoke test below. Confirm one profile and one default notification preference for each new Auth UUID, the same orphan count, and unchanged existing roles. Test an authenticated personal-field edit on the owner's profile, a cross-profile edit, and a role edit including an attempt to change a NULL role. Verify the registration RPC rejects anonymous and authenticated callers and rejects invalid, expired, and reused intents in isolated fixtures. Verify a direct Auth signup with public metadata requesting a provider or admin role receives traveler. Validate the existing privileged role management path.
4. For a post-commit rollback, pause registration through both TripMate and direct Supabase Auth in the affected environment, and let in-flight requests drain. In a reviewed transaction, restore the captured function definition and exact affected grants, then remove `prepare_registration` and the intent table once the old function has been restored. Keep new Auth users, profiles, notification preferences and old orphans intact. Coordinate the app rollback and migration history with the migration runner. The legacy function again accepts public metadata for provider roles, so keep public signup paused until that behavior is addressed.

## Supabase Dashboard and environment

- Under **Authentication → Providers → Email**, verify email/password signups and **Confirm email** are enabled. Use the project's approved SMTP setup and rate limits. TripMate returns generic resend and recovery responses so these endpoints do not disclose account existence.
- Under **Authentication → URL Configuration**, set the Site URL to the exact frontend origin and allow the exact `/auth/verify` and `/auth/reset` URLs. For local staging, choose one hostname for both frontend and API, such as `http://127.0.0.1:5173` with `http://127.0.0.1:8000`.
- In **Authentication → Email Templates**, use these links for signup confirmation and recovery. The recovery template is required for the app's server-side token-hash exchange. The fragment keeps the token out of frontend server request URLs. The browser asks for an explicit click before consuming a confirmation link.

```html
<!-- Confirm signup -->
<a href="{{ .SiteURL }}/auth/verify#token_hash={{ .TokenHash }}">Verify your email</a>
<!-- Reset password -->
<a href="{{ .SiteURL }}/auth/reset#token_hash={{ .TokenHash }}">Reset your password</a>
```

- Set backend `AUTH_FRONTEND_URL` and `CORS_ORIGINS` to match the frontend. Set `AUTH_COOKIE_SECURE=true` on HTTPS deployments. Keep frontend and API on the same site, ideally under the same HTTPS origin. Retain `/auth` as the externally routed API prefix on the API origin so the refresh cookie is sent. For a same-origin reverse proxy, route the frontend callback **GET** requests separately from the API **POST** requests.
- Set `VITE_API_BASE_URL` when the API uses its own same-site origin. Leave it empty for a same-origin proxy or the default local API on port 8000. Serve the SPA entry point for frontend routes on refresh.

These Dashboard and database changes require approval and were not applied to the live project.

## Manual smoke test in staging

1. While signed out, open `/traveler/trips/1` and `/admin` directly. Both should lead to sign-in. Check that the matching role can return to the original protected URL after sign-in.
2. On Home, fill the planner and submit it. Register a traveler with a staging inbox. Confirm short and mismatched passwords fail. Check that you see verification instructions and that a duplicate signup produces the same response without adding a second profile.
3. Try to sign in before verification. Request a resend, open the email link, and use the verification button. Sign in with the same browser and check that the traveler creation screen has the destination suggestion, dates and traveler count. Confirm any requested room count appears as a planning note.
4. Repeat signup for accommodation owner, restaurant owner and driver. Check that each account has exactly one profile with the Auth user ID and expected role. Confirm the driver also has one matching workspace profile with availability off and no provider approval, and can read it through `/driver/me` after verification. Use a pre-provisioned staging admin to verify the fifth dashboard. Verify each role is redirected away from unrelated dashboards. Try `role=admin` in the public register payload and expect 422.
5. Refresh a protected page. In a staging session with a short-lived access token or with an expired access-token fixture, make an API request and verify one renewal and retry. Sign out, refresh, and verify the protected page requires sign-in.
6. Request password recovery for a known and an unknown staging email. Compare the responses. Open the known account's email, set a new password, and verify the old password fails. Open the used link again and expect an invalid or expired message.
7. With a traveler token, call an admin review route and a provider route and expect 403. With no bearer token, expect 401. In an isolated staging profile, confirm an authenticated direct database request cannot change its role.

The offline API suite runs from `backend` with `python -B -m unittest discover -s tests -v`. The fixture module uses placeholder environment values and mocks upstream Auth and profile HTTP calls.
