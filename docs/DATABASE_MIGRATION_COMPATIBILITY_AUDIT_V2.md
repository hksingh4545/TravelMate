# TravelMate Database Rebuild & Collaboration Architecture — v2 Audit

**Audit date:** 2026-11-19  
**Verdict:** **NO-GO — blocking issues remain before disposable Supabase testing.**  
**Scope:** Static review of application data services, contexts and routes; legacy migrations from `HEAD`; all four extracted v2 migrations; the v2 README and `MANIFEST.json`.  
**Execution boundary:** No SQL was executed, no Supabase project was accessed or reset, and no application or migration source was changed.

## Executive summary

The v2 bundle materially improves on the prior draft: it uses four timestamped top-level migration files, preserves most legacy columns, adds archive/void RPCs, revokes direct finance writes, qualifies pgcrypto calls, and clears member overrides on rejoin. All four migration byte counts and SHA-256 values match `MANIFEST.json`.

However, the bundle is **not ready for disposable database testing as written**. Confirmed issues include:

1. Members with `view_trip = false` can still read several trip resources because policies use active membership rather than that permission.
2. Archived trips remain mutable through places policies, several owner RPCs, `leave_trip`, and acceptance of invitations created before archiving.
3. The invitation attempt limiter records attempts in the same transaction that raises on failure; failed attempts therefore roll back and do not accumulate.
4. `activities.created_by` and place ownership fields are not consistently immutable; authenticated updates can alter those fields, and place owners can delete trip-linked places without trip permission.
5. Expense create/edit RPCs do not independently preserve the app's description and notes fields; split method semantics are incompletely checked, and settlement creation does not reconcile with outstanding balances.
6. The current app still calls direct expense CRUD, direct trip deletion, and profile upsert repair rather than the v2 RPC contracts. Trip queries also filter on legacy `user_id`, which excludes trips after ownership transfer and trips created by collaborators.

The report distinguishes confirmed SQL/source behavior from extension/default-privilege and product-rule uncertainties. This is a static report, not evidence that migrations parse or run.

## Artifacts and migration history reviewed

- The named `travelmate_supabase_migrations_v2.zip` was not present in the workspace or session attachments. The extracted migration files, `MANIFEST.json`, and migration README content were present.
- The four migration checksums and byte counts in `MANIFEST.json` **match** the extracted files.
- The v2 README is currently the repository-root `README.md`; the tracked Expo starter README is replaced in the working tree. Confirm this placement was intentional. The archive itself could not be inspected for any additional unextracted files.
- At audit time, the old timestamped migrations are deleted in the working tree; their committed versions were inspected from `HEAD`. The v2 migrations are at the top level and correctly timestamp-prefixed. The README correctly says to use a clean rebuild and not layer these over the old migrations.
- No `supabase/config.toml` is present in the workspace. The migration directory is discoverable by the normal Supabase layout, but reproducible local CLI setup/linkage is not evidenced.
- A remote project's applied migration history was not inspected. A clean local file tree does not prove a linked project was reset or that its `schema_migrations` history matches this baseline.

## A. Existing schema compatibility

The app has no generated Supabase database types. Services define local row interfaces and cast query results; schema incompatibilities are therefore mostly runtime failures.

| App table / columns | Existing app operations and callers | v2 support and compatibility |
|---|---|---|
| `profiles`: `id`, `full_name`, `avatar_url`, `created_at` | Select/update/upsert in `src/services/authService.ts` (`synchronizeProfile`, `updateUserProfile`); auth context and profile screens. | The table retains these columns. Signup trigger creates a profile. `ensure_my_profile` securely supports repair, but the current service does not call it; direct upsert-if-missing has no authenticated INSERT grant/policy and will fail for a missing profile. |
| `trips`: `id`, `user_id`, `title`, `destination`, `country`, `start_date`, `end_date`, `travelers`, `estimated_budget`, `currency`, `description`, `created_at` | List/read/create/update/delete in `src/services/tripService.ts`; context and create/edit/list/details/home screens. | Most legacy fields remain. `name` is generated from `title`; `created_by` is set by a trigger and constrained to `user_id`. Legacy create is supported and atomically bootstraps the owner/defaults. RLS uses membership, not `user_id`, as intended. However, the current list/read/update client filters `user_id`, so collaborators and a new owner after transfer do not find trips. The bundle requires archive, not delete; current DELETE has no grant/policy. `status` and `archived_at` are not selected or filtered by the current app, so archived trips appear in normal lists. |
| `itinerary_days`: `id`, `trip_id`, `day_number`, `date`, `title`, `notes` | CRUD in `src/services/itineraryService.ts`; `src/app/itinerary.tsx` and trip summary. | Fields and day numbering are retained, and direct operations have RLS policies and audit triggers. But `title` and `notes` are nullable in v2 whereas the legacy schema required non-null values/defaults; local row types expect strings. |
| `activities`: `id`, `itinerary_day_id`, `title`, `description`, `location`, `start_time`, `end_time`, `sort_order` | CRUD/reorder in `src/services/itineraryService.ts`; itinerary route. | Legacy fields and SQL `time` clock values are retained. `prepare_activity_insert` derives the required `trip_id` from the day, so the existing insert payload is supported. `description` is nullable although the legacy column defaulted to a non-null empty string. UPDATE is granted and its policy does not protect `created_by`. |
| `places`: `id`, `user_id`, `trip_id`, `name`, `category`, `location`, coordinates, `description`, `is_saved`, `is_visited`, `is_favorite`, `created_at` | Personal/trip place CRUD and state toggles in `src/services/placeService.ts`; places, saved, search, destination routes. | Legacy columns are retained. New shared-place access also uses `trip_places`. RLS exposes linked rows to active trip members, but ownership/delete policies have bypasses described below. Category/location/description are nullable in v2, unlike legacy NOT NULL/default behavior; service row types expect strings. |
| `trip_places`: new relation | No current service or route. | Supports many-trip sharing and has RLS/audit trigger. The existing app only filters `places.trip_id` and `user_id`; it never reads or writes `trip_places`, so it cannot see other members' linked places. |
| `expenses`: `id`, `trip_id`, `category`, `description`, `amount`, `expense_date`, `notes` | Direct list/create/update/delete in `src/services/expenseService.ts`; totals and UI in `src/app/budget.tsx`, context, trip details/home. | Legacy columns remain alongside `title`, payer/creator, currency, split and void fields. Direct financial writes are correctly revoked. Existing create lacks required payer/splits and will fail; update/delete are blocked. The RPCs require service changes. `category` and description/notes are nullable and category has no allowed-value check. Expense dates changed from SQL `DATE` to `TIMESTAMPTZ`. |
| `expense_splits` | No current operation. | New table, SELECT only. Writes must use the expense RPC. |
| `expense_settlements` | No current operation. | New table, SELECT only. Create/settle/cancel RPCs exist. Balance reconciliation is not implemented. |
| `notifications`: `id`, `user_id`, `trip_id`, `title`, `message`, `notification_type`, `is_read`, `created_at` | Select and update read state in `src/services/notificationService.ts`, context and notifications route. | Legacy fields are retained and RLS permits a user to read/update/delete their own notifications. The app can continue read/mark-read operations. There is still no notification producer. `read_at` is not synchronized with `is_read`; clarify which is canonical if both are to be used. |
| `trip_members`, `trip_permissions`, `trip_role_permissions`, `trip_member_permissions`, `trip_invitations`, `invitation_attempts`, `trip_activity_logs` | No current frontend calls or `.rpc(...)` calls exist. | These are new collaborative structures/RPC contracts. Collaboration screens/services are not implemented. |

### Legacy migrations

The legacy baseline defined owner-scoped trips by `trips.user_id`, along with itinerary, activities, personal/trip places, expenses, and notifications. It enforced legacy itinerary date/day rules and created ownership-based RLS. The second migration added `country`, `travelers`, `estimated_budget`, and `description`.

The v2 clean baseline intentionally replaces that history. It preserves those fields in its new trip table but changes authorization to active trip membership. The intended clean rebuild avoids duplicate-table conflicts **only if** the target project is actually reset and receives exactly the four v2 migration versions. No hosted history was inspected.

## B. Feature preservation

| Required feature | Static result |
|---|---|
| Auth, profile, missing-profile repair | Signup trigger exists; authenticated `ensure_my_profile` is appropriate and checks `auth.uid()`. Current `authService.synchronizeProfile` still uses upsert and must be changed to call the RPC when the row is absent. Existing profile updates remain self-only. |
| Trip create/list/read/edit | Legacy create payload is supported by `prepare_trip_insert` and `bootstrap_trip_owner`. Collaboration list/read/edit is not supported by the current `user_id` filters. `user_id` is immutable attribution, not an authorization key; services must query by membership. |
| Trip archive only | `archive_trip` is owner-only and stores `status='archived'`/`archived_at`. No table DELETE grant/policy exists. Current trip details still says “Delete” and calls `.delete()`; change it to archive and make active-trip lists exclude archived rows. |
| Itinerary days/activities | Day numbers and local wall-clock activity `time` are retained. Existing activity INSERT can work because the trigger derives `trip_id`. Direct authorized changes are audit-triggered. Protect activity attribution and ensure archived trip resources cannot be mutated through all related paths. |
| Personal/shared places | Personal saved/visited/favorite fields remain. `trip_places` supports shared links, but no client integration exists. Current per-user filtering excludes other members' places. Existing route deletes a place record rather than necessarily unlinking it from a trip. |
| Expenses, payer/creator, splits, settlements | Schema carries the core fields, and finance is RPC-only. Current app has no payer/split/settlement interface and still calls direct CRUD. `create_expense_with_splits` and `edit_expense` conflate `description` and `notes`; split-method-specific data is not fully validated; settlement amount is not reconciled against an outstanding balance. |
| Void and totals | `void_expense` preserves the row and its splits. Current service has no status in `ExpenseRow`; `fetchExpensesForTrip` and UI totals include every row. It must filter active rows for totals and retain voided records only in history views. |
| Notifications | Existing fields/read-state are retained; service can continue to read and update `is_read`. There is no producer or push/delivery implementation, as in the previous audit. |

## C. Migration correctness

### Ordering and discovery

The four filenames are timestamped and top-level:

1. `supabase/migrations/20261119000100_core_and_collaboration.sql`
2. `supabase/migrations/20261119000200_planning_places_notifications.sql`
3. `supabase/migrations/20261119000300_finance.sql`
4. `supabase/migrations/20261119000400_security_and_rpc.sql`

Dependencies are ordered sensibly: identity/trips/membership/permissions/invites/logs; then itinerary/places/notifications; then finance; finally RLS, grants and dependent RPCs. The v2 files are an intentional non-idempotent clean baseline; reapplying them to populated tables will fail. The README correctly forbids applying them alongside legacy migrations.

**Deployment caveat:** RLS and final table grants are installed only by migration 4. The first three migrations create public tables before RLS is enabled. Whether those tables are accessible between migration runs depends on the target Supabase default privileges and API exposure; verify ACLs on the disposable project and apply without exposing the partially migrated schema. No database was available to validate those defaults.

### Constraints, defaults, triggers, and indexes

- `trips` keeps legacy fields, a generated `name`, immutable `created_by`/`user_id` checks, date ordering, and archive/status consistency. The BEFORE trigger sets `created_by` from the authenticated user; the AFTER trigger creates the owner, per-trip role defaults, and creation log atomically.
- `trip_members` has a unique `(trip_id,user_id)` and a partial unique active-owner index. This guarantees **at most one** active owner at the index level. The create, transfer, remove and leave RPC paths maintain one in expected operation, but the database constraint does not enforce at least one active owner if a future privileged path or manual change violates the invariant.
- Invitation token/code hashes are unique; pending-email uniqueness is trip-scoped. Expiration is checked on acceptance. No automatic transition to `expired` exists, so status-based management must also compare `expires_at`.
- Itinerary day uniqueness by trip/day and trip/date is consistent. Activity has a composite FK to its day/trip, coordinate/time checks, and an insert trigger to derive `trip_id`.
- Personal places and the trip-place relation have restrictive trip/data FKs; a `places.trip_id` direct link and `trip_places` can coexist. This dual representation needs an explicit rule so the same place is not represented inconsistently.
- Notification fields are retained, with generated `body`/`type` aliases. The legacy boolean `is_read` and new `read_at` have no synchronization constraint/trigger.
- Finance checks enforce positive amounts, currency-code format, nonnegative split amounts, unique split participant per expense, distinct settlement parties, and state/timestamp consistency. `expense_splits.percentage` is constrained nonnegative but has no standalone upper bound; RPC aggregate checks cover the percentage mode, not all modes.
- `updated_at` triggers are present for profiles, trips, itinerary days, activities, places, and expenses. Notifications do not have an `updated_at` column in v2; current app does not select it.
- Relevant indexes exist for trip membership lookup, invitations, activities by day/order, places by owner/trip, expenses by trip/date, splits by user, settlements by trip/status, notifications by user/time, and trip logs. `trip_places` has a unique `(trip_id,place_id)` index but no `place_id`-leading index for the places RLS lookup; consider one if that query is common.

### Confirmed migration defects and uncertainties

- **Confirmed:** the v2 `README.md` is currently at repository root and replaces the previous tracked Expo README. Confirm intended packaging; retain application setup documentation in an appropriate location.
- **Confirmed:** the v2 migrations are non-idempotent by design, appropriate only for the documented clean baseline.
- **Conditional:** `CREATE EXTENSION IF NOT EXISTS pgcrypto WITH SCHEMA extensions` does not relocate an already-installed extension. If `pgcrypto` exists in a different schema on the target, `extensions.digest`/`extensions.gen_random_bytes` will not resolve. A clean Supabase database's extension state must be verified; the file-level qualification is otherwise correct.
- **Not verified:** SQL syntax/runtime, Supabase default privileges, RLS behavior, trigger ownership/bypass behavior, and migration history. No SQL or tests were run.

## D. Security review

### RLS policy and table-grant inventory

All application tables have RLS enabled in migration 4. Final explicit grants are limited to authenticated users; financial INSERT/UPDATE/DELETE is revoked. Policy coverage and caveats:

| Tables | Policy/grant shape | Review |
|---|---|---|
| `profiles` | Self/tripmate SELECT; self UPDATE; no direct INSERT; SELECT/UPDATE grant. | Repair is correctly routed through `ensure_my_profile`, but the app is not wired to it. Tripmate visibility uses active membership rather than `view_trip`. |
| `trips` | Member SELECT; authenticated INSERT with `user_id=created_by=auth.uid()`; UPDATE with `edit_trip`; SELECT/INSERT/UPDATE grants. | Trigger and immutable-field guard protect creator attribution. SELECT uses membership rather than `view_trip`; archived status is intentionally readable. |
| `trip_members` | Active member SELECT; SELECT grant only; all direct writes revoked. | Role/status mutation is RPC-only. SELECT still works if a member's `view_trip` override is false. |
| `trip_permissions`, `trip_role_permissions`, `trip_member_permissions` | Authenticated read, scoped by membership for per-trip rows; no direct mutation grants. | Writes use owner RPCs. Reads remain available to an active member even where `view_trip` is false. |
| `trip_invitations`, `invitation_attempts` | Invitation SELECT requires invite permission; attempt table denies clients and has all client privileges revoked. | Invitation mutations are RPC-only. Acceptance does not reject an invitation after its trip is archived. |
| `trip_activity_logs` | Active member SELECT; no client mutation grant; append-only trigger rejects UPDATE/DELETE. | Direct user mutation is blocked. SELECT uses membership rather than `view_trip`. Trip detail UPDATEs are not covered by the row-change audit trigger; finance edit logs do not preserve old/new values. |
| `itinerary_days`, `activities` | Reads use `view_trip`; writes use edit/delete itinerary permissions; full authenticated CRUD grants. | Direct CRUD is permission-gated and audited. Activity UPDATE does not bind `created_by`, so a permitted editor can alter attribution. Permission checks are not uniformly applied to all read paths (see findings). |
| `places`, `trip_places` | Personal/shared reads; insert/update according to ownership/manage-places; place DELETE by `user_id=auth.uid()`; trip-place insert/delete by manage-places; full place and select/insert/delete trip-place grants. | Shared reads are available to active members. Place UPDATE/DELETE ownership branches bypass the trip permission/archive requirements; ownership fields are mutable under the manage branch. |
| `expenses`, `expense_splits`, `expense_settlements` | SELECT only for authorized expense viewers; all authenticated finance writes revoked. | Correctly closes direct finance-table write bypass. Validated SECURITY DEFINER RPCs are the only authenticated write path. RPC validation still has business-rule gaps below. |
| `notifications` | Self SELECT/UPDATE/DELETE; no client INSERT; matching grants. | Appropriate for current read/mark-read UI. No producer. |

### SECURITY DEFINER function review

The following functions are SECURITY DEFINER in the v2 files:

- `001_core_and_collaboration`: `handle_new_auth_user`, `bootstrap_trip_owner`.
- `002_planning_places_notifications`: `prepare_activity_insert`.
- `004_security_and_rpc`: `is_trip_member`, `is_trip_owner`, `has_trip_permission`, `ensure_my_profile`, `archive_trip`, `update_member_permission`, `update_trip_role_default`, `transfer_trip_ownership`, `create_trip_invitation`, `accept_trip_invitation`, `revoke_trip_invitation`, `remove_trip_member`, `leave_trip`, `create_expense_with_splits`, `edit_expense`, `void_expense`, `create_expense_settlement`, `settle_expense_settlement`, `cancel_expense_settlement`, and `audit_trip_row_change`.

Static inspection confirms each is declared with an empty fixed `search_path`; table/function references are schema-qualified, and pgcrypto calls use `extensions.`. The final migration revokes client/PUBLIC execution from internal trigger functions and revokes PUBLIC/anon before granting authenticated execution to the public RPCs/helpers. Sensitive RPCs check `auth.uid()` directly or through permission/owner helpers. Trigger-only functions have their execute privilege revoked after triggers are created; runtime behavior still needs PostgreSQL validation.

**Important caveats:** a fixed search path does not compensate for incomplete authorization checks. In particular, membership-only RLS bypasses `view_trip`; archive-sensitive RPCs omit archived checks; and place/activity update policies allow protected attribution changes. The invitation limiter is not effective for failed attempts due transaction rollback.

## E. RPC coverage for frontend operations

| Frontend operation | Required v2 path | Current client status |
|---|---|---|
| Create trip | Legacy INSERT is intentionally supported by BEFORE/AFTER triggers and is transactionally bootstrapped. | Compatible for initial creator, but `created_by` is not returned in current projection. |
| Read/list/edit trip | Membership-scoped SELECT/UPDATE with permitted fields; exclude archived trips from active lists. | `tripService` filters `user_id`; collaborator/transfer behavior is incompatible. It does not filter archived trips. |
| Delete trip | `archive_trip(uuid)` only. | `deleteTrip` issues `.delete()` and the UI promises permanent deletion; must be changed. |
| Profile repair | `ensure_my_profile(text,text)`. | `authService` still uses upsert-if-missing, which has no INSERT grant/policy. |
| Invitation create/accept/revoke | `create_trip_invitation`, `accept_trip_invitation`, `revoke_trip_invitation`. | No service, deep-link flow, or UI calls these RPCs. |
| Membership remove/leave/ownership transfer | `remove_trip_member`, `leave_trip`, `transfer_trip_ownership`. | No frontend calls or member-management screens. |
| Role defaults/member overrides | `update_trip_role_default`, `update_member_permission`. | No frontend calls/UI. RPCs are owner-only; the broader permission-management actor policy is not specified in the request and should be confirmed. |
| Itinerary/activity CRUD | Direct RLS-protected CRUD is available and audit triggers capture day/activity rows. | Existing service is broadly compatible; `prepare_activity_insert` fills `trip_id`. Protect `created_by` on UPDATE. |
| Places | Direct place CRUD plus `trip_places` link operations under their RLS. | Existing service does not use `trip_places`, filters by own `user_id`, and can delete the place record rather than unlinking a trip association. |
| Expense create/edit/void | `create_expense_with_splits`, `edit_expense`, `void_expense`. | Existing service uses direct INSERT/UPDATE/DELETE; all are blocked by final grants. No payer/split UI or RPC payload mapping exists. |
| Settlement create/settle/cancel | `create_expense_settlement`, `settle_expense_settlement`, `cancel_expense_settlement`. | No frontend service/UI. |
| Notification read/mark-read | Direct self-scoped SELECT/UPDATE of `is_read` is allowed. | Existing methods map to retained columns. No producer. |

## F. Frontend impact

No application source was changed. The required coordinated changes are:

| File(s) | Impact |
|---|---|
| `src/services/tripService.ts` | Replace creator-only `user_id` filters with membership-aware access; exclude archived trips from active lists; replace hard DELETE with `archive_trip`; keep direct trip INSERT only if the trigger contract remains intentional. |
| `src/services/authService.ts` | Call `ensure_my_profile` for missing rows and then read the result; current upsert fallback cannot insert under v2 grants. |
| `src/services/expenseService.ts` | Use create/edit/void RPCs; include payer, splits, description and notes independently; include status; filter active totals; retain voided rows for history. |
| `src/context/travel-context.tsx` | Coordinate archive/void results and membership-based trip refresh; do not assume trip ownership from the signed-in user being `user_id`. |
| `src/data/travelData.ts` | Decide representation of persisted trip status/archived state, expense status, and collaboration member/role data; replace status assumptions where needed. |
| `src/services/placeService.ts` | Add `trip_places` read/link/unlink operations; model shared versus personally owned places; ensure delete removes the intended resource/link. |
| `src/services/itineraryService.ts` | Day-number and time fields are compatible. Preserve current behavior while ensuring update payloads cannot alter `created_by`; normal route updates currently omit it, but database policy must protect it independently. |
| `src/services/notificationService.ts` | Retained fields support existing list/read methods; define whether `is_read` or `read_at` is canonical before using both. |
| `src/app/trip-details.tsx` | Replace Delete language/modal and `deleteTrip` call with owner-only archive; show archived state appropriately. |
| `src/app/trips.tsx`, `src/app/home.tsx`, and trip-loading paths in context | Exclude archived rows from normal active trip lists; list trips for all authorized members, not only the creator. |
| `src/app/budget.tsx`, `src/app/places.tsx`, `src/app/itinerary.tsx`, `src/app/notifications.tsx` | Existing routes call old services. Finance requires RPC migration; places need shared-link support; archived trips should be read-only; notification producer remains out of scope. |
| Collaboration routes/services (new) | Invitation links/acceptance, member listing/removal/leave, role defaults, member overrides, ownership transfer, split/settlement UI and audit-history reading are not present. |
| Supabase TypeScript database types (not present) | Generate after schema decisions and use them in services to catch missing columns and RPC signature drift. |

`src/lib/supabase.ts` is a generic client and needs no schema-specific redesign. `src/context/auth-context.tsx` has no direct table operations; profile repair is in `authService`.

## G. Blocking findings and final verdict

### CRITICAL — block disposable test until corrected

- **V2-C1: `view_trip=false` does not revoke trip reads.** `trips_select_member`, `trip_members_select_member`, member/role permission reads, `activity_logs_read`, `places_select`, and `trip_places_select` use `is_trip_member` or raw active membership rather than `has_trip_permission(...,'view_trip')`. `update_member_permission` permits the owner to set `view_trip=false`, but those policies still expose trip metadata, roster/permission rows, places and audit history. Relevant: `20261119000400_security_and_rpc.sql`, functions `has_trip_permission`, `update_member_permission`, and the listed policies. Either make `view_trip` non-revocable by invariant or gate all trip-data reads consistently.
- **V2-C2: Archived trips are still mutable through ordinary paths.** `places_delete` allows a place owner to delete a trip-linked place without checking trip permission or archive status; `places_update` permits the owner branch even on archived trips and lets the trip-manager branch alter `user_id`; `activities_update` permits changing `created_by`. RPCs `update_member_permission`, `update_trip_role_default`, `transfer_trip_ownership`, and `leave_trip` do not reject archived trips. `accept_trip_invitation` can reactivate/add a member using a pending invitation after archive. These conflict with archive-only preservation/read-only requirements. Relevant: `20261119000400_security_and_rpc.sql`, policies `places_update`, `places_delete`, `activities_update`; functions named above. Add archive checks/immutable ownership guards and close/revoke pending invites on archive.
- **V2-C3: Invitation attempt rate limiting does not retain failed attempts.** `accept_trip_invitation` inserts into `invitation_attempts`, then raises an exception for invalid/expired/wrong-email credentials. An uncaught exception rolls back the function statement, including the attempt insert, so repeated failed attempts do not increase the count. The stated 10-attempt throttle is therefore ineffective. Relevant: `20261119000400_security_and_rpc.sql`, `accept_trip_invitation`. Record failures through a mechanism that commits independently or return controlled failure results without rolling back the attempt record; also consider concurrent-attempt locking.

### HIGH — block before application integration; resolve before treating the baseline as secure

- **V2-H1: Protected attribution is mutable.** `activities_update` does not constrain `created_by`; `places_update` allows a `manage_places` user to set `user_id` to an arbitrary profile because the second `WITH CHECK` branch does not bind it to the caller. `places_delete` lets the row owner delete a trip-linked place without `manage_places`, and can remove archived trip content. Relevant: `20261119000400_security_and_rpc.sql`, policies `activities_update`, `places_update`, `places_delete`. Add column immutability/actor checks and ensure trip-linked place deletion is an authorized unlink or RPC.
- **V2-H2: `edit_expense` and `create_expense_with_splits` do not preserve the app's separate description and notes.** Both RPCs assign `p_notes` to both `expenses.description` and `expenses.notes`; neither accepts a separate description parameter. The app model/service has distinct `description` and `notes`, and budget UI displays description. A missing notes value can blank/null the description. Relevant: `20261119000400_security_and_rpc.sql`, RPCs `create_expense_with_splits` and `edit_expense`; `src/services/expenseService.ts`.
- **V2-H3: Split method fields are not reconciled to share amounts.** Amount totals are checked to the cent, and percentage totals are checked in percentage mode, but `equal` does not enforce equal shares, `percentage` does not ensure amounts correspond to percentages, and `shares` mode only checks that total share units are positive (and is not validated at all in `edit_expense`). This permits inconsistent split metadata and balances. Relevant: both expense RPCs in `20261119000400_security_and_rpc.sql`. Define rounding/allocation rules and enforce them in both create/edit.
- **V2-H4: Settlement creation does not reconcile with a trip's outstanding balance.** `create_expense_settlement` verifies permission, distinct active members, positive amount, and currency format, but no outstanding debt, direction, currency consistency, or over-settlement/duplicate condition. If settlements are intended to represent balances rather than independent cash-transfer records, this can create financially inconsistent totals. The exact balance rule is not specified; resolve it before enabling settlement UI. Relevant: `create_expense_settlement`, `expense_settlements`, and `expense_splits`.
- **V2-H5: Current app service paths are not migrated to financial RPCs or archive/profile-repair RPCs.** Direct expense insert/update/delete are revoked; trip deletion is not permitted; profile upsert fallback has no INSERT policy/grant. These routes will fail under the new grants until services change. Relevant: `src/services/expenseService.ts`, `tripService.ts`, `authService.ts`, and `src/app/budget.tsx`, `trip-details.tsx`.
- **V2-H6: Creator-only trip filters break collaboration and owner transfer.** `fetchTrips`, `fetchTripById`, and `updateTrip` use `.eq('user_id', userId)`, but `user_id` is immutable creator attribution and membership is the access source. A valid collaborator/new owner cannot find or update the trip through these methods. Relevant: `src/services/tripService.ts`; `bootstrap_trip_owner`, `transfer_trip_ownership`.
- **V2-H7: Archived records are not removed from active app lists.** `tripService` does not select/filter `status`; `fetchTrips` currently returns every visible trip and maps status from dates only. Archived trips remain visible in normal trip/home routes. Relevant: `src/services/tripService.ts`, `src/context/travel-context.tsx`, `src/app/trips.tsx`, `src/app/home.tsx`.

### MEDIUM — resolve or document before production

- **V2-M1: Expense totals include voided expenses unless services are changed.** The current expense service has no status field/filter and the budget UI sums all cached expenses. Relevant: `src/services/expenseService.ts`, `src/app/budget.tsx`, `expenses.status`.
- **V2-M2: Expense categories are no longer constrained to the app's category set.** `expenses.category` is nullable and has no check constraint; the RPC accepts any value. Current app categories are `TRAVEL`, `FOOD`, `SIGHTSEEING`, `STAY`, `SHOPPING`, `TRANSPORT`, `OTHER`. Relevant: `20261119000300_finance.sql`, `create_expense_with_splits`, `edit_expense`, `src/services/expenseService.ts`.
- **V2-M3: Expense date semantics changed from DATE to TIMESTAMPTZ.** The UI submits `YYYY-MM-DD`; interpreting that as a timestamp can introduce timezone/display shifts. No date/time-zone conversion was tested. Relevant: `20261119000300_finance.sql`, `src/services/expenseService.ts`, `src/app/budget.tsx`.
- **V2-M4: Legacy nullability/default contracts are weakened.** v2 allows nullable trip description/destination, itinerary title/notes, activity description, place category/location/description; local service types expect non-null strings. Places' `is_saved` default changes from true to false, though current route explicitly sets it. Relevant: `20261119000100_core_and_collaboration.sql`, `20261119000200_planning_places_notifications.sql`, existing service row types. Restore non-null/default behavior where required or make the client null-safe.
- **V2-M5: Audit events do not preserve old/new financial values.** Expense edit deletes/replaces splits and logs only an `expense.updated` action/entity ID; trip detail updates are not row-audited. `trip_activity_logs` has metadata but the current edit RPC does not snapshot old/new expense/split values. This may not satisfy the requirement for retained financial audit history. Relevant: `edit_expense`, `audit_trip_row_change`, `trip_activity_logs`.
- **V2-M6: Currency/balance aggregation rules are unspecified.** Trip currency is retained, but each expense and settlement can have a different valid `currency_code`; no conversion or same-currency constraint is present. Existing UI sums raw amounts and formats them using trip currency. Relevant: `expenses`, `expense_settlements`, `src/services/expenseService.ts`, `src/app/budget.tsx`. Decide whether foreign-currency expenses are permitted and define conversion/reporting behavior.
- **V2-M7: Active-owner uniqueness is only enforced as “at most one” by the index.** RPC paths maintain one owner, and direct membership writes are revoked; there is no declarative at-least-one guarantee. Confirm this is acceptable given the limited write paths and add invariant tests. Relevant: `trip_members_one_active_owner`, `bootstrap_trip_owner`, `transfer_trip_ownership`, `leave_trip`.
- **V2-M8: Trip edits are not represented in audit history.** `audit_trip_row_change` is attached to itinerary, activities, places and trip-place rows, not `trips`; only archive has an explicit trip log. Relevant: `20261119000400_security_and_rpc.sql`, `trips` triggers and `audit_trip_row_change`.
- **V2-M9: Profile repair RPC returns no profile row.** `ensure_my_profile` is secure but `authService` must call it and then fetch the profile; do not substitute a direct insert or widen profile INSERT privileges. Relevant: `ensure_my_profile`, `src/services/authService.ts`.
- **V2-M10: Migration 1–3 exposure depends on project default grants.** RLS and final grants arrive in migration 4. Confirm the intermediate public table ACLs and avoid API exposure until the sequence finishes. Relevant: `20261119000100`–`20261119000400`.
- **V2-M11: Extension schema is environment-dependent.** Explicit `extensions.*` references are correct only if pgcrypto is installed in `extensions`; `IF NOT EXISTS ... WITH SCHEMA` does not move an existing extension. Relevant: migration 1 extension setup and invitation RPCs in migration 4.
- **V2-M12: `places.trip_id` and `trip_places` represent overlapping association models.** Define when to use direct trip ownership versus a shared relation, and ensure deletion/updates do not desynchronize them. Relevant: `20261119000200_planning_places_notifications.sql`, policies `places_*` and `trip_places_*`.

### LOW

- **V2-L1: No frontend collaboration integration or generated database types exists.** The baseline can exist without those screens, but the collaborative product is not end-to-end implemented. Relevant: `src/services/`, `src/context/travel-context.tsx`, `src/app/`.
- **V2-L2: No Supabase CLI config or archive ZIP was available in the checkout.** The files and manifest were reviewed directly; archive completeness and local CLI project configuration remain unverified.

## Final verdict

**NO-GO: blocking problems remain.** Do not treat the v2 draft as ready for disposable Supabase testing until V2-C1 through V2-C3 are addressed and the high-risk ownership/archive/finance findings have an agreed resolution. After that, apply the four files only to an explicitly disposable, clean Supabase project and test RLS and RPC behavior as owner, admin, member, view-revoked member, removed member, unrelated authenticated user, and anonymous user. No SQL execution, application test, or live-project validation was performed for this report.
