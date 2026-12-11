import { Image } from 'expo-image';
import { router, useLocalSearchParams } from 'expo-router';
import { SymbolView } from 'expo-symbols';
import { useEffect, useRef, useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import ExpenseSplitForm from '@/components/ExpenseSplitForm';
import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from '@/components/ui/design-system';
import { Radii, Spacing, Typography } from '@/constants/theme';
import { useAuth } from '@/context/auth-context';
import { useTravel } from '@/context/travel-context';
import { useTheme } from '@/hooks/use-theme';
import {
  ExpenseInput,
  fetchExpensesForTrip,
  fetchTripCurrency,
  fetchTripExpensePermissions,
  TripExpensePermissions,
  TravelExpense,
} from '@/services/expenseService';
import { fetchTripMembers, TripMember } from '@/services/collaborationService';

type ExpenseScreenData = {
  members: TripMember[];
  permissions: TripExpensePermissions;
  currencyCode: string;
  expense: TravelExpense | undefined;
};

export default function AddExpenseScreen() {
  const { tripId, expenseId } = useLocalSearchParams<{ tripId?: string; expenseId?: string }>();
  const { addExpense, updateExpense } = useTravel();
  const { session } = useAuth();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const [screenData, setScreenData] = useState<ExpenseScreenData | null>(null);
  const [loadedRequestKey, setLoadedRequestKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(tripId));
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [retryRequest, setRetryRequest] = useState(0);
  const saveInProgress = useRef(false);
  const requestKey = `${tripId ?? ''}:${expenseId ?? ''}`;

  useEffect(() => {
    if (!tripId) return undefined;

    let active = true;
    const expensesRequest = expenseId
      ? fetchExpensesForTrip(tripId).then((expenses) =>
          expenses.find((expense) => expense.id === expenseId),
        )
      : Promise.resolve(undefined);

    void Promise.all([
      fetchTripMembers(tripId),
      fetchTripExpensePermissions(tripId),
      fetchTripCurrency(tripId),
      expensesRequest,
    ])
      .then(([members, permissions, currencyCode, expense]) => {
        if (!active) return;
        if (expenseId && !expense) {
          setLoadError('This active expense could not be found or is no longer available.');
          setLoadedRequestKey(requestKey);
          return;
        }
        setScreenData({ members, permissions, currencyCode, expense });
        setLoadError(null);
        setLoadedRequestKey(requestKey);
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Trip expense details could not be loaded.');
          setLoadedRequestKey(requestKey);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [expenseId, requestKey, retryRequest, tripId]);

  const requestLoading = Boolean(tripId) && (loading || loadedRequestKey !== requestKey);
  const requestError = tripId && loadedRequestKey === requestKey ? loadError : null;
  const requestData = tripId && loadedRequestKey === requestKey ? screenData : null;

  const handleSave = async (input: ExpenseInput) => {
    if (saveInProgress.current) return;
    saveInProgress.current = true;
    setSaveError(null);
    setSaving(true);
    try {
      if (expenseId) await updateExpense(expenseId, input);
      else await addExpense(input);
      router.back();
    } catch (error) {
      setSaveError(error instanceof Error ? error.message : 'Expense could not be saved.');
    } finally {
      saveInProgress.current = false;
      setSaving(false);
    }
  };

  const userIsActiveMember = screenData?.members.some(
    (member) => member.userId === session?.user.id,
  ) ?? false;
  const permitted = screenData
    ? userIsActiveMember && (expenseId
      ? screenData.permissions.canEditExpenses
      : screenData.permissions.canAddExpenses)
    : false;

  return (
    <Screen safeArea={false} style={styles.screen}>
      <StatusBar hidden={false} style="light" />
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.keyboardAvoiding}
      >
        <View
          style={[
            styles.header,
            {
              paddingTop: insets.top + Spacing.two,
              paddingLeft: insets.left + Spacing.medium,
              paddingRight: insets.right + Spacing.medium,
            },
          ]}
        >
          <Image
            source={require('../../assets/images/expense-header-gradient.png')}
            contentFit="cover"
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.headerRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={() => router.back()}
              style={({ pressed }) => [
                styles.backButton,
                {
                  backgroundColor: 'rgba(255, 255, 255, 0.12)',
                  borderColor: 'rgba(255, 255, 255, 0.24)',
                },
                pressed && styles.pressed,
              ]}
            >
              <SymbolView
                name={{ ios: 'arrow.left', android: 'arrow_back', web: 'arrow_back' }}
                size={20}
                tintColor={theme.onImage}
              />
            </Pressable>
            <Text accessibilityRole="header" style={[Typography.headline, { color: theme.onImage }]}>
              {expenseId ? 'Edit Expense' : 'Add Expense'}
            </Text>
          </View>
        </View>

        <View style={[styles.body, { paddingLeft: insets.left, paddingRight: insets.right }]}>
          {requestLoading ? <LoadingState label="Loading trip expense details…" /> : null}
          {!requestLoading && requestError ? (
            <ErrorState
              message={requestError}
              onRetry={() => {
                setScreenData(null);
                setLoadError(null);
                setLoading(true);
                setLoadedRequestKey(null);
                setRetryRequest((request) => request + 1);
              }}
            />
          ) : null}
          {!requestLoading && !requestError && requestData && !permitted ? (
            <EmptyState
              title="Expense access unavailable"
              message={expenseId
                ? 'You need active trip membership and permission to edit this expense.'
                : 'You need active trip membership and permission to add trip expenses.'}
            />
          ) : null}
          {!requestLoading && !requestError && requestData && permitted && requestData.members.length === 0 ? (
            <EmptyState
              title="No active trip members"
              message="An expense needs at least one active trip member to share it."
            />
          ) : null}
          {saveError ? (
            <Text accessibilityRole="alert" style={[Typography.bodySmall, styles.saveError, { color: theme.danger }]}>
              {saveError}
            </Text>
          ) : null}
          {!requestLoading && !requestError && requestData && permitted && requestData.members.length > 0 ? (
            <ExpenseSplitForm
              key={expenseId ?? 'new-expense'}
              tripId={tripId ?? ''}
              currencyCode={requestData.currencyCode}
              members={requestData.members}
              currentUserId={session?.user.id ?? null}
              initialExpense={requestData.expense}
              loading={saving}
              onSave={handleSave}
            />
          ) : null}
          {!tripId ? (
            <View style={styles.noTrip}>
              <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
                Return to Budget and choose a trip before adding an expense.
              </Text>
            </View>
          ) : null}
        </View>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  keyboardAvoiding: {
    flex: 1,
  },
  header: {
    borderBottomLeftRadius: Radii.large,
    borderBottomRightRadius: Radii.large,
    overflow: 'hidden',
    paddingBottom: Spacing.three,
    paddingTop: Spacing.two,
  },
  headerRow: {
    alignItems: 'center',
    flexDirection: 'row',
    gap: Spacing.three,
    minHeight: 48,
  },
  backButton: {
    alignItems: 'center',
    borderRadius: Radii.pill,
    borderWidth: 1,
    height: 42,
    justifyContent: 'center',
    width: 42,
  },
  body: {
    flex: 1,
    minHeight: 0,
  },
  saveError: {
    marginHorizontal: Spacing.medium,
    marginTop: Spacing.two,
  },
  noTrip: {
    padding: Spacing.medium,
  },
  pressed: {
    opacity: 0.72,
  },
});
