import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { placeImageAssets } from '@/data/place-image-assets';

type ImageVariant = 'trip' | 'destination' | 'place' | 'activity';

type DestinationImageProps = {
  accessibilityLabel: string;
  source?: string;
  variant?: ImageVariant;
  style?: StyleProp<ViewStyle>;
};

const fallbackSources: Record<ImageVariant, number> = {
  trip: require('../../assets/images/default-trip-cover.jpg'),
  destination: require('../../assets/images/default-destination-cover.jpg'),
  place: require('../../assets/images/default-destination-cover.jpg'),
  activity: require('../../assets/images/default-trip-cover.jpg'),
};

type ImageSourceState = {
  source: string;
  status: 'failed' | 'loaded';
};

const styles = StyleSheet.create({
  container: {
    overflow: 'hidden',
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  hiddenImage: {
    opacity: 0,
  },
});

export function DestinationImage({
  accessibilityLabel,
  source,
  variant = 'destination',
  style,
}: DestinationImageProps) {
  const [imageSourceState, setImageSourceState] = useState<ImageSourceState | null>(null);
  const normalizedSource = source?.trim() || null;
  const bundledSource = normalizedSource
    ? placeImageAssets[normalizedSource]
    : undefined;
  const validSource = normalizedSource && /^(https?:\/\/|file:\/\/|content:\/\/|data:image\/)/i.test(normalizedSource)
    ? normalizedSource
    : null;
  const currentSourceStatus = imageSourceState?.source === validSource
    ? imageSourceState.status
    : null;
  const remoteImageFailed = currentSourceStatus === 'failed';
  const remoteImageLoaded = currentSourceStatus === 'loaded';
  const showingRemoteImage = Boolean(
    !bundledSource && validSource && !remoteImageFailed,
  );

  return (
    <View style={[styles.container, style]}>
      <Image
        accessibilityLabel={accessibilityLabel}
        accessible={!remoteImageLoaded}
        contentFit="cover"
        source={bundledSource ?? fallbackSources[variant]}
        style={styles.image}
      />
      {showingRemoteImage && validSource ? (
        <Image
          accessibilityLabel={accessibilityLabel}
          accessible={remoteImageLoaded}
          contentFit="cover"
          onError={() => setImageSourceState({ source: validSource, status: 'failed' })}
          onLoad={() => setImageSourceState({ source: validSource, status: 'loaded' })}
          source={{ uri: validSource }}
          style={[styles.image, !remoteImageLoaded && styles.hiddenImage]}
          transition={200}
        />
      ) : null}
    </View>
  );
}
