export async function initializeAdsAfterConsent(): Promise<boolean> {
  return false;
}

export async function getAdsPrivacyOptionsRequired(): Promise<boolean> {
  return false;
}

export function showAdsPrivacyOptions(): Promise<void> {
  return Promise.resolve();
}
