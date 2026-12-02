# Supabase migration prerequisites

The numbered SQL files refine an existing Supabase schema. Before a fresh staging replay, obtain the original baseline schema or a schema-only export from a known-good environment. The [database schema reference](../../docs/DATABASE_SCHEMA.md) lists the original tables. Preserve their column types, constraints, grants and RLS policies.

**Existing Supabase project · baseline relation existence passed (1 December 2026).** The project maintainer ran the query below and reported that all ten relations resolved, with no NULL results. This check confirms relation existence. Migration history, column and constraint compatibility, grants, RLS and Storage policies require separate verification. Check recorded migration versions and schema state before preparing any migration changes for this project.

Run this read-only check on the staging project before applying the numbered files. Every result should resolve to an existing relation.

```sql
select name, to_regclass(name) as relation
from (values
  ('auth.users'),
  ('storage.buckets'),
  ('storage.objects'),
  ('public.profiles'),
  ('public.destinations'),
  ('public.trips'),
  ('public.trip_destinations'),
  ('public.restaurants'),
  ('public.food_items'),
  ('public.buffet_packages')
) as required(name);
```

- **005** references `profiles.id`. Accommodation ownership and room availability also require the corresponding RLS and grants in 006–008. The owner API upserts against the unique `(room_type_id, date)` constraint in 005.
- **009** alters the existing `destinations`, `trips` and `trip_destinations` tables. The destination catalog also needs staging fixtures for a traveler smoke test.
- **012** retains its numeric version and SQL contents. Its duplicated filename suffix was corrected. Compare the recorded migration history before rollout. If a tool tracks names or paths, map the old name to the corrected name under that tool’s migration procedure so version 012 has one entry.
- **029** extends existing provider and vehicle verification data and exposes review functions that depend on the earlier driver tables and `public.is_admin_user()`. Verify admin and non-admin calls using seeded accounts.
- **033** depends on Supabase Storage, provider verification data and `public.is_admin_user()`. Verify public media and private verification document access with separate accounts in staging.
- **041** aligns existing restaurant ownership and child tables and references `profiles.id`. Verify the currently mounted restaurant owner API against the resulting schema.
- **043** assumes the driver and verification schema from 014–019 and 029, the private Storage policies from 033, and the preceding auth migrations. It limits provider application inserts to self-service fields, and protects submitted driver evidence from in-place replacement. Apply it through the approved staging migration process, then check provider submission, the driver licence and identity workflow, the admin review RPCs, and short-lived private document links. Corrected driver evidence uses the existing migration 017 transition. Accommodation and restaurant applications have no self-service resubmission transition.
