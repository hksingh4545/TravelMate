import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  Chip,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  PhotoHeader,
  Screen,
  ScreenHeader,
  SearchInput,
  StatusBadge,
  usePhotoHeaderScroll,
} from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';
import { formatDate, formatExpenseCurrency } from '@/data/travelData';
import { useTheme } from '@/hooks/use-theme';
import {
  ExpenseCategory,
  fetchTripCurrency,
  fetchTripExpensePermissions,
  TravelExpense,
  TripExpensePermissions,
} from '@/services/expenseService';
import { fetchTripMembers, TripMember } from '@/services/collaborationService';
import { amountToCents } from '@/services/tripBalanceService';

type ExpenseFilter = 'all' | 'mine' | 'others';
type ExpenseMetadata = {
  currencyCode: string;
  members: TripMember[];
  permissions: TripExpensePermissions;
};

const contentStyle = {
  alignSelf: 'center' as const,
  gap: Spacing.three,
  maxWidth: 760,
  padding: Spacing.medium,
  paddingBottom: Spacing.five,
  width: '100%' as const,
};

const filters: { value: ExpenseFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'mine', label: 'My expenses' },
  { value: 'others', label: 'Others' },
];

export default function AllExpensesScreen() {
  const { tripId } = useLocalSearchParams<{ tripId?: string }>();
  const { trips, expenses, expensesState, refreshExpenses } = useTravel();
  const { session } = useAuth();
  const theme = useTheme();
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const trip = trips.find((item) => item.id === tripId);
  const [metadata, setMetadata] = useState<ExpenseMetadata | null>(null);
  const [metadataTripId, setMetadataTripId] = useState<string | null>(null);
  const [metadataError, setMetadataError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ExpenseFilter>('all');
  const loadRequestId = useRef(0);

  const loadExpenseData = useCallback(async () => {
    if (!tripId) return;
    const requestId = ++loadRequestId.current;
    setMetadata(null);
    setMetadataTripId(null);
    setMetadataError(null);
    try {
      const [currencyCode, members, permissions] = await Promise.all([
        fetchTripCurrency(tripId),
        fetchTripMembers(tripId),
        fetchTripExpensePermissions(tripId),
        refreshExpenses(tripId, { includeVoided: true }),
      ]);
      if (requestId === loadRequestId.current) {
        setMetadata({ currencyCode, members, permissions });
        setMetadataTripId(tripId);
      }
    } catch (error) {
      if (requestId === loadRequestId.current) {
        setMetadataError(error instanceof Error ? error.message : 'Trip expenses could not be loaded.');
        setMetadataTripId(tripId);
      }
    }
  }, [refreshExpenses, tripId]);

  useFocusEffect(useCallback(() => {
    void loadExpenseData();
    return () => {
      loadRequestId.current += 1;
    };
  }, [loadExpenseData]));

  const tripExpenses = useMemo(
    () => expenses.filter((expense) => expense.tripId === tripId),
    [expenses, tripId],
  );
  const activeExpenses = useMemo(
    () => tripExpenses.filter((expense) => expense.status === 'active'),
    [tripExpenses],
  );
  const currentMetadata = metadataTripId === tripId ? metadata : null;
  const totalSpent = useMemo(() => {
    try {
      const cents = activeExpenses.reduce((total, expense) => {
        if (currentMetadata && expense.currencyCode !== currentMetadata.currencyCode) {
          throw new Error('Expenses use different currencies and cannot be combined.');
        }
        return total + amountToCents(expense.amount);
      }, 0n);
      return { cents, error: null };
    } catch (error) {
      return {
        cents: null,
        error: error instanceof Error ? error.message : 'Trip spending total is unavailable.',
      };
    }
  }, [activeExpenses, currentMetadata]);
  const memberNames = useMemo(
    () => new Map((metadataTripId === tripId ? metadata?.members ?? [] : []).map((member) => [member.userId, member.name])),
    [metadata, metadataTripId, tripId],
  );
  const filteredExpenses = useMemo(() => {
    const normalizedSearch = search.trim().toLocaleLowerCase();
    return tripExpenses.filter((expense) => {
      if (filter === 'mine' && expense.paidBy !== session?.user.id) return false;
      if (filter === 'others' && expense.paidBy === session?.user.id) return false;
      if (!normalizedSearch) return true;
      const payerName = memberNames.get(expense.paidBy) ?? '';
      return [
        expense.title,
        expense.details,
        expense.category,
        payerName,
        formatDate(expense.expenseDate),
      ].some((value) => value.toLocaleLowerCase().includes(normalizedSearch));
    });
  }, [filter, memberNames, search, session?.user.id, tripExpenses]);
  const groups = useMemo(() => {
    const grouped = new Map<string, TravelExpense[]>();
    for (const expense of filteredExpenses) {
      const group = grouped.get(expense.expenseDate) ?? [];
      group.push(expense);
      grouped.set(expense.expenseDate, group);
    }
    return [...grouped.entries()];
  }, [filteredExpenses]);
  const loadingMetadata = Boolean(tripId) && metadataTripId !== tripId;
  const canAddExpenses = currentMetadata?.permissions.canAddExpenses === true;

  if (!tripId) {
    return (
      <Screen scroll contentContainerStyle={contentStyle}>
        <ScreenHeader onBack={() => router.back()} title="All expenses" />
        <EmptyState title="Trip not selected" message="Choose a trip to view its expenses." />
      </Screen>
    );
  }

  if (
    trip &&
    !loadingMetadata &&
    !metadataError &&
    !expensesState.loading &&
    !expensesState.error &&
    tripExpenses.length === 0
  ) {
    return (
      <Screen
        scroll
        contentContainerStyle={[contentStyle, styles.emptyScreenContent]}
        scrollViewProps={{ onScroll, scrollEventThrottle: 16 }}
        collapsibleHeader={{
          title: 'Expenses',
          subtitle: trip.title,
          onBack: () => router.back(),
          scrollOffset,
        }}
      >
        <PhotoHeader
          scrollOffset={scrollOffset}
          onBack={() => router.back()}
          title=""
          imageSource={trip.coverImageUrl}
          imageLabel={`${trip.destination} trip landscape`}
          imageVariant="trip"
          height={236}
        >
          <View pointerEvents="none" style={styles.emptyWalletDock}>
            <View style={[styles.emptyWalletBadge, { backgroundColor: theme.header, borderColor: theme.surface }]}>
              <SymbolView
                name={{ ios: 'wallet.pass.fill', android: 'account_balance_wallet', web: 'account_balance_wallet' }}
                tintColor={theme.onImage}
                size={30}
              />
            </View>
          </View>
        </PhotoHeader>
        <View style={styles.emptyScreenCopy}>
          <Text accessibilityRole="header" style={[Typography.headline, { color: theme.text }]}>
            No expenses yet!
          </Text>
          <Text style={[Typography.body, styles.emptyScreenMessage, { color: theme.textSecondary }]}>
            {canAddExpenses
              ? 'Start adding expenses to keep track of your trip spending.'
              : 'No expenses are available for this trip yet.'}
          </Text>
          {canAddExpenses ? (
            <PrimaryButton
              leadingIcon={<SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={19} tintColor={theme.onPrimary} />}
              onPress={() => router.push({ pathname: '/add-expense' as any, params: { tripId } })}
              title="Add Expense"
              style={styles.emptyScreenAction}
            />
          ) : null}
        </View>
      </Screen>
    );
  }

  return (
    <Screen scroll contentContainerStyle={contentStyle}>
      <ScreenHeader
        onBack={() => router.back()}
        title="All expenses"
        subtitle={trip?.title ?? 'Trip expense history'}
      />

      {trip ? (
        <Card style={[styles.totalCard, { backgroundColor: theme.header }]}>
          <Text style={[Typography.caption, { color: theme.onImage, opacity: 0.8 }]}>Active trip expenses</Text>
          <Text style={[Typography.headline, { color: theme.onImage }]}>
            {expensesState.loading || loadingMetadata
              ? 'Loading…'
              : totalSpent.cents === null
                ? 'Unavailable'
                : formatExpenseCurrency(Number(totalSpent.cents) / 100, currentMetadata?.currencyCode ?? trip.currency)}
          </Text>
          <Text style={[Typography.caption, { color: theme.onImage, opacity: 0.8 }]}>
            {totalSpent.error && !loadingMetadata
              ? totalSpent.error
              : `${activeExpenses.length} active ${activeExpenses.length === 1 ? 'expense' : 'expenses'}${
                  tripExpenses.length > activeExpenses.length
                    ? ` · ${tripExpenses.length - activeExpenses.length} voided in history`
                    : ''
                }`}
          </Text>
        </Card>
      ) : null}

      <SearchInput
        accessibilityLabel="Search trip expenses"
        onChangeText={setSearch}
        placeholder="Search expenses, categories, or payer"
        value={search}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterList}
      >
        {filters.map((item) => (
          <Chip
            key={item.value}
            label={item.label}
            onPress={() => setFilter(item.value)}
            selected={filter === item.value}
          />
        ))}
      </ScrollView>

      {expensesState.loading || loadingMetadata ? <LoadingState label="Loading expense history…" /> : null}
      {metadataError ? (
        <ErrorState
          title="Expense history unavailable"
          message={metadataError}
          onRetry={() => void loadExpenseData()}
        />
      ) : null}
      {expensesState.error && !metadataError ? (
        <ErrorState
          title="Expenses could not be loaded"
          message={expensesState.error}
          onRetry={() => void refreshExpenses(tripId, { includeVoided: true }).catch(() => undefined)}
        />
      ) : null}

      {!loadingMetadata && !metadataError && tripExpenses.length === 0 && !expensesState.loading ? (
        <EmptyState
          actionLabel={currentMetadata?.permissions.canAddExpenses ? '+ Add expense' : undefined}
          message={currentMetadata?.permissions.canAddExpenses
            ? 'Start tracking your trip spending by adding your first expense.'
            : 'No expenses are available for this trip yet.'}
          onAction={currentMetadata?.permissions.canAddExpenses
            ? () => router.push({ pathname: '/add-expense' as any, params: { tripId } })
            : undefined}
          title="No expenses yet"
        />
      ) : null}

      {!loadingMetadata && !metadataError && tripExpenses.length > 0 && filteredExpenses.length === 0 ? (
        <EmptyState
          message="Try a different search or choose another filter."
          title="No matching expenses"
        />
      ) : null}

      {groups.map(([date, items]) => (
        <View key={date} style={styles.dateGroup}>
          <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>
            {getDateHeading(date)}
          </Text>
          {items.map((expense) => (
            <Pressable
              key={expense.id}
              accessibilityLabel={`${expense.title}, ${formatExpenseCurrency(expense.amount, expense.currencyCode)}, paid by ${memberNames.get(expense.paidBy) ?? 'trip member'}${expense.status === 'voided' ? ', voided' : ''}`}
              accessibilityRole="button"
              onPress={() => router.push({
                pathname: '/expense-details' as any,
                params: { tripId, expenseId: expense.id },
              })}
              style={({ pressed }) => pressed ? styles.pressed : undefined}
            >
              <Card style={[styles.expenseCard, expense.status === 'voided' && styles.voidedCard]}>
                <View style={[styles.categoryIcon, { backgroundColor: theme.accentSurface }]}>
                  <CategoryIcon category={expense.category} color={theme.primary} />
                </View>
                <View style={styles.expenseCopy}>
                  <Text numberOfLines={1} style={[Typography.label, { color: theme.text }]}>
                    {expense.title}
                  </Text>
                  <Text numberOfLines={1} style={[Typography.caption, { color: theme.textSecondary }]}>
                    {formatCategory(expense.category)} · Paid by {memberNames.get(expense.paidBy) ?? 'trip member'}
                  </Text>
                  {expense.status === 'voided' ? <StatusBadge label="Voided" tone="danger" /> : null}
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[Typography.label, styles.amount, { color: expense.status === 'voided' ? theme.textMuted : theme.text }]}
                >
                  {formatExpenseCurrency(expense.amount, expense.currencyCode)}
                </Text>
              </Card>
            </Pressable>
          ))}
        </View>
      ))}

      {currentMetadata?.permissions.canAddExpenses ? (
        <PrimaryButton
          leadingIcon={<SymbolView name={{ ios: 'plus', android: 'add', web: 'add' }} size={17} tintColor={theme.onPrimary} />}
          onPress={() => router.push({ pathname: '/add-expense' as any, params: { tripId } })}
          title="Add expense"
        />
      ) : null}
    </Screen>
  );
}

function getDateHeading(value: string): string {
  const date = new Date();
  const today = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  date.setDate(date.getDate() - 1);
  const yesterday = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
  if (value === today) return 'Today';
  if (value === yesterday) return 'Yesterday';
  return formatDate(value);
}

function formatCategory(category: string): string {
  return category.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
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

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    emptyScreenContent: {
      flexGrow: 1,
      paddingBottom: Spacing.four,
    },
    emptyWalletDock: {
      alignItems: 'center',
      height: 72,
      justifyContent: 'center',
      marginBottom: -Spacing.four,
    },
    emptyWalletBadge: {
      alignItems: 'center',
      borderRadius: Radii.large,
      borderWidth: 4,
      elevation: 3,
      height: 62,
      justifyContent: 'center',
      width: 62,
    },
    emptyScreenCopy: {
      alignItems: 'center',
      gap: Spacing.two,
      paddingHorizontal: Spacing.three,
      paddingTop: Spacing.four,
    },
    emptyScreenMessage: {
      maxWidth: 300,
      textAlign: 'center',
    },
    emptyScreenAction: {
      alignSelf: 'center',
      borderRadius: Radii.pill,
      marginTop: Spacing.two,
      maxWidth: 248,
      width: '100%',
    },
    totalCard: {
      gap: Spacing.one,
      padding: Spacing.three,
    },
    filterList: {
      gap: Spacing.two,
      paddingVertical: Spacing.one,
    },
    dateGroup: {
      gap: Spacing.two,
    },
    expenseCard: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: Spacing.two,
      padding: Spacing.three,
    },
    voidedCard: {
      backgroundColor: theme.backgroundSelected,
    },
    categoryIcon: {
      alignItems: 'center',
      borderRadius: Radii.pill,
      height: 42,
      justifyContent: 'center',
      width: 42,
    },
    expenseCopy: {
      flex: 1,
      gap: Spacing.half,
      minWidth: 0,
    },
    amount: {
      flexShrink: 1,
      textAlign: 'right',
    },
    pressed: {
      opacity: 0.78,
    },
  });
}
