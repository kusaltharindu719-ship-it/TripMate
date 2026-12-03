# TripMate team development

This baseline captures the local cinematic React frontend and FastAPI/Supabase role workflows on `integration/team-development-baseline`. The branch starts from `feature/frontend-core` at `0adb36c`. Fetched `origin/develop` at `5af5b17` has separate backend integration work. Review the overlap before bringing changes across.

## Local setup

Use Node.js 22.17.1 and Python 3.12.10, the versions used for local verification. From PowerShell at the repository root:

```powershell
npm.cmd ci --prefix frontend
python -m venv backend/.venv
backend/.venv/Scripts/python.exe -m pip install -r backend/requirements.txt
Copy-Item backend/.env.example backend/.env
```

Copy the example only for a new setup. Fill `backend/.env` with your approved Supabase development or staging project values. Keep existing credentials private and use the frontend origin consistently.

| Variable | Purpose |
|---|---|
| `SUPABASE_URL` | Supabase project API URL |
| `SUPABASE_PUBLISHABLE_KEY` | Project publishable key |
| `SUPABASE_SECRET_KEY` | Backend-only project secret for trusted operations |
| `AUTH_FRONTEND_URL` | Local default `http://127.0.0.1:5173` |
| `CORS_ORIGINS` | JSON list of approved frontends, including the local frontend |
| `AUTH_COOKIE_SECURE` | `false` for loopback HTTP, `true` for deployed HTTPS |
| `VITE_API_BASE_URL` | Optional in `frontend/.env`. The local default points to the same hostname on port 8000. |

Start each process in its own terminal from the repository root.

```powershell
backend/.venv/Scripts/python.exe -m uvicorn app.main:app --app-dir backend --reload --host 127.0.0.1 --port 8000
npm.cmd run dev --prefix frontend -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/`. The API health and OpenAPI endpoints are `http://127.0.0.1:8000/health` and `http://127.0.0.1:8000/docs`.

## Implemented workflows and limits

- Cinematic Home, destination discovery, planner handoff, and role-aware workspace navigation. Homepage media and licensed local fonts live under `frontend/public`. See [destination credits](frontend/public/images/destination-photo-credits.txt) and font license files when reusing assets.
- Email registration, verification and recovery, refresh-cookie sessions, and role guards for traveler, accommodation owner, restaurant owner, driver, and admin. Confirm email templates, callback allowlists, and delivery on the target project before claiming complete signup.
- Traveler trip creation and planning, service selection, cart, checkout, bookings, and notifications have frontend/API wiring. Authenticated checkout, payment integration, and complete transport bidding still need staging verification and workflow completion.
- Accommodation owners can view verification, manage owned properties through the implemented listing and creation paths, and see room-type counts. Available-room reporting, provider booking feeds, listing media tooling, and dedicated room and availability screens remain development work.
- Restaurant, driver, provider application, and admin verification workflows have API and workspace support. Check each action with role-scoped staging fixtures before release. Private evidence access, provider fulfillment, and end-to-end driver journeys require separate integration checks.

## Database state

- The configured database passed the ten baseline relation checks. **Migration 042 is applied to the configured database.** Read-only API probes on 2 December 2026 recognized the protected `registration_intents` table and `prepare_registration` RPC. The table denied direct access and PostgREST refused the RPC write in a GET transaction. Those probes did not confirm the migration ledger, the full installed function body, or live signup.
- **Migration 043 and other hosted migration versions remain unverified** unless separately confirmed by the maintainer. Review the ledger and actual objects before applying migrations. Preserve existing profiles, including the two known orphan rows. Use isolated staging for tests, and apply only reviewed pending versions via the team's migration runner.
- See [Supabase setup](SUPABASE_SETUP_GUIDE.md), [Auth configuration](docs/AUTHENTICATION.md), and [migration prerequisites](backend/database/README.md). Earlier inspection records describe their respective review dates.

## Known issues and verification

- Driver test account login remains unresolved. The backend passed a live negative-control request, but the actual account's failure code has not been captured. Retry with the correct configured project and share only the sanitized backend status/code or use an authorized account-specific reset. Keep account credentials out of issues and Git.
- Frontend production build and lint passed. The backend offline suite passed 18 tests and emitted an existing Pydantic `dict()` deprecation warning in `transport.py`. These checks do not certify hosted credentials, RLS, email delivery, payment, or end-to-end workflows.

```powershell
npm.cmd run lint --prefix frontend
npm.cmd run build --prefix frontend
$env:PYTHONPATH = 'backend'
backend/.venv/Scripts/python.exe -B -m unittest discover -s backend/tests -v
```

For integration, use staging accounts for all five roles. Test registration and email through login, refresh and logout, resource ownership and cross-role denials, an owned property operation, one traveler checkout, and the provider approval workflow. Use isolated staging before any write test.

## Team branch workflow

```powershell
git fetch origin
git switch --track origin/integration/team-development-baseline
git switch -c feature/your-module
```

Start new tasks from the integration branch, keep changes focused, and open pull requests back into it. For a shared integration update, pull with `git pull --ff-only`. Review overlap with `develop` through a separate pull request. Keep `main` protected and avoid force pushing shared branches.
