import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';
import { useAuth } from '@/context/auth-context';

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unable to create your account. Please try again.';
}

export default function SignupScreen() {
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSignup = async () => {
    setError(null);
    setNotice(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setError('Enter your name, email, and password.');
      return;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    setIsSubmitting(true);
    try {
      const signedIn = await signUp(email, password, fullName);
      if (signedIn) {
        router.replace('/home' as any);
      } else {
        setNotice('Account created. Check your email to confirm your address, then sign in.');
      }
    } catch (signUpError) {
      setError(getErrorMessage(signUpError));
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
        <Text style={styles.title}>Create account</Text>
        <Text style={styles.subtitle}>Start organizing your next trip.</Text>

        <Text style={styles.label}>Full name</Text>
        <TextInput
          value={fullName}
          onChangeText={setFullName}
          autoComplete="name"
          placeholder="Your name"
          style={styles.input}
        />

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
          autoComplete="new-password"
          secureTextEntry
          placeholder="At least 6 characters"
          style={styles.input}
        />

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        {notice ? <Text accessibilityRole="alert" style={styles.notice}>{notice}</Text> : null}

        <PrimaryButton
          title={isSubmitting ? 'Creating account…' : 'Create Account'}
          onPress={() => void handleSignup()}
          disabled={isSubmitting}
          style={styles.button}
        />

        <Pressable onPress={() => router.replace('/login' as any)} style={styles.linkButton}>
          <Text style={styles.linkText}>Already have an account? Sign in</Text>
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
  notice: { color: '#067647', marginTop: 14, lineHeight: 20 },
  button: { marginTop: 20 },
  linkButton: { alignItems: 'center', paddingVertical: 16 },
  linkText: { color: '#155EEF', fontWeight: '600', textAlign: 'center' },
});
