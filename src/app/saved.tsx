import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { destinations } from '@/data/travelData';

export default function SavedPlacesScreen() {
  const { places, placesState, refreshPlaces, toggleSavedPlace } = useTravel();
  const saved = places.filter((place) => place.tripId === null && place.isSaved);
  const [actionError, setActionError] = useState<string | null>(null);

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Saved Places</Text>

        {placesState.loading ? <Text style={styles.emptyText}>Loading saved places…</Text> : null}
        {placesState.error ? (
          <View style={styles.emptyState}>
            <Text accessibilityRole="alert" style={styles.errorText}>{placesState.error}</Text>
            <PrimaryButton title="Retry" onPress={() => void refreshPlaces().catch(() => undefined)} />
          </View>
        ) : null}
        {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
        {!placesState.loading && !placesState.error && saved.length === 0 ? (
          <View style={styles.emptyState}>
            <Text style={styles.emptyText}>No saved destinations yet.</Text>
            <PrimaryButton title="Explore Destinations" onPress={() => router.replace('/home' as any)} />
          </View>
        ) : (
          saved.map((place) => {
            const catalogueDestination = destinations.find((destination) =>
              destination.name.toLowerCase() === place.name.toLowerCase() &&
              destination.location.toLowerCase() === place.location.toLowerCase(),
            );
            return (
              <View key={place.id} style={styles.placeCard}>
                {catalogueDestination ? <Image source={{ uri: catalogueDestination.image }} style={styles.placeImage} /> : null}
                <View style={styles.placeBody}>
                  <Text style={styles.placeName}>{place.name}</Text>
                  <Text style={styles.placeLocation}>{place.location}</Text>
                  {place.description ? <Text style={styles.placeDescription}>{place.description}</Text> : null}
                  {catalogueDestination ? (
                    <Pressable onPress={() => router.push({ pathname: '/destination' as any, params: { id: catalogueDestination.id } })}>
                      <Text style={styles.actionText}>View destination</Text>
                    </Pressable>
                  ) : null}
                  <Pressable onPress={() => void toggleSavedPlace(place.id).catch((error: unknown) =>
                    setActionError(error instanceof Error ? error.message : 'Place could not be updated.'),
                  )}>
                    <Text style={styles.unsaveText}>Remove from saved</Text>
                  </Pressable>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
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
  title: {
    fontSize: 28,
    fontWeight: '700',
    color: '#101828',
    marginBottom: 18,
  },
  emptyState: {
    backgroundColor: '#fff',
    borderRadius: 18,
    padding: 24,
    borderWidth: 1,
    borderColor: '#E5E7EB',
  },
  emptyText: {
    color: '#667085',
    fontSize: 16,
    marginBottom: 16,
  },
  errorText: { color: '#B42318', marginBottom: 12 },
  placeCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 16 },
  placeImage: { width: '100%', height: 150 },
  placeBody: { padding: 16 },
  placeName: { fontSize: 18, fontWeight: '700', color: '#101828' },
  placeLocation: { color: '#667085', marginTop: 4 },
  placeDescription: { color: '#475467', marginTop: 8 },
  actionText: { color: '#155EEF', fontWeight: '600', marginTop: 12 },
  unsaveText: { color: '#B42318', fontWeight: '600', marginTop: 12 },
});
