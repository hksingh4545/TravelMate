import { router, useLocalSearchParams } from 'expo-router';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';

import { useTravel } from '@/context/travel-context';

const slides = [
  {
    title: 'Discover Amazing Destinations',
    subtitle: 'Explore the world with Travel Mate',
    image:
      'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80',
  },
  {
    title: 'Plan Your Trip',
    subtitle: 'Find the best places and build your itinerary',
    image:
      'https://images.unsplash.com/photo-1521295121783-8a321d551ad2?auto=format&fit=crop&w=1200&q=80',
  },
  {
    title: 'Travel Together',
    subtitle: 'Share your journey with loved ones and book smoothly',
    image:
      'https://images.unsplash.com/photo-1516483638261-f4dbaf036963?auto=format&fit=crop&w=1200&q=80',
  },
];

export default function OnboardingScreen() {
  const params = useLocalSearchParams<{ step?: string }>();
  const step = Number(params.step ?? '1');
  const currentStep = Math.min(Math.max(step, 1), 3);
  const { setOnboardingComplete } = useTravel();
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
    <View style={styles.page}>
      <View style={styles.card}>
        <View style={styles.headerRow}>
          <Text style={styles.badge}>Step {currentStep} / 3</Text>
          <Pressable onPress={handleSkip}>
            <Text style={styles.skipText}>Skip</Text>
          </Pressable>
        </View>

        <Image source={{ uri: slide.image }} style={styles.image} />

        <Text style={styles.title}>{slide.title}</Text>
        <Text style={styles.subtitle}>{slide.subtitle}</Text>

        <View style={styles.dots}>
          {slides.map((_, index) => (
            <View
              key={index}
              style={[styles.dot, currentStep - 1 === index ? styles.dotActive : styles.dotMuted]}
            />
          ))}
        </View>

        <Pressable onPress={currentStep === 3 ? handleFinish : handleNext} style={styles.primaryButton}>
          <Text style={styles.primaryText}>{currentStep === 3 ? 'Get Started' : 'Next →'}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    padding: 20,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: '#fff',
    borderRadius: 30,
    padding: 18,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    shadowColor: '#000',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  badge: {
    fontSize: 12,
    color: '#155EEF',
    backgroundColor: '#EAF2FF',
    borderRadius: 99,
    paddingHorizontal: 10,
    paddingVertical: 5,
    fontWeight: '700',
  },
  skipText: {
    color: '#667085',
    fontWeight: '600',
  },
  image: {
    width: '100%',
    height: 320,
    borderRadius: 22,
    marginBottom: 20,
  },
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#101828',
    marginBottom: 8,
    textAlign: 'center',
  },
  subtitle: {
    color: '#667085',
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 18,
  },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
    marginBottom: 20,
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
  },
  dotActive: { backgroundColor: '#155EEF' },
  dotMuted: { backgroundColor: '#DBEAFE' },
  primaryButton: {
    backgroundColor: '#155EEF',
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
  },
  primaryText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '700',
  },
});
