import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SymbolView } from 'expo-symbols';

import { ProfileAvatar } from '@/components/profile/profile-avatar';
import {
  ConfirmationDialog,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SecondaryButton,
  TextInput,
} from '@/components/ui/design-system';
import { Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTheme } from '@/hooks/use-theme';
import type { ProfileFields } from '@/services/profileService';
import { processProfileImage, type ProcessedProfileImage } from '@/utils/profile-image';

export default function EditProfileScreen() {
  const {
    profile,
    session,
    updateProfile,
    saveProfilePhoto,
    deletePhoto,
  } = useAuth();
  const theme = useTheme();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [bio, setBio] = useState(profile?.bio ?? '');
  const [homeCity, setHomeCity] = useState(profile?.home_city ?? '');
  const [preparedPhoto, setPreparedPhoto] = useState<ProcessedProfileImage | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [removeDialogVisible, setRemoveDialogVisible] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [cleanupWarning, setCleanupWarning] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [saving, setSaving] = useState(false);
  const email = session?.user.email ?? '';
  const displayName = name.trim() || profile?.full_name || 'Traveler';
  const handlePhotoError = useCallback((message: string | null) => {
    setError(message);
  }, []);

  const choosePhoto = async (source: 'camera' | 'library') => {
    setError(null);
    setProcessing(true);
    try {
      if (source === 'camera' && Platform.OS !== 'web') {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          throw new Error('Camera permission is needed to take a profile photo.');
        }
      }

      const result =
        source === 'camera'
          ? await ImagePicker.launchCameraAsync({
              allowsEditing: true,
              aspect: [1, 1],
              mediaTypes: ['images'],
              quality: 1,
            })
          : await ImagePicker.launchImageLibraryAsync({
              allowsEditing: true,
              aspect: [1, 1],
              mediaTypes: ['images'],
              quality: 1,
            });

      if (result.canceled) return;
      const uri = result.assets[0]?.uri;
      if (!uri) throw new Error('The selected photo could not be opened.');

      const image = await processProfileImage(uri);
      setPreparedPhoto(image);
      setRemovePhoto(false);
      setCleanupWarning(null);
    } catch (selectionError) {
      setError(
        selectionError instanceof Error
          ? selectionError.message
          : 'The selected photo could not be prepared.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const confirmPhotoRemoval = () => {
    setPreparedPhoto(null);
    setRemovePhoto(Boolean(profile?.avatar_path));
    setRemoveDialogVisible(false);
    setError(null);
    setCleanupWarning(null);
  };

  const handleSave = async () => {
    setError(null);
    setCleanupWarning(null);
    setSaving(true);
    try {
      const fields: ProfileFields = { fullName: name, bio, homeCity };
      await updateProfile(fields);

      let photoResult: { cleanupWarning: string | null } | null = null;
      if (preparedPhoto) {
        photoResult = await saveProfilePhoto(preparedPhoto);
        setPreparedPhoto(null);
      } else if (removePhoto) {
        photoResult = await deletePhoto();
        setRemovePhoto(false);
      }

      if (photoResult?.cleanupWarning) {
        setCleanupWarning(photoResult.cleanupWarning);
        return;
      }
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Profile could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen edges={['top', 'left', 'right']} style={styles.screen}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <ScreenHeader onBack={() => router.back()} title="Edit your profile" />

        <View style={styles.photoSection}>
          <ProfileAvatar
            avatarPath={removePhoto ? null : profile?.avatar_path ?? null}
            fullName={displayName}
            onError={handlePhotoError}
            previewUri={preparedPhoto?.previewUri}
            size={112}
            userId={session?.user.id ?? ''}
          />
          <Text style={[Typography.bodySmall, { color: theme.textSecondary, textAlign: 'center' }]}>
            Choose a clear, square photo. It will be resized to 512 × 512 pixels.
          </Text>
          <View style={styles.photoActions}>
            <SecondaryButton
              disabled={processing || saving}
              onPress={() => void choosePhoto('library')}
              title={processing ? 'Preparing…' : 'Choose photo'}
            />
            <SecondaryButton
              disabled={processing || saving}
              leadingIcon={
                <SymbolView
                  name={{ ios: 'camera', android: 'photo_camera' }}
                  size={18}
                  tintColor={theme.primary}
                />
              }
              onPress={() => void choosePhoto('camera')}
              title="Take photo"
            />
          </View>
          {profile?.avatar_path || preparedPhoto ? (
            <SecondaryButton
              disabled={processing || saving}
              onPress={() => setRemoveDialogVisible(true)}
              style={styles.removePhoto}
              title="Remove photo"
            />
          ) : null}
          <Text style={[Typography.caption, { color: theme.textMuted, textAlign: 'center' }]}>
            Visible to you and members of your eligible shared trips.
          </Text>
        </View>

        <TextInput
          autoCapitalize="words"
          label="Name"
          onChangeText={setName}
          placeholder="Your name"
          returnKeyType="next"
          value={name}
        />
        <TextInput
          editable={false}
          hint="Email is managed by your sign-in account."
          label="Email"
          value={email}
        />
        <TextInput
          label="Bio"
          maxLength={160}
          multiline
          onChangeText={setBio}
          placeholder="A little about how you like to travel"
          style={styles.bioInput}
          textAlignVertical="top"
          value={bio}
        />
        <Text style={[Typography.caption, styles.counter, { color: theme.textMuted }]}>
          {Array.from(bio).length}/160
        </Text>
        <TextInput
          autoCapitalize="words"
          label="Home city"
          maxLength={100}
          onChangeText={setHomeCity}
          placeholder="Where your journey begins"
          value={homeCity}
        />
        <Text style={[Typography.caption, styles.counter, { color: theme.textMuted }]}>
          {Array.from(homeCity).length}/100
        </Text>

        {error ? (
          <Text accessibilityRole="alert" style={[Typography.bodySmall, { color: theme.danger }]}>
            {error}
          </Text>
        ) : null}
        {cleanupWarning ? (
          <View
            accessibilityLiveRegion="polite"
            style={[styles.warning, { backgroundColor: theme.warningSurface }]}
          >
            <Text style={[Typography.bodySmall, { color: theme.onWarningSurface }]}>
              {cleanupWarning}
            </Text>
            <SecondaryButton onPress={() => router.back()} title="Done" style={styles.doneButton} />
          </View>
        ) : null}

        <PrimaryButton
          disabled={processing}
          loading={saving}
          onPress={() => void handleSave()}
          style={styles.saveButton}
          title={saving ? 'Saving…' : 'Save changes'}
        />
        <SecondaryButton
          disabled={saving || processing}
          onPress={() => router.back()}
          title="Cancel"
        />
      </ScrollView>

      <ConfirmationDialog
        cancelLabel="Keep photo"
        confirmLabel="Remove photo"
        destructive
        message="Your profile photo will no longer be visible to trip members."
        onCancel={() => setRemoveDialogVisible(false)}
        onConfirm={confirmPhotoRemoval}
        title="Remove profile photo?"
        visible={removeDialogVisible}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: {
    alignSelf: 'center',
    gap: Spacing.three,
    maxWidth: 680,
    padding: Spacing.medium,
    paddingBottom: Spacing.six,
    width: '100%',
  },
  photoSection: { alignItems: 'center', gap: Spacing.three, paddingVertical: Spacing.two },
  photoActions: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.two, justifyContent: 'center' },
  removePhoto: { borderColor: 'transparent' },
  bioInput: { minHeight: 112, paddingTop: Spacing.three },
  counter: { alignSelf: 'flex-end', marginTop: -Spacing.two },
  warning: { borderRadius: 12, gap: Spacing.two, padding: Spacing.three },
  doneButton: { alignSelf: 'flex-start' },
  saveButton: { marginTop: Spacing.three },
});
