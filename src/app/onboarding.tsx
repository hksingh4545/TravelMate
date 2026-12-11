import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DestinationImage } from '@/components/destination-image';
import {
  Card,
  PrimaryButton,
  Screen,
  StatusBadge,
} from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useTravel } from '@/context/travel-context';
import { useTheme } from '@/hooks/use-theme';

const slides = [
  {
    title: 'Discover places worth the journey',
    subtitle: 'Find thoughtful destinations for your next escape.',
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
  },
  {
    title: 'Bring every detail together',
    subtitle: 'Keep your plans, places, and budget in one calm space.',
    image:
      'https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80',
  },
  {
    title: 'Make room for shared memories',
    subtitle: 'Plan together and enjoy the journey as a group.',
    image:
      'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1200&q=80',
  },
];

const styles = StyleSheet.create({
  content: {
    alignItems: 'center',
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.medium,
  },
  card: {
    alignSelf: 'center',
    gap: Spacing.three,
    maxWidth: 560,
    padding: Spacing.medium,
    width: '100%',
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  skip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.two,
  },
  image: {
    borderRadius: Radii.large,
    height: 300,
    width: '100%',
  },
  title: {
    ...Typography.headline,
    textAlign: 'center',
  },
  subtitle: {
    ...Typography.body,
    textAlign: 'center',
  },
  dots: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.two,
    justifyContent: 'center',
    paddingVertical: Spacing.two,
  },
  dot: {
    borderRadius: Radii.pill,
    height: 8,
    width: 8,
  },
});

export default function OnboardingScreen() {
  const params = useLocalSearchParams<{ step?: string }>();
  const step = Number(params.step ?? '1');
  const currentStep = Math.min(Math.max(step, 1), 3);
  const { setOnboardingComplete } = useTravel();
  const theme = useTheme();
  const slide = slides[currentStep - 1];

  const handleSkip = async () => {
    await setOnboardingComplete(true);
    router.replace('/login' as any);
  };

  const handleNext = () => {
    if (currentStep < 3) {
      router.push({ pathname: '/onboarding' as any, params: { step: String(currentStep + 1) } });
    }
  };

  const handleFinish = async () => {
    await setOnboardingComplete(true);
    router.replace('/login' as any);
  };

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
    >
      <Card style={styles.card}>
        <View style={styles.headerRow}>
          <StatusBadge label={`Step ${currentStep} of 3`} tone="brand" />
          <Pressable
            accessibilityLabel="Skip onboarding"
            accessibilityRole="button"
            onPress={() => void handleSkip()}
            style={styles.skip}
          >
            <Text style={[Typography.label, { color: theme.textSecondary }]}>Skip</Text>
          </Pressable>
        </View>
        <DestinationImage
          accessibilityLabel={`${slide.title} illustration`}
          source={slide.image}
          style={styles.image}
          variant="destination"
        />
        <Text accessibilityRole="header" style={[styles.title, { color: theme.text }]}>
          {slide.title}
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          {slide.subtitle}
        </Text>
        <View accessibilityLabel={`Onboarding step ${currentStep} of 3`} style={styles.dots}>
          {slides.map((_, index) => (
            <View
              key={index}
              style={[
                styles.dot,
                { backgroundColor: currentStep - 1 === index ? theme.primary : theme.borderStrong },
              ]}
            />
          ))}
        </View>
        <PrimaryButton
          onPress={() => void (currentStep === 3 ? handleFinish() : handleNext())}
          title={currentStep === 3 ? 'Get started' : 'Continue'}
        />
      </Card>
    </Screen>
  );
}
