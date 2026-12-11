import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  PhotoHeader,
  Screen,
  ScreenHeader,
  SecondaryButton,
  StatusBadge,
  usePhotoHeaderScroll,
} from '@/components/ui/design-system';
import { DestinationImage } from '@/components/destination-image';
import { Elevation, Radii, Spacing, Typography } from '@/constants/theme';
import { useTravel } from '@/context/travel-context';
import { formatDate } from '@/data/travelData';
import { useTheme } from '@/hooks/use-theme';
import {
  ExpenseCategory,
  fetchTripCurrency,
  fetchTripExpensePermissions,
  TripExpensePermissions,
} from '@/services/expenseService';
import { fetchTripMembers, TripMember } from '@/services/collaborationService';
import { amountToCents } from '@/services/tripBalanceService';

type ExpenseHistoryLoadState =
  | { tripId: string; status: 'loading' }
  | { tripId: string; status: 'ready' }
  | { tripId: string; status: 'error'; message: string };

export default function BudgetDetailsScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const tripId = typeof params.tripId === 'string' && params.tripId.length > 0
    ? params.tripId
    : null;

  return tripId
    ? <SelectedTripBudgetScreen tripId={tripId} />
    : (
      <Screen scroll>
        <ScreenHeader title="Trip not selected" />
        <EmptyState
          actionLabel="Choose a trip"
          message="Select a trip before opening its budget."
          onAction={() => router.replace('/budget' as any)}
          title="Choose a trip"
        />
      </Screen>
    );
}

function SelectedTripBudgetScreen({ tripId }: { tripId: string }) {
  const { trips, tripsState, expenses, expensesState, refreshTrips, refreshExpenses } = useTravel();
  const theme = useTheme();
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const trip = trips.find((item) => item.id === tripId);
  const tripExpenses = useMemo(
    () => trip ? expenses.filter((expense) => expense.tripId === trip.id) : [],
    [expenses, trip],
  );
  const activeExpenses = useMemo(
    () => tripExpenses.filter((expense) => expense.status === 'active'),
    [tripExpenses],
  );
  const [tripMembers, setTripMembers] = useState<TripMember[]>([]);
  const [expensePermissions, setExpensePermissions] = useState<TripExpensePermissions | null>(null);
  const [tripCurrency, setTripCurrency] = useState('INR');
  const [expenseHistoryState, setExpenseHistoryState] = useState<ExpenseHistoryLoadState>({
    tripId,
    status: 'loading',
  });
  const expenseHistoryRequestId = useRef(0);
  const [metadataLoading, setMetadataLoading] = useState(true);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [metadataTripId, setMetadataTripId] = useState<string | null>(null);
  const [historySelection, setHistorySelection] = useState<{ tripId: string; includeVoided: boolean } | null>(null);
  const historyVisible = historySelection !== null
    && historySelection.tripId === tripId
    && historySelection.includeVoided;
  const displayedExpenses = historyVisible ? tripExpenses : activeExpenses;
  const recentExpenses = displayedExpenses.slice(0, 4);
  const metadataLoadingForTrip = metadataLoading || metadataTripId !== tripId;
  const metadataErrorForTrip = metadataTripId === tripId ? metadataError : null;
  const currentTripMembers = metadataLoadingForTrip || metadataErrorForTrip ? [] : tripMembers;
  const activeExpenseTotal = useMemo(() => {
    try {
      if (!metadataLoadingForTrip && activeExpenses.some((expense) => expense.currencyCode !== tripCurrency)) {
        throw new Error('Trip expenses use a different currency and cannot be combined safely.');
      }
      return activeExpenses.reduce((sum, expense) => sum + amountToCents(expense.amount), 0n);
    } catch (error) {
      return error instanceof Error ? error.message : 'Trip expenses could not be calculated accurately.';
    }
  }, [activeExpenses, metadataLoadingForTrip, tripCurrency]);
  const loadTripMetadata = useCallback(async () => {
    if (!tripId) throw new Error('Trip details are unavailable.');
    const [members, permissions, currency] = await Promise.all([
      fetchTripMembers(tripId),
      fetchTripExpensePermissions(tripId),
      fetchTripCurrency(tripId),
    ]);
    return { members, permissions, currency };
  }, [tripId]);

  const loadTripExpenseHistory = useCallback(async () => {
    const requestId = ++expenseHistoryRequestId.current;
    setExpenseHistoryState({ tripId, status: 'loading' });
    try {
      await refreshExpenses(tripId, { includeVoided: true });
      if (requestId === expenseHistoryRequestId.current) {
        setExpenseHistoryState({ tripId, status: 'ready' });
      }
    } catch (error) {
      if (requestId === expenseHistoryRequestId.current) {
        setExpenseHistoryState({
          tripId,
          status: 'error',
          message: error instanceof Error ? error.message : 'Trip expense history could not be loaded.',
        });
      }
    }
  }, [refreshExpenses, tripId]);

  useFocusEffect(useCallback(() => {
    if (!trip) return;
    let active = true;
    setMetadataLoading(true);
    setMetadataError(null);
    void loadTripMetadata()
      .then(({ members, permissions, currency }) => {
        if (!active) return;
        setTripMembers(members);
        setExpensePermissions(permissions);
        setTripCurrency(currency);
        setMetadataError(null);
        setMetadataTripId(tripId);
      })
      .catch((error: unknown) => {
        if (active) {
          setMetadataError(error instanceof Error ? error.message : 'Trip expense details could not be loaded.');
          setMetadataTripId(tripId);
        }
      })
      .finally(() => {
        if (active) setMetadataLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadTripMetadata, trip, tripId]));

  useFocusEffect(useCallback(() => {
    void loadTripExpenseHistory();
    return () => {
      expenseHistoryRequestId.current += 1;
    };
  }, [loadTripExpenseHistory]));

  const retryTripMetadata = async () => {
    setMetadataLoading(true);
    setMetadataError(null);
    try {
      const { members, permissions, currency } = await loadTripMetadata();
      setTripMembers(members);
      setExpensePermissions(permissions);
      setTripCurrency(currency);
      setMetadataTripId(tripId ?? null);
    } catch (error) {
      setMetadataError(error instanceof Error ? error.message : 'Trip expense details could not be loaded.');
      setMetadataTripId(tripId ?? null);
    } finally {
      setMetadataLoading(false);
    }
  };

  const toggleVoidedHistory = () => {
    const includeVoided = !historyVisible;
    setHistorySelection({ tripId, includeVoided });
  };

  if (!trip) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        {tripsState.loading ? (
          <LoadingState label="Loading selected trip…" />
        ) : tripsState.error ? (
          <ErrorState
            title="Trip could not be loaded"
            message={tripsState.error}
            onRetry={() => void refreshTrips().catch(() => undefined)}
          />
        ) : (
          <EmptyState
            actionLabel="Back to trip selection"
            message="This trip is unavailable. It may have been deleted or you may no longer have access."
            onAction={() => router.replace('/budget' as any)}
            title="Trip unavailable"
          />
        )}
        {tripsState.loading || tripsState.error ? (
          <SecondaryButton
            title="Back to trip selection"
            onPress={() => router.replace('/budget' as any)}
            style={styles.backButton}
          />
        ) : null}
      </Screen>
    );
  }

  const estimatedBudgetCents = amountToCents(trip.estimatedBudget);
  const hasBudget = estimatedBudgetCents > 0n;
  const remainingBudgetCents = typeof activeExpenseTotal === 'bigint'
    ? estimatedBudgetCents - activeExpenseTotal
    : null;
  const overBudget = hasBudget && remainingBudgetCents !== null && remainingBudgetCents < 0n;
  const spendPercent = hasBudget && typeof activeExpenseTotal === 'bigint'
    ? Number((activeExpenseTotal * 10_000n) / estimatedBudgetCents) / 100
    : null;
  const progressWidth = spendPercent === null
    ? '0%'
    : `${Math.max(0, Math.min(100, spendPercent))}%` as `${number}%`;
  const canAddExpenses = !metadataLoadingForTrip && !metadataErrorForTrip && expensePermissions?.canAddExpenses === true;
  const expenseHistoryLoadingForTrip = expenseHistoryState.tripId !== tripId
    || expenseHistoryState.status === 'loading';
  const spendDataLoading = expensesState.loading || metadataLoadingForTrip || expenseHistoryLoadingForTrip;
  const hasNoExpenseHistory = expenseHistoryState.tripId === tripId
    && expenseHistoryState.status === 'ready'
    && !expensesState.loading
    && !expensesState.error
    && !metadataLoadingForTrip
    && !metadataErrorForTrip
    && tripExpenses.length === 0;

  if (expenseHistoryLoadingForTrip || metadataLoadingForTrip) {
    return (
      <Screen scroll contentContainerStyle={styles.content}>
        <ScreenHeader
          onBack={() => router.back()}
          title={trip.title}
          subtitle="Checking trip expenses"
        />
        <LoadingState label="Checking trip expenses…" />
      </Screen>
    );
  }

  if (hasNoExpenseHistory) {
    return (
      <Screen scroll contentContainerStyle={styles.emptyScreenContent}>
        <View style={styles.emptyHero}>
          <DestinationImage
            accessibilityLabel={`${trip.destination} trip landscape`}
            source={trip.coverImageUrl || undefined}
            style={styles.emptyHeroImage}
            variant="trip"
          />
          <View pointerEvents="none" style={styles.emptyHeroTint} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Go back"
            onPress={() => router.back()}
            style={styles.emptyHeroBack}
          >
            <SymbolView
              name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
              tintColor={theme.onImage}
              size={20}
            />
          </Pressable>
        </View>
        <View style={[styles.emptyScreenPanel, { backgroundColor: theme.background }]}>
          <Text accessibilityRole="header" style={[Typography.headline, styles.emptyScreenTitle, { color: theme.text }]}>
            Budget
          </Text>
          <Card style={[styles.emptyScreenCard, { backgroundColor: theme.background, borderColor: theme.border }]}>
            <View style={[styles.emptyWalletBadge, { backgroundColor: theme.primary, borderColor: theme.background }]}>
              <SymbolView
                name={{ ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' }}
                tintColor={theme.onPrimary}
                size={38}
              />
            </View>
            <Text accessibilityRole="header" style={[Typography.title, styles.emptyScreenMessage, { color: theme.text }]}>
              No expenses yet!
            </Text>
            <Text style={[Typography.bodySmall, styles.emptyScreenDescription, { color: theme.textSecondary }]}>
              {canAddExpenses
                ? 'Start adding expenses to keep track of your trip spending.'
                : 'No expenses are available for this trip yet.'}
            </Text>
            {canAddExpenses ? (
              <PrimaryButton
                leadingIcon={<SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={22} tintColor={theme.onPrimary} />}
                onPress={() => router.push({
                  pathname: '/add-expense' as any,
                  params: { tripId: trip.id },
                })}
                title="Add Expense"
                style={styles.emptyScreenAction}
              />
            ) : null}
          </Card>
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      edges={['top', 'left', 'right']}
      style={styles.screen}
      collapsibleHeader={{
        title: trip.title,
        subtitle: trip.destination,
        onBack: () => router.back(),
        scrollOffset,
      }}
    >
      <Animated.ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
      <PhotoHeader
        scrollOffset={scrollOffset}
        onBack={() => router.back()}
        title={trip.title}
        subtitle={`${trip.destination} · ${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}`}
        imageSource={trip.coverImageUrl}
        imageLabel={`${trip.destination} trip cover`}
        imageVariant="trip"
        height={128}
      />

      {typeof activeExpenseTotal === 'string' ? (
        <ErrorState
          title="Trip total unavailable"
          message={activeExpenseTotal}
        />
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View full budget details for ${trip.title}`}
        accessibilityHint="Opens the trip budget breakdown"
        onPress={() => router.push({
          pathname: '/trip-budget' as any,
          params: { tripId: trip.id },
        })}
        style={({ pressed }) => [
          styles.summaryCard,
          { backgroundColor: theme.header },
          Elevation.card,
          { shadowColor: theme.shadow },
          pressed && styles.summaryPressed,
        ]}
      >
        <View style={styles.summaryHeading}>
          <View style={styles.summaryCopy}>
            <Text style={[Typography.caption, styles.summaryEyebrow, { color: theme.onPrimary }]}>Total trip budget</Text>
            <Text style={[Typography.headline, styles.budgetValue, { color: theme.onPrimary }]}>
              {hasBudget ? formatOverviewCurrency(trip.estimatedBudget, tripCurrency) : 'Not set'}
            </Text>
            <Text numberOfLines={1} style={[Typography.bodySmall, { color: theme.onPrimary, opacity: 0.78 }]}>
              {hasBudget ? `Group estimate · ${trip.title}` : 'Add an estimate when editing trip details.'}
            </Text>
          </View>
          <View style={[styles.budgetMark, { backgroundColor: theme.onPrimary }]}>
            <SymbolView name={{ ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' }} tintColor={theme.primary} size={22} />
          </View>
        </View>

        <View style={styles.summaryMetrics}>
          <View style={styles.metric}>
            <Text style={[Typography.caption, { color: theme.onPrimary, opacity: 0.78 }]}>Spent</Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[Typography.label, styles.metricValue, { color: theme.onPrimary }]}>
              {spendDataLoading
                ? 'Loading…'
                : typeof activeExpenseTotal === 'bigint'
                  ? formatCents(activeExpenseTotal, tripCurrency)
                  : 'Unavailable'}
            </Text>
          </View>
          <View style={[styles.metricDivider, { backgroundColor: theme.onPrimary, opacity: 0.25 }]} />
          <View style={[styles.metric, overBudget && styles.overBudgetMetric, overBudget && { backgroundColor: theme.dangerSurface }]}>
            <Text style={[Typography.caption, { color: overBudget ? theme.onDangerSurface : theme.onPrimary, opacity: overBudget ? 1 : 0.78 }]}>
              {!hasBudget ? 'Remaining' : overBudget ? 'Exceeded by' : 'Remaining'}
            </Text>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[Typography.label, styles.metricValue, { color: overBudget ? theme.onDangerSurface : theme.onPrimary }]}>
              {!hasBudget
                ? 'No estimate'
                : spendDataLoading
                  ? 'Loading…'
                : remainingBudgetCents === null
                  ? 'Unavailable'
                  : formatCents(overBudget ? -remainingBudgetCents : remainingBudgetCents, tripCurrency)}
            </Text>
          </View>
        </View>
        {hasBudget && !spendDataLoading ? (
          <>
            <View
              accessible
              accessibilityLabel={spendPercent === null ? 'Budget usage unavailable' : `${Math.round(spendPercent)} percent of trip budget used`}
              style={[styles.progressTrack, { backgroundColor: theme.backgroundSelected }]}
            >
              <View style={[styles.progressFill, { width: progressWidth, backgroundColor: theme.accent }]} />
            </View>
            <Text style={[Typography.caption, styles.progressNote, { color: theme.onPrimary }]}>
              {spendPercent === null ? 'Budget usage unavailable' : `${Math.round(spendPercent)}% of your budget used`}
            </Text>
          </>
        ) : null}
      </Pressable>

      {expensesState.loading ? (
        <Text style={[Typography.bodySmall, styles.stateMessage, { color: theme.textSecondary }]}>Loading expenses…</Text>
      ) : null}
      {expensesState.error ? (
        <View style={[styles.errorCard, { backgroundColor: theme.dangerSurface, borderColor: theme.danger }]}>
          <Text accessibilityRole="alert" style={[Typography.bodySmall, styles.errorText, { color: theme.onDangerSurface }]}>
            {expenseHistoryState.status === 'error' ? expenseHistoryState.message : expensesState.error}
          </Text>
          <PrimaryButton
            title="Retry"
            onPress={() => void loadTripExpenseHistory()}
          />
        </View>
      ) : null}
      {!expensesState.error && expenseHistoryState.status === 'error' ? (
        <View style={[styles.errorCard, { backgroundColor: theme.dangerSurface, borderColor: theme.danger }]}>
          <Text accessibilityRole="alert" style={[Typography.bodySmall, styles.errorText, { color: theme.onDangerSurface }]}>
            {expenseHistoryState.message}
          </Text>
          <PrimaryButton title="Retry" onPress={() => void loadTripExpenseHistory()} />
        </View>
      ) : null}
      {metadataLoadingForTrip ? (
        <Text style={[Typography.bodySmall, styles.stateMessage, { color: theme.textSecondary }]}>
          Loading trip members and expense permissions…
        </Text>
      ) : null}
      {metadataErrorForTrip ? (
        <View style={[styles.errorCard, { backgroundColor: theme.dangerSurface, borderColor: theme.danger }]}>
          <Text accessibilityRole="alert" style={[Typography.bodySmall, styles.errorText, { color: theme.onDangerSurface }]}>
            {metadataErrorForTrip}
          </Text>
          <PrimaryButton title="Retry" onPress={() => void retryTripMetadata()} loading={metadataLoadingForTrip} />
        </View>
      ) : null}
      <View style={[styles.sectionHeading, styles.expensesHeading]}>
        <View style={styles.sectionCopy}>
          <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>Recent expenses</Text>
          <Text style={[Typography.caption, styles.sectionSubtitle, { color: theme.textSecondary }]}>
            {expensesState.loading
              ? 'Loading expenses…'
              : `${activeExpenses.length} ${activeExpenses.length === 1 ? 'active expense' : 'active expenses'}`}
          </Text>
        </View>
        <View style={styles.expenseHeadingActions}>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push({
              pathname: '/all-expenses' as any,
              params: { tripId: trip.id },
            })}
            style={({ pressed }) => [styles.historyAction, pressed && styles.pressed]}
          >
            <Text style={[Typography.label, { color: theme.primary }]}>See all</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ selected: historyVisible }}
            onPress={toggleVoidedHistory}
            style={({ pressed }) => [styles.historyAction, pressed && styles.pressed]}
          >
            <Text style={[Typography.caption, { color: theme.primary }]}>
              {historyVisible ? 'Hide voided' : 'View history'}
            </Text>
          </Pressable>
        </View>
      </View>

      {displayedExpenses.length === 0 && !expensesState.loading ? (
        <Card style={styles.emptyExpenses}>
          <View style={[styles.emptyIcon, { backgroundColor: theme.accentSurface }]}>
            <SymbolView name={{ ios: 'receipt', android: 'receipt_long', web: 'receipt_long' }} tintColor={theme.accent} size={23} />
          </View>
          <Text style={[Typography.title, styles.emptyTitle, { color: theme.text }]}>
            {historyVisible
              ? 'No expense history yet'
              : tripExpenses.length > 0
                ? 'No active expenses'
                : 'A fresh page for this trip'}
          </Text>
          <Text style={[Typography.bodySmall, styles.emptyCopy, { color: theme.textSecondary }]}>
            {historyVisible
              ? 'No expenses, including voided records, are available for this trip.'
              : tripExpenses.length > 0
                ? 'All recorded expenses are voided. Use View history to review them.'
              : canAddExpenses
                ? 'No expenses recorded for this trip yet. Add the first one below when you’re ready.'
                : 'No expenses are available yet. A trip member with expense permissions can add the first one.'}
          </Text>
        </Card>
      ) : null}

      {recentExpenses.map((item) => (
        <Card key={item.id} style={styles.expenseCard}>
          <View style={styles.expenseTopRow}>
            <View style={[styles.expenseIcon, { backgroundColor: theme.backgroundSelected }]}>
              <CategoryIcon category={item.category} color={theme.primary} />
            </View>
            <View style={styles.expenseDetails}>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push({
                  pathname: '/expense-details' as any,
                  params: { tripId: trip.id, expenseId: item.id },
                })}
              >
                <Text numberOfLines={2} style={[Typography.label, styles.expenseDescription, { color: theme.text }]}>
                  {item.title}
                </Text>
              </Pressable>
              <Text style={[Typography.caption, styles.expenseMeta, { color: theme.textSecondary }]}>
                {formatCategoryLabel(item.category)} · {formatDate(item.expenseDate)}
              </Text>
            </View>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[Typography.label, styles.expenseAmount, { color: theme.primary }]}>
              {formatOverviewCurrency(item.amount, item.currencyCode)}
            </Text>
          </View>
          <View style={styles.expenseSummary}>
            <Text style={[Typography.caption, { color: theme.textSecondary }]}>
              Paid by {getMemberName(item.paidBy, currentTripMembers)}
            </Text>
            {item.status === 'voided' ? <StatusBadge label="Voided" tone="danger" /> : null}
          </View>
        </Card>
      ))}

      {!metadataLoadingForTrip && !metadataErrorForTrip && expensePermissions && !canAddExpenses ? (
        <Card style={styles.permissionCard}>
          <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
            You can view this trip’s expenses, but your current permissions do not allow adding new ones.
          </Text>
        </Card>
      ) : null}

      </Animated.ScrollView>
      {canAddExpenses ? (
        <View style={[styles.stickyAction, { backgroundColor: theme.surface, borderTopColor: theme.border }]}>
          <PrimaryButton
            leadingIcon={
              <SymbolView
                name={{ ios: 'plus', android: 'add', web: 'add' }}
                size={17}
                tintColor={theme.onPrimary}
              />
            }
            onPress={() => router.push({
              pathname: '/add-expense' as any,
              params: { tripId: trip.id },
            })}
            title="Add expense"
          />
        </View>
      ) : null}
    </Screen>
  );
}

function formatCategoryLabel(category: string) {
  return category
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
}

function getMemberName(userId: string, members: TripMember[]): string {
  return members.find((member) => member.userId === userId)?.name ?? `Former member · ${userId.slice(0, 8)}`;
}

function formatCents(cents: bigint, currencyCode: string): string {
  return formatOverviewCurrency(Number(cents) / 100, currencyCode);
}

function formatOverviewCurrency(value: number, currencyCode: string): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

function CategoryIcon({ category, color }: { category: ExpenseCategory; color: string }) {
  switch (category) {
    case 'TRAVEL':
      return <SymbolView name={{ ios: 'airplane', android: 'flight', web: 'flight' }} tintColor={color} size={19} />;
    case 'FOOD':
      return <SymbolView name={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }} tintColor={color} size={19} />;
    case 'SIGHTSEEING':
      return <SymbolView name={{ ios: 'binoculars', android: 'travel_explore', web: 'travel_explore' }} tintColor={color} size={19} />;
    case 'STAY':
      return <SymbolView name={{ ios: 'bed.double', android: 'hotel', web: 'hotel' }} tintColor={color} size={19} />;
    case 'SHOPPING':
      return <SymbolView name={{ ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' }} tintColor={color} size={19} />;
    case 'TRANSPORT':
      return <SymbolView name={{ ios: 'bus', android: 'directions_bus', web: 'directions_bus' }} tintColor={color} size={19} />;
    case 'OTHER':
      return <SymbolView name={{ ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' }} tintColor={color} size={19} />;
  }
}

const styles = StyleSheet.create({
  emptyScreenContent: {
    alignSelf: 'center',
    flexGrow: 1,
    maxWidth: 840,
    padding: Spacing.medium,
    paddingBottom: Spacing.two,
    width: '100%',
  },
  emptyHero: {
    height: 200,
    marginBottom: Spacing.two,
    marginHorizontal: -Spacing.medium,
    marginTop: -Spacing.medium,
    overflow: 'hidden',
    position: 'relative',
  },
  emptyHeroImage: {
    ...StyleSheet.absoluteFill,
  },
  emptyHeroTint: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(16, 28, 39, 0.08)',
  },
  emptyHeroBack: {
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
    borderColor: 'rgba(255, 255, 255, 0.3)',
    borderRadius: Radii.pill,
    borderWidth: 1,
    height: 44,
    justifyContent: 'center',
    left: Spacing.medium,
    position: 'absolute',
    top: Spacing.two,
    width: 44,
  },
  emptyScreenPanel: {
    borderTopLeftRadius: 72,
    borderTopRightRadius: 72,
    gap: Spacing.two,
    marginHorizontal: -Spacing.medium,
    marginTop: -Spacing.three,
    paddingHorizontal: Spacing.medium,
    paddingTop: Spacing.two,
  },
  emptyScreenTitle: {
    paddingHorizontal: Spacing.one,
  },
  emptyScreenCard: {
    alignItems: 'center',
    borderRadius: Radii.hero,
    borderWidth: 1,
    gap: Spacing.two,
    justifyContent: 'center',
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.four,
  },
  emptyScreenMessage: {
    textAlign: 'center',
  },
  emptyScreenDescription: {
    maxWidth: 440,
    textAlign: 'center',
  },
  emptyScreenAction: {
    alignSelf: 'center',
    borderRadius: Radii.pill,
    maxWidth: 560,
    minHeight: 52,
    width: '90%',
  },
  emptyWalletBadge: {
    alignItems: 'center',
    borderColor: 'transparent',
    borderRadius: 30,
    borderWidth: 4,
    height: 88,
    justifyContent: 'center',
    width: 88,
  },
  screen: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: Spacing.medium,
    paddingTop: Spacing.medium,
    paddingBottom: Spacing.four,
    maxWidth: 840,
    alignSelf: 'center',
    width: '100%',
  },
  summaryCard: {
    borderRadius: Radii.hero,
    padding: Spacing.medium,
    marginBottom: Spacing.three,
    overflow: 'hidden',
    shadowOpacity: 0.08,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 },
    elevation: 2,
  },
  summaryPressed: {
    opacity: 0.94,
    transform: [{ scale: 0.995 }],
  },
  stickyAction: {
    alignSelf: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    maxWidth: 840,
    paddingHorizontal: Spacing.medium,
    paddingVertical: Spacing.two,
    width: '100%',
  },
  permissionCard: {
    marginBottom: Spacing.two,
    padding: Spacing.three,
  },
  summaryHeading: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.three,
    marginBottom: Spacing.three,
  },
  summaryCopy: {
    flex: 1,
  },
  summaryEyebrow: {
    fontWeight: '600',
    marginBottom: Spacing.one,
  },
  budgetValue: {
    marginBottom: Spacing.one,
  },
  budgetMark: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    opacity: 0.94,
  },
  progressTrack: {
    height: 7,
    borderRadius: Radii.pill,
    overflow: 'hidden',
    marginTop: Spacing.three,
  },
  progressFill: {
    height: '100%',
    borderRadius: Radii.pill,
  },
  progressNote: {
    marginTop: Spacing.two,
    textAlign: 'center',
  },
  summaryMetrics: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.three,
    marginBottom: Spacing.one,
  },
  metric: {
    flex: 1,
    minWidth: 0,
  },
  metricDivider: {
    width: 1,
    marginVertical: Spacing.one,
  },
  overBudgetMetric: {
    borderRadius: Radii.control,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
    marginVertical: -Spacing.one,
  },
  metricValue: {
    marginTop: Spacing.one,
  },
  stateMessage: {
    marginBottom: Spacing.three,
  },
  errorCard: {
    borderWidth: 1,
    borderRadius: Radii.card,
    padding: Spacing.three,
    marginBottom: Spacing.three,
  },
  errorText: {
    marginBottom: Spacing.two,
  },
  actionError: {
    marginBottom: Spacing.three,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.two,
    marginBottom: Spacing.three,
  },
  sectionCopy: {
    flex: 1,
  },
  sectionSubtitle: {
    marginTop: Spacing.half,
  },
  expensesHeading: {
    marginBottom: Spacing.three,
  },
  expenseHeadingActions: {
    alignItems: 'flex-end',
    gap: Spacing.one,
  },
  historyAction: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: Spacing.one,
  },
  emptyExpenses: {
    alignItems: 'flex-start',
    padding: Spacing.three,
    marginBottom: Spacing.three,
  },
  emptyIcon: {
    width: 48,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.card,
    marginBottom: Spacing.three,
  },
  emptyTitle: {
    marginBottom: Spacing.one,
  },
  emptyCopy: {
    marginBottom: Spacing.three,
  },
  expenseCard: {
    padding: Spacing.three,
    marginBottom: Spacing.two,
  },
  expenseTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.two,
  },
  expenseIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.control,
  },
  expenseDetails: {
    flex: 1,
    minWidth: 0,
  },
  expenseDescription: {
    marginBottom: Spacing.half,
  },
  expenseMeta: {
    flexShrink: 1,
  },
  expenseAmount: {
    flexShrink: 1,
    maxWidth: '38%',
    textAlign: 'right',
  },
  expenseSummary: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.two,
    marginTop: Spacing.one,
  },
  backButton: {
    marginTop: Spacing.three,
  },
  pressed: {
    opacity: 0.72,
  },
});
