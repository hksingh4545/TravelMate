import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput } from 'react-native';

import { PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useAuth } from '@/context/auth-context';

export default function EditProfileScreen() {
  const { profile, session, updateProfile } = useAuth();
  const [name, setName] = useState(profile?.full_name ?? '');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) {
      setError('Name cannot be empty.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      await updateProfile(name);
      router.back();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Profile could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.title}>Edit Profile</Text>
      <Text style={styles.label}>Name</Text>
      <TextInput value={name} onChangeText={setName} style={styles.input} />

      <Text style={styles.label}>Email</Text>
      <TextInput value={session?.user.email ?? ''} editable={false} style={[styles.input, styles.readOnly]} />
      <Text style={styles.hint}>Email is managed by your sign-in account.</Text>

      {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
      <PrimaryButton title={saving ? 'Saving…' : 'Save Changes'} onPress={() => void handleSave()} disabled={saving} />
      <SecondaryButton title="Cancel" onPress={() => router.back()} style={styles.cancel} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 20 },
  label: { marginBottom: 8, marginTop: 16, color: '#475467', fontWeight: '600' },
  input: { backgroundColor: '#fff', borderRadius: 12, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 14, paddingVertical: 12, fontSize: 16, color: '#101828' },
  readOnly: { color: '#667085', backgroundColor: '#F2F4F7' },
  hint: { marginTop: 6, color: '#667085', fontSize: 12 },
  error: { marginVertical: 14, color: '#B42318' },
  cancel: { marginTop: 12 },
});
