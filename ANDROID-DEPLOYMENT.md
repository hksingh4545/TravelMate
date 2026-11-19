# Android builds with Expo Application Services

## Project configuration

- Expo app name: `TravelMate`
- Android application ID: `com.travelmate.mobile`
- App version: `1.0.0`
- EAS build profiles are in `eas.json`.
- No remote EAS project ID is linked yet. Linking requires an Expo account.

The Android package ID must be globally unique before a Play Store release. If
`com.travelmate.mobile` is already in use or you own a reverse-domain namespace,
change `expo.android.package` in `app.json` before the first release build.

## Expo account and project link

Create or use an Expo account on the Free plan, then from the repository root run:

```powershell
npx eas-cli@latest login
npx eas-cli@latest init
```

`init` links this local project to an EAS project and writes its project ID into
the Expo app configuration. It does not start a build. Keep the existing app
slug, name, Android package ID, assets, and other Expo settings when prompted.

EAS CLI is invoked with `npx`; it is not installed as an application dependency.

## Supabase environment variables

The app's Supabase client uses only:

- `EXPO_PUBLIC_SUPABASE_URL`
- `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`

For each EAS environment you intend to build (`development`, `preview`, and
`production`), add both variables to the linked project's **Project settings →
Environment variables** page on expo.dev. Use the existing Supabase project URL
and its publishable/anon key. These are `EXPO_PUBLIC_` client values and will be
included in the client app bundle; they are not secrets. Never add a
service-role key or other privileged credential to app code or an
`EXPO_PUBLIC_` variable.

The profile's `environment` field selects which EAS variables are used. The
local `.env` file is ignored by Git and is not a substitute for configuring the
remote EAS environment.

## Build an installable APK

After linking the project and adding the two variables to the **preview**
environment, run:

```powershell
npx eas-cli@latest build --platform android --profile preview
```

This requests an internal-distribution APK. The CLI prints a build page URL
when the build is submitted; open it after completion and download the APK.
Alternatively, install it with Android Debug Bridge:

```powershell
adb install -r .\travelmate.apk
```

Replace the example path with the downloaded APK path. A direct download on an
Android device may require allowing installation from that browser or file
manager.

## Development APK

The `development` profile produces an internal development-client APK. It
requires the installed `expo-dev-client` dependency. After installing the
development build on a device, start the Metro server with:

```powershell
npx expo start
```

To request that build:

```powershell
npx eas-cli@latest build --platform android --profile development
```

## Production Android App Bundle

Add the same Supabase values to the EAS **production** environment, then build:

```powershell
npx eas-cli@latest build --platform android --profile production
```

The production profile creates an Android App Bundle (`.aab`) for store
distribution. It uses remote build-version management and increments the
developer-facing build version on production builds.

## Android signing credentials

For the first Android build, EAS can generate and securely manage the Android
keystore. The EAS-managed remote credential flow is the default; do not commit a
keystore or credentials file. Inspect or manage credentials with:

```powershell
npx eas-cli@latest credentials --platform android
```

Back up any signing credentials you manage yourself. Losing the signing key
after publishing can prevent updates to the existing Play Store application.

## Free-plan notes

Expo's Free plan currently includes up to 15 Android builds and 15 iOS builds
per month, with a low-priority build queue and a 45-minute build timeout. Free
builds may wait longer during busy periods. Build limits and plan terms can
change; check the current Expo pricing page before starting a build. Do not
upgrade or purchase a plan for these steps.

## Local Windows build troubleshooting

### App crashes during launch with `Failed to create an instance of androidx.work.impl.WorkDatabase`

**Failure reason:** This crash happens in Android native startup, before
Expo Router or the splash screen can render. A release/R8 build removed or
renamed WorkManager's Room database implementation or its reflection-required
dependencies. AndroidX Startup then failed while initializing
`WorkDatabase`, and Android terminated the app.

The obfuscated log names (`xx`, `n11`, and `cw7`) show that R8 minification
was active. The log excerpt does not include a lower-level Room or SQLite
exception, so do not troubleshoot this as an Expo screen or JavaScript error.

**Solution:** Keep the AndroidX WorkManager and Room classes in
`app.json` through the `expo-build-properties` plugin:

```json
[
  "expo-build-properties",
  {
    "android": {
      "extraProguardRules": "-keep class androidx.work.** { *; }\n-keep class * extends androidx.room.RoomDatabase\n-keep @androidx.room.Entity class *\n-keep class androidx.room.** { *; }"
    }
  }
]
```

Keep the existing Google UMP keep rule in the same `extraProguardRules`
value. After changing native build configuration:

1. Run `npx expo-doctor` and `npx expo install --fix`.
2. Create a new development or preview build; do not reuse an APK built before
   the R8 rules were added.
3. Install the new APK and verify that the splash screen reaches the expected
   onboarding, login, or home route.
4. Recheck the logcat output. It should no longer fail in
   `InitializationProvider` or `WorkDatabase`.

Do not edit generated `android/` files directly. Expo uses Continuous Native
Generation, so native rule changes belong in `app.json`.

### NDK is missing `source.properties`

If Gradle reports that
`%LOCALAPPDATA%\Android\Sdk\ndk\27.1.12297006` has no `source.properties`,
the local NDK installation is incomplete. In Android Studio, open **SDK
Manager → SDK Tools**, enable **Show Package Details**, and reinstall **NDK
(Side by side) 27.1.12297006**. Confirm that `source.properties` exists in the
NDK directory before rebuilding. Do not change the project's NDK version to
work around an incomplete SDK install.

### Ninja reports a filename longer than 260 characters

The Android SDK's CMake 3.22.1 ships Ninja 1.10.2, which can still fail on
long Windows paths even when the Windows `LongPathsEnabled` setting is on.
For this project, use Ninja 1.12.0 or newer (the verified build used 1.13.2):

1. Enable Windows long paths from an elevated PowerShell prompt, then restart
   Windows:

   ```powershell
   New-ItemProperty -Path 'HKLM:\SYSTEM\CurrentControlSet\Control\FileSystem' `
     -Name LongPathsEnabled -Value 1 -PropertyType DWord -Force
   ```

2. Download the Windows binary from the
   [official Ninja releases](https://github.com/ninja-build/ninja/releases)
   and place it at `C:\ninja\ninja.exe`.
3. Configure CMake to use the newer Ninja. This project applies the setting
   during prebuild with `plugins/with-windows-ninja.js`; the plugin adds these
   options inside `android.defaultConfig` only on Windows:

   ```gradle
   if (System.getProperty("os.name").toLowerCase().contains("windows")) {
       externalNativeBuild {
           cmake {
               arguments "-DCMAKE_MAKE_PROGRAM=C:/ninja/ninja.exe", "-DCMAKE_OBJECT_PATH_MAX=1024"
           }
       }
   }
   ```

4. Apply the config plugin to the existing native project without deleting
   local Android settings, remove the stale native CMake cache, and rebuild
   from the repository root:

   ```powershell
   npx expo prebuild --platform android --no-clean --no-install
   Remove-Item -Recurse -Force .\android\app\.cxx
   Set-Location .\android
   .\gradlew.bat assembleRelease -PreactNativeArchitectures=arm64-v8a
   ```

The plugin is the source of truth, so the setting is reapplied if Expo
regenerates the native project. The Ninja executable must remain at the
configured path. The architecture flag above produces an APK for ARM64 devices
such as the Vivo X300 Pro; omit it only when you need an APK for other Android
ABIs as well.

### Port 8081 is already in use

Accept Expo's prompt to use another Metro port, such as 8082. This is separate
from Gradle and is not itself a build failure.

Gradle's Kotlin/Android Gradle Plugin deprecation warnings and a hard-link
fallback to a slower copy are warnings, not the cause of a failed build.

## Runtime navigation loop during auth startup

If Metro reports `Maximum update depth exceeded` from Expo Router while auth is
loading, check that protected-route fallbacks do not redirect to each other
while both guards are false. In `src/app/_layout.tsx`, both protected groups
redirect to `/` during loading; after loading, they redirect to the appropriate
login or home route. Keep the index route available while auth initializes.

For AdMob's `Publisher misconfiguration` or “no form(s) configured” message,
follow the consent-message setup in [ADS-SETUP.md](./ADS-SETUP.md). Do not
disable consent checks to silence this error.
