# TravelMate Supabase baseline v3.3

**Status: NO-GO. The profile-feature changes are a local static implementation only; SQL, migrations, and database tests have not been executed, and no Supabase project has been accessed.**

This directory contains a proposed clean database baseline, not an upgrade path. The profile feature implementation updates local application and migration files only. No SQL was executed, no Supabase project was accessed or reset, and no database state was changed.

## Migration order

The baseline now contains six top-level timestamped files, in order:

1. `migrations/20261119000100_core_and_collaboration.sql`
2. `migrations/20261119000200_planning_places_notifications.sql`
3. `migrations/20261119000300_finance.sql`
4. `migrations/20261119000400_security_and_rpc.sql`
5. `migrations/20261119000500_profile_feature.sql`
6. `migrations/20261201000100_create_trip_rpc.sql`

Do not layer this baseline over the legacy `20261112000000_*` migration history. Confirm the target project and its migration history before any later test. The legacy migration files are absent from this working tree, but their deletion is an existing uncommitted workspace change; do not infer from that fact that a remote database was reset or that the migration history is clean.

RLS is enabled and client table privileges are revoked as each migration creates its tables. The security/RPC and profile migrations add policies, narrow grants, and RPCs. The trip-creation RPC migration is applied last. Do not expose a partially migrated schema.

## Security and behavior

- `trip_members` is the authorization source; `trips.user_id` and `trips.created_by` are immutable creator attribution.
- A deferred invariant trigger enforces exactly one active owner at transaction commit. The partial unique index independently prevents two active owners.
- Owners can manage role defaults and individual overrides. Owners retain essential access; for other members, `view_trip` is a prerequisite for trip-scoped reads.
- Archive is the only trip deletion operation. `archive_trip(uuid)` is owner-only, revokes pending invitations, and makes trip-scoped writes fail while preserving historical reads for current members. Permanent deletion is not exposed.
- Invitations store SHA-256 hashes, return raw token and code only from creation, expire, can be revoked, and use a per-authenticated-user rolling attempt limit. `accept_trip_invitation(text)` returns `(accepted, outcome, trip_id)` rather than raising for invalid credentials so failed attempts persist. The limiter does not replace edge/IP-level abuse controls.
- `profiles` contains `full_name`, private-photo object path `avatar_path`, `bio`, and `home_city`; it does not contain email, an external avatar URL, or a phone number. `private_profiles` stores an optional phone number keyed by `user_id`. Only the authenticated owner can select, insert, or update their own private profile. There is no client delete grant.
- Activity trip and currency are derived from `itinerary_day_id` on insert. Any explicitly supplied conflicting trip or currency is rejected. A composite foreign key binds `(activities.trip_id, activities.currency_code)` to `(trips.id, trips.currency)`, so updates cannot leave the activity with a different currency from its trip.
- Shared saved places use `trip_places`; link and unlink RPCs preserve the personal place row. A personal place can be linked only by its owner, and shared-place edits require permission across all linked trips. `unlink_legacy_trip_place(uuid)` removes an existing single-trip link by setting `places.trip_id` to null rather than deleting the place.
- Expense and settlement table writes are unavailable to authenticated clients. Finance changes use transactional RPCs and append-only logs with old/new snapshots.
- Expenses are date-only (`DATE`), keep app categories, and must use the trip currency. Voids remain in history and are excluded from computed active balances.
- Split calculations use deterministic cent allocation: equal splits assign remainder cents by UUID order; percentage and shares splits allocate remainder cents by descending fractional remainder and then UUID.

## Profile data contract

- `public.profiles(id, full_name, avatar_path, bio, home_city, created_at, updated_at)` is the profile surface. The owner can read their own profile; another user's profile is visible only to an active member of the same non-archived planning, active, or completed trip whose `view_trip` permission is granted.
- `avatar_path` is nullable and constrained to the owning user's `<user-uuid>/avatar/<version-uuid>.webp` or `.jpg` path. `bio` is trimmed, empty values normalize to NULL, and its maximum is 160 characters. `home_city` is trimmed, empty values normalize to NULL, and its maximum is 100 characters. Email remains in Supabase Auth.
- `public.private_profiles(user_id, phone, created_at, updated_at)` is private to the matching `auth.uid()`. Tripmate membership never grants access to another user's phone number.
- Auth-user creation creates a profile from the Auth user's name metadata only; it does not copy an external avatar URL or phone value. `ensure_my_profile(p_full_name)` repairs the caller's row without accepting a user ID or avatar path. A user must explicitly insert or update their own `private_profiles` row.
- Authenticated clients receive SELECT, INSERT, and UPDATE only on `private_profiles`; RLS limits all three to `user_id=auth.uid()`. There is no DELETE grant, and `user_id` is not updateable.

## Private profile photos and statistics

- Migration 005 configures a private `profile-photos` bucket with a 2 MiB limit and `image/webp` / `image/jpeg` MIME types. App-selected images are square-cropped and resized to 512 × 512 before upload.
- Object names must exactly match `<user-uuid>/avatar/<version-uuid>.webp` or `.jpg`. Insert, update, and delete policies require the first path segment to equal `auth.uid()`; update checks both the old and new object paths so a client cannot move an object into another user's folder.
- Reads additionally require the requested object path to equal the owner's current `profiles.avatar_path`, preventing access to stale/orphaned object versions. The owner or a signed-in requester who is an active member of the same trip as the photo owner, has `view_trip`, and whose trip is planning, active, or completed can read the photo. Both memberships must be active. Archived trips, removed members, pending invitations, unrelated users, and anonymous users do not grant access.
- The `can_view_profile_photo(text)` helper derives the requester exclusively from `auth.uid()`, returns only a boolean, and is a pinned-search-path `SECURITY DEFINER` function. It is separately granted only to `authenticated` so RLS policies can use it. It calls the existing permission helper but explicitly excludes archived trips.
- The app requests five-minute signed URLs and disables persistent image caching. Removing membership blocks new signing requests; a signed URL already issued remains a bearer link until its short expiry and cannot be revoked early by changing membership.
- `get_my_trip_stats()` accepts no user ID. It counts distinct, actively joined, non-archived trips created by the caller, joined by the caller, and persisted as completed. Pending invitations and removed memberships do not count.
- These Storage and RPC definitions are not known to be deployed. Bucket configuration, RLS behavior, SQL, and integration tests remain unverified.

## Storage API test checklist

A separate manual/API checklist is maintained in `SUPABASE_STORAGE_API_TEST_CHECKLIST.md`. Database policy tests and real Supabase Storage API tests are distinct:

- SQL/RLS tests verify static policy expressions, bucket configuration, and database-visible authorization.
- Storage API tests must verify actual upload, replace, read, delete, MIME, size-limit, signed-URL, and bearer-token behavior through the Supabase Storage endpoint.
- Storage API tests are pending and must only be run against an explicitly identified disposable project.
- Existing signed URLs are bearer credentials and may remain usable until their configured 300-second expiry after membership or permission revocation. Revocation prevents issuance of a new URL but cannot retroactively revoke an already issued URL.

## Approved settlement and numeric contract

The approved ledger is a single-currency, net-trip-balance model. Active expense payments credit the payer and charge each split participant. Both `pending` and `settled` settlements reduce the sender's debt and recipient's credit; `cancelled` settlements are excluded. Changing a settlement from pending to settled does not double-count it because both states contribute exactly once to the same balance union. A settlement must flow from a net debtor to a net creditor and cannot exceed either balance. Expense edits and voids preserve the existing check that prevents invalidating pending settlements.

Numeric columns use unconstrained `numeric` storage plus named checks so PostgreSQL cannot round an over-precision input to the declared scale before the check sees it. Checks reject NaN, positive/negative Infinity, out-of-range values, negative values where prohibited, and values with non-zero precision beyond the supported decimal scale. RPC inputs are checked before arithmetic and before insert/update. Recognized numeric keys in split JSON (`share_amount`, `percentage`, `shares`) are validated even when an extra key is irrelevant to the selected method.

| Value | Accepted range and precision |
|---|---|
| `trips.estimated_budget` | 0 through 999,999,999,999.99; cents |
| `activities.estimated_cost` | NULL, or 0 through 9,999,999,999.99; cents |
| Expense and settlement amounts | Greater than 0 through 9,999,999,999.99; cents |
| `expense_splits.share_amount` | 0 through 9,999,999,999.99; cents |
| `expense_splits.percentage` | NULL, or 0 through 100; at most four decimal places |
| `expense_splits.shares` | NULL, or 0 through 99,999,999.9999; at most four decimal places |

Equal, percentage, and shares calculations retain deterministic cent allocation and UUID tie-breaking. Custom splits must reconcile exactly to the expense total. Zero share amounts are allowed for non-shares split methods; each participant's `shares` value must be positive when the shares method is selected. Foreign-currency expenses and currency conversion are unsupported.

## Activity currency invariant

`activities.currency_code` has no hardcoded default. On insert, `activities_prepare_insert` derives `trip_id` and `currency_code` from the row's itinerary day and its parent trip. An omitted currency is filled; a supplied currency that differs from the parent trip raises an error. The same applies to a supplied `trip_id` that conflicts with the itinerary day.

The v3.2 migration adds `activities_trip_currency_fkey` over `(trip_id, currency_code)` referencing the already-unique `(trips.id, trips.currency)`. The existing `(itinerary_day_id, trip_id)` foreign key independently ties the activity to its day. The composite constraint is immediate and also applies to UPDATE, so a direct currency change or a mismatched day/trip/currency update cannot bypass the invariant.

Trigger order was checked statically: PostgreSQL fires same-kind triggers alphabetically, so `activities_guard_mutation` runs before `activities_prepare_insert`. The guard resolves the trip from `itinerary_day_id` itself and checks active-trip/permission rules before the prepare trigger derives the stored trip and currency. The foreign keys then validate the final row after BEFORE triggers. This ordering avoids relying on the caller to populate `trip_id` or `currency_code`.

The client may omit both `trip_id` and `currency_code` when inserting an activity. If it supplies either, the value must agree with the parent itinerary day/trip. Existing clients that explicitly send a hardcoded currency must be checked before application integration.

## Known limitations

- This is a clean baseline, not a forward migration for an existing database or the existing legacy migration history.
- Invitation throttling is per authenticated account, not per IP/device; use an edge-level abuse control for broader protection.
- Phone values are not copied from auth metadata and are not created until the account owner inserts a private profile row.
- Notification storage/read state exists, but notification production and push delivery are outside this baseline.
- Archived data is intentionally retained; permanent trip deletion is not an application operation.
- The profile feature now uses the local private-photo/profile contract. Trip membership/archive integration, RPC-only finance, shared-place, and other baseline contracts remain unimplemented in the app.
- `src/services/tripService.ts` calls the authenticated `create_trip` RPC. It derives ownership from `auth.uid()`, returns the inserted row, and relies on the existing trip triggers for owner membership, permissions, and creation logging.
- The activity currency trigger and foreign-key behavior have not been tested against PostgreSQL; activity clients that send a mismatched explicit currency will now receive an error.
- SQL syntax and PostgreSQL/Supabase behavior remain unverified in a live or disposable database.

## Frontend work remains required outside the profile feature

Local profile service, authentication context, profile screens, private photo handling, and Expo image-picker configuration have been updated for this feature. Other coordinated service and UI work is still required before normal app operation against the complete baseline:

- `src/services/tripService.ts`: membership-aware reads/updates; exclude archived trips from active lists; replace hard delete with `archive_trip`.
- `src/services/authService.ts`: the profile repair path now calls `ensure_my_profile` and then fetches the profile; no further profile repair change is pending in this item.
- `src/services/expenseService.ts`: call finance RPCs, send title/description/notes independently, provide payer/splits, map date-only values, and retain status.
- `src/context/travel-context.tsx` and trip/budget routes: use membership and archive/void states; exclude voided expenses from totals.
- `src/services/placeService.ts`: consume shared-place links and the `link_personal_place_to_trip`, `unlink_place_from_trip`, and `unlink_legacy_trip_place` RPCs rather than deleting a linked place.
- Itinerary/activity service writes remain direct but are RLS- and trigger-gated; the app must treat archived trips as read-only.
- Notification reading and read-state updates remain supported. There is no notification producer in these migrations.
- Collaboration routes/services and generated Supabase TypeScript types do not exist yet.

### RPC contracts for later service migration

- `create_trip_invitation(p_trip_id, p_email, p_offered_role, p_expires_in_days)` returns the raw token and code once with the invitation ID and expiry.
- `accept_trip_invitation(p_token_or_code)` returns rows shaped as `(accepted, outcome, trip_id)`; invalid credentials return a generic outcome without rolling back the attempt counter.
- `create_expense_with_splits(p_trip_id, p_title, p_description, p_amount, p_currency_code, p_paid_by, p_category, p_expense_date, p_split_method, p_splits, p_notes)` returns the expense UUID.
- `edit_expense(p_expense_id, p_title, p_description, p_amount, p_currency_code, p_paid_by, p_category, p_expense_date, p_notes, p_split_method, p_splits)` edits active expenses and replaces splits atomically.
- `void_expense(p_expense_id, p_reason)` preserves the expense and split history.
- `create_expense_settlement(p_trip_id, p_from_user_id, p_to_user_id, p_amount, p_currency_code)`, `settle_expense_settlement(p_settlement_id)`, and `cancel_expense_settlement(p_settlement_id, p_reason)` manage the balance-checked settlement lifecycle.
- `link_personal_place_to_trip(p_place_id, p_trip_id, p_notes)`, `unlink_place_from_trip(p_trip_place_id)`, and `unlink_legacy_trip_place(p_place_id)` preserve place rows while changing trip associations.

## Disposable-database test procedure

This is a later, separately approved phase; do not use a production or shared database. Provision a new isolated Supabase/PostgreSQL database, verify its project/database identity and clean migration history, apply only the six files above in timestamp order, then run schema, privilege, RLS, Storage, RPC, and concurrency tests. Seed disposable auth users and trips through a controlled fixture setup. Keep the fixture IDs and JWT subjects distinct for owner, admin, member, removed member, and unrelated user. Tear down only that disposable environment after preserving test output. No database was accessed for this v3.3 implementation.

### Prepared test cases and expected results

| Case | Setup / operation | Expected result |
|---|---|---|
| NaN and infinities | Attempt each non-finite value in amount RPC inputs, split JSON numeric keys, and privileged table inserts for every numeric column | RPCs raise a validation error before arithmetic; named table checks reject the row |
| Negative and zero | Try negative/zero expense and settlement amounts; negative budget/cost/shares; zero shares in `shares` mode | Expense/settlement amounts and shares-mode units reject; non-negative budget/cost and zero split amounts remain allowed |
| Excessive precision / range | Try values such as `1.234` for cents, `1.00001` for 4-place fields, and values just above each documented maximum | Reject; exact-scale boundary values pass |
| All split methods | Run equal, custom, percentage, and shares allocations; vary JSON order and participant UUIDs | Each result reconciles to the expense amount; reordering does not change allocated cents; tie-breaks follow UUID order; invalid custom sums, percentages, and shares reject |
| Concurrent settlement creation | In two sessions, create settlements against the same debtor/creditor balance | Trip row lock serializes the calls; the second call rechecks the committed balance and rejects any over-settlement |
| Concurrent expense edit and settlement | In two sessions, edit/void an expense and create or settle a reimbursement for the same trip | Trip lock serializes mutations; pending-settlement validation sees the committed state and prevents an inconsistent pending ledger |
| Ownership transfer | Transfer to another active member and check active-owner count before commit | Exactly one active owner remains; old owner becomes admin; override snapshots are cleared as designed |
| Archived trip writes | Archive as owner, then attempt ordinary trip, itinerary, place, expense, and settlement writes | Writes are denied; current active members can still read retained history |
| Invitation reuse and expiry | Accept once, reuse the same secret, and separately accept an expired invitation | Reuse/expiry returns the generic invalid-or-expired outcome and does not create another membership |
| Permission revocation | Revoke `view_trip` from a member and query trip, itinerary, places, logs, and notifications; separately revoke expense view | No trip rows are visible without `view_trip`; expense rows are unavailable without `view_expenses` |
| Phone privacy | As one tripmate, query another tripmate's `private_profiles` row; then read public profile fields | Other user's private row count is zero; public profile fields remain visible only where profile authorization permits |
| Profile photo lifecycle | Run `tests/profile_feature.test.sql` against the six-migration disposable baseline | Owner and eligible shared members can authorize reads; archived/removed/pending/unrelated cases are denied; profile normalization, limits, stats, bucket config, and policy presence match the contract |
| Storage API authorization | Through the Storage API, test valid owner upload/read/replace/delete and cross-user paths, invalid names/MIME, and oversized payloads | Own object operations succeed only on valid paths; other-owner/moved paths and invalid uploads fail; eligible shared reads succeed only while membership remains eligible |
| Signed URL lifecycle | Issue a signed photo URL, then remove membership and wait for expiration | New signing is denied immediately after membership removal; an already issued URL works only until its five-minute expiry |
| Unauthorized direct finance writes | Check INSERT/UPDATE/DELETE privileges for expenses, splits, and settlements as `authenticated`; attempt direct writes under that role | Privileges are false and writes fail; approved RPCs remain the only authenticated mutation path |
| INR trip/activity | Insert on an INR itinerary day, omitting currency and trip ID | Activity stores the parent INR trip ID and `INR` |
| USD trip/activity | Insert on a USD itinerary day, omitting currency and trip ID | Activity stores the parent USD trip ID and `USD` |
| EUR trip/activity | Insert on an EUR itinerary day, omitting currency and trip ID | Activity stores the parent EUR trip ID and `EUR` |
| USD trip with INR supplied | Insert on a USD itinerary day with `currency_code='INR'` | Insert fails in the prepare trigger |
| EUR trip with USD supplied | Insert on an EUR itinerary day with `currency_code='USD'` | Insert fails in the prepare trigger |
| Activity currency update | Change an existing USD activity's currency to `INR` | Composite foreign key rejects the update |
| Currency derivation | Omit both `trip_id` and `currency_code` on activity insert | BEFORE trigger derives both values from the itinerary day and trip |

The activity-specific automated test script creates temporary INR, USD, and EUR trips/days using an existing profile, checks the currency default/FK/trigger order, verifies matching inserts and derivation, and asserts that mismatched inserts and updates fail. Run it only after all six migrations on a disposable database, using a database-owner connection and at least one seeded `public.profiles` row:

```powershell
psql "<disposable-database-connection>" -v ON_ERROR_STOP=1 -f supabase/tests/activity_currency.test.sql
```

The script wraps its fixture inserts in a transaction and rolls them back. It has not been run here.

The following psql/PLpgSQL template exercises a finite-value RPC guard and table privilege assertions. Supply real disposable fixture IDs; it is a prepared template, not an executed test:

```sql
\set ON_ERROR_STOP on
\set owner_id '00000000-0000-0000-0000-000000000001'
\set trip_id '00000000-0000-0000-0000-000000000002'
\set payer_id '00000000-0000-0000-0000-000000000003'

begin;
select set_config('request.jwt.claim.sub', :'owner_id', true);
select set_config('travelmate.test_trip_id', :'trip_id', true);
select set_config('travelmate.test_payer_id', :'payer_id', true);
set local role authenticated;

do $test$
declare
  v_trip uuid := current_setting('travelmate.test_trip_id')::uuid;
  v_payer uuid := current_setting('travelmate.test_payer_id')::uuid;
  v_table text;
begin
  begin
    perform public.create_expense_with_splits(
      v_trip, 'NaN test', '', 'NaN'::numeric, 'INR', v_payer,
      'OTHER', current_date, 'equal',
      jsonb_build_array(jsonb_build_object('user_id',v_payer::text)), null
    );
    raise exception 'TEST FAILED: NaN amount was accepted';
  exception when raise_exception then
    if sqlerrm <> 'Expense amount must be finite' then raise; end if;
  end;

  for v_table in select unnest(array[
    'public.expenses','public.expense_splits','public.expense_settlements'
  ]) loop
    if has_table_privilege('authenticated',v_table,'INSERT')
       or has_table_privilege('authenticated',v_table,'UPDATE')
       or has_table_privilege('authenticated',v_table,'DELETE') then
      raise exception 'TEST FAILED: direct finance table privilege exists on %',v_table;
    end if;
  end loop;

  if (select count(*) from public.private_profiles where user_id=v_payer)<>0 then
    raise exception 'TEST FAILED: tripmate can read another user private profile';
  end if;
end
$test$;
rollback;
```

For JSON non-finite cases, repeat the RPC assertion with a valid amount and (for example) `jsonb_build_object('user_id',v_payer::text,'share_amount','Infinity')`; expect `Share amounts must be finite`. A complete integration harness still needs per-role fixtures, exact currency selection, table-owner numeric constraint probes, and a two-session runner for the concurrency rows above.

## Static validation and remaining gate

No PostgreSQL client/parser (`psql`, `pg_format`, or `sqlfluff`) was used. No SQL parser, migration, database test, reset, or Supabase connection was used. SQL changes were reviewed statically only. The activity currency script, profile feature script, test matrix, and template above have not been executed. `MANIFEST.json` records exact migration byte counts and SHA-256 hashes; regenerate and compare it after any migration edit.

**NO-GO. Do not apply yet.** Product semantics are approved, but migration application, PostgreSQL numeric and activity-currency behavior, grants, RLS, and transaction/concurrency behavior remain unverified. Run the separate disposable-database phase, inspect SQLSTATE/results against the prepared cases, and require a passing owner/admin/member/view-revoked/removed/unrelated/anonymous matrix before considering the baseline ready. Production additionally requires the coordinated frontend migration and passing end-to-end/RLS tests.
