import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';

import { BottomTabBar, ConfirmationModal, PrimaryButton, SecondaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';

function getDayDate(startDate: string, dayNumber: number): string {
  const [year, month, day] = startDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + dayNumber - 1)).toISOString().slice(0, 10);
}

export default function ItineraryScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const {
    trips,
    tripsState,
    itinerary,
    itineraryState,
    addItineraryDay,
    deleteItineraryDay,
    addActivity,
    updateActivity,
    deleteActivity,
    reorderActivities,
  } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const tripItinerary = itinerary
    .filter((item) => item.tripId === trip?.id)
    .sort((a, b) => a.day - b.day);
  const [selectedDayId, setSelectedDayId] = useState('');
  const [activityText, setActivityText] = useState('');
  const [editingActivityId, setEditingActivityId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'activity' | 'day'; id: string } | null>(null);
  const currentDay = tripItinerary.find((item) => item.id === selectedDayId) ?? tripItinerary[0];

  if (!trip) {
    return (
      <View style={styles.screen}>
        <ScrollView contentContainerStyle={styles.content}>
          <Text style={styles.title}>{tripsState.loading ? 'Loading trip…' : 'Trip not found'}</Text>
          {tripsState.error ? <Text style={styles.errorText}>{tripsState.error}</Text> : null}
          <SecondaryButton title="Back to Trips" onPress={() => router.replace('/trips' as any)} />
        </ScrollView>
        <BottomTabBar active="trips" />
      </View>
    );
  }

  const handleAddDay = async () => {
    setError(null);
    if (!trip.startDate || !trip.endDate) {
      setError('Set trip start and end dates before adding itinerary days.');
      return;
    }
    const day = (tripItinerary.at(-1)?.day ?? 0) + 1;
    const date = getDayDate(trip.startDate, day);
    if (date > trip.endDate) {
      setError('All trip dates already have an itinerary day.');
      return;
    }
    setSaving(true);
    try {
      const created = await addItineraryDay(trip.id, { day, date, title: `Day ${day}` });
      setSelectedDayId(created.id);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Itinerary day could not be added.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveActivity = async () => {
    if (!currentDay || !activityText.trim()) {
      setError('Select a day and enter an activity.');
      return;
    }
    setError(null);
    setSaving(true);
    try {
      if (editingActivityId) {
        await updateActivity(editingActivityId, { title: activityText.trim() });
      } else {
        await addActivity(currentDay.id, { title: activityText.trim() });
      }
      setActivityText('');
      setEditingActivityId(null);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Activity could not be saved.');
    } finally {
      setSaving(false);
    }
  };

  const moveActivity = async (index: number, direction: -1 | 1) => {
    if (!currentDay) return;
    const reordered = [...currentDay.activities];
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= reordered.length) return;
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    try {
      await reorderActivities(currentDay.id, reordered.map((activity) => activity.id));
    } catch (reorderError) {
      setError(reorderError instanceof Error ? reorderError.message : 'Activity order could not be saved.');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setError(null);
    try {
      if (deleteTarget.type === 'activity') {
        await deleteActivity(deleteTarget.id);
        if (editingActivityId === deleteTarget.id) {
          setEditingActivityId(null);
          setActivityText('');
        }
      } else {
        await deleteItineraryDay(deleteTarget.id);
        setSelectedDayId('');
      }
      setDeleteTarget(null);
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Item could not be deleted.');
      setDeleteTarget(null);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Itinerary</Text>
        {itineraryState.loading ? <Text style={styles.infoText}>Loading itinerary…</Text> : null}
        {itineraryState.error ? (
          <View style={styles.errorCard}>
            <Text accessibilityRole="alert" style={styles.errorText}>{itineraryState.error}</Text>
          </View>
        ) : null}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsRow}>
          {tripItinerary.map((item) => (
            <Pressable key={item.id} onPress={() => setSelectedDayId(item.id)} style={[styles.tab, currentDay?.id === item.id && styles.tabActive]}>
              <Text style={[styles.tabText, currentDay?.id === item.id && styles.tabTextActive]}>Day {item.day}</Text>
            </Pressable>
          ))}
          <Pressable onPress={() => void handleAddDay()} style={styles.addDayButton}>
            <Text style={styles.addDayText}>{saving ? '…' : '+ Day'}</Text>
          </Pressable>
        </ScrollView>

        {currentDay ? (
          <View style={styles.dayCard}>
            <Text style={styles.dayTitle}>{currentDay.title}</Text>
            <Text style={styles.infoText}>{currentDay.date}</Text>
            {currentDay.activities.map((activity, index) => (
              <View key={activity.id} style={styles.activityItem}>
                <View style={styles.activityCopy}>
                  <Text style={styles.activityBullet}>•</Text>
                  <View style={styles.activityDetails}>
                    <Text style={styles.activityText}>{activity.title}</Text>
                    {activity.description ? <Text style={styles.activityDescription}>{activity.description}</Text> : null}
                  </View>
                </View>
                <View style={styles.activityActions}>
                  <Pressable onPress={() => void moveActivity(index, -1)} disabled={index === 0}>
                    <Text style={[styles.actionText, index === 0 && styles.disabledText]}>↑</Text>
                  </Pressable>
                  <Pressable onPress={() => void moveActivity(index, 1)} disabled={index === currentDay.activities.length - 1}>
                    <Text style={[styles.actionText, index === currentDay.activities.length - 1 && styles.disabledText]}>↓</Text>
                  </Pressable>
                  <Pressable onPress={() => {
                    setEditingActivityId(activity.id);
                    setActivityText(activity.title);
                  }}>
                    <Text style={styles.actionText}>Edit</Text>
                  </Pressable>
                  <Pressable onPress={() => setDeleteTarget({ type: 'activity', id: activity.id })}>
                    <Text style={styles.deleteText}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            ))}
            {currentDay.activities.length === 0 ? <Text style={styles.infoText}>No activities for this day yet.</Text> : null}
            <TextInput
              value={activityText}
              onChangeText={setActivityText}
              placeholder={editingActivityId ? 'Edit activity' : 'e.g. Visit the old town'}
              style={styles.input}
            />
            <PrimaryButton
              title={saving ? 'Saving…' : editingActivityId ? 'Update Activity' : 'Add Activity'}
              onPress={() => void handleSaveActivity()}
              disabled={saving}
              style={styles.button}
            />
            {editingActivityId ? (
              <SecondaryButton title="Cancel Edit" onPress={() => { setEditingActivityId(null); setActivityText(''); }} style={styles.button} />
            ) : null}
            <SecondaryButton
              title="Delete Day"
              onPress={() => setDeleteTarget({ type: 'day', id: currentDay.id })}
              style={styles.button}
            />
          </View>
        ) : !itineraryState.loading && !itineraryState.error ? (
          <View style={styles.dayCard}>
            <Text style={styles.infoText}>No itinerary days added yet.</Text>
            <PrimaryButton title="Add First Day" onPress={() => void handleAddDay()} disabled={saving} />
          </View>
        ) : null}

        {error ? <Text accessibilityRole="alert" style={styles.errorText}>{error}</Text> : null}
        <SecondaryButton title="Back" onPress={() => router.back()} style={styles.button} />
      </ScrollView>
      <BottomTabBar active="trips" />
      <ConfirmationModal
        visible={deleteTarget !== null}
        title={deleteTarget?.type === 'day' ? 'Delete itinerary day?' : 'Delete activity?'}
        message={deleteTarget?.type === 'day'
          ? 'This day and its activities will be removed.'
          : 'This activity will be removed from the itinerary.'}
        primaryText="Delete"
        secondaryText="Cancel"
        onPrimary={() => void confirmDelete()}
        onSecondary={() => setDeleteTarget(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 16 },
  tabsRow: { flexDirection: 'row', marginBottom: 18, gap: 10 },
  tab: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  tabActive: { backgroundColor: '#EAF2FF', borderColor: '#C7D2FE' },
  tabText: { color: '#667085', fontWeight: '700' },
  tabTextActive: { color: '#155EEF' },
  addDayButton: { backgroundColor: '#EAF2FF', borderRadius: 12, paddingHorizontal: 14, paddingVertical: 10 },
  addDayText: { color: '#155EEF', fontWeight: '700' },
  dayCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 18 },
  dayTitle: { fontSize: 18, fontWeight: '700', color: '#101828' },
  activityItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  activityCopy: { flex: 1, flexDirection: 'row', alignItems: 'flex-start' },
  activityBullet: { fontSize: 18, color: '#155EEF', marginRight: 8 },
  activityDetails: { flex: 1 },
  activityText: { color: '#475467' },
  activityDescription: { color: '#667085', fontSize: 12, marginTop: 3 },
  activityActions: { flexDirection: 'row', alignItems: 'center', gap: 8, marginLeft: 8 },
  actionText: { color: '#155EEF', fontWeight: '700' },
  disabledText: { color: '#D0D5DD' },
  deleteText: { color: '#B42318', fontWeight: '600', fontSize: 12 },
  infoText: { color: '#667085', marginVertical: 10 },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#101828', marginTop: 14 },
  button: { marginTop: 16 },
  errorCard: { backgroundColor: '#FEF3F2', borderRadius: 12, padding: 14, marginBottom: 14 },
  errorText: { color: '#B42318', marginVertical: 8 },
});
