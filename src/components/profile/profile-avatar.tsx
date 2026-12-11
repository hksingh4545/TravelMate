import { Image } from 'expo-image';
import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { useTheme } from '@/hooks/use-theme';
import { createProfilePhotoSignedUrl } from '@/services/profileService';

const SIGNED_URL_REFRESH_MS = 4 * 60 * 1000;
const RETRY_DELAY_MS = 30 * 1000;

type ProfileAvatarProps = {
  userId: string;
  fullName: string;
  avatarPath: string | null;
  previewUri?: string | null;
  size?: number;
  refreshToken?: number;
  onError?: (message: string | null) => void;
};

export function ProfileAvatar({
  userId,
  fullName,
  avatarPath,
  previewUri = null,
  size = 64,
  refreshToken = 0,
  onError,
}: ProfileAvatarProps) {
  const theme = useTheme();
  const [signedImage, setSignedImage] = useState<{ userId: string; path: string; url: string } | null>(
    null,
  );
  const [failedSignature, setFailedSignature] = useState<string | null>(null);
  const imageSignature = `${userId}|${avatarPath ?? ''}|${previewUri ?? ''}`;

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;

    if (!avatarPath || previewUri) return () => {
      active = false;
    };

    const refresh = async () => {
      try {
        const url = await createProfilePhotoSignedUrl(avatarPath);
        if (active) {
          setSignedImage({ userId, path: avatarPath, url });
          setFailedSignature(null);
          onError?.(null);
        }
        if (active) timer = setTimeout(refresh, SIGNED_URL_REFRESH_MS);
      } catch (error) {
        if (active) {
          onError?.(error instanceof Error ? error.message : 'Profile photo could not be loaded.');
          timer = setTimeout(refresh, RETRY_DELAY_MS);
        }
      }
    };

    void refresh();
    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [avatarPath, onError, previewUri, refreshToken, userId]);

  const signedUrl =
    signedImage?.userId === userId && signedImage.path === avatarPath ? signedImage.url : null;
  const imageUri = previewUri ?? signedUrl;
  const imageFailed = failedSignature === imageSignature;
  const showImage = Boolean(imageUri) && !imageFailed;
  const initials = fullName
    .trim()
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toLocaleUpperCase() ?? '')
    .join('');
  const sizeStyle = { width: size, height: size, borderRadius: size / 2 };

  return (
    <View
      accessibilityLabel={`${fullName || 'Traveler'} profile photo`}
      accessible
      style={[
        styles.avatar,
        sizeStyle,
        { backgroundColor: theme.backgroundSelected, borderColor: theme.border },
      ]}
    >
      {showImage && imageUri ? (
        <Image
          accessibilityLabel={`${fullName || 'Traveler'} profile photo`}
          cachePolicy="none"
          contentFit="cover"
          onError={() => {
            setFailedSignature(imageSignature);
            onError?.('Profile photo could not be displayed.');
          }}
          source={{ uri: imageUri }}
          style={[StyleSheet.absoluteFill, sizeStyle]}
        />
      ) : (
        <Text
          style={[
            styles.initials,
            { color: theme.primary, fontSize: Math.max(16, Math.round(size * 0.3)) },
          ]}
        >
          {initials || 'T'}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    borderWidth: 1,
    justifyContent: 'center',
    overflow: 'hidden',
  },
  initials: {
    fontWeight: '700',
  },
});
