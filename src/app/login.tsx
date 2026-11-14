import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';
import { useAuth } from '@/context/auth-context';

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to sign in. Please try again.';
}

export default function LoginScreen() {
  const { profileError, session, signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn(email, password);
      router.replace('/home' as any);
    } catch (signInError) {
      setError(getErrorMessage(signInError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <ScrollView
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      style={styles.screen}
    >
      <View style={styles.form}>
        <Text style={styles.title}>Welcome back</Text>
        <Text style={styles.subtitle}>Sign in to continue planning your trips.</Text>

        <Text style={styles.label}>Email</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          placeholder="you@example.com"
          style={styles.input}
        />

        <Text style={styles.label}>Password</Text>
        <TextInput
          value={password}
          onChangeText={setPassword}
          autoCapitalize="none"
          autoComplete="password"
          secureTextEntry
          placeholder="Your password"
          style={styles.input}
        />

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {!session && profileError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            Could not restore the saved session: {profileError}
          </Text>
        ) : null}

        <PrimaryButton
          title={isSubmitting ? 'Signing in…' : 'Sign In'}
          onPress={() => void handleLogin()}
          disabled={isSubmitting}
          style={styles.button}
        />

        <Pressable onPress={() => router.push('/signup' as any)} style={styles.linkButton}>
          <Text style={styles.linkText}>New to Travel Mate? Create an account</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { flexGrow: 1, justifyContent: 'center', padding: 24 },
  form: { backgroundColor: '#fff', borderRadius: 24, borderWidth: 1, borderColor: '#E5E7EB', padding: 22 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828' },
  subtitle: { color: '#667085', marginTop: 8, marginBottom: 22 },
  label: { color: '#475467', fontWeight: '600', marginBottom: 8, marginTop: 14 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#D0D5DD', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 12, color: '#101828' },
  error: { color: '#B42318', marginTop: 14, lineHeight: 20 },
  button: { marginTop: 20 },
  linkButton: { alignItems: 'center', paddingVertical: 16 },
  linkText: { color: '#155EEF', fontWeight: '600', textAlign: 'center' },
});
