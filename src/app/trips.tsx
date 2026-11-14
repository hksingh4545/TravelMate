import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomTabBar, PrimaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';

const tabs = ['Upcoming', 'Ongoing', 'Past'] as const;

export default function TripsScreen() {
  const { trips, tripsState, refreshTrips } = useTravel();
  const [tab, setTab] = useState<(typeof tabs)[number]>('Upcoming');

  const visibleTrips = trips.filter((trip) => {
    if (tab === 'Upcoming') return trip.status === 'UPCOMING';
    if (tab === 'Ongoing') return trip.status === 'ONGOING';
    return trip.status === 'PAST';
  });

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>All Trips</Text>
        <View style={styles.tabsRow}>
          {tabs.map((item) => (
            <Pressable key={item} onPress={() => setTab(item)} style={[styles.tab, tab === item && styles.tabActive]}>
              <Text style={[styles.tabText, tab === item && styles.tabTextActive]}>{item}</Text>
            </Pressable>
          ))}
        </View>

        {tripsState.loading ? <Text style={styles.statusText}>Loading trips…</Text> : null}
        {tripsState.error ? (
          <View style={styles.emptyCard}>
            <Text style={styles.errorText}>{tripsState.error}</Text>
            <PrimaryButton title="Retry" onPress={() => void refreshTrips().catch(() => undefined)} />
          </View>
        ) : null}
        {visibleTrips.length === 0 ? (
          !tripsState.loading && !tripsState.error ? <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No trips here yet</Text>
            <Text style={styles.emptyText}>Create your next trip and it will appear here.</Text>
            <PrimaryButton title="Create Trip" onPress={() => router.push('/create-trip' as any)} />
          </View> : null
        ) : (
          visibleTrips.map((trip) => (
            <View key={trip.id} style={styles.tripCard}>
              <Text style={styles.tripTitle}>{trip.title}</Text>
              <Text style={styles.tripMeta}>{trip.destination}</Text>
              <Text style={styles.tripMeta}>{trip.startDate} to {trip.endDate}</Text>
              <PrimaryButton title="Open" onPress={() => router.push({ pathname: '/trip-details' as any, params: { tripId: trip.id } })} style={styles.button} />
            </View>
          ))
        )}
      </ScrollView>
      <BottomTabBar active="trips" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 16 },
  tabsRow: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 20 },
  tab: { flex: 1, paddingVertical: 12, alignItems: 'center' },
  tabActive: { backgroundColor: '#EAF2FF' },
  tabText: { color: '#667085', fontWeight: '700' },
  tabTextActive: { color: '#155EEF' },
  tripCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 12 },
  tripTitle: { fontSize: 20, fontWeight: '700', color: '#101828' },
  tripMeta: { color: '#475467', marginTop: 4 },
  button: { marginTop: 12 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 20, alignItems: 'center' },
  emptyTitle: { fontSize: 22, fontWeight: '700', color: '#101828', marginBottom: 8 },
  emptyText: { color: '#667085', marginBottom: 18, textAlign: 'center' },
  statusText: { color: '#667085', marginBottom: 16 },
  errorText: { color: '#B42318', marginBottom: 12 },
});
