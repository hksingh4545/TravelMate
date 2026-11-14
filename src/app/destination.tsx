import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { useTravel } from '@/context/travel-context';
import { destinations, formatPrice } from '@/data/travelData';

export default function DestinationScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const destination = destinations.find((item) => item.id === params.id) ?? destinations[0];
  const { isDestinationSaved, toggleSavedDestination } = useTravel();
  const [saveError, setSaveError] = useState<string | null>(null);

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <View style={styles.headerRow}>
        <Pressable onPress={() => router.back()} style={styles.backButton}>
          <Text style={styles.backText}>←</Text>
        </Pressable>
        <Pressable onPress={() => void toggleSavedDestination(destination.id).catch((error: unknown) =>
          setSaveError(error instanceof Error ? error.message : 'Destination could not be saved.'),
        )} style={styles.saveButton}>
          <Text style={styles.saveText}>{isDestinationSaved(destination.name, destination.location) ? '♥' : '♡'}</Text>
        </Pressable>
      </View>

      <Image source={{ uri: destination.image }} style={styles.image} />

      <View style={styles.infoCard}>
        {saveError ? <Text accessibilityRole="alert" style={styles.errorText}>{saveError}</Text> : null}
        <Text style={styles.name}>{destination.name}</Text>
        <Text style={styles.location}>{destination.location}</Text>

        <View style={styles.metaRow}>
          <Text style={styles.meta}>⭐ {destination.rating}</Text>
          <Text style={styles.meta}>({destination.reviews} reviews)</Text>
        </View>

        <View style={styles.priceRow}>
          <Text style={styles.price}>{formatPrice(destination.pricePerPerson)} </Text>
          <Text style={styles.person}>/ person</Text>
        </View>

        <Text style={styles.duration}>{destination.duration}</Text>
        <Text style={styles.description}>{destination.description}</Text>

        <Text style={styles.sectionTitle}>Included</Text>
        {destination.included.map((item) => (
          <View key={item} style={styles.includedRow}>
            <Text style={styles.check}>✓</Text>
            <Text style={styles.includedText}>{item}</Text>
          </View>
        ))}

        <Pressable onPress={() => router.push({ pathname: '/create-trip' as any, params: { destinationId: destination.id } })} style={styles.primaryButton}>
          <Text style={styles.primaryText}>Plan This Trip</Text>
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF2FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backText: { fontSize: 24, color: '#155EEF', fontWeight: '700' },
  saveButton: {
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#E5E7EB',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveText: { color: '#155EEF', fontSize: 22 },
  image: {
    width: '100%',
    height: 260,
    borderRadius: 24,
    marginBottom: 18,
  },
  infoCard: {
    backgroundColor: '#fff',
    borderRadius: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 18,
  },
  name: { fontSize: 28, fontWeight: '700', color: '#101828' },
  location: { fontSize: 16, color: '#667085', marginTop: 6 },
  metaRow: { flexDirection: 'row', marginTop: 12, gap: 12 },
  meta: { color: '#475467', fontWeight: '600' },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', marginTop: 16 },
  price: { fontSize: 26, fontWeight: '800', color: '#101828' },
  person: { color: '#667085' },
  duration: { marginTop: 12, color: '#155EEF', fontWeight: '600' },
  description: { marginTop: 12, color: '#475467', lineHeight: 22 },
  sectionTitle: { marginTop: 20, fontWeight: '700', fontSize: 18, color: '#101828' },
  includedRow: { flexDirection: 'row', alignItems: 'center', marginTop: 10 },
  check: { color: '#12B76A', fontWeight: '700', marginRight: 8 },
  includedText: { color: '#475467' },
  primaryButton: {
    backgroundColor: '#155EEF',
    borderRadius: 14,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 24,
  },
  primaryText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  errorText: { color: '#B42318', marginBottom: 10 },
});
