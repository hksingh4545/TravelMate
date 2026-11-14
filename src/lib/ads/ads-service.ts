import mobileAds, {
  AdsConsent,
  AdsConsentPrivacyOptionsRequirementStatus,
} from 'react-native-google-mobile-ads';

let sdkInitialization: Promise<void> | null = null;

export async function initializeAdsAfterConsent(): Promise<boolean> {
  const consentInfo = await AdsConsent.gatherConsent();
  if (!consentInfo.canRequestAds) return false;

  if (!sdkInitialization) {
    sdkInitialization = mobileAds()
      .initialize()
      .then(() => undefined)
      .catch((error: unknown) => {
        sdkInitialization = null;
        throw error;
      });
  }

  await sdkInitialization;
  return true;
}

export async function getAdsPrivacyOptionsRequired(): Promise<boolean> {
  const consentInfo = await AdsConsent.getConsentInfo();
  return (
    consentInfo.privacyOptionsRequirementStatus ===
    AdsConsentPrivacyOptionsRequirementStatus.REQUIRED
  );
}

export async function showAdsPrivacyOptions(): Promise<void> {
  if (!(await getAdsPrivacyOptionsRequired())) return;

  await AdsConsent.showPrivacyOptionsForm();
}
