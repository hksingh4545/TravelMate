import { router } from 'expo-router';
import { ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatCurrency, getStatusColor, Trip } from '@/data/travelData';

export function AppHeader({ title, subtitle, onBack, rightAction }: { title: string; subtitle?: string; onBack?: () => void; rightAction?: ReactNode }) {
  return (
    <View style={styles.headerRow}>
      <View style={styles.headerLeft}>
        {onBack ? (
          <Pressable onPress={onBack} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
        ) : null}
        <View>
          <Text style={styles.headerTitle}>{title}</Text>
          {subtitle ? <Text style={styles.headerSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      {rightAction}
    </View>
  );
}

export function PrimaryButton({ title, onPress, style, disabled }: { title: string; onPress?: () => void; style?: object; disabled?: boolean }) {
  return (
    <Pressable onPress={onPress} disabled={disabled} style={({ pressed }) => [styles.primaryButton, disabled && styles.primaryButtonDisabled, pressed && !disabled && styles.buttonPressed, style]}>
      <Text style={styles.primaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function SecondaryButton({ title, onPress, style }: { title: string; onPress?: () => void; style?: object }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.secondaryButton, pressed && styles.buttonPressed, style]}>
      <Text style={styles.secondaryButtonText}>{title}</Text>
    </Pressable>
  );
}

export function SearchInput({ value, onChangeText, onSearch }: { value: string; onChangeText: (value: string) => void; onSearch: () => void }) {
  return (
    <View style={styles.searchWrap}>
      <TextInput value={value} onChangeText={onChangeText} placeholder="Search destinations..." style={styles.searchInput} />
      <Pressable onPress={onSearch} style={styles.searchButton}>
        <Text style={styles.searchButtonText}>Search</Text>
      </Pressable>
    </View>
  );
}

export function TripCard({ trip, onPress }: { trip: Trip; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.tripCard}>
      <Image source={{ uri: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80' }} style={styles.tripImage} />
      <View style={styles.tripCardBody}>
        <View style={styles.tripHeaderRow}>
          <Text style={styles.tripTitle}>{trip.title}</Text>
          <View style={[styles.statusBadge, { backgroundColor: `${getStatusColor(trip.status)}20` }]}>
            <Text style={[styles.statusText, { color: getStatusColor(trip.status) }]}>{trip.status}</Text>
          </View>
        </View>
        <Text style={styles.tripMeta}>{trip.country ? `${trip.destination}, ${trip.country}` : trip.destination}</Text>
        <Text style={styles.tripMeta}>{trip.startDate} - {trip.endDate}</Text>
        <Text style={styles.tripMeta}>{trip.travelers} travelers</Text>
        <Text style={styles.tripBudget}>{formatCurrency(trip.estimatedBudget, trip.currency)}</Text>
      </View>
    </Pressable>
  );
}

export function BottomTabBar({ active = 'home' }: { active?: 'home' | 'trips' | 'budget' | 'profile' | 'explore' }) {
  const insets = useSafeAreaInsets();
  const tabs = [
    { key: 'home', label: 'Home' },
    { key: 'trips', label: 'Trips' },
    { key: 'budget', label: 'Budget' },
    { key: 'profile', label: 'Profile' },
  ] as const;

  return (
    <View
      style={[
        styles.bottomBar,
        {
          paddingBottom: 12 + insets.bottom,
          paddingLeft: 10 + insets.left,
          paddingRight: 10 + insets.right,
        },
      ]}
    >
      {tabs.map((tab) => (
        <Pressable
          key={tab.key}
          onPress={() => {
            if (tab.key === 'home') router.push('/home' as any);
            if (tab.key === 'trips') router.push('/trips' as any);
            if (tab.key === 'budget') router.push('/budget' as any);
            if (tab.key === 'profile') router.push('/profile' as any);
          }}
          style={[styles.tabButton, active === tab.key && styles.tabButtonActive]}
        >
          <Text style={[styles.tabText, active === tab.key && styles.tabTextActive]}>{tab.label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

export function QuickAction({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.quickAction}>
      <Text style={styles.quickActionText}>{label}</Text>
    </Pressable>
  );
}

export function EmptyState({ title, message, actionText, onAction }: { title: string; message: string; actionText: string; onAction: () => void }) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyTitle}>{title}</Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      <PrimaryButton title={actionText} onPress={onAction} />
    </View>
  );
}

export function DestinationCard({ destination, saved, onToggleSave, onPress }: { destination: { id: string; name: string; location: string; description: string; image: string }; saved: boolean; onToggleSave: () => void; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={styles.destinationCard}>
      <Image source={{ uri: destination.image }} style={styles.destinationImage} />
      <View style={styles.destinationBody}>
        <View style={styles.destinationRow}>
          <Text style={styles.destinationTitle}>{destination.name}</Text>
          <Pressable onPress={onToggleSave} style={styles.saveButton}>
            <Text style={styles.saveText}>{saved ? '♥' : '♡'}</Text>
          </Pressable>
        </View>
        <Text style={styles.destinationLocation}>{destination.location}</Text>
        <Text style={styles.destinationDescription}>{destination.description}</Text>
      </View>
    </Pressable>
  );
}

export function SearchBar({ value, onChangeText, onSearch, placeholder = 'Search destinations...', style }: { value: string; onChangeText: (value: string) => void; onSearch?: () => void; placeholder?: string; style?: object }) {
  return (
    <View style={[styles.searchWrap, style]}>
      <TextInput value={value} onChangeText={onChangeText} placeholder={placeholder} style={styles.searchInput} />
      {onSearch ? (
        <Pressable onPress={onSearch} style={styles.searchButton}>
          <Text style={styles.searchButtonText}>Search</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

export function CategoryChip({ label, active, selected, onPress }: { label: string; active?: boolean; selected?: boolean; onPress?: () => void }) {
  const isActive = active ?? selected ?? false;
  return (
    <Pressable onPress={onPress} style={[styles.categoryChip, isActive && styles.categoryChipActive]}>
      <Text style={[styles.categoryChipText, isActive && styles.categoryChipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function ConfirmationModal({ visible, title, message, primaryText, secondaryText, onPrimary, onSecondary }: { visible: boolean; title: string; message: string; primaryText: string; secondaryText: string; onPrimary: () => void; onSecondary: () => void }) {
  if (!visible) return null;
  return (
    <View style={styles.modalBackdrop}>
      <View style={styles.modalCard}>
        <Text style={styles.modalTitle}>{title}</Text>
        <Text style={styles.modalMessage}>{message}</Text>
        <View style={styles.modalActions}>
          <SecondaryButton title={secondaryText} onPress={onSecondary} style={styles.modalButton} />
          <PrimaryButton title={primaryText} onPress={onPrimary} style={styles.modalButton} />
        </View>
      </View>
    </View>
  );
}

export function DateRangeSelector({ startDate, endDate, onChange, onChangeStart, onChangeEnd }: { startDate: string; endDate: string; onChange?: (nextStart: string, nextEnd: string) => void; onChangeStart?: (value: string) => void; onChangeEnd?: (value: string) => void }) {
  return (
    <View style={styles.fieldRow}>
      <View style={styles.inputGroupFlex}>
        <Text style={styles.label}>Start date</Text>
        <TextInput value={startDate} onChangeText={(value) => { onChangeStart?.(value); onChange?.(value, endDate); }} style={styles.input} placeholder="2026-12-15" />
      </View>
      <View style={styles.inputGroupFlex}>
        <Text style={styles.label}>End date</Text>
        <TextInput value={endDate} onChangeText={(value) => { onChangeEnd?.(value); onChange?.(startDate, value); }} style={styles.input} placeholder="2026-12-20" />
      </View>
    </View>
  );
}

export function GuestCounter({ value, onChange, onDecrease, onIncrease }: { value: number; onChange?: (count: number) => void; onDecrease?: () => void; onIncrease?: () => void }) {
  return (
    <View style={styles.counterRow}>
      <Text style={styles.label}>Travelers</Text>
      <View style={styles.counterBox}>
        <Pressable onPress={() => { onDecrease?.(); onChange?.(Math.max(1, value - 1)); }} style={styles.counterButton}><Text style={styles.counterText}>−</Text></Pressable>
        <Text style={styles.counterValue}>{value}</Text>
        <Pressable onPress={() => { onIncrease?.(); onChange?.(value + 1); }} style={styles.counterButton}><Text style={styles.counterText}>+</Text></Pressable>
      </View>
    </View>
  );
}

export function PriceSummary({ total, title = 'Trip total', pricePerPerson, guests, totalAmount }: { total?: number; title?: string; pricePerPerson?: number; guests?: number; totalAmount?: number }) {
  const finalTotal = total ?? totalAmount ?? 0;
  return (
    <View style={styles.summaryBox}>
      <Text style={styles.summaryTitle}>{title}</Text>
      <Text style={styles.summaryValue}>₹{finalTotal}</Text>
      {typeof pricePerPerson === 'number' && typeof guests === 'number' ? <Text style={styles.summaryMeta}>₹{pricePerPerson} × {guests} guests</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 18 },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  backButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#EAF2FF', justifyContent: 'center', alignItems: 'center' },
  backText: { fontSize: 24, color: '#155EEF', fontWeight: '700' },
  headerTitle: { fontSize: 26, fontWeight: '700', color: '#101828' },
  headerSubtitle: { fontSize: 12, color: '#667085' },
  primaryButton: { backgroundColor: '#155EEF', paddingVertical: 14, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center' },
  primaryButtonDisabled: { opacity: 0.5 },
  primaryButtonText: { color: '#fff', fontWeight: '700', fontSize: 16 },
  secondaryButton: { backgroundColor: '#EAF2FF', paddingVertical: 12, paddingHorizontal: 18, borderRadius: 14, alignItems: 'center' },
  secondaryButtonText: { color: '#155EEF', fontWeight: '700', fontSize: 15 },
  buttonPressed: { opacity: 0.9 },
  searchWrap: { flexDirection: 'row', backgroundColor: '#fff', borderRadius: 16, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 18 },
  searchInput: { flex: 1, paddingHorizontal: 16, paddingVertical: 12, fontSize: 16, color: '#101828' },
  searchButton: { backgroundColor: '#155EEF', paddingHorizontal: 18, justifyContent: 'center' },
  searchButtonText: { color: '#fff', fontWeight: '700' },
  tripCard: { backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', overflow: 'hidden', marginBottom: 16 },
  tripImage: { width: '100%', height: 150 },
  tripCardBody: { padding: 14 },
  tripHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 },
  tripTitle: { fontSize: 20, fontWeight: '700', color: '#101828' },
  tripMeta: { color: '#667085', marginBottom: 2 },
  tripBudget: { marginTop: 8, fontSize: 18, fontWeight: '700', color: '#155EEF' },
  statusBadge: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  statusText: { fontSize: 11, fontWeight: '700', textTransform: 'uppercase' },
  bottomBar: { position: 'absolute', left: 0, right: 0, bottom: 0, flexDirection: 'row', backgroundColor: '#fff', paddingVertical: 12, paddingHorizontal: 10, borderTopWidth: 1, borderColor: '#E5E7EB' },
  tabButton: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 12 },
  tabButtonActive: { backgroundColor: '#EAF2FF' },
  tabText: { color: '#667085', fontWeight: '600' },
  tabTextActive: { color: '#155EEF' },
  quickAction: { width: '48%', backgroundColor: '#fff', borderRadius: 16, paddingVertical: 16, alignItems: 'center', borderWidth: 1, borderColor: '#E5E7EB' },
  quickActionText: { color: '#101828', fontWeight: '700' },
  emptyState: { backgroundColor: '#fff', padding: 20, borderRadius: 20, borderWidth: 1, borderColor: '#E5E7EB', alignItems: 'center' },
  emptyTitle: { fontSize: 20, fontWeight: '700', color: '#101828', marginBottom: 8 },
  emptyMessage: { color: '#667085', textAlign: 'center', marginBottom: 16 },
  destinationCard: { backgroundColor: '#fff', borderRadius: 18, overflow: 'hidden', marginBottom: 16, borderWidth: 1, borderColor: '#E5E7EB' },
  destinationImage: { width: '100%', height: 150 },
  destinationBody: { padding: 14 },
  destinationRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  destinationTitle: { fontSize: 18, fontWeight: '700', color: '#101828' },
  destinationLocation: { color: '#667085', marginTop: 4 },
  destinationDescription: { color: '#475467', marginTop: 8 },
  saveButton: { width: 32, height: 32, borderRadius: 16, backgroundColor: '#EAF2FF', justifyContent: 'center', alignItems: 'center' },
  saveText: { color: '#155EEF', fontSize: 18 },
  categoryChip: { backgroundColor: '#EFF6FF', borderRadius: 999, paddingHorizontal: 12, paddingVertical: 8, marginRight: 8 },
  categoryChipActive: { backgroundColor: '#155EEF' },
  categoryChipText: { color: '#155EEF', fontWeight: '700' },
  categoryChipTextActive: { color: '#fff' },
  modalBackdrop: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(15, 23, 42, 0.45)', justifyContent: 'center', alignItems: 'center' },
  modalCard: { width: '84%', backgroundColor: '#fff', borderRadius: 22, padding: 20 },
  modalTitle: { fontSize: 20, fontWeight: '700', color: '#101828', marginBottom: 8 },
  modalMessage: { color: '#475467', lineHeight: 22, marginBottom: 18 },
  modalActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  modalButton: { minWidth: 120 },
  fieldRow: { flexDirection: 'row', gap: 12, marginBottom: 16 },
  inputGroupFlex: { flex: 1 },
  label: { fontSize: 12, color: '#667085', marginBottom: 8, fontWeight: '700' },
  input: { backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, color: '#101828' },
  counterRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  counterBox: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderWidth: 1, borderColor: '#E5E7EB', borderRadius: 12, overflow: 'hidden' },
  counterButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center', backgroundColor: '#EAF2FF' },
  counterText: { fontSize: 18, color: '#155EEF', fontWeight: '700' },
  counterValue: { minWidth: 44, textAlign: 'center', fontWeight: '700', color: '#101828', fontSize: 18 },
  summaryBox: { backgroundColor: '#fff', borderRadius: 18, padding: 16, borderWidth: 1, borderColor: '#E5E7EB', marginBottom: 16 },
  summaryTitle: { color: '#667085', fontSize: 12, fontWeight: '700' },
  summaryValue: { marginTop: 8, color: '#155EEF', fontSize: 24, fontWeight: '700' },
  summaryMeta: { marginTop: 8, color: '#667085' },
});
