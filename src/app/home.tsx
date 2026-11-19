import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomTabBar, QuickAction, TripCard } from '@/components/travel-ui';
import { BannerAd } from '@/components/ads/banner-ad';
import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';
import { destinations, formatCurrency } from '@/data/travelData';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { trips, tripsState, refreshTrips } = useTravel();
  const { profile, session } = useAuth();
  const userName =
    profile?.full_name ||
    (typeof session?.user.user_metadata?.full_name === 'string'
      ? session.user.user_metadata.full_name
      : session?.user.email?.split('@')[0]) ||
    'Traveler';
  const [search, setSearch] = useState('');
  const featuredDestination = destinations[0];
  const upcomingTrips = trips.filter((trip) => trip.status === 'UPCOMING').slice(0, 2);

  return (
    <View style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingTop: Math.max(insets.top, 20),
            paddingBottom: 110 + insets.bottom,
            paddingLeft: insets.left + 20,
            paddingRight: insets.right + 20,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.topRow}>
          <View>
            <Text style={styles.greeting}>Hello, {userName.split(' ')[0]}</Text>
            <Text style={styles.brand}>Travel Mate</Text>
          </View>
          <Pressable onPress={() => router.push('/notifications' as any)} style={styles.iconBadge}>
            <Text style={styles.iconText}>🔔</Text>
          </Pressable>
        </View>

        <View style={styles.searchWrap}>
          <TextInput value={search} onChangeText={setSearch} placeholder="Search destinations..." style={styles.searchInput} />
          <Pressable
            onPress={() => router.push({ pathname: '/search' as any, params: { query: search.trim() } })}
            style={styles.searchButton}
          >
            <Text style={styles.searchButtonText}>Search</Text>
          </Pressable>
        </View>

        <BannerAd />

        <View style={styles.featuredCard}>
          <Text style={styles.featuredLabel}>Featured destination</Text>
          <Text style={styles.featuredTitle}>{featuredDestination.name}</Text>
          <Text style={styles.featuredText}>{featuredDestination.location}</Text>
          <Text style={styles.featuredDescription}>{featuredDestination.description}</Text>
          <Pressable onPress={() => router.push({ pathname: '/destination' as any, params: { id: featuredDestination.id } })} style={styles.exploreButton}>
            <Text style={styles.exploreButtonText}>Explore</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>Upcoming trips</Text>
        {tripsState.error ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorText}>{tripsState.error}</Text>
            <Pressable onPress={() => void refreshTrips().catch(() => undefined)}>
              <Text style={styles.seeAll}>Retry</Text>
            </Pressable>
          </View>
        ) : null}
        {tripsState.loading ? <Text style={styles.mutedText}>Loading trips…</Text> : null}
        {upcomingTrips.map((trip) => (
          <TripCard key={trip.id} trip={trip} onPress={() => router.push({ pathname: '/trip-details' as any, params: { tripId: trip.id } })} />
        ))}
        {!tripsState.loading && !tripsState.error && upcomingTrips.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.mutedText}>No upcoming trips yet.</Text>
            <Pressable onPress={() => router.push('/create-trip' as any)}>
              <Text style={styles.seeAll}>Create a trip</Text>
            </Pressable>
          </View>
        ) : null}

        <View style={styles.quickActionRow}>
          <QuickAction label="Create Trip" onPress={() => router.push('/create-trip' as any)} />
          <QuickAction label="Budget Tracker" onPress={() => router.push('/budget' as any)} />
          <QuickAction label="Profile" onPress={() => router.push('/profile' as any)} />
          <QuickAction label="See All" onPress={() => router.push('/trips' as any)} />
        </View>

        <View style={styles.rowHeader}>
          <Text style={styles.sectionTitle}>Popular destinations</Text>
          <Pressable onPress={() => router.push('/search' as any)}>
            <Text style={styles.seeAll}>See all</Text>
          </Pressable>
        </View>

        <View style={styles.summaryCard}>
          <Text style={styles.summaryLabel}>Budget summary</Text>
          <Text style={styles.summaryAmount}>{formatCurrency(trips.reduce((sum, trip) => sum + trip.estimatedBudget, 0), 'INR')}</Text>
        </View>

      </ScrollView>

      <BottomTabBar active="home" />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  greeting: { fontSize: 14, color: '#667085', marginBottom: 4 },
  brand: { fontSize: 28, fontWeight: '700', color: '#101828' },
  iconBadge: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#fff', justifyContent: 'center', alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  iconText: { fontSize: 20 },
  searchWrap: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 18 },
  searchInput: { flex: 1, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#101828' },
  searchButton: { backgroundColor: '#155EEF', paddingHorizontal: 18, paddingVertical: 12 },
  searchButtonText: { color: '#fff', fontWeight: '700' },
  featuredCard: { backgroundColor: '#155EEF', borderRadius: 24, padding: 18, marginBottom: 20 },
  featuredLabel: { color: '#DBEAFE', fontWeight: '700', marginBottom: 8 },
  featuredTitle: { color: '#fff', fontSize: 26, fontWeight: '700' },
  featuredText: { color: '#DBEAFE', marginTop: 6 },
  featuredDescription: { color: '#E0E7FF', marginTop: 10, lineHeight: 20 },
  exploreButton: { marginTop: 16, backgroundColor: '#fff', alignSelf: 'flex-start', paddingHorizontal: 18, paddingVertical: 10, borderRadius: 12 },
  exploreButtonText: { color: '#155EEF', fontWeight: '700' },
  sectionTitle: { fontSize: 20, fontWeight: '700', color: '#101828', marginBottom: 12 },
  quickActionRow: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 12, marginBottom: 18 },
  rowHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  seeAll: { color: '#155EEF', fontWeight: '600' },
  summaryCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 16 },
  summaryLabel: { color: '#667085', fontWeight: '600' },
  summaryAmount: { marginTop: 8, color: '#155EEF', fontSize: 22, fontWeight: '700' },
  mutedText: { color: '#667085', marginBottom: 10 },
  emptyCard: { backgroundColor: '#fff', borderRadius: 16, padding: 16, marginBottom: 16 },
  errorCard: { backgroundColor: '#FEF3F2', borderRadius: 16, padding: 16, marginBottom: 16 },
  errorText: { color: '#B42318', marginBottom: 8 },
});
