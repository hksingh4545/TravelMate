import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomTabBar, ConfirmationModal, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';

export default function PlacesScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, places, placesState, refreshPlaces, addPlace, deletePlace, toggleFavoritePlace, toggleVisitedPlace, toggleSavedPlace } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const visiblePlaces = params.tripId
    ? places.filter((item) => item.tripId === params.tripId)
    : places.filter((item) => item.tripId === null && item.isSaved);
  const [name, setName] = useState('');
  const [location, setLocation] = useState('');
  const [actionError, setActionError] = useState<string | null>(null);
  const [placeToDelete, setPlaceToDelete] = useState<string | null>(null);

  const handleAddPlace = async () => {
    setActionError(null);
    if (!name.trim() || !location.trim()) {
      setActionError('Enter both a place name and location.');
      return;
    }
    if (params.tripId && !trip) {
      setActionError('The selected trip could not be found.');
      return;
    }
    try {
      await addPlace({
        tripId: params.tripId ?? null,
        name: name.trim(),
        location: location.trim(),
        category: 'OTHER',
        isSaved: !params.tripId,
      });
      setName('');
      setLocation('');
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Place could not be saved.');
    }
  };

  const confirmDeletePlace = async () => {
    if (!placeToDelete) return;
    setActionError(null);
    try {
      await deletePlace(placeToDelete);
      setPlaceToDelete(null);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Place could not be deleted.');
      setPlaceToDelete(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Places to Visit</Text>
        {placesState.loading ? <Text style={styles.infoText}>Loading places…</Text> : null}
        {placesState.error ? (
          <View style={styles.placeCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>{placesState.error}</Text>
            <PrimaryButton title="Retry" onPress={() => void refreshPlaces().catch(() => undefined)} />
          </View>
        ) : null}
        {!placesState.loading && !placesState.error && visiblePlaces.length === 0 ? (
          <Text style={styles.infoText}>{params.tripId ? 'No places added to this trip yet.' : 'No saved places yet.'}</Text>
        ) : null}
        {visiblePlaces.map((place) => (
          <View key={place.id} style={styles.placeCard}>
            <View>
              <Text style={styles.placeName}>{place.name}</Text>
              <Text style={styles.placeLocation}>{place.location}</Text>
            </View>
            <View style={styles.actions}>
              <Pressable onPress={() => void (params.tripId ? toggleFavoritePlace(place.id) : toggleSavedPlace(place.id)).catch((error: unknown) => setActionError(error instanceof Error ? error.message : 'Place could not be updated.'))}>
                <Text style={styles.heart}>{params.tripId ? (place.isFavorite ? '♥' : '♡') : (place.isSaved ? '♥' : '♡')}</Text>
              </Pressable>
              <Pressable onPress={() => void toggleVisitedPlace(place.id).catch((error: unknown) => setActionError(error instanceof Error ? error.message : 'Place could not be updated.'))}>
                <Text style={styles.actionText}>{place.isVisited ? 'Visited' : 'Visit'}</Text>
              </Pressable>
              <Pressable onPress={() => setPlaceToDelete(place.id)}>
                <Text style={styles.deleteText}>Delete</Text>
              </Pressable>
            </View>
          </View>
        ))}

        <Text style={styles.label}>Place name</Text>
        <TextInput value={name} onChangeText={setName} style={styles.input} />
        <Text style={styles.label}>Location</Text>
        <TextInput value={location} onChangeText={setLocation} style={styles.input} />

        {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
        <PrimaryButton title="Save Place" onPress={() => void handleAddPlace()} style={styles.button} />
        <SecondaryButton title="Back" onPress={() => router.back()} style={styles.button} />
      </ScrollView>
      <BottomTabBar active="trips" />
      <ConfirmationModal
        visible={placeToDelete !== null}
        title="Delete place?"
        message="This place will be removed from your saved trip information."
        primaryText="Delete"
        secondaryText="Cancel"
        onPrimary={() => void confirmDeletePlace()}
        onSecondary={() => setPlaceToDelete(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 18 },
  placeCard: { backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', padding: 16, marginBottom: 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  placeName: { fontSize: 18, fontWeight: '700', color: '#101828' },
  placeLocation: { color: '#667085', marginTop: 4 },
  heart: { fontSize: 22, color: '#155EEF' },
  label: { fontWeight: '700', color: '#475467', marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#101828' },
  button: { marginTop: 16 },
  actions: { alignItems: 'flex-end', gap: 6 },
  actionText: { color: '#155EEF', fontWeight: '600', fontSize: 12 },
  deleteText: { color: '#B42318', fontWeight: '600', fontSize: 12 },
  infoText: { color: '#667085', marginVertical: 12 },
  errorText: { color: '#B42318', marginBottom: 8 },
});
