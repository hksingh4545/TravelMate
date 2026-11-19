import { router } from 'expo-router';
import { useEffect } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';

export default function SplashScreen() {
  const { session, isLoading } = useAuth();
  const { onboardingComplete, onboardingLoaded } = useTravel();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (isLoading || !onboardingLoaded) return;

    const timer = setTimeout(() => {
      if (session) {
        router.replace('/home' as any);
      } else if (onboardingComplete) {
        router.replace('/login' as any);
      } else {
        router.replace('/onboarding?step=1' as any);
      }
    }, 1800);

    return () => clearTimeout(timer);
  }, [isLoading, onboardingComplete, onboardingLoaded, session]);

  return (
    <View
      style={[
        styles.container,
        {
          paddingTop: insets.top,
          paddingBottom: insets.bottom,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View style={styles.logoBubble}>
        <Text style={styles.logoText}>✈</Text>
      </View>
      <Text style={styles.title}>Travel Mate</Text>
      <Text style={styles.subtitle}>Plan • Explore • Travel Together</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    justifyContent: 'center',
    alignItems: 'center',
  },
  logoBubble: {
    width: 108,
    height: 108,
    borderRadius: 30,
    backgroundColor: '#155EEF',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 18,
    shadowColor: '#155EEF',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 12 },
  },
  logoText: {
    fontSize: 40,
    color: '#fff',
  },
  title: {
    fontSize: 34,
    fontWeight: '700',
    color: '#101828',
  },
  subtitle: {
    marginTop: 8,
    color: '#667085',
    fontSize: 15,
  },
});
