# AdMob setup

## Development setup

Travel Mate uses `react-native-google-mobile-ads` with its Expo config plugin.
The native module does not run in Expo Go; use the existing EAS `development`
profile to install a development-client build.

In development builds, the banner uses the library's platform-specific
`TestIds.ADAPTIVE_BANNER`. It never uses a production ad unit ID while
`__DEV__` is true. The App IDs in the Expo config plugin are separate from ad
unit IDs; verify that each App ID belongs to the intended AdMob app. Release
builds only show a banner when `EXPO_PUBLIC_ADMOB_BANNER_ID` is configured.

Before testing, configure the required consent messages in AdMob's **Privacy &
messaging** settings. Consent is gathered before the ads SDK is initialized,
and the UMP privacy-options entry is available in Settings when Google
indicates it is required. The Android ProGuard keep rule is configured for
release builds.

If the app logs `Publisher misconfiguration: ... no form(s) configured for the
input app ID`, create and publish a consent message in AdMob **Privacy &
messaging** for the Android app whose App ID is configured in `app.json`.
Confirm the message is available for the regions where consent is required.
This is an AdMob account configuration issue, not a native build failure. The
app intentionally does not request ads when consent gathering fails; do not
bypass the consent gate to hide the error.

The Google Mobile Ads Gradle warning about a missing `android_app_id` can be
ignored when the `react-native-google-mobile-ads` Expo config plugin is
configured in `app.json`; the plugin uses its `androidAppId` option.

If an Android release build crashes before JavaScript loads with
`Failed to create an instance of androidx.work.impl.WorkDatabase`, R8 has
removed or renamed reflection-required AndroidX WorkManager/Room classes. The
project keeps those classes with the `extraProguardRules` setting in
`app.json`. Rebuild and reinstall a fresh native APK after any
configuration change. This is separate from AdMob consent configuration; see
[ANDROID-DEPLOYMENT.md](./ANDROID-DEPLOYMENT.md) for the diagnosis and rebuild
steps.

Build and install the development APK:

```powershell
npx eas-cli@latest build --platform android --profile development
npx expo start --dev-client
```

Install the APK produced by EAS on a physical Android device, then open the
development build while Metro is running. Verify that:

- Any required UMP consent form appears before an ad request.
- The Home screen banner is labeled as a test ad.
- Login, signup, onboarding, and other authentication screens show no ads.
- Denying ad requests or a failed banner load does not block the app or leave a
  broken ad slot.
- The Settings privacy-options entry appears when UMP requires it.

## Production configuration

Before creating a production build:

1. Create an AdMob app for each platform and verify that the App IDs in the
   `react-native-google-mobile-ads` plugin configuration in `app.json` match
   those apps. Do not mix test and production App IDs.
2. Create a banner ad unit and set `EXPO_PUBLIC_ADMOB_BANNER_ID` in the EAS
   **production** environment. This is a public ad-unit identifier, not a
   credential. Do not put service-account keys or other secrets in an
   `EXPO_PUBLIC_` variable.
3. Keep production IDs out of development and preview environments. Development
   builds use Google's test ad unit IDs; never click production ads while
   testing.
4. Review the applicable consent messages and ad disclosures in AdMob and the
   Play Console before release.

Changing the plugin App IDs requires a new native build. Rewarded, interstitial,
and native placements should reuse the shared consent-gated initialization in
`src/lib/ads/ads-service.ts` when those formats are added.
