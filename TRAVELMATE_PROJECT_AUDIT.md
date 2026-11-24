# TravelMate Project Audit

**Audit date:** 2026-11-19  
**Repository:** `F:\TravelMate`  
**Scope:** Static inspection of the checked-out project, migrations, app configuration, and local generated Android project. No migrations were run and no live Supabase, AdMob, EAS, or device configuration was accessed. The audit does not expose `.env` contents or credential values.

## 1. Executive summary

TravelMate is an Expo SDK 58 / React Native 0.88 application using Expo Router, Supabase Auth and Postgres, React Context for client state, and Google Mobile Ads. It has a real email/password auth flow and working-looking CRUD paths for trips, itinerary days and activities, places, expenses, profile details, and notification records. The project includes two SQL migrations with ownership-oriented Row Level Security (RLS) policies.

The app is not yet a complete travel product. Destination discovery is a three-item hardcoded catalogue, onboarding images are remote URLs, settings are in-memory only, notification records have no in-app or server-side producer visible in this repository, and help actions only display success-shaped alerts. There is no password reset or social sign-in. Several screens are starter/demo remnants.

The reported top spacing problem is supported by the implementation: Android edge-to-edge is enabled, but most routes use fixed content padding without applying the top safe-area inset. Only a small subset of routes handle top insets explicitly. No source changes were made under the audit's no-fix instruction.

**Validation performed:** `npx expo lint` completed successfully, with a warning that the legacy ESLint configuration is being used. `npx tsc --noEmit` completed successfully. No automated test files or test script were found. No device-level or live-backend verification was performed.

### Overall status

| Area | Finding |
|---|---|
| Application shell and routing | Expo Router stack is configured; routes are protected by authentication state. Custom in-screen tabs coexist with unused starter tab components. |
| Authentication | Email signup, login, logout, session restoration, and profile synchronization are implemented in code. Password reset and OAuth are absent. |
| Travel data | Supabase CRUD exists for core entities; no runtime connection was attempted during this audit. |
| Destinations | Local hardcoded catalogue and search/detail UIs exist; no destination provider, booking, or live pricing integration is present. |
| AdMob | Consent-gated initialization and a responsive banner placement exist. No interstitial/rewarded formats. iOS app configuration is incomplete. |
| Android | Local generated native project exists, uses Hermes, New Architecture, edge-to-edge, and release minification. Native files are gitignored. The stated startup fix was not reproduced or changed. |
| Testing | No automated tests or test command found. Lint and TypeScript checks pass. |

## 2. Project architecture

### Entry point and navigation

- `package.json` sets `expo-router/entry` as the application entry point.
- `src/app/_layout.tsx` wraps the router in `AuthProvider` and `TravelProvider`, then renders a `Stack` with hidden headers.
- `src/app/index.tsx` is the splash/decision route. After auth and onboarding state load, it routes to `/home`, `/login`, or `/onboarding`.
- `Stack.Protected` groups authenticated routes and unauthenticated routes. The layout redirects between those groups based on `session` and `isLoading`.
- There are 22 route files under `src/app/`. These are screens, not a nested tab navigator. A custom `BottomTabBar` appears on selected screens; `src/components/app-tabs.tsx` and `.web.tsx` are starter tab implementations and are not referenced by the root layout.
- Onboarding is implemented as three route states (`/onboarding?step=...`) with Next/Skip buttons; it is not a swipe-based pager.

### Source tree

The source tree contains 55 files:

```text
src/
  app/
    _layout.tsx
    budget.tsx
    create-trip.tsx
    destination.tsx
    edit-profile.tsx
    edit-trip.tsx
    explore.tsx
    help.tsx
    home.tsx
    index.tsx
    itinerary.tsx
    login.tsx
    notifications.tsx
    onboarding.tsx
    places.tsx
    profile.tsx
    saved.tsx
    search.tsx
    settings.tsx
    signup.tsx
    trip-details.tsx
    trips.tsx
  components/
    ads/
      banner-ad.tsx
      banner-ad.web.tsx
    ui/
      collapsible.tsx
    animated-icon.module.css
    animated-icon.tsx
    animated-icon.web.tsx
    app-tabs.tsx
    app-tabs.web.tsx
    external-link.tsx
    hint-row.tsx
    themed-text.tsx
    themed-view.tsx
    travel-ui.tsx
    web-badge.tsx
  constants/
    theme.ts
  context/
    auth-context.tsx
    travel-context.tsx
  data/
    travelData.ts
  hooks/
    use-color-scheme.ts
    use-color-scheme.web.ts
    use-theme.ts
  lib/
    ads/
      ads-service.ts
      ads-service.web.ts
    supabase.ts
    testSupabase.ts
  services/
    authService.ts
    dataService.ts
    expenseService.ts
    itineraryService.ts
    notificationService.ts
    placeService.ts
    tripService.ts
  global.css
```

### Supporting directories and important files

- `assets/images/` contains app/splash/icon graphics, starter Expo/React graphics, tab icons, and tutorial imagery. Destination and onboarding photography is also fetched from Unsplash URLs at runtime.
- `supabase/migrations/` contains two SQL migration files defining the app schema and later trip planning fields.
- `plugins/with-windows-ninja.js` modifies generated Android Gradle configuration for Windows CMake/Ninja path handling.
- `app.json` is the Expo app/plugin configuration; `eas.json` defines development, preview, and production build profiles.
- `android/` exists locally but `git ls-files android` returned no tracked files and `.gitignore` excludes `/android`. Treat this as a generated native tree, not the authoritative source of configuration.
- No `ios/` directory exists. iOS settings are limited to Expo configuration and shared JS code.
- `scripts/reset-project.js` is an Expo template reset utility. Its `n` path recursively deletes `src/`, `scripts/`, and selected demo assets; it should not be run casually.

### Reusable code and state

- `src/components/travel-ui.tsx` contains shared buttons, cards, tab bar, search inputs, selectors, modals, and place components. Many screens still implement their own repeated layout and styling.
- `src/context/auth-context.tsx` owns the Supabase session/profile and auth actions.
- `src/context/travel-context.tsx` owns the user-scoped travel collections, loading/error state, CRUD actions, onboarding completion, and in-memory preferences.
- `src/services/` contains Supabase data access and row-to-client mapping.
- `src/data/travelData.ts` contains the hardcoded destination catalogue, demo entities, types, and formatting helpers.
- `src/hooks/` and themed components largely come from the Expo starter template. The `.web.tsx` files provide platform-specific variants for some components/services.

## 3. Technology stack

| Category | Observed implementation |
|---|---|
| Expo | SDK 58; package range `~58.0.26` |
| React Native | `0.88.1` |
| React / React DOM | `19.3.0` |
| TypeScript | `~6.0.3`; strict mode enabled |
| Navigation | Expo Router `~58.0.32`, file-based routes and native `Stack` |
| UI | React Native core components plus custom components; Expo Image, Expo Symbols, safe-area-context |
| State | React Context, hooks, and component-local state; no Redux/Zustand-like state dependency |
| Backend/database | `@supabase/supabase-js` `^2.119.0`; Supabase Auth and Postgres REST queries |
| Local persistence | `@react-native-async-storage/async-storage` for native session and onboarding state; `localStorage` adapter on web |
| Ads | `react-native-google-mobile-ads` `17.4.0` |
| Animation/gestures | Reanimated `4.7.1`, Worklets `0.13.0`, Gesture Handler `~3.3.0` |
| Other Expo packages | Expo Build Properties, Constants, Dev Client, Device, Font, Glass Effect, Image, Linking, Splash Screen, Status Bar, Symbols, System UI, Web Browser |
| Web | React DOM and React Native Web `~0.21.4`; app config uses `web.output: "server"` |
| Lint/build tooling | ESLint 9 with `eslint-config-expo`; npm lockfile and npm scripts |

`@expo/ui`, Expo Device, Expo Glass Effect, Expo Font, Expo Constants, Expo Linking, and Expo System UI have no direct imports found under `src/`. This is an “apparently unused” observation, not proof that no config/plugin or future use requires them. Starter components and demo data exports are also not imported by the active routes.

## 4. Existing screens and features

“Partially implemented” means the route/UI and some application logic exist; it does not mean the full product workflow or external integration was tested.

| Route / file | Purpose and UI/actions | Backend/data integration | Status and gaps |
|---|---|---|---|
| `/` — `src/app/index.tsx` | Splash logo and app name; waits for auth/onboarding state, then routes. | Reads `useAuth` and `useTravel`; onboarding completion is restored from AsyncStorage. | **Partially implemented.** Fixed 1.8-second delay; splash is a JS screen rather than solely the native splash. Top inset is applied. |
| `/onboarding` — `src/app/onboarding.tsx` | Three informational slides, Skip, Next, progress dots, Get Started. | Completion flag persisted with AsyncStorage. Images are remote Unsplash URLs. | **Partially implemented.** No swipe gesture; no offline/local image fallback. Layout has no explicit safe-area inset. |
| `/login` — `src/app/login.tsx` | Email/password form, validation, submit, signup link, error/loading text. | Supabase email/password sign-in via auth context. | **Partially implemented.** No password reset, social sign-in, or explicit confirmation for email-verification/configuration edge cases. |
| `/signup` — `src/app/signup.tsx` | Name/email/password form, basic required-field and minimum-length validation. | Supabase signup with `full_name` user metadata. | **Partially implemented.** No password-strength policy UI, OAuth, or account management flow. Confirmation-required signup shows an inline notice. |
| `/home` — `src/app/home.tsx` | Greeting, destination search entry, banner placement, featured destination, upcoming trips, quick actions and budget sum. | Greeting/trips/profile from context; destinations from hardcoded data; ad component. | **Partially implemented.** Featured destination is always the first static entry; “Popular destinations” section has no destination cards. Top inset is applied, unlike most routes. |
| `/trips` — `src/app/trips.tsx` | Upcoming/Ongoing/Past filters, trip cards, create/open actions, loading/error/empty states. | Trips from Supabase through context; retry action available. | **Partially implemented.** No pagination or sorting controls; error/loading behavior is code-inspected only. |
| `/trip-details` — `src/app/trip-details.tsx` | Trip summary, budget/expense totals, itinerary day count, edit/delete, child-feature links. | Context trip, itinerary, expense state; Supabase-backed delete. | **Partially implemented.** Missing-trip path has basic loading/error handling. Summary does not expose trip places or activity details. |
| `/create-trip` — `src/app/create-trip.tsx` | Trip form for title, destination, country, dates, travelers, budget, description; save/cancel. | Creates Supabase trip. | **Partially implemented.** Date values are free-text strings and defaults are hardcoded. `destinationId` passed from the destination screen is not consumed/prefilled. |
| `/edit-trip` — `src/app/edit-trip.tsx` | Edits trip fields and saves/cancels. | Updates trip through Supabase. | **Partially implemented.** Date validation is string-based; free-text dates; selected currency is constrained by client type/mapping. |
| `/itinerary` — `src/app/itinerary.tsx` | Horizontal day selector, add/delete day, add/edit/delete activity, move activity up/down, empty/error/loading states. | Supabase-backed itinerary days and activities. | **Partially implemented.** UI edits activity title only despite service fields for description/location/time; day notes/edit are not exposed. |
| `/budget` — `src/app/budget.tsx` | Budget totals, category summary, add/edit/delete expense, category chips. | Expenses queried and mutated in Supabase. | **Partially implemented.** A missing `tripId` silently selects the first trip; no explicit save-in-progress state; currency currently resolves from trip data, which the service maps to INR. |
| `/places` — `src/app/places.tsx` | Adds/deletes places and toggles favorite/visited/saved depending on trip context. | Places are stored in Supabase; loading/error/retry states exist. | **Partially implemented.** Basic name/location form; no map/geocoding or richer place editor. |
| `/destination` — `src/app/destination.tsx` | Static destination detail, rating/price/inclusions, save and Plan This Trip actions. | Detail is from local catalogue; save state uses Supabase places. | **Partially implemented.** Invalid/missing ID falls back to the first destination; price/reviews/inclusions are static. Plan action passes an ID that create-trip ignores. No booking or availability API. |
| `/search` — `src/app/search.tsx` | Query and category filters, destination cards, save destination, open detail. | Search is local over the static catalogue; saves use Supabase. | **Partially implemented.** No remote search/provider, location search, or paging; only three catalogue entries were observed. |
| `/saved` — `src/app/saved.tsx` | Saved-place list, remove saved state, link to catalogue detail when matched. | Uses the Supabase-backed places collection. | **Partially implemented.** Non-catalogue saved places have no detail navigation; screen has no shared bottom bar. |
| `/profile` — `src/app/profile.tsx` | Displays profile/email, links to trips/saved/budget/notifications/settings/help, logout confirmation. | Auth profile/session and Supabase sign-out. | **Partially implemented.** Profile edit is indirect through Settings; avatar display only, no upload/change UI. |
| `/edit-profile` — `src/app/edit-profile.tsx` | Edits name; shows read-only email. | Updates `profiles.full_name` in Supabase. | **Partially implemented.** No avatar management; form initializes from profile once and has no separate loading state. |
| `/notifications` — `src/app/notifications.tsx` | List, mark-one-read on press, mark-all-read, retry and empty/error/loading UI. | Reads and updates Supabase notification records. | **Partially implemented.** No notification creation, push/local notification integration, scheduling, or producer was found in the repository. |
| `/settings` — `src/app/settings.tsx` | Edit profile, notification toggle, currency/language choices, About, conditional ad privacy choices. | Preferences are held only in TravelContext; privacy options call AdMob UMP. | **Partially implemented.** Preferences are not persisted and do not affect trip currency or OS notifications. “About” explicitly describes a prototype. |
| `/help` — `src/app/help.tsx` | Static FAQ accordions and Contact/Email Support buttons. | None. | **Placeholder/non-functional support.** Contact action only displays a success alert; email action displays an address and does not open an email client or create a ticket. |
| `/explore` — `src/app/explore.tsx` | Expo starter page with documentation links, collapsible template guidance, tutorial images. | None. | **Starter/demo content.** Not connected to TravelMate discovery and conflicts with the separate custom search/destination flow. |

### Cross-screen behavior

- The custom `BottomTabBar` navigates Home, Trips, Budget, and Profile; it is a component, not a route-aware nested tab navigator. Several screens omit it.
- The route group is protected, but the web experience and deep-link behavior have not been tested.
- **Top safe-area spacing:** Android `edgeToEdgeEnabled` is true in `android/gradle.properties`. `home`, `explore`, and splash explicitly read insets; most other screens use fixed `padding: 20` with no top inset. On an edge-to-edge device this can leave page headers/content too close to or under the status bar. Audit found no centralized safe-area wrapper or shared page container. This is the most directly observed explanation for the reported top-padding issue; it remains unfixed in this audit.
- **Bottom spacing:** `BottomTabBar` accounts for `insets.bottom`, but individual screens vary in whether they reserve enough scroll content space. Device validation is needed.

## 5. Supabase/database architecture

### Client configuration

`src/lib/supabase.ts` creates one Supabase client using:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

The values are read from Expo environment configuration and are not included in this report. Native auth storage uses AsyncStorage; web uses a guarded `localStorage` adapter. Auth persistence and refresh are enabled; URL session detection is disabled. The non-null TypeScript assertions mean missing values are not explicitly validated before client creation. `.env` exists locally and is gitignored; EAS environments must also be configured for remote builds.

### Migrations and schema

Two migrations are present:

1. `supabase/migrations/20261112000000_create_travelmate_schema.sql`
2. `supabase/migrations/20261112163000_add_trip_planning_fields.sql`

The first defines or extends:

| Table | Purpose and relationships |
|---|---|
| `profiles` | Profile row keyed to `auth.users(id)`; name and avatar URL. |
| `trips` | User-owned trips; dates, currency, and other planning columns. |
| `itinerary_days` | Day/date/title/notes; belongs to a trip; unique trip/day and trip/date. |
| `activities` | Activity title, description, location, times, sort order; belongs to itinerary day. |
| `places` | User-owned trip places or personal saved-place library (`trip_id` nullable); coordinates and saved/visited/favorite flags. |
| `expenses` | Trip expenses with constrained categories, positive amount, date, and notes. |
| `notifications` | User-owned records with optional trip reference and read state. |

Foreign-key cascades remove child trip data; notification `trip_id` is set null if its trip is removed. Database functions/triggers validate itinerary days against trip dates and maintain `updated_at`. The second migration adds trip-planning fields (`country`, `travelers`, `estimated_budget`, `description`) and defaults/constraints.

### RLS and access

- RLS is enabled for all seven tables in the initial migration.
- Profiles/trips policies compare row ownership with `auth.uid()`.
- Itinerary day/activity policies verify ownership through the parent trip.
- Places policies require the row user to match `auth.uid()` and, when trip-linked, validate trip ownership.
- Expenses policies validate ownership through the trip.
- Notifications policies validate `user_id` and optional trip ownership.
- Client services generally call `supabase.auth.getUser()` and use explicit user IDs for top-level tables. Child-table service queries rely on RLS via their parent relationships.

This review only inspected SQL source. The migrations were not run and policy behavior was not verified against a live Supabase project. Migration history/configuration in the hosted project may differ.

### Queries and data usage

- `authService.ts`: signup, password login, logout, profile select/update/upsert.
- `tripService.ts`: trip list/read/create/update/delete; computes status client-side from dates and currently maps database currency to `INR`.
- `itineraryService.ts`: day/activity CRUD and activity ordering.
- `placeService.ts`: saved/trip place CRUD, flags, and catalogue-destination save toggle.
- `expenseService.ts`: expense CRUD and client-side totals.
- `notificationService.ts`: fetch and mark read; no create method.
- `TravelProvider` initially fetches trips, places, and notifications, then fetches each trip’s itinerary and expenses. This fans out child requests per trip.

### Storage, Edge Functions, environment

- No storage bucket definitions, storage API usage, Supabase Edge Function source, or database RPC calls were found in the repository.
- Remote Supabase project settings, bucket inventory, Edge Functions deployed outside the repo, backups, and actual production environment configuration cannot be verified.
- No secret values were read or included. Only the required environment variable names are documented above.

## 6. Authentication status

| Capability | Status | Evidence / limitation |
|---|---|---|
| Email/password signup | **Partially implemented** | Signup and metadata are sent to Supabase; confirmation-required path shows a notice. No runtime test. |
| Email/password login | **Partially implemented** | Uses `signInWithPassword`, validates empty fields, shows errors/loading. No runtime test. |
| Logout | **Partially implemented** | Calls Supabase sign-out, clears context state, asks for confirmation. No runtime test. |
| Session persistence | **Partially implemented** | Supabase persistence uses AsyncStorage on native and localStorage on web; startup restores session. Device restart behavior not tested. |
| Profile synchronization | **Partially implemented** | Reads profile, fills missing metadata, and upserts if absent. A profile sync failure is surfaced while the auth session may still exist. |
| Password reset | **Not implemented** | No reset UI or `resetPasswordForEmail` call found. |
| Google/Apple auth | **Not implemented** | No OAuth/provider buttons or provider flow found. |
| Auth guards | **Partially implemented** | `Stack.Protected` gates route groups based on session/loading. Deep links, race conditions, and web routing not tested. |
| Profile edit | **Partially implemented** | Full name update is available; email is read-only and no avatar upload exists. |

## 7. AdMob status

| Feature | Status |
|---|---|
| SDK integration | `react-native-google-mobile-ads` dependency and Expo config plugin are present. |
| Initialization | Shared native service gathers UMP consent first; only initializes Mobile Ads if `canRequestAds` is true. Initialization is memoized and reset on initialization rejection. |
| Banner | One adaptive banner component appears on Home. It measures its width, hides if no configured ID or consent, logs load failures, and suppresses a failed slot. |
| Development/test IDs | Banner component uses the library test adaptive banner ID when `__DEV__` is true. |
| Production banner ID | Read from `EXPO_PUBLIC_ADMOB_BANNER_ID`; actual configured value/environment is deliberately not inspected or reported. |
| App ID | Android App ID configured in `app.json` through the plugin and appears in generated manifest. Identifier omitted from this report. |
| Consent/privacy | UMP consent gathering and conditional Settings privacy-options link are implemented. AdMob account messages and behavior by region cannot be verified. |
| Interstitial/rewarded/native ads | **Not implemented** in app code. |
| iOS | No iOS App ID configuration is visible in plugin config; iOS ad build/configuration is not ready to verify. |
| Web | Platform-specific service and banner implementations are no-ops. |

`ADS-SETUP.md` describes the expected AdMob account setup and release verification. No live consent form, test ad request, production ad request, or privacy form was exercised.

## 8. Android and build configuration

### Expo/EAS config

- `app.json`: portrait orientation, app scheme, Android package, Expo Router, Splash Screen, Google Mobile Ads, Expo Build Properties, Windows Ninja config plugin, Status Bar, and Web Browser plugins.
- Expo experiments enable typed routes and React Compiler.
- `eas.json` has:
  - `development`: development client, internal distribution, APK.
  - `preview`: internal distribution, APK.
  - `production`: store distribution, AAB, remote app version source, auto-increment.
- `app.json` contains an EAS project ID. `ANDROID-DEPLOYMENT.md` says no remote EAS project ID is linked, so that document is stale or inconsistent with the current app config.
- No `ios/` native directory or iOS build output was found.

### Local native Android configuration (read-only inspection)

- `android/app/src/main/AndroidManifest.xml` includes Internet, Vibration, legacy external-storage permissions capped at API 32, and `SYSTEM_ALERT_WINDOW`. App backup is enabled. No app-specific camera/location/media workflow was found in the audited screens.
- Activity is portrait, `singleTask`, uses `adjustResize`, and registers the `travelmate` deep-link scheme.
- `android/gradle.properties` enables Hermes, New Architecture, edge-to-edge, R8/minification, parallel Gradle, and all four standard ABIs.
- `android/app/build.gradle` uses Expo/RN autolinking and the Expo CLI bundler. The local generated release signing block refers to the debug signing config; verify the signing credentials and artifact used for any store release rather than assuming a local Gradle release is store-signed.
- Gradle wrapper is configured for 9.4.1. SDK/NDK values are inherited from generated Expo/RN version catalogs rather than directly specified in the reviewed app module.
- Expo Build Properties plugin includes R8 keep rules for Google consent, WorkManager, and Room classes. This relates to the startup crash described in the deployment notes.
- `plugins/with-windows-ninja.js` applies a Windows-only CMake Ninja executable/path setting during prebuild.
- Generated Android files are present locally but ignored by Git. A local release APK and mapping/debug-symbol outputs exist, with a recent timestamp, but no build was run as part of this audit and the artifact was not installed or tested.

The user stated the Android startup crash is already fixed. This audit did not attempt to reproduce it or modify native code/configuration.

## 9. Known issues and technical risks

### UI and runtime

1. **Safe-area/top spacing is inconsistent.** Edge-to-edge is enabled, but most screens do not apply `insets.top`; only splash, Home, and the starter Explore route visibly do. Standard `padding: 20` is not equivalent to a device inset. Confirm on Android status-bar/notch combinations and iOS before choosing a shared page-container strategy.
2. **Destination route can show the wrong content.** Missing or invalid IDs fall back to `destinations[0]` rather than rendering a not-found state.
3. **Plan This Trip is disconnected.** Destination sends `destinationId`; Create Trip ignores it and uses hardcoded form defaults.
4. **Date input/validation is fragile.** Dates are free text, compared lexically, and not parsed/validated as calendar dates at entry time. Trip status uses device-local “today”; database dates are DATE values.
5. **Currency is inconsistent.** The `Trip` type is fixed to `'INR'` and `tripService.mapTrip` hardcodes INR even though database rows contain currency and settings offer INR/USD/EUR. Settings do not update trip currency.
6. **Settings state is transient.** Currency, language, and notification preference are kept in React state and reset on app restart; the notification toggle is not connected to notification delivery.
7. **Notification UI has no producer.** The app can read/mark records but no creation path, push token registration, scheduled notification, or server function is present.
8. **Help actions are false-success placeholders.** Contact Support says a ticket was created without contacting a service; Email Support does not launch a mail client.
9. **Some async controls lack busy/disabled affordances.** For example, expense/place actions and notification bulk updates do not consistently prevent duplicate submissions or show pending state.
10. **Top-level fetch fan-out can scale poorly.** On login, each trip causes separate itinerary and expense requests; this becomes increasingly expensive as trip count grows.

### Code organization/type safety

- The shared `travel-ui.tsx` has many unrelated components and broad `object` style props; component APIs and files are not consistently separated.
- Several routes use `as any` for route names/params despite typed routes being enabled.
- Supabase client is created without generated database types; service results are cast to local row types. Schema drift is not caught at compile time.
- Demo model types and records (`defaultTrip`, etc.) remain alongside the real Supabase implementation. `dummyUser`, default records, `testSupabase.ts`, `HintRow`, starter tab components, and animated icon components appear unused by active routes based on import search.
- The root contains both `.eslintrc.js` and `eslint.config.js`; Expo lint reports use of legacy ESLint configuration.
- External Unsplash URLs introduce network/privacy dependence and image loading failure paths without bundled fallback assets.
- `src/lib/supabase.ts` uses non-null assertions for required public configuration rather than validating missing configuration with a clear app-level error.

### Security/configuration

- Client-side publishable Supabase configuration is expected to be public; no service-role key use was found. RLS is present in migrations, but the live project policies were not checked.
- Android manifest allows app data backup; assess whether persisted auth/session data should be excluded from backup for the release threat model.
- Legacy external storage and `SYSTEM_ALERT_WINDOW` permissions should be confirmed as required; audited UI does not use them directly.
- The local generated Android release Gradle signing config uses debug signing. Confirm EAS/cloud signing and store artifact provenance before production distribution.
- Migrations are source-only evidence. They are not confirmed deployed, and live schema/policy drift is unknown.
- `scripts/reset-project.js` is destructive when run with its delete choice; the package exposes it as `npm run reset-project`.

## 10. Missing functionality

- Password reset/recovery and optional OAuth sign-in.
- Consistent safe-area handling and device-validated keyboard/scroll behavior on every screen.
- Persistent/applying user settings (currency, language, notification preferences).
- Real destination search/catalogue or provider-backed availability, pricing, and booking; product scope is not specified.
- A complete destination-to-trip prefill flow.
- Notification production and delivery mechanism, plus preference behavior.
- Functional support/contact workflow.
- Itinerary UI for editing day notes and activity description, location, and times (fields exist in service/schema).
- Date picker/robust date parsing and form-level validation.
- Profile avatar upload/storage integration.
- Automated unit/integration/UI tests and repeatable Android smoke tests.
- Store-ready signing and verified production environment/build/release checks.
- iOS native build, AdMob iOS app configuration, and iOS device validation.

## 11. Prioritized development roadmap

Priorities below are based on observed implementation gaps; feature scope such as booking, social auth, and notification delivery needs product confirmation.

| Priority | Work | Prerequisite / dependency | Completion evidence |
|---|---|---|---|
| P0 | Standardize top/bottom safe-area and keyboard behavior across all routes, with the reported top spacing as the first regression to validate. | Decide whether immersive edge-to-edge should remain; inspect each screen's existing inset handling to avoid double padding. | Android screenshots/device checks across status-bar/notch sizes; iOS follow-up; no clipped headers/forms/tab bar. |
| P0 | Verify remote EAS environments and release signing/build path; reconcile deployment documentation with current EAS project linkage. | Expo/EAS project access and build-owner confirmation. | Successful preview install and production-signed artifact checks; confirm Supabase/AdMob config without logging values. |
| P1 | Close the destination-to-trip handoff and replace unsafe invalid-ID fallback with an explicit not-found/selection state. | Decide whether destination catalog remains local or will use a provider. | Chosen destination appears in the trip form; invalid ID does not silently show unrelated destination. |
| P1 | Align trip currency model, database mapping, UI summaries, and settings. | Decide whether currency is user default, trip-specific, or both, and define conversion requirements. | Round-trip persistence tests for configured currencies; totals show correct currency. |
| P1 | Decide and implement notification lifecycle: record producers, delivery channel, opt-in/settings, and deep links. | Product decision: in-app-only, local scheduled, push, or a combination; server ownership for producers. | Notification generated by a defined event, delivered/displayed, and read state persists. |
| P1 | Replace support placeholder actions with an approved contact path or clearly mark them as unavailable. | Confirm support address/vendor and privacy/data handling. | Button opens the approved target or submits a real request and reports actual success/failure. |
| P2 | Improve trip/date and itinerary forms; expose existing activity detail fields where required. | Product decisions on date picking and required itinerary fields. | Date edge-case validation and create/edit tests; day/activity fields round-trip with database. |
| P2 | Add auth recovery and decide whether Google/Apple providers are in scope. | Supabase provider configuration and product/provider requirements. | Recovery flow tested end-to-end; provider sign-in only if explicitly in scope. |
| P2 | Introduce typed Supabase schema and focused automated tests for auth state, CRUD mappings, date/status logic, and high-risk route flows. | Establish test runner/mocking approach and avoid real credentials in tests. | Reproducible tests in CI; type-check catches schema mismatches. |
| P3 | Review unused starter/demo code and dependencies; remove only after confirming no future platform/config reliance. | Audit imports and product decision on starter Explore route. | Clean import/dependency report and unchanged build behavior. |
| P3 | Complete iOS readiness: native build, safe-area/keyboard checks, AdMob iOS App ID, consent/privacy, and signing. | iOS release target and associated account configuration. | Development and release-profile iOS builds verified on simulator/device. |

### Feature dependency outline

- Authentication/session restoration → protected app shell → all user-scoped data flows.
- Trip records → itinerary days, activities, places, expenses, and trip-linked notifications.
- Catalogue choice → destination save state and destination-to-trip creation flow.
- User currency decision → trip schema/service mapping → budget/expense summaries.
- Notification preference and channel decision → backend/event producer → in-app list and delivery.
- Expo/EAS environment and signing verification → release build testing and store submission.

## 12. Important file paths

| Path | Why it matters |
|---|---|
| `package.json` | Dependency versions, Expo entry point, scripts. |
| `app.json` | Expo config, plugins, Android package and EAS linkage field. |
| `eas.json` | Development, preview, and production build profiles. |
| `src/app/_layout.tsx` | Auth providers, stack route groups and guards. |
| `src/app/index.tsx` | Startup routing and splash screen. |
| `src/context/auth-context.tsx` | Auth/session/profile state. |
| `src/context/travel-context.tsx` | Main app data state, CRUD coordination, settings/onboarding persistence. |
| `src/lib/supabase.ts` | Supabase client and auth storage. |
| `src/services/` | Supabase service operations for each data domain. |
| `src/data/travelData.ts` | Static destination catalogue, demo data, domain types, formatting. |
| `src/components/travel-ui.tsx` | Shared UI elements and custom bottom navigation. |
| `src/lib/ads/ads-service.ts` | Consent-gated native ads setup and privacy options. |
| `src/components/ads/banner-ad.tsx` | Home banner placement and test/production unit selection. |
| `supabase/migrations/` | Database tables, constraints, triggers, and RLS source. |
| `ADS-SETUP.md` | AdMob setup guidance and test checklist. |
| `ANDROID-DEPLOYMENT.md` | EAS/Android build and crash troubleshooting notes; includes stale EAS-linkage statement. |
| `plugins/with-windows-ninja.js` | Windows-only native build configuration plugin. |
| `scripts/reset-project.js` | Destructive Expo starter reset utility; do not run without reviewing its prompts/actions. |

## 13. Unverified assumptions and open questions

1. Are both migrations deployed to the intended Supabase project, and do live RLS policies match the checked-in SQL?
2. Which EAS environment variables are configured for development, preview, and production? Their values were not inspected.
3. Is the EAS project ID in `app.json` linked to the account/project currently used for builds? Documentation conflicts with the config.
4. Is the configured Android AdMob App ID the production app, and are UMP consent messages published for all required regions? Values/account settings were not inspected.
5. Is `EXPO_PUBLIC_ADMOB_BANNER_ID` set in production, and is it a production banner unit? Not inspected.
6. Is EAS using a remote production keystore, despite the generated local Gradle release configuration referencing debug signing?
7. Does Android startup succeed on current hardware? The existing local APK was not installed or launched; the reported crash fix was not tested.
8. What is the intended product scope for destination booking, provider-backed search, notification delivery, support tickets, social auth, and profile avatar uploads?
9. Should settings be per-device, per-user, or per-trip, and which of them should affect database records or OS-level behavior?
10. What is the intended iOS timeline and release target? No native iOS project/build was present.
11. Are user data backup/restore and Android permissions intended? Confirm before release.
12. Does the team want to retain the starter `/explore` page and demo assets or replace/remove them after validating references?

### Verification boundaries

- Verified by source inspection: route inventory, configuration declarations, service calls, SQL definitions, and in-repository implementation details.
- Verified by commands: Expo lint succeeded with a legacy-config warning; TypeScript check succeeded.
- Not verified: automated functional tests (none found), physical-device UI/layout, Supabase credentials/connectivity/live schema, actual RLS behavior, AdMob account state/ad serving, EAS cloud build/signing, and iOS.
- No Supabase migration was executed, no native Android files were modified, and no environment variable values or secret values are included in this report.
