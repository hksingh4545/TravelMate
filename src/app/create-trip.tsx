import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomTabBar, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';

export default function CreateTripScreen() {
  const { addTrip } = useTravel();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    title: '',
    destination: '',
    country: 'India',
    startDate: '2026-12-15',
    endDate: '2026-12-20',
    travelers: '2',
    estimatedBudget: '25000',
    description: '',
  });

  const setField = (key: string, value: string) => setForm((current) => ({ ...current, [key]: value }));

  const handleSave = async () => {
    setError(null);
    const travelers = Number(form.travelers);
    const estimatedBudget = Number(form.estimatedBudget);
    if (!form.title.trim() || !form.destination.trim() || !form.country.trim()) {
      setError('Trip name, destination, and country are required.');
      return;
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setError('Enter valid trip dates. The end date must be on or after the start date.');
      return;
    }
    if (!Number.isInteger(travelers) || travelers < 1 || !Number.isFinite(estimatedBudget) || estimatedBudget < 0) {
      setError('Travelers must be a positive whole number and budget cannot be negative.');
      return;
    }

    setSaving(true);
    try {
      const trip = await addTrip({
        title: form.title.trim(),
        destination: form.destination.trim(),
        country: form.country.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        travelers,
        estimatedBudget,
        currency: 'INR',
        description: form.description.trim(),
      });
      router.replace({ pathname: '/trip-details' as any, params: { tripId: trip.id } });
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Trip could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Create Trip</Text>
        <Text style={styles.label}>Trip name</Text>
        <TextInput value={form.title} onChangeText={(value) => setField('title', value)} style={styles.input} />
        <Text style={styles.label}>Destination</Text>
        <TextInput value={form.destination} onChangeText={(value) => setField('destination', value)} style={styles.input} />
        <Text style={styles.label}>Country</Text>
        <TextInput value={form.country} onChangeText={(value) => setField('country', value)} style={styles.input} />
        <Text style={styles.label}>Start date</Text>
        <TextInput value={form.startDate} onChangeText={(value) => setField('startDate', value)} style={styles.input} />
        <Text style={styles.label}>End date</Text>
        <TextInput value={form.endDate} onChangeText={(value) => setField('endDate', value)} style={styles.input} />
        <Text style={styles.label}>Travelers</Text>
        <TextInput value={form.travelers} keyboardType="numeric" onChangeText={(value) => setField('travelers', value)} style={styles.input} />
        <Text style={styles.label}>Estimated budget</Text>
        <TextInput value={form.estimatedBudget} keyboardType="numeric" onChangeText={(value) => setField('estimatedBudget', value)} style={styles.input} />
        <Text style={styles.label}>Description</Text>
        <TextInput value={form.description} multiline onChangeText={(value) => setField('description', value)} style={[styles.input, styles.textArea]} />

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}
        <PrimaryButton title={saving ? 'Saving…' : 'Save Trip'} onPress={() => void handleSave()} disabled={saving} style={styles.button} />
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
