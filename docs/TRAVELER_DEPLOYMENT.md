# Traveler deployment handoff

## Local and deployed environments

Start Vite on `127.0.0.1:5173` and Uvicorn on `127.0.0.1:8000` using the commands in [TEAM_DEVELOPMENT.md](../TEAM_DEVELOPMENT.md). Use a single local hostname consistently. Set `VITE_API_BASE_URL` before the production build if the API runs on a separate origin. Configure the static host to serve `index.html` on direct navigation to Traveler and auth callback routes. Preserve the original asset paths under `public`.

Use HTTPS for deployed frontend and API origins. Configure `AUTH_FRONTEND_URL`, the explicit `CORS_ORIGINS` allowlist, and `AUTH_COOKIE_SECURE=true`. Verify the deployed email verification and recovery callback URLs and perform a real cookie refresh and logout test. Keep `SUPABASE_SECRET_KEY` in the backend environment. See [Authentication](AUTHENTICATION.md) for the existing Supabase configuration.

## Staging sign-off

No new migrations are required by this patch. Verify the installed grants, RLS policies, and function bodies for trip ownership, profile column updates, restaurant visibility, accommodation inventory, notification preferences, and the transport, checkout, and cancellation RPCs. Provider listings, valid inventory dates, and approved staging drivers and vehicles are required to test fulfillment. Keep payment status separate from booking confirmation.

1. Sign in as a staging Traveler, test reload and sign-out, and confirm a second Traveler cannot read or change the first account's trip, bid, cart, booking, profile, or notification data.
2. Create a trip from the workspace and from Home. Reload after changing preferences, adding stops, and editing a visit order. Verify concurrent submissions and duplicate positions on the staged schema.
3. Check room dates, capacity and meal plans against inventory. Add food, a buffet and a table reservation, then test an unavailable date and a closed dining time.
4. Open a transport draft, compare two bids from approved drivers, accept one, and confirm the selected transport appears in the cart. Try a second acceptance and an expired deadline.
5. Run ordinary, transport-only, mixed and empty checkout cases. Compare persisted line items and totals, verify inventory revalidation and repeat-submit protection, and inspect the actual payment status.
6. Request cancellation, review its status and notification, then verify profile and notification preferences persist after reload.

Use existing catalog photo URLs. Destination and room cards can render without photos. Supply verified provider images through the existing catalog or Storage workflows before sign-off. A suitable destination or property cover is a landscape image around 1600 ? 900, with the subject clear in a centered crop. Vehicle imagery needs a provider-owned, approved source before it should be shown as the assigned vehicle.
