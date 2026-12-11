import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useCallback, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, View } from 'react-native';

import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SecondaryButton,
  StatusBadge,
} from '@/components/ui/design-system';
import { Elevation, Radii, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';
import { formatDate, formatExpenseCurrency } from '@/data/travelData';
import { useTheme } from '@/hooks/use-theme';
import {
  ExpenseCategory,
  ExpenseSplitMethod,
  fetchExpensesForTrip,
  fetchTripExpensePermissions,
  TravelExpense,
  TripExpensePermissions,
} from '@/services/expenseService';
import { fetchTripMembers, TripMember } from '@/services/collaborationService';

type DetailData = {
  expense: TravelExpense;
  members: TripMember[];
  permissions: TripExpensePermissions;
};

const contentStyle = {
  alignSelf: 'center' as const,
  gap: Spacing.three,
  maxWidth: 680,
  padding: Spacing.medium,
  paddingBottom: Spacing.five,
  width: '100%' as const,
};

export default function ExpenseDetailsScreen() {
  const { tripId, expenseId } = useLocalSearchParams<{ tripId?: string; expenseId?: string }>();
  const { trips, refreshExpenses, deleteExpense } = useTravel();
  const { session } = useAuth();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const trip = trips.find((item) => item.id === tripId);
  const [detailData, setDetailData] = useState<DetailData | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [showVoidConfirmation, setShowVoidConfirmation] = useState(false);
  const [voiding, setVoiding] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [retry, setRetry] = useState(0);
  const requestKey = `${tripId ?? ''}:${expenseId ?? ''}:${retry}`;

  useFocusEffect(useCallback(() => {
    if (!tripId || !expenseId) return undefined;
    let active = true;
    setDetailData(null);
    setLoadedKey(null);
    setLoadError(null);
    void Promise.all([
      fetchExpensesForTrip(tripId, { includeVoided: true }),
      fetchTripMembers(tripId),
      fetchTripExpensePermissions(tripId),
      refreshExpenses(tripId, { includeVoided: true }),
    ])
      .then(([expenses, members, permissions]) => {
        if (!active) return;
        const expense = expenses.find((item) => item.id === expenseId);
        if (!expense) throw new Error('This expense is unavailable or no longer accessible.');
        setDetailData({ expense, members, permissions });
        setLoadedKey(requestKey);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Expense details could not be loaded.');
          setLoadedKey(requestKey);
        }
      });
    return () => {
      active = false;
    };
  }, [expenseId, refreshExpenses, requestKey, tripId]));

  const isLoading = Boolean(tripId && expenseId) && loadedKey !== requestKey;
  const requestError = loadedKey === requestKey ? loadError : null;
  const data = loadedKey === requestKey ? detailData : null;
  const expense = data?.expense;
  const payerName = data?.members.find((member) => member.userId === expense?.paidBy)?.name
    ?? 'Trip member';

  const handleVoid = async () => {
    if (!expense || expense.status !== 'active') return;
    setVoiding(true);
    setActionError(null);
    let voided = false;
    try {
      await deleteExpense(expense.id);
      voided = true;
      setDetailData((current) => current && current.expense.id === expense.id
        ? {
            ...current,
            expense: {
              ...current.expense,
              status: 'voided',
              voidedBy: session?.user.id ?? null,
              voidedAt: null,
            },
          }
        : current);
      setShowVoidConfirmation(false);
      await refreshExpenses(expense.tripId, { includeVoided: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'The expense could not be voided.';
      setActionError(voided
        ? `The expense was voided, but the history could not be refreshed: ${message}`
        : message);
    } finally {
      setVoiding(false);
    }
  };

  if (!tripId || !expenseId) {
    return (
      <Screen scroll contentContainerStyle={contentStyle}>
        <ScreenHeader onBack={() => router.back()} title="Expense details" />
        <EmptyState title="Expense unavailable" message="Open an expense from a trip to view its details." />
      </Screen>
    );
  }

  return (
    <Screen scroll contentContainerStyle={contentStyle}>
      <ScreenHeader
        onBack={() => router.back()}
        title="Expense details"
        subtitle={trip?.title ?? 'Trip expense'}
      />

      {isLoading ? <LoadingState label="Loading expense details…" /> : null}
      {requestError ? (
        <ErrorState
          title="Expense details unavailable"
          message={requestError}
          onRetry={() => {
            setDetailData(null);
            setLoadError(null);
            setLoadedKey(null);
            setRetry((value) => value + 1);
          }}
        />
      ) : null}
      {data && expense ? (
        <>
          <Card style={styles.hero} variant="raised">
            <View style={[styles.heroIcon, { backgroundColor: theme.accentSurface }]}>
              <CategoryIcon category={expense.category} color={theme.primary} />
            </View>
            <Text accessibilityRole="header" style={[Typography.title, styles.title, { color: theme.text }]}>
              {expense.title}
            </Text>
            <Text style={[Typography.display, { color: theme.text }]}>
              {formatExpenseCurrency(expense.amount, expense.currencyCode)}
            </Text>
            <View style={styles.categoryDate}>
              <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                {formatDate(expense.expenseDate)}
              </Text>
              <Text style={[Typography.caption, { color: theme.textMuted }]}>·</Text>
              <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                {formatCategory(expense.category)}
              </Text>
            </View>
            {expense.status === 'voided' ? <StatusBadge label="Voided" tone="danger" /> : null}
          </Card>

          <Card style={styles.detailsCard}>
            <DetailLine label="Paid by" value={payerName} />
            <DetailLine label="Split method" value={formatSplitMethod(expense.splitMethod)} />
            {expense.details ? <DetailLine label="Description" value={expense.details} /> : null}
            {expense.notes ? <DetailLine label="Notes" value={expense.notes} /> : null}
            {expense.status === 'voided' && expense.voidReason ? (
              <DetailLine label="Void reason" value={expense.voidReason} />
            ) : null}
          </Card>

          <View style={styles.participantsHeader}>
            <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>
              Split between
            </Text>
            <Text style={[Typography.caption, { color: theme.textSecondary }]}>
              {expense.splits.length} {expense.splits.length === 1 ? 'participant' : 'participants'}
            </Text>
          </View>
          {expense.splits.length > 0 ? (
            <Card style={styles.splitsCard}>
              {expense.splits.map((split) => {
                const memberName = data.members.find((member) => member.userId === split.userId)?.name
                  ?? `Former member · ${split.userId.slice(0, 8)}`;
                return (
                  <View key={split.id} style={[styles.splitRow, { borderBottomColor: theme.divider }]}>
                    <View style={[styles.personMark, { backgroundColor: theme.accentSurface }]}>
                      <Text style={[Typography.caption, { color: theme.primary }]}>
                        {memberName.slice(0, 1).toUpperCase()}
                      </Text>
                    </View>
                    <Text numberOfLines={1} style={[Typography.bodySmall, styles.memberName, { color: theme.text }]}>
                      {memberName}
                    </Text>
                    <Text style={[Typography.label, { color: theme.text }]}>
                      {formatExpenseCurrency(split.shareAmount, expense.currencyCode)}
                    </Text>
                  </View>
                );
              })}
            </Card>
          ) : (
            <Card style={styles.detailsCard}>
              <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
                No participant split records are available for this expense.
              </Text>
            </Card>
          )}

          {actionError ? (
            <Text accessibilityRole="alert" style={[Typography.bodySmall, { color: theme.danger }]}>
              {actionError}
            </Text>
          ) : null}

          {expense.status === 'active' ? (
            <View style={styles.actions}>
              {data.permissions.canEditExpenses ? (
                <PrimaryButton
                  leadingIcon={<SymbolView name={{ ios: 'pencil', android: 'edit', web: 'edit' }} size={17} tintColor={theme.onPrimary} />}
                  onPress={() => router.push({
                    pathname: '/add-expense' as any,
                    params: { tripId, expenseId: expense.id },
                  })}
                  title="Edit expense"
                  style={styles.actionButton}
                />
              ) : null}
              {data.permissions.canDeleteExpenses ? (
                <SecondaryButton
                  leadingIcon={<SymbolView name={{ ios: 'trash', android: 'delete', web: 'delete' }} size={17} tintColor={theme.danger} />}
                  onPress={() => setShowVoidConfirmation(true)}
                  title="Void expense"
                  style={styles.actionButton}
                />
              ) : null}
            </View>
          ) : null}
        </>
      ) : null}

      <Modal
        animationType="fade"
        onRequestClose={() => setShowVoidConfirmation(false)}
        transparent
        visible={showVoidConfirmation}
      >
        <View style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}>
          <View
            accessibilityRole="alert"
            style={[styles.confirmationCard, { backgroundColor: theme.surface, borderColor: theme.border }, Elevation.floating, { shadowColor: theme.shadow }]}
          >
            <Text accessibilityRole="header" style={[Typography.title, { color: theme.text }]}>
              Void this expense?
            </Text>
            <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
              The expense and its split history will remain accessible, but it will no longer count toward active spending.
            </Text>
            <View style={styles.confirmationActions}>
              <SecondaryButton
                disabled={voiding}
                onPress={() => setShowVoidConfirmation(false)}
                title="Cancel"
                style={styles.actionButton}
              />
              <PrimaryButton
                loading={voiding}
                onPress={() => void handleVoid()}
                title="Void expense"
                tone="danger"
                style={styles.actionButton}
              />
            </View>
          </View>
        </View>
      </Modal>
    </Screen>
  );
}

function DetailLine({ label, value }: { label: string; value: string }) {
  const theme = useTheme();
  return (
    <View style={{ gap: Spacing.one }}>
      <Text style={[Typography.caption, { color: theme.textSecondary }]}>{label}</Text>
      <Text style={[Typography.bodySmall, { color: theme.text, flexShrink: 1 }]}>{value}</Text>
    </View>
  );
}

function formatSplitMethod(method: ExpenseSplitMethod): string {
  switch (method) {
    case 'equal': return 'Equal split';
    case 'custom': return 'Custom amounts';
    case 'percentage': return 'Percentage';
    case 'shares': return 'Shares';
  }
}

function formatCategory(category: string): string {
  return category.toLowerCase().replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function CategoryIcon({ category, color }: { category: ExpenseCategory; color: string }) {
  switch (category) {
    case 'TRAVEL':
      return <SymbolView name={{ ios: 'airplane', android: 'flight', web: 'flight' }} tintColor={color} size={24} />;
    case 'FOOD':
      return <SymbolView name={{ ios: 'fork.knife', android: 'restaurant', web: 'restaurant' }} tintColor={color} size={24} />;
    case 'SIGHTSEEING':
      return <SymbolView name={{ ios: 'binoculars', android: 'travel_explore', web: 'travel_explore' }} tintColor={color} size={24} />;
    case 'STAY':
      return <SymbolView name={{ ios: 'bed.double', android: 'hotel', web: 'hotel' }} tintColor={color} size={24} />;
    case 'SHOPPING':
      return <SymbolView name={{ ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' }} tintColor={color} size={24} />;
    case 'TRANSPORT':
      return <SymbolView name={{ ios: 'bus', android: 'directions_bus', web: 'directions_bus' }} tintColor={color} size={24} />;
    case 'OTHER':
      return <SymbolView name={{ ios: 'ellipsis.circle', android: 'more_horiz', web: 'more_horiz' }} tintColor={color} size={24} />;
  }
}

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    hero: {
      alignItems: 'center',
      gap: Spacing.two,
      padding: Spacing.four,
    },
    heroIcon: {
      alignItems: 'center',
      borderRadius: Radii.pill,
      height: 56,
      justifyContent: 'center',
      width: 56,
    },
    title: {
      textAlign: 'center',
    },
    categoryDate: {
      alignItems: 'center',
      flexDirection: 'row',
      gap: Spacing.two,
    },
    detailsCard: {
      gap: Spacing.three,
      padding: Spacing.three,
    },
    participantsHeader: {
      alignItems: 'baseline',
      flexDirection: 'row',
      justifyContent: 'space-between',
      gap: Spacing.two,
    },
    splitsCard: {
      paddingHorizontal: Spacing.three,
    },
    splitRow: {
      alignItems: 'center',
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: 'row',
      gap: Spacing.two,
      minHeight: 56,
    },
    personMark: {
      alignItems: 'center',
      borderRadius: Radii.pill,
      height: 34,
      justifyContent: 'center',
      width: 34,
    },
    memberName: {
      flex: 1,
      minWidth: 0,
    },
    actions: {
      gap: Spacing.two,
    },
    actionButton: {
      flex: 1,
    },
    modalBackdrop: {
      alignItems: 'center',
      flex: 1,
      justifyContent: 'center',
      padding: Spacing.four,
    },
    confirmationCard: {
      borderRadius: Radii.card,
      borderWidth: 1,
      gap: Spacing.three,
      maxWidth: 480,
      padding: Spacing.four,
      width: '100%',
    },
    confirmationActions: {
      flexDirection: 'row',
      gap: Spacing.two,
    },
  });
}
