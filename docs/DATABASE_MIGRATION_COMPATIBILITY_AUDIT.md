# TravelMate Database Migration Compatibility Audit

**Audit date:** 2026-11-19  
**Scope:** Static review of the checked-out project audit, all SQL files in `supabase/migrations/`, the 11-file collaboration bundle, and frontend Supabase services, contexts, and routes.  
**Execution boundary:** No SQL was executed. No Supabase project was accessed or modified. No SQL migrations or application source files were changed.

## Executive decision

# NO-GO

Do not apply the 11-file bundle as currently laid out or connect the current app to its schema. The bundle is nested where the normal Supabase CLI migration scan will not discover it, and flattening/copying it beside the two existing timestamped migrations would run into duplicate table definitions and incompatible legacy columns. Even if the schema were installed separately, active frontend CRUD remains incompatible with it.

The collaboration design has a sound direction—membership is represented by `trip_members`, per-trip defaults and per-member overrides exist, invitations store hashes, and the expense model supports voiding—but critical migration packaging, frontend compatibility, and integrity/security gaps remain. Reconsider GO only after the blockers in **Prioritized findings** are corrected and the resulting migration and client have been tested against a disposable Supabase project with RLS tests.

## Context and limitations

The requested `Pasted markdown.md` was not present in the workspace. The available prior audit is [TRAVELMATE_PROJECT_AUDIT.md](../TRAVELMATE_PROJECT_AUDIT.md); it was used as the project context. The collaboration bundle is present under `supabase/migrations/migrations/` with files `001`–`011`, plus an untracked README. The two existing SQL migrations are directly under `supabase/migrations/`.

This review reports source-level behavior only. It cannot establish what is deployed, whether hosted migration history differs, whether Postgres extensions are installed in a particular schema, or what invitation rate limiting exists outside this repository.

## Existing app database usage inventory

No generated Supabase database types were found. Services define local row types and cast query results, so schema drift is not caught by TypeScript.

| Domain / tables | Frontend columns and operations | Call sites | Bundle compatibility |
|---|---|---|---|
| Auth/profile: `profiles` | `id`, `full_name`, `avatar_url`, `created_at`; select, update, and upsert-if-missing. Signup/sign-in/sign-out use Supabase Auth. | `services/authService.ts` (`synchronizeProfile`, `updateUserProfile`); `context/auth-context.tsx`; profile/edit-profile routes. | Mostly compatible for reads and self-updates. The bundle has an auth-user trigger to create profiles, but does not grant authenticated `INSERT` on profiles or define a client insert policy. Thus the upsert fallback cannot create a missing profile; existing users missing a profile have no client repair path. |
| Trips: `trips` | `id`, `user_id`, `title`, `destination`, `country`, `start_date`, `end_date`, `travelers`, `estimated_budget`, `currency`, `description`, `created_at`; list/read/create/update/delete. | `services/tripService.ts` (`fetchTrips`, `fetchTripById`, `createTrip`, `updateTrip`, `deleteTrip`); context add/update/delete; `app/create-trip.tsx`, `edit-trip.tsx`, `trips.tsx`, `trip-details.tsx`, `home.tsx`. | Incompatible. Bundle schema has `name`, `created_by`, no `user_id` or `title`, and its `create_trip` RPC takes different arguments and returns a UUID. The bundle omits legacy `country`, `travelers`, `estimated_budget`, and `currency`; `trips` has no DELETE policy/grant and there is no delete-trip RPC. |
| Itinerary: `itinerary_days` | `id`, `trip_id`, `day_number`, `date`, `title`, `notes`; select/insert/update/delete. | `services/itineraryService.ts` (`fetchItineraryDays`, `createItineraryDay`, `updateItineraryDay`, `deleteItineraryDay`); `context/travel-context.tsx`; `app/itinerary.tsx`, `trip-details.tsx`. | Partially incompatible. Bundle uses `sort_order` instead of `day_number`; day-number select/order/insert fails. Date/title/notes and direct CRUD permissions otherwise exist. |
| Activities: `activities` | `id`, `itinerary_day_id`, `title`, `description`, `location`, `start_time`, `end_time`, `sort_order`; select/insert/update/delete and sort-order updates. | `services/itineraryService.ts` (`fetchActivitiesForDay`, `createActivity`, `updateActivity`, `deleteActivity`, `reorderActivities`); `app/itinerary.tsx`. | Partially incompatible. Bundle adds required `trip_id` with a composite FK; current insert sends only `itinerary_day_id`, so it fails. Bundle start/end are `timestamptz` whereas the legacy schema used `time`; service types them as strings. Other current selected fields exist. |
| Places: `places` and bundle `trip_places` | `id`, `user_id`, `trip_id`, `name`, `category`, `location`, coordinates, `description`, `is_saved`, `is_visited`, `is_favorite`, `created_at`; personal and trip-associated CRUD, saved state toggles, delete. | `services/placeService.ts`; context add/update/delete/toggles; `app/places.tsx`, `saved.tsx`, `search.tsx`, `destination.tsx`. | Incompatible for current queries. Bundle `places` is a personal library with `address` and `metadata`, but has no `trip_id`, `location`, or saved/visited/favorite flags. Sharing is normalized into `trip_places`, which the app never queries or writes. |
| Expenses: `expenses` | `id`, `trip_id`, `category`, `description`, `amount`, `expense_date`, `notes`; select/insert/update/delete. | `services/expenseService.ts` (`fetchExpensesForTrip`, `addExpense`, `updateExpense`, `deleteExpense`); context; `app/budget.tsx`, `trip-details.tsx`, `home.tsx`. | Incompatible and unsafe to bridge with direct CRUD. Bundle has `title` rather than `description`, no `notes`, and requires `paid_by` and `created_by`. It adds currency, split, and status columns. Update is revoked and delete is not granted; `void_expense` exists, but no edit-expense RPC exists. Insert is still granted, allowing callers to bypass its split-creation RPC. |
| Splits: `expense_splits` | No current app query or mutation. | No collaboration finance UI/service found. | New table, no frontend integration. RLS allows member-visible splits only when they may view the parent expense; direct writes are revoked. |
| Settlements: `expense_settlements` | No current app query or mutation. | No collaboration finance UI/service found. | New table/RPCs, no frontend integration. Direct insert remains granted and its RLS policy is weaker than the RPC validation. |
| Invitations/membership/permissions: `trip_invitations`, `trip_members`, `trip_permissions`, `trip_role_permissions`, `trip_member_permissions` | No current app service or route accesses these tables or collaboration RPCs. | None found in `src/`. | Entire collaboration lifecycle is not implemented in the app. |
| Notifications: `notifications` | `id`, `user_id`, `trip_id`, `title`, `message`, `notification_type`, `is_read`, `created_at`; select and update read state. No insert. | `services/notificationService.ts`; context; `app/notifications.tsx`. | Incompatible. Bundle uses `body`, `type`, `data`, `read_at` and omits `trip_id`, `message`, `notification_type`, and `is_read`. It grants no insert and has no notification producer/RPC. |
| Activity/audit: `trip_activity_logs` | No current app query or mutation. | No collaboration UI/service found. | New append-only log. Only some RPC mutations write entries; direct itinerary/activity/place/settlement inserts or updates are not comprehensively logged. |

### CRUD support summary

- **Trip create:** legacy client inserts `trips` using `user_id` and legacy field names. Bundle instead requires `create_trip(p_name, p_destination, p_start_date, p_end_date, p_description)` to atomically create the trip, owner membership, default permissions, and creation log.
- **Trip read/list:** current list filters by `user_id`; bundle access is by `trip_members` RLS. Querying the new `trips` table with `user_id` fails. Client must fetch member trips or query via a compatible view/RPC.
- **Trip edit:** legacy direct update filters by `user_id`; bundle grants table update and checks `edit_trip`. This can be made compatible only after remapping fields and ensuring the client updates rows through membership-based access. `created_by` should be protected from client edits.
- **Trip delete:** current app sends DELETE; bundle has neither a delete policy/grant nor an RPC. Financial and audit FKs also restrict deletion. Intended product behavior/retention policy needs a decision; do not make a client-side fallback.
- **Membership:** bundle supports invite, accept, revoke, remove, and owner transfer RPCs, but no app endpoints/routes exist. There is no leave-trip RPC despite `remove_trip_member` rejecting self-removal.
- **Itinerary/activity:** most selects/updates/deletes have RLS paths, but day number and activity insertion payload mismatch. Client direct mutations are not logged; reorder is multiple concurrent row updates and not transactional.
- **Places:** existing personal and trip-place CRUD cannot target the new shape. No app implementation for shared `trip_places`; shared place data is also not visible through `places` RLS to other trip members.
- **Expense create/edit/delete:** current create is an incomplete direct insert; update is specifically revoked; delete must become void. There is no edit-expense RPC and no app splits/settlements implementation. `fetchExpensesForTrip` has no status filter and `calculateExpenseTotals` sums every returned row, so a client wired to the new schema would count voided expenses unless it filters/maps status.
- **Notifications:** reads/mark-read are implementable after column remapping; no create/delivery path exists.

## Old schema versus new schema compatibility matrix

The “old” shape below is the directly checked-in legacy schema plus `20261112163000_add_trip_planning_fields.sql`. The “new” shape is the collaboration bundle.

| Table / concept | Legacy schema | Collaboration bundle | Compatibility / required action |
|---|---|---|---|
| `profiles` | `id`, `full_name`, `avatar_url`, `created_at`; auth FK cascades. | Adds phone/`updated_at`; auth FK is restrict; auth-user trigger inserts profiles. | Read/update mostly compatible. Different deletion semantics; no profile backfill or client insert permission. Existing auth users/profile rows need an explicit migration plan. |
| `trips` owner | `user_id` is the authorization source; client filters on it. | `created_by` is attribution; `trip_members` is the access source. | Breaking ownership model. Backfill exactly one active owner membership for each existing trip before switching RLS/client queries. Do not equate `created_by` with access. |
| `trips` fields | `title`, `destination`, `currency`, `country`, `travelers`, `estimated_budget`, `description`; status is derived client-side. | `name`, `destination`, date fields, `description`, `created_by`, status; no `title`, `currency`, `country`, travelers, or budget. | Requires explicit mapping/product/schema decision. `name` may map to title, but currency/planning fields have no new destination. |
| `trip_members` | Absent. | Unique trip/user; roles and active/removed status; partial unique index allows at most one active owner. | New access model. Index does not guarantee at least one active owner; ownership-transfer/create procedures must maintain this invariant. |
| Role permissions | Absent. | Trip-scoped admin/member defaults; member overrides; owner bypasses permissions. | Supports confirmed defaults/overrides design, but no app UI/API integration and no migration seed for existing trips. |
| `itinerary_days` | Has `day_number`, unique trip/day and trip/date; validation triggers tie day/date to trip date range. | Has `sort_order`, unique trip/date; no `day_number` or date-validation trigger. | Frontend incompatible. Whether to retain day numbering/date constraints is a product/schema decision; current route supplies day number. |
| `activities` | Only `itinerary_day_id`; start/end are `time`. | Requires both `trip_id` and day ID with composite FK; start/end are `timestamptz`; includes nullable `created_by`, coordinates/cost. | Client insert must provide trip ID. Timestamp vs time semantics must be aligned with UI and historical data conversion. |
| `places` | `trip_id` nullable; `location`; saved/visited/favorite flags; RLS restricts to row owner (and trip owner relationship). | Personal `places` table; address/metadata; no trip ID or flags. `trip_places` is a separate relation. | Breaking reshape. Migrate personal place data and trip associations separately; add shared place fetch/join behavior and RLS that exposes only trip-linked rows. |
| `expenses` | `category`, `description`, `amount`, date, notes; no payer/splits/status. | `title`, `amount`, currency, `paid_by`, `created_by`, category/date, split method, active/voided state. | Breaking reshape; legacy expenses need payer/creator/split policy decisions and data conversion. Current CRUD fails. |
| `expense_splits` | Absent. | Share amount, percentage, shares; unique per expense/user. | New financial records; no app service. RPC does not strictly validate all split-method semantics and permits a one-cent total mismatch. |
| `expense_settlements` | Absent. | Pending/settled/cancelled; parties, amount/currency and creator. | New, no app support. No cancel RPC. Current table grants allow insert outside validated RPC. |
| `notifications` | `trip_id`, `message`, `notification_type`, `is_read`; app marks read. | `body`, `type`, `data`, `read_at`; no trip ID. | Breaking field mapping; app cannot read/update current selected columns. No producer. |
| `trip_activity_logs` | Absent. | Trip-linked append-only log, selected RPCs append records. | New audit functionality is only partial; normal authorized direct itinerary/activity/place operations lack log triggers/RPC coverage. |

## Security and integrity assessment

### Positive controls in the bundle

- RLS is enabled for all application tables in `006_security_helpers_and_rls.sql`.
- Trip visibility is intended to derive from active `trip_members`, not `created_by`.
- The `trip_members_one_active_owner` partial unique index prevents two active owner rows at once.
- Membership role/status changes are removed from direct client updates in `010_hardening_and_missing_rpcs.sql`.
- Role-default mutation RPC is owner-only; member override RPC prevents granting an admin a permission it does not possess.
- Invitation raw credentials are returned once and hashes are persisted.
- Expense physical DELETE is not granted; `void_expense` preserves splits/history.
- Split mutations and settlement updates are revoked from authenticated table access in `011_rpc_only_mutations.sql`.
- `SECURITY DEFINER` RPCs generally pin `search_path` to empty and most client-facing RPCs revoke default `PUBLIC` execution before granting `authenticated`.

### Issues requiring correction or explicit acceptance

1. **Direct expense inserts bypass transaction validation.** `009_realtime_and_grants.sql` grants authenticated INSERT on `expenses`; RLS checks only `add_expenses`. `011_rpc_only_mutations.sql` revokes UPDATE but not INSERT. A caller can insert an expense without splits and bypass `create_expense_with_splits` checks for active payer/split participants, sum totals, and audit logging. `paid_by`/`created_by` only have profile FKs, not trip-membership constraints.
2. **Direct settlement inserts bypass RPC validation.** Authenticated INSERT remains granted and `settlements_insert` checks only `manage_settlements`. It does not enforce active trip membership for both parties or bind `created_by` to `auth.uid()`. It can also insert a settled row with a `settled_at` value directly. The validated `create_expense_settlement` RPC is not the exclusive write path.
3. **Invitation code has limited entropy and no database rate limiting.** `create_trip_invitation` makes an 8-character hex code (32 bits) and `accept_trip_invitation` permits repeated authenticated guesses. The token is 256-bit, but the code alternative is the weaker credential. Add abuse controls/rate limits or use a higher-entropy code before relying on it as a bearer credential. External rate limiting was not inspected.
4. **Reaccepting an invitation can revive stale member overrides.** `accept_trip_invitation` reactivates an existing `(trip_id,user_id)` row and changes role, but `initialize_member_permissions` uses `ON CONFLICT DO NOTHING`. A removed member's prior `is_overridden=true` rows remain, including grants inconsistent with the newly offered role/defaults. Reset/reconcile overrides during reactivation before access is restored.
5. **`initialize_member_permissions` is SECURITY DEFINER and is not revoked from PUBLIC.** Unlike other client RPCs, the function has no explicit `REVOKE EXECUTE`. PostgreSQL functions grant execute to PUBLIC by default. It accepts caller-supplied member ID, trip, role, and actor without authentication or consistency checks. Its current inserts set `is_overridden=false`, so this is not by itself a demonstrated permission escalation through `has_trip_permission`, but it is an unauthenticated privileged write surface and should be made private/internal or fully validated.
6. **Unqualified pgcrypto function calls may fail under the empty search path.** `accept_trip_invitation` calls `digest` and `create_trip_invitation` calls `gen_random_bytes` without schema qualification while both are `SECURITY DEFINER SET search_path = ''`. The earlier `CREATE EXTENSION IF NOT EXISTS pgcrypto` does not guarantee its functions are in `pg_catalog`; in a clean database they may be in `public`, and in an existing database the extension could be in another schema. Qualify against the verified extension schema.
7. **RLS is not the sole mutation boundary for finance.** The expense and settlement policies permit inserts that do not satisfy the RPC's stronger invariants. Also, the expenses policy update `WITH CHECK` uses membership only, though authenticated UPDATE is revoked in the final bundle. Keep privilege and policy restrictions aligned if grants change later.
8. **Current trip edit grant allows attribution edits.** `trips` has broad UPDATE privilege for authenticated users and the policy checks `edit_trip`, but there is no column-level protection for `created_by`. A permission-granted member/admin can edit attribution. This does not appear to change access because membership is authoritative, but weakens audit attribution.
9. **Shared places do not currently share place contents.** `trip_places` rows are visible to trip members, but `places` RLS only permits the owner to read the underlying place. A joined query by another member cannot access that record. `trip_places` insert policy does not validate `added_by` against the actor or require the place be visible/owned. Define the intended sharing model and enforce it on both relation and data access.
10. **Audit coverage is incomplete.** RPCs log trip creation, permission changes, ownership transfer, invitation lifecycle, expense creation/void, member changes, and settlement create/settle. Direct authorized itinerary/day/activity/places/trip updates do not write audit events. Settlement inserts via direct table access also bypass event logging.
11. **Exactly one active owner is only partially enforced.** The unique partial index enforces no more than one, not at least one. Current `create_trip` and ownership-transfer RPCs create/maintain one in normal operation; no leave RPC exists, and future privileged mutations/migration errors could leave an ownerless trip. Add invariant checks/tests for every lifecycle transition and migration backfill.
12. **No settlement cancellation RPC exists.** The schema includes `cancelled`, but update is revoked and only `settle_expense_settlement` exists. The README itself says a dedicated cancel RPC is needed before exposing that flow. Whether cancellation is required is not specified; the app currently has no settlement UI.

## Migration and SQL defects

### Packaging and ordering — release blocker

- The existing CLI migration files are directly in `supabase/migrations/`. The collaboration files are in the nested `supabase/migrations/migrations/` directory, so the normal Supabase CLI migration discovery will not treat them as top-level migrations.
- The new names use `001_`–`011_` rather than the timestamp-prefixed naming convention used by the existing CLI migrations; validate/rename through the approved migration workflow rather than assuming these files will be accepted as-is.
- `supabase/migrations/README.md` says to apply the bundle in numeric order and, for CLI, place the files in the top-level directory. Doing that unchanged is unsafe: top-level `20261112000000_create_travelmate_schema.sql` already creates `profiles`, `trips`, `itinerary_days`, `activities`, `places`, `expenses`, and `notifications`; the new `001`–`005` files use non-idempotent `CREATE TABLE` for those same names.
- Applying the bundle alone as a fresh baseline does not provide the legacy app schema. It also omits app-required trip/place/notification fields listed above.
- The second legacy migration only adds planning columns; it does not convert legacy `user_id/title` into `created_by/name` or create membership rows.
- No migration/backfill is present for existing trips, trip owners, trip members, places, expenses, notification fields, or split/settlement opening balances. For a database “rebuild,” the backup/data-retention and reset decision remains outside this audit and must be explicit.

### Static migration review

- `001_identity_and_trip_core.sql` depends on `auth.users` and pgcrypto. The auth trigger creates profiles for future users, but no existing-profile backfill is included.
- `006_security_helpers_and_rls.sql` defines RLS after table creation, which is sensible for a clean baseline. Its broad grants are later tightened, but not all required write paths are RPC-only.
- `008_invitation_rpcs_and_permission_init.sql` has no execute revocation for `initialize_member_permissions`; see security finding above.
- `010_hardening_and_missing_rpcs.sql` does not revoke direct INSERT on expenses/settlements or bind RLS inserts to the RPC path.
- `011_rpc_only_mutations.sql` revokes several direct mutations, but does not revoke `INSERT` on expenses or settlements; it also leaves the expense `INSERT` policy in place.
- The percentage and amount split checks in `create_expense_with_splits` use `abs(total - expected) > 0.01`, so an exactly one-cent mismatch passes. Percentage sum is checked, but percentage/share counts are not cross-validated against amounts; `shares` mode does not validate total shares or derive amounts. Define rounding semantics and test them before financial use.
- `create_expense_settlement` performs active-member checks, but the table-level insert path does not; the RPC also relies on table checks for currency format. Table constraints cover positive amount, currency format, and distinct participants.
- `create_trip`/`transfer_trip_ownership` are transactional functions and their expected owner changes are compatible with the partial unique owner index when run as written. The index does not prevent zero active owners outside these paths.
- `003_planning_and_places.sql` has a composite FK from activity `(itinerary_day_id,trip_id)` to a unique `(id,trip_id)` in itinerary days, which is internally consistent. Its required `trip_id` is absent from current activity insert payloads.
- No migration was executed and no SQL parser/runtime validation was performed; syntax and extension-resolution findings are based on static inspection only.

## Missing frontend operations and coordinated changes required

There are no collaboration services or UI flows in `src/` for invitations, accepting/revoking invites, member listing/removal/leave, role defaults, member overrides, ownership transfer, split editing, settlements, void reasons, or activity/audit history. No client calls `.rpc(...)` in the current source.

At minimum, these existing files must change:

| File | Required change |
|---|---|
| `src/services/tripService.ts` | Replace `user_id` filtering and legacy trip shape with membership-scoped reads and field mapping; create via `create_trip`; add compatible edit; remove direct delete unless a specified authorized delete/archival RPC is approved. |
| `src/data/travelData.ts` | Update the Trip model if currency/status/planning fields and shared members are represented differently; avoid silently hardcoding currency. |
| `src/services/itineraryService.ts` | Replace `day_number` assumptions or preserve that column in the target schema; supply activity `trip_id`; align activity time types; decide whether CRUD stays direct or becomes audited RPC. |
| `src/services/placeService.ts` | Map personal places to new columns; separate personal saved-place operations from `trip_places`; add member-visible trip-place read/write behavior and correct ownership/share semantics. |
| `src/services/expenseService.ts` | Change create to transactional `create_expense_with_splits`; introduce payer/split input and mapping; add audited edit RPC; replace delete with `void_expense`; make voided expenses excluded/included intentionally in totals. |
| `src/services/notificationService.ts` | Remap `body/type/data/read_at` or restore legacy compatibility columns; define producer and trip association behavior before claiming notification support. |
| `src/services/authService.ts` | Ensure profile provisioning works for existing accounts under new grants/RLS; the current upsert-if-missing cannot insert with the bundle's grants/policies. |
| `src/context/travel-context.tsx` | Add collaboration state/actions and coordinate member-scoped refresh; update deleted-trip/place/expense cache behavior and avoid assuming every trip is owned by current user. |
| `src/app/create-trip.tsx`, `edit-trip.tsx`, `trips.tsx`, `trip-details.tsx` | Support membership role/access, trip changes, deletion/archival policy, invitations/member controls, and ownership transfer as product requirements are approved. |
| `src/app/itinerary.tsx`, `places.tsx`, `saved.tsx`, `budget.tsx`, `notifications.tsx` | Update route calls/UI for the new schemas and expose required collaboration flows, or intentionally defer them. |
| `src/app/_layout.tsx` and auth/context boundaries | No direct schema incompatibility found; update only if invitation deep links or acceptance requires route handling. |
| Supabase types (not currently present) | Generate and use typed database definitions after schema settles, so absent columns/RPC signatures become compile-time failures. |

`src/lib/supabase.ts` does not contain table-specific behavior. It can remain as the shared client, but services must stop using locally cast legacy row definitions as the sole schema contract.

## Prioritized findings

### CRITICAL

- **C1 — Bundle cannot be reliably discovered or applied as provided.** New files are nested; flattening alongside existing migrations duplicates core table creation. Relevant: `supabase/migrations/README.md`, `supabase/migrations/20261112000000_create_travelmate_schema.sql`, `supabase/migrations/migrations/001_identity_and_trip_core.sql` through `005_audit_and_notifications.sql`.
- **C2 — Current app is not compatible with the bundle.** Trip ownership/columns, itinerary day number, activity insert payload, places, expenses, and notifications all differ. Core screens/services will fail or lose features. Relevant: `src/services/tripService.ts`, `itineraryService.ts`, `placeService.ts`, `expenseService.ts`, `notificationService.ts`.
- **C3 — Expense and settlement table INSERTs bypass RPC integrity checks.** Direct expense insert can omit splits and spoof payer/creator; direct settlement insert can skip active-member validation and create settled records. Relevant: `migrations/009_realtime_and_grants.sql`, `006_security_helpers_and_rls.sql`, `010_hardening_and_missing_rpcs.sql`, `011_rpc_only_mutations.sql`; RPCs in `create_expense_with_splits` and `create_expense_settlement`.

### HIGH

- **H1 — Invitation short-code guessing risk.** Eight hex digits and no in-database attempt throttling. Relevant: `create_trip_invitation` and `accept_trip_invitation` in `010_hardening_and_missing_rpcs.sql` / `008_invitation_rpcs_and_permission_init.sql`.
- **H2 — Rejoining a removed member can retain old elevated overrides.** Relevant: `accept_trip_invitation` and `initialize_member_permissions` in `008_invitation_rpcs_and_permission_init.sql`.
- **H3 — `initialize_member_permissions` is an exposed SECURITY DEFINER function.** Default PUBLIC execute is not revoked and caller-controlled IDs/role/actor are not validated. Relevant: `008_invitation_rpcs_and_permission_init.sql`.
- **H4 — Profile repair is blocked for missing existing profiles.** Auth service upserts but bundle grants no client profile insert and no insert RLS policy. Relevant: `src/services/authService.ts` (`synchronizeProfile`), `001_identity_and_trip_core.sql`, `006_security_helpers_and_rls.sql`, `009_realtime_and_grants.sql`.
- **H5 — No `edit_expense` or delete-trip/leave-trip implementation.** Current expense update and trip delete calls will fail; app has no RPC replacement. Relevant: `src/services/expenseService.ts`, `src/services/tripService.ts`, `007_transactional_rpcs.sql`, `010_hardening_and_missing_rpcs.sql`, `011_rpc_only_mutations.sql`.
- **H6 — pgcrypto calls may not resolve with `search_path=''`.** Qualify `digest` and `gen_random_bytes` against the actual extension schema. Relevant: invitation functions in `008_invitation_rpcs_and_permission_init.sql` and `010_hardening_and_missing_rpcs.sql`.

### MEDIUM

- **M1 — Split integrity permits a one-cent total mismatch and does not reconcile percentage/share modes to amounts.** Define and test exact rounding behavior. Relevant: `create_expense_with_splits` in `010_hardening_and_missing_rpcs.sql`.
- **M2 — Shared trip places are not readable through current RLS and have no app integration.** Relevant: `places_owner_all` and `trip_places_*` policies in `006_security_helpers_and_rls.sql`; `src/services/placeService.ts`.
- **M3 — Audit log coverage is partial while many mutations remain direct.** Relevant: `trip_activity_logs` in `005_audit_and_notifications.sql`; direct itinerary/place/trip writes in their services.
- **M4 — Owner invariant only enforces at-most-one, not at-least-one.** Relevant: `trip_members_one_active_owner` in `001_identity_and_trip_core.sql`, owner creation/transfer RPCs in `007_transactional_rpcs.sql`.
- **M5 — Notification fields and route are incompatible, with no producer.** Relevant: `src/services/notificationService.ts`, `005_audit_and_notifications.sql`, `006_security_helpers_and_rls.sql`.
- **M6 — Trip attribution can be edited by any member granted `edit_trip`.** Protect `created_by` or restrict writable columns. Relevant: `trips_update_permission` policy in `006_security_helpers_and_rls.sql` and UPDATE grant in `009_realtime_and_grants.sql`.
- **M7 — Invitation expiration is enforced on acceptance but expired records are not transitioned/cleaned up.** This may be acceptable if status is treated as informational; confirm before exposing status filters. Relevant: `trip_invitations` and invitation RPCs.
- **M8 — No settlement cancellation RPC despite a `cancelled` state.** Add only if the product exposes cancellation. Relevant: `expense_settlements` in `004_finance.sql`, `011_rpc_only_mutations.sql`, and `supabase/migrations/README.md`.

- **M9 — Voided expenses would remain in client totals unless explicitly filtered.** Current `fetchExpensesForTrip` and `calculateExpenseTotals` have no status handling. Relevant: `src/services/expenseService.ts`; `expenses.status` in `004_finance.sql`.

### LOW

- **L1 — Collaboration capabilities are absent from app routes/services.** This is a product delivery gap, not an authorization bypass. Relevant: `src/services/`, `src/context/travel-context.tsx`, `src/app/`.
- **L2 — No generated Supabase types or tests were found.** Schema drift and RLS/financial regressions will not be caught by current TypeScript checks. Relevant: `src/lib/supabase.ts` and `src/services/`.

## Recommended migration and implementation sequence

1. **Resolve migration strategy before applying anything.** Decide whether this is a destructive clean rebuild or a data-preserving upgrade. Keep a recoverable backup; do not treat the current nested bundle as a runnable migration path.
2. **Create one ordered, top-level migration history.** Reconcile rather than copy the legacy and collaboration `CREATE TABLE` files together. Include explicit upgrade/backfill steps or a clean-baseline procedure, and ensure the CI/CLI sees exactly the intended sequence.
3. **Settle schema compatibility decisions.** Specify mappings for `title/name`, owner membership backfill from legacy `user_id`, trip currency/planning fields, day numbers, activity time-zone semantics, place flags/shared links, expense payer/splits, and notification columns.
4. **Fix privilege boundaries before staging.** Revoke PUBLIC execution from internal SECURITY DEFINER functions; make validated RPCs the only allowed finance insert paths; enforce actor/member checks in both table policies and RPCs; fix invitation retry/rejoin behavior, code entropy/rate limiting, extension qualification, and split rounding.
5. **Add/verify every lifecycle RPC and retention behavior.** Include a policy-approved trip archive/delete path and member leave path if required; add audited expense edit and settlement cancellation only if those flows are in scope. Preserve the active-owner invariant and financial/audit history.
6. **Build the service/type layer against the finalized schema.** Update trip, itinerary, places, expenses, notifications, profile provisioning, and context. Generate Supabase types and remove legacy casts/queries.
7. **Implement routes incrementally behind tested service APIs.** Membership/invitation/permission UI, ownership transfer, shared places, and split/settlement flows are not present and need coordinated work. Do not ship a partially migrated client against a changed schema.
8. **Validate in a disposable Supabase project.** Apply only the final top-level sequence; test authenticated owner/admin/member, removed member, unrelated user, and anonymous access. Cover invite expiration/reuse/rejoin, owner transfer, permission escalation, direct table INSERT attempts, expense rounding/voiding, settlement transitions, and place visibility. Verify all app CRUD and migration rollback/recovery plan before production.

## Final recommendation

**NO-GO for applying the migrations now.** First make the bundle discoverable and non-conflicting, resolve legacy-schema/data mapping, close direct-write and invitation/SECURITY DEFINER issues, and implement or explicitly defer the incompatible frontend operations. No production or staging migration should be run from the current file layout based on this static audit alone.
