# TripMate demonstration handoff

Use [TEAM_DEVELOPMENT.md](../TEAM_DEVELOPMENT.md) for startup and [Traveler deployment](TRAVELER_DEPLOYMENT.md) for frontend hosting, HTTPS, CORS, callbacks, and session cookies. The local frontend is http://127.0.0.1:5173 and the API documentation is http://127.0.0.1:8000/docs.

## Data checkpoint

The described dataset was absent from this workspace and its Git history. No seed was applied. Read-only zero-row Supabase probes confirmed public catalog API access and anonymous denials for restricted Traveler and dining relations. These probes leave authenticated privileges, inventory and the migration ledger unverified.

Recover the reviewed dataset and obtain the authorized demonstration account IDs and target project. Verify all owner, driver and vehicle approvals and foreign keys. Prepare the dataset in dependency order with stable keys, scope all updates to demo-owned rows, reject ambiguous existing matches, and review the resulting counts in an isolated staging transaction. Keep RLS and approval checks intact. Apply the reviewed seed to the named demonstration project only after explicit approval.

For a read-only catalog preflight, run the following on the intended database. Missing relations or functions require review before loading any dataset.

```sql
BEGIN READ ONLY;
SELECT name, to_regclass('public.' || name) AS relation
FROM unnest(ARRAY['profiles', 'destinations', 'accommodations', 'room_types',
  'room_availability', 'restaurants', 'food_items', 'buffet_packages',
  'driver_profiles', 'vehicles', 'transport_requests', 'driver_bids',
  'trips', 'trip_cart_items', 'bookings', 'booking_items']) AS t(name);

SELECT n.nspname, p.proname, pg_get_function_identity_arguments(p.oid) AS arguments,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') AS authenticated_execute
FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
WHERE n.nspname = 'public'
  AND p.proname IN ('open_transport_request', 'accept_driver_bid', 'checkout_trip')
ORDER BY p.proname;
ROLLBACK;
```

For an approved, reviewed seed SQL file with no internal transaction statements, use an existing PostgreSQL connection service definition and a single transaction. Neither the connection service definition nor the credentials belong in Git.

```powershell
psql "service=tripmate_demo" --set=ON_ERROR_STOP=1 --single-transaction --file path/to/reviewed-demo-seed.sql
```

## Run of show

1. Use approved accommodation and restaurant owners to prepare room inventory and dining listings.
2. Sign in as a Traveler, create a trip, add a stop, add a room and food, and open a transport request.
3. Use an approved driver with an approved vehicle to submit a bid. Return as the Traveler, accept the bid, and check out.
4. Open the saved booking. Confirm its line items and payment status. Review the Admin verification queue without performing production approvals.

After push approval, fetch main, confirm it is an ancestor of the integration branch, push without force, and open a pull request for main. Wait for checks and required reviews before an authorized merge.
