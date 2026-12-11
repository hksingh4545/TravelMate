import { router } from 'expo-router';
import { useEffect, useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Screen } from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';
import { useTheme } from '@/hooks/use-theme';

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    content: {
      alignItems: 'center',
      flex: 1,
      justifyContent: 'center',
      padding: Spacing.four,
    },
    logoBubble: {
      alignItems: 'center',
      backgroundColor: theme.primary,
      borderRadius: Radii.hero,
      elevation: 8,
      height: 104,
      justifyContent: 'center',
      marginBottom: Spacing.four,
      shadowColor: theme.shadow,
      shadowOffset: { width: 0, height: 8 },
      shadowOpacity: 0.18,
      shadowRadius: 16,
      width: 104,
    },
    logoText: {
      color: theme.onPrimary,
      fontSize: 40,
    },
    title: {
      ...Typography.display,
      color: theme.text,
      textAlign: 'center',
    },
    subtitle: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.two,
      textAlign: 'center',
    },
  });
}

export default function SplashScreen() {
  const { session, isLoading } = useAuth();
  const { onboardingComplete, onboardingLoaded } = useTravel();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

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
    <Screen>
      <View style={styles.content}>
        <View style={styles.logoBubble}>
          <Text style={styles.logoText}>✈</Text>
        </View>
        <Text accessibilityRole="header" style={styles.title}>TravelMate</Text>
        <Text style={styles.subtitle}>Plan thoughtfully. Travel together.</Text>
      </View>
    </Screen>
  );
}
