import { useEffect, useState } from 'react';
import { LayoutChangeEvent, StyleSheet, View } from 'react-native';
import {
  BannerAd as GoogleBannerAd,
  BannerAdSize,
  TestIds,
} from 'react-native-google-mobile-ads';

import { initializeAdsAfterConsent } from '@/lib/ads/ads-service';

export function BannerAd() {
  const [canRequestAds, setCanRequestAds] = useState(false);
  const [hasFailed, setHasFailed] = useState(false);
  const [width, setWidth] = useState(0);
  const adUnitId = __DEV__
    ? TestIds.ADAPTIVE_BANNER
    : process.env.EXPO_PUBLIC_ADMOB_BANNER_ID;

  useEffect(() => {
    let active = true;

    void initializeAdsAfterConsent()
      .then((allowed) => {
        if (active) setCanRequestAds(allowed);
      })
      .catch((error: unknown) => {
        if (!active) return;
        console.error('Could not initialize ads after consent.', error);
      });

    return () => {
      active = false;
    };
  }, []);

  const handleLayout = (event: LayoutChangeEvent) => {
    setWidth(Math.floor(event.nativeEvent.layout.width));
  };

  if (!canRequestAds || !adUnitId || hasFailed) return null;

  return (
    <View onLayout={handleLayout} style={styles.container}>
      {width > 0 ? (
        <GoogleBannerAd
          unitId={adUnitId}
          size={BannerAdSize.INLINE_ADAPTIVE_BANNER}
          width={width}
          maxHeight={100}
          onAdFailedToLoad={(error) => {
            console.warn('Banner ad failed to load; hiding the placement.', error);
            setHasFailed(true);
          }}
        />
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'stretch',
    alignItems: 'center',
    marginVertical: 16,
  },
});
