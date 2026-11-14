import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';

import { ConfirmationModal, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { formatCurrency, formatDateRange } from '@/data/travelData';

export default function TripDetailsScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, tripsState, itinerary, deleteTrip, expenseTotals } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const [showDelete, setShowDelete] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const tripItinerary = trip ? itinerary.filter((item) => item.tripId === trip.id) : [];
  const totalExpenses = trip ? expenseTotals(trip.id).total : 0;
  const remainingBudget = trip ? trip.estimatedBudget - totalExpenses : 0;

  const handleDelete = async () => {
    if (!trip) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteTrip(trip.id);
      setShowDelete(false);
      router.replace('/home' as any);
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Trip could not be deleted.');
    } finally {
      setDeleting(false);
    }
  };

  if (!trip) {
    return (
      <View style={styles.screen}>
        <View style={styles.content}>
          <Text style={styles.title}>{tripsState.loading ? 'Loading trip…' : 'Trip not found'}</Text>
          {tripsState.error ? <Text style={styles.error}>{tripsState.error}</Text> : null}
          <SecondaryButton title="Back to Trips" onPress={() => router.replace('/trips' as any)} />
        </View>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.content} style={styles.screen}>
      <Text style={styles.title}>{trip.title}</Text>
      <View style={styles.headerCard}>
        <Text style={styles.destination}>{trip.destination}</Text>
        <Text style={styles.meta}>{trip.country}</Text>
        <Text style={styles.meta}>{formatDateRange(trip.startDate, trip.endDate)}</Text>
        <Text style={styles.meta}>{trip.travelers} travelers</Text>
        <Text style={styles.meta}>Budget: {formatCurrency(trip.estimatedBudget, trip.currency)}</Text>
        <Text style={styles.meta}>{trip.description}</Text>
      </View>

      <View style={styles.quickGrid}>
        <PrimaryButton title="Edit" onPress={() => router.push({ pathname: '/edit-trip' as any, params: { tripId: trip.id } })} style={styles.button} />
        <SecondaryButton title="Delete" onPress={() => setShowDelete(true)} style={styles.button} />
      </View>

      <View style={styles.actionsGrid}>
        <PrimaryButton title="Itinerary" onPress={() => router.push({ pathname: '/itinerary' as any, params: { tripId: trip.id } })} style={styles.button} />
        <PrimaryButton title="Places to Visit" onPress={() => router.push({ pathname: '/places' as any, params: { tripId: trip.id } })} style={styles.button} />
        <PrimaryButton title="Budget & Expenses" onPress={() => router.push({ pathname: '/budget' as any, params: { tripId: trip.id } })} style={styles.button} />
      </View>

      <View style={styles.summaryCard}>
        <Text style={styles.summaryTitle}>Trip Summary</Text>
        <Text style={styles.summaryRow}>Planned budget: {formatCurrency(trip.estimatedBudget, trip.currency)}</Text>
        <Text style={styles.summaryRow}>Expenses: {formatCurrency(totalExpenses, trip.currency)}</Text>
        <Text style={styles.summaryRow}>Remaining: {formatCurrency(remainingBudget, trip.currency)}</Text>
        <Text style={styles.summaryRow}>Itinerary days: {tripItinerary.length}</Text>
      </View>
      {actionError ? <Text accessibilityRole="alert" style={styles.error}>{actionError}</Text> : null}

      <SecondaryButton title="Back" onPress={() => router.back()} style={styles.backButton} />

      <ConfirmationModal
        visible={showDelete}
        title="Delete trip?"
        message="This will remove the trip, itinerary, places, and expenses."
        primaryText={deleting ? 'Deleting…' : 'Confirm Delete'}
        secondaryText="Cancel"
        onPrimary={() => void handleDelete()}
        onSecondary={() => setShowDelete(false)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 40 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 18 },
  headerCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 18 },
  destination: { fontSize: 22, fontWeight: '700', color: '#101828' },
  meta: { color: '#475467', marginTop: 8 },
  quickGrid: { flexDirection: 'row', gap: 12, marginBottom: 12 },
  actionsGrid: { gap: 12, marginBottom: 18 },
  button: { flex: 1 },
  summaryCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 16 },
  summaryTitle: { fontSize: 18, fontWeight: '700', color: '#101828', marginBottom: 10 },
  summaryRow: { color: '#475467', marginTop: 6 },
  backButton: { marginTop: 8 },
  error: { color: '#B42318', lineHeight: 20, marginVertical: 12 },
});
