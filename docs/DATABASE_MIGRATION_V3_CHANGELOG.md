# TravelMate database baseline v3.3 — change log and security review

**Status: NO-GO for applying.** Profile v1.0 is implemented locally, but SQL and database tests have not been executed. No Supabase project was accessed or reset.

## Scope and artifacts

The five-migration baseline now includes the profile-photo and trip-statistics contract. Profile v1.0 application and SQL-test source changes were made locally; the profile SQL test was not run. The source project audit and application inventory are documented in [DATABASE_MIGRATION_COMPATIBILITY_AUDIT_V2.md](./DATABASE_MIGRATION_COMPATIBILITY_AUDIT_V2.md). The detailed v3 migration instructions and RPC contracts are in [supabase/README.md](../supabase/README.md).

The bundle is a clean baseline only. It must not be applied alongside the deleted legacy migration files or treated as an in-place upgrade. Existing workspace deletions of the two legacy migration files predate this change; no remote Supabase migration history was inspected.

## Profile Feature v1.0 implementation

- The fresh baseline profile contract is `avatar_path`, `bio`, and `home_city`; legacy `avatar_url` synchronization was removed from the local fresh-schema migration and Auth profile repair.
- Profile visibility is owner-only or shared through active requester/target memberships in planning, active, or completed trips, with requester `view_trip` permission. Archived trips, removed members, pending invitations, unrelated users, and anonymous users are excluded.
- Migration 005 configures the private `profile-photos` bucket, exact versioned object-path policies, and authenticated `get_my_trip_stats()`. Existing five-minute signed URLs are not revocable before expiry; new URL creation is subject to current Storage RLS.
- The app uses Expo image picker/manipulator/crypto dependencies, 512 × 512 square image processing, private Storage uploads, profile cache refresh on account identity changes, signed URL refresh, and profile/edit UI with the existing theme.
- `supabase/tests/profile_feature.test.sql` covers database authorization, profile constraints/normalization, stats, and Storage configuration/policy presence. It has not been executed. Actual Storage API and device/camera behavior still require disposable integration/device testing.
- The profile feature is locally integrated only. Other app-to-baseline gaps, including finance, membership/archive, shared places, and the missing `create_trip` RPC migration, remain out of scope.

## v2 findings mapped to v3 changes

| Prior finding | Status | v3 correction and evidence |
|---|---|---|
| V2-C1 — `view_trip=false` still exposed trip data | Addressed in draft | `has_trip_permission` makes `view_trip` a prerequisite for non-owner trip permissions. Trip, roster, role/override, log, itinerary, place/link, expense, split, settlement, and trip-notification policies use the relevant permission rather than membership alone. Profile visibility also requires view access and excludes archived trips. `20261119000400_security_and_rpc.sql`. |
| V2-C2 — archived trips remained mutable | Addressed in draft | `require_active_trip` serializes sensitive RPC and direct planning/place mutations on the trip row. Archive revokes pending invitations; permission and membership RPCs reject archived trips; place policies no longer allow an ownership shortcut to bypass archive checks. `guard_trip_content_mutation` covers direct itinerary/activity/place writes; finance write RPCs are archive-gated. |
| V2-C3 — failed invitation attempts rolled back | Addressed in draft | `accept_trip_invitation` returns structured failure rows instead of raising for invalid/expired/email-mismatch credentials. Attempts are inserted under a per-profile lock and remain committed for returned failures. Rate-limited calls also return a status. This is per-authenticated-user throttling, not IP/device throttling. |
| V2-H1 — attribution and linked-place ownership could be changed | Addressed in draft | Column-level grants omit immutable ownership/creator columns; row policies bind inserted ownership to `auth.uid()`. Trip-place changes use link/unlink RPCs; direct place deletion only covers unlinked personal places. Shared place updates require access to each linked trip. |
| V2-H2 — expense description and notes were conflated | Addressed in draft | Create/edit expense RPCs accept `p_description` and `p_notes` independently and store them separately. |
| V2-H3 — split method values did not reconcile | Addressed in draft | `calculate_expense_splits` validates active participants and duplicate IDs, then calculates custom/equal/percentage/shares amounts with deterministic cent allocation. Create and edit call the same helper. |
| V2-H4 — settlements were not balance-checked | Partially addressed; product confirmation required | RPCs now derive net balances from active expenses and pending/settled settlements, enforce debtor-to-creditor direction and amount caps, serialize by trip, and prevent expense edits/voids that invalidate pending settlements. The selected net-balance and settlement semantics are an unconfirmed product assumption; do not approve finance for production until confirmed. |
| V2-H5 — existing app called blocked finance/delete/profile paths | Partially addressed in application | Profile repair and the profile UI/photo flow now use the local profile contract. Finance and archive/delete callers still require migration before full app testing. |
| V2-H6 — creator-only trip filters blocked collaborators | Not addressed in application | `trips.user_id` remains creator attribution and RLS uses membership, but existing service filters need coordinated replacement. |
| V2-H7 / V2-M1 — archived trips and voided expenses remained in normal lists/totals | Not addressed in application | The schema has `status` and archive/void states. Existing list and total queries still need explicit status handling. |
| V2-M2 — categories were nullable and unconstrained | Addressed in draft | Finance table and create/edit RPCs restrict categories to `TRAVEL`, `FOOD`, `SIGHTSEEING`, `STAY`, `SHOPPING`, `TRANSPORT`, and `OTHER`. |
| V2-M3 — expense dates changed to timestamps | Addressed in draft | `expenses.expense_date` and finance RPC parameters use SQL `date`; the client must send date-only values. |
| V2-M4 — legacy defaults/nullability were weakened | Addressed in draft | Restored non-null/default contracts for trip fields, itinerary title/notes, activity description, place category/location/description, saved-place default, expense description/notes, and notification state defaults. |
| V2-M5 / V2-M8 — financial snapshots and trip edits were missing from audit | Addressed in draft | `trip_activity_logs` has `old_values`/`new_values`; trip-row and planning/place triggers record row snapshots. Finance RPCs snapshot expense-plus-splits and settlement changes. Logs remain append-only for ordinary clients. |
| V2-M6 — inconsistent currencies | Addressed with a deliberate constraint | Composite foreign keys bind every expense and settlement currency to `trips.currency`; mixed-currency finance is not supported. Existing trip currency changes are consequently blocked once finance rows reference it. |
| V2-M7 — exactly one owner was not enforced | Addressed in draft | The partial unique index enforces at most one active owner; deferred constraint triggers verify exactly one active owner for every extant trip at commit. Transfer is one transaction; owner removal/leave is rejected. |
| V2-M9 — profile repair returned no row | Still requires client follow-up | `ensure_my_profile` remains a secure `void` RPC; the client must fetch the profile afterward. No broad profile INSERT grant was added. |
| V2-M10 — tables were exposed between migrations | Addressed in draft | Each migration enables RLS and revokes `anon`/`authenticated` table privileges immediately after creating its tables. Migration 4 then adds policies and narrow grants. |
| V2-M11 — pgcrypto schema depended on environment | Addressed in draft, execution unverified | Migration 001 creates `extensions` and moves an already-installed relocatable pgcrypto extension there; crypto calls are schema-qualified. Validate this against the exact Supabase PostgreSQL version before any test. |
| V2-M12 — `places.trip_id` and `trip_places` overlapped | Addressed by documented distinction | `places.trip_id` remains the legacy single-trip association; `trip_places` represents additional shared links. `link_personal_place_to_trip`, `unlink_place_from_trip`, and `unlink_legacy_trip_place` preserve the personal place row. Direct shared edits require all linked trip permissions. |
| V2-L1 — collaboration UI/types did not exist | Not addressed in application | New collaboration services/routes, generated DB types, and finance UI remain future coordinated work. |
| V2-L2 — archive zip and local Supabase config were absent | Still unverified | The extracted migration files are reviewed, but the original v2 archive and remote migration history were not available. |

## New implementation details and assumptions

1. **Split rounding:** Equal split remainder cents are assigned in ascending participant UUID order. Percentage and shares allocations floor exact cent values, then distribute remaining cents by descending fractional remainder and UUID tie-break. `custom` requires supplied amounts that reconcile to the total.
2. **Settlement ledger:** Payer is credited by the active expense amount; every split row debits that participant. Pending and settled settlements are included as sender credits and recipient debits; cancelled settlements are excluded. This creates a net trip balance, not pair-specific expense debt. Product approval is required.
3. **Pending settlement protection:** Expense create/edit/void validates that pending settlement senders remain net debtors and recipients remain net creditors after the mutation.
4. **Currency:** Expense and settlement currencies must equal the trip currency. No FX rate, conversion, or foreign-currency reporting exists.
5. **Invitation limiter:** The limiter is per authenticated user, serialized on the profile row, and stores returned failures. A malicious party able to create many accounts may evade an account-only limit; edge/IP controls remain an operational requirement.
6. **View permission:** Owners retain essential access. For other roles, `view_trip` gates trip-scoped permissions; archived trips permit historical reads only to current active members. Existing members with `view_trip=false` cannot read trip resources.
7. **Notification production:** The table and read-state synchronization are present; no notification producer or delivery mechanism was added.

## Frontend files requiring coordinated changes

The profile feature changed the profile service/context and profile screens. The compatibility audit identifies these remaining baseline call sites:

- `src/services/tripService.ts`: membership-aware fetching/updating, archived filtering, status mapping, archive RPC instead of hard delete.
- `src/services/expenseService.ts`: finance RPCs, separate title/description/notes, payer/split payload, date-only type, active/voided status.
- `src/context/travel-context.tsx`: refresh trips/membership and reflect archive/void state.
- `src/services/placeService.ts`: distinguish personal/shared place rows and use `link_personal_place_to_trip`, `unlink_place_from_trip`, and `unlink_legacy_trip_place` rather than deleting shared place rows.
- `src/services/itineraryService.ts`: preserve direct CRUD shape while handling archived read-only behavior.
- `src/services/notificationService.ts`: retain read-state calls and handle trip-associated notifications that become inaccessible after membership removal.
- `src/app/trip-details.tsx`, `src/app/trips.tsx`, `src/app/home.tsx`, `src/app/budget.tsx`, `src/app/places.tsx`, `src/app/itinerary.tsx`, and `src/app/notifications.tsx`: update UX/state to the above contracts.
- New collaboration service/routes and generated database types are required for invitations, membership, permissions, ownership transfer, audit history, splits, and settlements.

## Security review summary

- **RLS:** Enabled on all application tables in their creating migration; final policies require current membership/permissions. Trip reads depend on `view_trip`; expense reads additionally depend on `view_expenses`; notifications tied to a trip also require current trip view access.
- **Sensitive writes:** No authenticated direct writes to membership, permissions, invitations, audit logs, expenses, splits, settlements, or shared-place links. Explicit grants use narrow column lists for trips, profiles, activities, places, and notifications.
- **Ownership/attribution:** Trip creator fields are immutable. Activity creator is set by trigger and omitted from update grants. Place user ownership and shared-trip association cannot be rewritten through table grants.
- **Archive:** No trip DELETE privilege/policy. Archive RPC is owner-only and serializes with related mutation paths. Archived history stays readable by active members.
- **Finance:** Financial mutations use SECURITY DEFINER RPCs with fixed empty search paths, identity/permission checks, trip-row locks, schema-qualified crypto where relevant, exact split reconciliation, same-currency constraints, and append-only old/new audit snapshots. Do not treat this as financially approved until the proposed net settlement semantics are confirmed and executable tests pass.
- **Function privileges:** Internal helper/trigger functions revoke default `PUBLIC`, `anon`, and `authenticated` execution. Client-callable RPCs are explicitly granted to `authenticated`; helper permission predicates are granted only to `authenticated`.
- **Profile repair:** Authenticated caller identity is obtained only from `auth.uid()`; repair cannot target another user's profile or create arbitrary profile IDs.

## Prioritized remaining issues

### CRITICAL

- **V3-C1 — SQL runtime and RLS behavior are unverified.** No PostgreSQL parser/server or Supabase instance was used, by instruction. Static inspection cannot establish migration application success, function resolution, trigger ordering, or RLS behavior. Validate against a disposable Supabase project before any database application.
- **V3-C2 — The application remains incompatible with the RPC-only finance/archive contracts.** Existing direct expense CRUD and trip deletion still need migration. Profile v1.0 is implemented locally, but this does not make the rest of the app compatible with the rebuilt schema.

### HIGH

- **V3-H1 — Settlement semantics need product approval.** The proposed net-trip-balance ledger and pending/settled treatment are concrete but not confirmed requirements. The database must not be considered finance-ready until approved.
- **V3-H2 — Collaboration flows are not implemented in the app.** Invitation creation/acceptance, member management, permission UI, owner transfer, shared place links, splits, and settlements have no frontend integration.
- **V3-H3 — Invitation rate limiting is account-scoped only.** Use an operational edge/IP control if abuse resistance against account creation is required.
- **V3-H4 — Original migration archive and remote history remain unavailable.** The extracted v2 bundle was reviewed, not the named zip; no linked project history was inspected. Verify artifact completeness and target clean migration history before a later test.

### MEDIUM

- **V3-M1 — `ensure_my_profile` returns no row.** The frontend must perform a follow-up profile fetch.
- **V3-M2 — Notifications have no producer.** Existing read/unread features are supported, but no event-generation or push mechanism is present.
- **V3-M3 — Existing services must filter `expenses.status='active'` for totals and `trips.status<>'archived'` for active lists.** Schema support alone does not change current client behavior.
- **V3-M4 — The single-trip `places.trip_id` and multi-trip `trip_places` representations remain intentionally distinct.** Frontend migration must avoid creating contradictory links and must unlink rather than delete shared place rows.

## Validation performed

- Static file inspection and targeted searches only.
- Confirmed migration order from filename timestamps.
- Confirmed RLS enablement/revocation occurs in each migration before final policy/grant installation.
- Confirmed finance and membership write grants are RPC-only in the final grants block.
- Checked function definitions, fixed search paths, and grants statically; reran a lexical quote/comment/dollar-quote/parenthesis balance scan after the final migration edits, and it passed for all four SQL files. This is not SQL parsing.
- `npx expo lint` and `npx tsc --noEmit` are the application checks for this local implementation; they do not validate SQL or database behavior.
- No SQL parser, PostgreSQL server, or Supabase CLI was available; no SQL or database tests were run.
- `MANIFEST.json` byte counts and SHA-256 values were regenerated after the final SQL edits and compared to the four migration files.

## Final recommendation

**NO-GO. Do not apply these migrations yet.** SQL execution is explicitly prohibited for this task, the balance model needs product approval, and the rest of the application has not been migrated to the baseline. After those gates are resolved, validate on a disposable project with the owner/admin/member/view-revoked/removed/unrelated/anonymous role matrix, direct-write denial tests, profile/Storage photo visibility and ownership tests, owner-invariant and archive race tests, invitation failure/rate-limit/rejoin tests, split rounding cases, balance reconciliation, and app integration tests.
