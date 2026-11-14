import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomTabBar, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { Trip } from '@/data/travelData';

export default function EditTripScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, tripsState, updateTrip } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const [form, setForm] = useState<Trip | null>(null);
  const currentForm = form ?? trip ?? null;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setField = (key: keyof Trip, value: string | number) =>
    setForm((current) => {
      const source = current ?? trip;
      return source ? { ...source, [key]: value } : current;
    });

  const handleSave = async () => {
    if (!trip || !currentForm) return;
    setError(null);
    if (!currentForm.title.trim() || !currentForm.destination.trim()) {
      setError('Trip name and destination are required.');
      return;
    }
    if (!currentForm.startDate || !currentForm.endDate || currentForm.endDate < currentForm.startDate) {
      setError('Enter valid trip dates. The end date must be on or after the start date.');
      return;
    }
    if (!Number.isInteger(currentForm.travelers) || currentForm.travelers < 1 || currentForm.estimatedBudget < 0) {
      setError('Travelers must be a positive whole number and budget cannot be negative.');
      return;
    }
    setSaving(true);
    try {
      await updateTrip(trip.id, currentForm);
      router.replace({ pathname: '/trip-details' as any, params: { tripId: trip.id } });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Trip could not be updated.');
    } finally {
      setSaving(false);
    }
  };

  if (!currentForm || !trip) {
    return (
      <View style={styles.screen}>
        <Text style={styles.title}>{tripsState.loading ? 'Loading trip…' : 'Trip not found'}</Text>
        {tripsState.error ? <Text accessibilityRole="alert" style={styles.error}>{tripsState.error}</Text> : null}
        <SecondaryButton title="Back to Trips" onPress={() => router.replace('/trips' as any)} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Edit Trip</Text>
        <Text style={styles.label}>Trip name</Text>
        <TextInput value={currentForm.title} onChangeText={(value) => setField('title', value)} style={styles.input} />
        <Text style={styles.label}>Destination</Text>
        <TextInput value={currentForm.destination} onChangeText={(value) => setField('destination', value)} style={styles.input} />
        <Text style={styles.label}>Country</Text>
        <TextInput value={currentForm.country ?? ''} onChangeText={(value) => setField('country', value)} style={styles.input} />
        <Text style={styles.label}>Start date</Text>
        <TextInput value={currentForm.startDate} onChangeText={(value) => setField('startDate', value)} style={styles.input} />
        <Text style={styles.label}>End date</Text>
        <TextInput value={currentForm.endDate} onChangeText={(value) => setField('endDate', value)} style={styles.input} />
        <Text style={styles.label}>Travelers</Text>
        <TextInput value={String(currentForm.travelers)} keyboardType="numeric" onChangeText={(value) => setField('travelers', Number(value) || 1)} style={styles.input} />
        <Text style={styles.label}>Estimated budget</Text>
        <TextInput value={String(currentForm.estimatedBudget)} keyboardType="numeric" onChangeText={(value) => setField('estimatedBudget', Number(value) || 0)} style={styles.input} />
        <Text style={styles.label}>Description</Text>
        <TextInput value={currentForm.description} multiline onChangeText={(value) => setField('description', value)} style={[styles.input, styles.textArea]} />

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <PrimaryButton title={saving ? 'Saving…' : 'Update Trip'} onPress={() => void handleSave()} disabled={saving} style={styles.button} />
        <SecondaryButton title="Cancel" onPress={() => router.back()} style={styles.button} />
      </ScrollView>
      <BottomTabBar active="trips" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 18 },
  label: { fontWeight: '700', color: '#475467', marginBottom: 8, marginTop: 12 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#101828' },
  textArea: { minHeight: 84, textAlignVertical: 'top' },
  button: { marginTop: 16 },
  error: { color: '#B42318', marginTop: 16, lineHeight: 20 },
});
