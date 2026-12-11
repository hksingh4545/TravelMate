import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  Card,
  ConfirmationDialog,
  EmptyState,
  ErrorState,
  LoadingState,
  PhotoHeader,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextInput,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTravel } from "@/context/travel-context";
import { formatDate, formatExpenseCurrency } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";
import {
  ExpenseCategory,
  ExpenseSettlement,
  fetchExpenseSettlementsForTrip,
  fetchTripCurrency,
} from "@/services/expenseService";
import { fetchTripMembers, TripMember } from "@/services/collaborationService";
import {
  amountToCents,
  calculateTripBalanceSummary,
  TripMemberBalance,
} from "@/services/tripBalanceService";

type SpendState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; spentCents: bigint };

type LedgerMetadataState =
  | { tripId: string; status: "loading" }
  | { tripId: string; status: "error"; message: string }
  | {
      tripId: string;
      status: "ready";
      currencyCode: string;
      members: TripMember[];
      settlements: ExpenseSettlement[];
    };

type PersonalFinanceState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      totalExpenseCents: bigint;
      currentUserBalance: TripMemberBalance | null;
    };

const categoryIconNames = {
  TRAVEL: { ios: "airplane", android: "flight", web: "flight" },
  FOOD: { ios: "fork.knife", android: "restaurant", web: "restaurant" },
  SIGHTSEEING: {
    ios: "binoculars",
    android: "travel_explore",
    web: "travel_explore",
  },
  STAY: { ios: "bed.double", android: "hotel", web: "hotel" },
  SHOPPING: { ios: "bag", android: "shopping_bag", web: "shopping_bag" },
  TRANSPORT: { ios: "bus", android: "directions_bus", web: "directions_bus" },
  OTHER: { ios: "ellipsis.circle", android: "more_horiz", web: "more_horiz" },
} as const satisfies Record<
  ExpenseCategory,
  { ios: string; android: string; web: string }
>;

export default function TripBudgetScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const tripId =
    typeof params.tripId === "string" && params.tripId.length > 0
      ? params.tripId
      : null;

  if (!tripId) {
    return (
      <Screen scroll>
        <EmptyState
          actionLabel="Choose a trip"
          message="Select a trip before viewing its budget."
          onAction={() => router.replace("/budget" as any)}
          title="Trip not selected"
        />
      </Screen>
    );
  }

  return <SelectedTripBudgetScreen tripId={tripId} />;
}

function SelectedTripBudgetScreen({ tripId }: { tripId: string }) {
  const {
    trips,
    tripsState,
    expenses,
    expensesState,
    refreshTrips,
    refreshExpenses,
    updateTrip,
  } = useTravel();
  const { session } = useAuth();
  const theme = useTheme();
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const [ledgerMetadata, setLedgerMetadata] = useState<LedgerMetadataState>({
    tripId,
    status: "loading",
  });
  const [personalDetailsExpanded, setPersonalDetailsExpanded] = useState(false);
  const [editingBudget, setEditingBudget] = useState(false);
  const [removeBudgetVisible, setRemoveBudgetVisible] = useState(false);
  const [budgetDraft, setBudgetDraft] = useState("");
  const [budgetSaving, setBudgetSaving] = useState(false);
  const [budgetError, setBudgetError] = useState<string | null>(null);
  const ledgerRequestId = useRef(0);
  const trip = trips.find((item) => item.id === tripId);
  const activeExpenses = useMemo(
    () =>
      trip
        ? expenses.filter(
            (expense) =>
              expense.tripId === trip.id && expense.status === "active",
          )
        : [],
    [expenses, trip],
  );
  const spendState = useMemo<SpendState>(() => {
    if (expensesState.loading) return { status: "loading" };
    if (expensesState.error)
      return { status: "error", message: expensesState.error };
    if (!trip)
      return { status: "error", message: "Trip details are unavailable." };
    try {
      if (
        activeExpenses.some((expense) => expense.currencyCode !== trip.currency)
      ) {
        throw new Error(
          "Trip expenses use a different currency and cannot be combined safely.",
        );
      }
      return {
        status: "ready",
        spentCents: activeExpenses.reduce(
          (sum, expense) => sum + amountToCents(expense.amount),
          0n,
        ),
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Trip spending could not be calculated accurately.",
      };
    }
  }, [activeExpenses, expensesState.error, expensesState.loading, trip]);
  const budgetState = useMemo(() => {
    if (!trip) return { cents: null, error: null };
    try {
      const cents = amountToCents(trip.estimatedBudget);
      if (cents < 0n) throw new Error("Trip budget cannot be negative.");
      return { cents, error: null };
    } catch (error) {
      return {
        cents: null,
        error:
          error instanceof Error
            ? error.message
            : "Trip budget is unavailable.",
      };
    }
  }, [trip]);

  const loadLedgerMetadata = useCallback(async () => {
    const requestId = ++ledgerRequestId.current;
    setLedgerMetadata({ tripId, status: "loading" });
    try {
      const [currencyCode, members, settlements] = await Promise.all([
        fetchTripCurrency(tripId),
        fetchTripMembers(tripId),
        fetchExpenseSettlementsForTrip(tripId),
      ]);
      if (requestId === ledgerRequestId.current) {
        setLedgerMetadata({
          tripId,
          status: "ready",
          currencyCode,
          members,
          settlements,
        });
      }
    } catch (error) {
      if (requestId === ledgerRequestId.current) {
        setLedgerMetadata({
          tripId,
          status: "error",
          message:
            error instanceof Error
              ? error.message
              : "Personal expense details could not be loaded.",
        });
      }
    }
  }, [tripId]);

  useFocusEffect(
    useCallback(() => {
      if (!trip) return;
      void refreshExpenses(tripId).catch(() => undefined);
    }, [refreshExpenses, trip, tripId]),
  );
  useFocusEffect(
    useCallback(() => {
      void loadLedgerMetadata();
      return () => {
        ledgerRequestId.current += 1;
      };
    }, [loadLedgerMetadata]),
  );

  const hasBudget = budgetState.cents !== null && budgetState.cents > 0n;
  const remainingCents =
    hasBudget && spendState.status === "ready"
      ? budgetState.cents - spendState.spentCents
      : null;
  const overBudget = remainingCents !== null && remainingCents < 0n;
  const spendPercent =
    hasBudget && spendState.status === "ready"
      ? Number((spendState.spentCents * 10_000n) / budgetState.cents) / 100
      : null;
  const progressWidth =
    spendPercent === null
      ? "0%"
      : (`${Math.max(0, Math.min(100, spendPercent))}%` as `${number}%`);
  const openBudgetEditor = () => {
    setBudgetDraft(
      trip && trip.estimatedBudget > 0 ? String(trip.estimatedBudget) : "",
    );
    setBudgetError(null);
    setEditingBudget(true);
  };
  const saveBudget = async () => {
    if (!trip) return;
    const value = budgetDraft.trim() ? Number(budgetDraft) : 0;
    if (!Number.isFinite(value) || value < 0) {
      setBudgetError("Budget must be zero or a positive number.");
      return;
    }
    setBudgetSaving(true);
    setBudgetError(null);
    try {
      await updateTrip(trip.id, { estimatedBudget: value });
      setEditingBudget(false);
      await refreshTrips();
    } catch (error) {
      setBudgetError(
        error instanceof Error ? error.message : "Budget could not be updated.",
      );
    } finally {
      setBudgetSaving(false);
    }
  };
  const removeBudget = async () => {
    if (!trip) return;
    setBudgetSaving(true);
    setBudgetError(null);
    try {
      await updateTrip(trip.id, { estimatedBudget: 0 });
      setRemoveBudgetVisible(false);
      await refreshTrips();
    } catch (error) {
      setBudgetError(
        error instanceof Error ? error.message : "Budget could not be removed.",
      );
    } finally {
      setBudgetSaving(false);
    }
  };
  const activeLedgerMetadata = useMemo<LedgerMetadataState>(
    () =>
      ledgerMetadata.tripId === tripId
        ? ledgerMetadata
        : { tripId, status: "loading" },
    [ledgerMetadata, tripId],
  );
  const personalFinance = useMemo<PersonalFinanceState>(() => {
    if (expensesState.loading || activeLedgerMetadata.status === "loading") {
      return { status: "loading" };
    }
    if (expensesState.error) {
      return { status: "error", message: expensesState.error };
    }
    if (activeLedgerMetadata.status === "error") {
      return { status: "error", message: activeLedgerMetadata.message };
    }
    try {
      const summary = calculateTripBalanceSummary(
        activeExpenses,
        activeLedgerMetadata.settlements,
        activeLedgerMetadata.members,
        activeLedgerMetadata.currencyCode,
      );
      return {
        status: "ready",
        totalExpenseCents: summary.totalExpenseCents,
        currentUserBalance: session?.user.id
          ? (summary.memberBalances.find(
              (member) => member.userId === session.user.id,
            ) ?? null)
          : null,
      };
    } catch (error) {
      return {
        status: "error",
        message:
          error instanceof Error
            ? error.message
            : "Personal expense details could not be calculated.",
      };
    }
  }, [
    activeExpenses,
    activeLedgerMetadata,
    expensesState.error,
    expensesState.loading,
    session,
  ]);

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
            onAction={() => router.replace("/budget" as any)}
            title="Trip unavailable"
          />
        )}
      </Screen>
    );
  }

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{ onScroll, scrollEventThrottle: 16 }}
      collapsibleHeader={{
        title: "Trip budget",
        subtitle: trip.destination,
        onBack: () => router.back(),
        scrollOffset,
      }}
    >
      <PhotoHeader
        scrollOffset={scrollOffset}
        onBack={() => router.back()}
        title="Trip budget"
        subtitle={`${trip.title} · ${trip.destination} · ${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}`}
        imageSource={trip.coverImageUrl}
        imageLabel={`${trip.destination} trip cover`}
        imageVariant="trip"
        height={128}
      />

      {budgetState.error ? (
        <ErrorState
          title="Trip budget unavailable"
          message={budgetState.error}
        />
      ) : null}
      {spendState.status === "error" ? (
        <ErrorState
          title="Trip spending unavailable"
          message={spendState.message}
          onRetry={() => void refreshExpenses(trip.id).catch(() => undefined)}
        />
      ) : null}

      <Card style={[styles.budgetCard, { backgroundColor: theme.header }]}>
        <View style={styles.budgetHeading}>
          <View style={styles.budgetCopy}>
            <Text
              style={[
                Typography.caption,
                styles.eyebrow,
                { color: theme.onImage },
              ]}
            >
              Total Trip Budget
            </Text>
            <Text style={[Typography.display, { color: theme.onImage }]}>
              {budgetState.error
                ? "Unavailable"
                : hasBudget
                  ? formatCents(budgetState.cents, trip.currency)
                  : "Not set"}
            </Text>
          </View>
          <View style={[styles.walletIcon, { backgroundColor: theme.onImage }]}>
            <SymbolView
              name={{
                ios: "wallet.pass",
                android: "account_balance_wallet",
                web: "account_balance_wallet",
              }}
              tintColor={theme.primary}
              size={22}
            />
          </View>
        </View>

        <View style={styles.budgetMetrics}>
          <View style={styles.metric}>
            <Text
              style={[
                Typography.caption,
                { color: theme.onImage, opacity: 0.78 },
              ]}
            >
              Total Spent
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                Typography.label,
                styles.metricValue,
                { color: theme.onImage },
              ]}
            >
              {spendState.status === "loading"
                ? "Loading…"
                : spendState.status === "error"
                  ? "Unavailable"
                  : formatCents(spendState.spentCents, trip.currency)}
            </Text>
          </View>
          <View
            style={[
              styles.metricDivider,
              { backgroundColor: theme.onImage, opacity: 0.25 },
            ]}
          />
          <View
            style={[
              styles.metric,
              overBudget && styles.overBudgetMetric,
              overBudget && { backgroundColor: theme.dangerSurface },
            ]}
          >
            <Text
              style={[
                Typography.caption,
                {
                  color: overBudget ? theme.onDangerSurface : theme.onImage,
                  opacity: overBudget ? 1 : 0.78,
                },
              ]}
            >
              {!hasBudget
                ? "Remaining"
                : overBudget
                  ? "Exceeded by"
                  : "Remaining"}
            </Text>
            <Text
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[
                Typography.label,
                styles.metricValue,
                { color: overBudget ? theme.onDangerSurface : theme.onImage },
              ]}
            >
              {!hasBudget
                ? "No budget set"
                : spendState.status === "loading"
                  ? "Loading…"
                  : remainingCents === null
                    ? "Unavailable"
                    : formatCents(
                        overBudget ? -remainingCents : remainingCents,
                        trip.currency,
                      )}
            </Text>
          </View>
        </View>

        {hasBudget && spendPercent !== null ? (
          <>
            <View
              accessible
              accessibilityLabel={`${Math.round(spendPercent)} percent of trip budget used`}
              style={[
                styles.progressTrack,
                { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <View
                style={[
                  styles.progressFill,
                  { width: progressWidth, backgroundColor: theme.accent },
                ]}
              />
            </View>
            <Text
              style={[
                Typography.caption,
                styles.progressNote,
                { color: theme.onImage },
              ]}
            >
              {Math.round(spendPercent)}% of the budget used
            </Text>
          </>
        ) : (
          <Text
            style={[
              Typography.caption,
              styles.budgetHint,
              { color: theme.onImage },
            ]}
          >
            {hasBudget
              ? "Budget usage is unavailable."
              : "Set a trip budget to track how much remains."}
          </Text>
        )}
      </Card>

      {trip.membershipRole === "owner" || trip.membershipRole === "admin" ? (
        editingBudget ? (
          <Card style={styles.budgetEditor}>
            <Text style={[Typography.title, { color: theme.text }]}>
              Edit trip budget
            </Text>
            <TextInput
              keyboardType="numeric"
              label={`Budget (${trip.currency})`}
              onChangeText={setBudgetDraft}
              placeholder="0 to remove"
              value={budgetDraft}
            />
            {budgetError ? (
              <Text
                accessibilityRole="alert"
                style={[Typography.bodySmall, { color: theme.danger }]}
              >
                {budgetError}
              </Text>
            ) : null}
            <View style={styles.budgetActions}>
              <PrimaryButton
                disabled={budgetSaving}
                loading={budgetSaving}
                onPress={() => void saveBudget()}
                title="Save budget"
              />
              <SecondaryButton
                disabled={budgetSaving}
                onPress={() => setEditingBudget(false)}
                title="Cancel"
              />
            </View>
          </Card>
        ) : (
          <View style={styles.budgetActions}>
            <SecondaryButton
              onPress={openBudgetEditor}
              title={hasBudget ? "Edit budget" : "Set budget"}
            />
            {hasBudget ? (
              <SecondaryButton
                onPress={() => setRemoveBudgetVisible(true)}
                textStyle={{ color: theme.danger }}
                title="Remove budget"
              />
            ) : null}
          </View>
        )
      ) : null}

      <Card style={styles.personalCard}>
        <View style={styles.personalHeading}>
          <View
            style={[
              styles.personalHeadingIcon,
              { backgroundColor: theme.accentSurface },
            ]}
          >
            <SymbolView
              name={{
                ios: "person.crop.circle.fill",
                android: "person",
                web: "person",
              }}
              tintColor={theme.primary}
              size={20}
            />
          </View>
          <View style={styles.personalHeadingCopy}>
            <Text style={[Typography.title, { color: theme.text }]}>
              Your expense summary
            </Text>
            <Text style={[Typography.caption, { color: theme.textSecondary }]}>
              Based on recorded expense splits
            </Text>
          </View>
        </View>

        {personalFinance.status === "loading" ? (
          <LoadingState label="Calculating your expense summary…" />
        ) : personalFinance.status === "error" ? (
          <>
            <ErrorState
              title="Personal expense summary unavailable"
              message={personalFinance.message}
            />
            <PrimaryButton
              title="Retry"
              onPress={() => void loadLedgerMetadata()}
            />
          </>
        ) : (
          <>
            <View style={styles.personalSummaryRow}>
              <View
                style={[
                  styles.personalSummaryTile,
                  { backgroundColor: theme.backgroundSelected },
                ]}
              >
                <View style={styles.summaryTileHeading}>
                  <View
                    style={[
                      styles.summaryTileIcon,
                      { backgroundColor: theme.surface },
                    ]}
                  >
                    <SymbolView
                      name={{
                        ios: "receipt",
                        android: "receipt_long",
                        web: "receipt_long",
                      }}
                      tintColor={theme.primary}
                      size={18}
                    />
                  </View>
                  <Text
                    style={[Typography.caption, { color: theme.textSecondary }]}
                  >
                    Total Expenses
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[Typography.label, { color: theme.text }]}
                >
                  {formatCents(
                    personalFinance.totalExpenseCents,
                    trip.currency,
                  )}
                </Text>
              </View>
              <View
                style={[
                  styles.personalSummaryTile,
                  { backgroundColor: theme.accentSurface },
                ]}
              >
                <View style={styles.summaryTileHeading}>
                  <View
                    style={[
                      styles.summaryTileIcon,
                      { backgroundColor: theme.surface },
                    ]}
                  >
                    <SymbolView
                      name={{
                        ios: "person.crop.circle.fill",
                        android: "person",
                        web: "person",
                      }}
                      tintColor={theme.accent}
                      size={18}
                    />
                  </View>
                  <Text
                    style={[Typography.caption, { color: theme.textSecondary }]}
                  >
                    Your Share
                  </Text>
                </View>
                <Text
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  style={[Typography.label, { color: theme.text }]}
                >
                  {personalFinance.currentUserBalance
                    ? formatCents(
                        personalFinance.currentUserBalance.shareCents,
                        trip.currency,
                      )
                    : "Unavailable"}
                </Text>
              </View>
            </View>

            {personalFinance.currentUserBalance ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: personalDetailsExpanded }}
                  onPress={() =>
                    setPersonalDetailsExpanded((expanded) => !expanded)
                  }
                  style={[
                    styles.disclosureToggle,
                    { borderTopColor: theme.divider },
                  ]}
                >
                  <View style={styles.disclosureCopy}>
                    <Text style={[Typography.label, { color: theme.text }]}>
                      Payment details
                    </Text>
                    <Text
                      style={[
                        Typography.caption,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Amount paid and your net balance
                    </Text>
                  </View>
                  <SymbolView
                    name={{
                      ios: personalDetailsExpanded
                        ? "chevron.up"
                        : "chevron.down",
                      android: personalDetailsExpanded
                        ? "expand_less"
                        : "expand_more",
                      web: personalDetailsExpanded
                        ? "expand_less"
                        : "expand_more",
                    }}
                    size={18}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                {personalDetailsExpanded ? (
                  <View style={styles.paymentDetails}>
                    <View style={styles.personalMetric}>
                      <Text
                        style={[
                          Typography.caption,
                          { color: theme.textSecondary },
                        ]}
                      >
                        You Paid
                      </Text>
                      <Text style={[Typography.label, { color: theme.text }]}>
                        {formatCents(
                          personalFinance.currentUserBalance.paidCents,
                          trip.currency,
                        )}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.personalMetric,
                        { borderTopColor: theme.divider },
                      ]}
                    >
                      <Text
                        style={[
                          Typography.caption,
                          { color: theme.textSecondary },
                        ]}
                      >
                        Net Balance
                      </Text>
                      <Text style={[Typography.label, { color: theme.text }]}>
                        {formatMemberBalance(
                          personalFinance.currentUserBalance.balanceCents,
                          trip.currency,
                        )}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </>
            ) : (
              <Text
                style={[Typography.bodySmall, { color: theme.textSecondary }]}
              >
                Your share is unavailable because no expense split is recorded
                for your account.
              </Text>
            )}
          </>
        )}
      </Card>

      <Card style={styles.activityCard}>
        <View style={styles.activityHeading}>
          <Text style={[Typography.title, { color: theme.text }]}>
            Budget activity
          </Text>
          <Text style={[Typography.caption, { color: theme.textSecondary }]}>
            {activeExpenses.length} active
          </Text>
        </View>
        {spendState.status === "loading" ? (
          <LoadingState label="Loading budget activity…" />
        ) : activeExpenses.length === 0 ? (
          <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
            No active expenses count toward this budget yet.
          </Text>
        ) : (
          activeExpenses.slice(0, 5).map((expense) => (
            <View
              key={expense.id}
              style={[styles.expenseRow, { borderTopColor: theme.divider }]}
            >
              <View
                style={[
                  styles.expenseIcon,
                  { backgroundColor: theme.backgroundSelected },
                ]}
              >
                <SymbolView
                  name={categoryIcon(expense.category)}
                  tintColor={theme.primary}
                  size={18}
                />
              </View>
              <View style={styles.expenseCopy}>
                <Text
                  numberOfLines={1}
                  style={[Typography.label, { color: theme.text }]}
                >
                  {expense.title}
                </Text>
                <Text
                  style={[Typography.caption, { color: theme.textSecondary }]}
                >
                  {formatCategoryLabel(expense.category)} ·{" "}
                  {formatDate(expense.expenseDate)}
                </Text>
              </View>
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                style={[
                  Typography.label,
                  styles.expenseAmount,
                  { color: theme.text },
                ]}
              >
                {formatExpenseCurrency(expense.amount, expense.currencyCode)}
              </Text>
            </View>
          ))
        )}
        {activeExpenses.length > 5 ? (
          <Text
            style={[
              Typography.caption,
              styles.moreExpenses,
              { color: theme.textSecondary },
            ]}
          >
            Showing the five most recent active expenses.
          </Text>
        ) : null}
        <SecondaryButton
          title="View all expenses"
          onPress={() =>
            router.push({
              pathname: "/all-expenses" as any,
              params: { tripId: trip.id },
            })
          }
          style={styles.viewAllButton}
        />
        <Text style={[Typography.caption, { color: theme.textMuted }]}>
          Voided expenses are excluded from the spent total.
        </Text>
      </Card>
      <ConfirmationDialog
        busy={budgetSaving}
        cancelLabel="Cancel"
        confirmLabel={budgetSaving ? "Removing…" : "Remove"}
        destructive
        message="This will remove the configured trip budget. Trip spending history will remain."
        onCancel={() => setRemoveBudgetVisible(false)}
        onConfirm={() => void removeBudget()}
        title="Remove trip budget?"
        visible={removeBudgetVisible}
      />
    </Screen>
  );
}

function formatCents(cents: bigint | null, currencyCode: string): string {
  if (cents === null) return "Unavailable";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: currencyCode,
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(Number(cents) / 100);
}

function formatCategoryLabel(category: string): string {
  return category
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatMemberBalance(
  balanceCents: bigint,
  currencyCode: string,
): string {
  if (balanceCents > 0n)
    return `${formatCents(balanceCents, currencyCode)} · Owed to you`;
  if (balanceCents < 0n)
    return `${formatCents(-balanceCents, currencyCode)} · You owe`;
  return `Settled · ${formatCents(0n, currencyCode)}`;
}

function categoryIcon(category: ExpenseCategory) {
  return categoryIconNames[category];
}

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    gap: Spacing.three,
    maxWidth: 840,
    padding: Spacing.medium,
    paddingBottom: Spacing.five,
    width: "100%",
  },
  budgetCard: {
    borderRadius: Radii.hero,
    gap: Spacing.three,
    overflow: "hidden",
    padding: Spacing.medium,
  },
  budgetHeading: {
    alignItems: "flex-start",
    flexDirection: "row",
    gap: Spacing.three,
    justifyContent: "space-between",
  },
  budgetCopy: {
    flex: 1,
  },
  eyebrow: {
    fontWeight: "600",
    marginBottom: Spacing.one,
  },
  walletIcon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  budgetMetrics: {
    alignItems: "stretch",
    flexDirection: "row",
    gap: Spacing.three,
  },
  metric: {
    flex: 1,
    minWidth: 0,
  },
  metricDivider: {
    marginVertical: Spacing.one,
    width: 1,
  },
  overBudgetMetric: {
    borderRadius: Radii.control,
    marginVertical: -Spacing.one,
    paddingHorizontal: Spacing.two,
    paddingVertical: Spacing.one,
  },
  metricValue: {
    marginTop: Spacing.one,
  },
  progressTrack: {
    borderRadius: Radii.pill,
    height: 7,
    overflow: "hidden",
  },
  progressFill: {
    borderRadius: Radii.pill,
    height: "100%",
  },
  progressNote: {
    marginTop: -Spacing.two,
    textAlign: "center",
  },
  budgetHint: {
    marginTop: -Spacing.one,
  },
  budgetEditor: {
    gap: Spacing.two,
    padding: Spacing.three,
  },
  budgetActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: Spacing.two,
  },
  personalCard: {
    gap: Spacing.two,
    padding: Spacing.three,
  },
  personalHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.two,
  },
  personalHeadingIcon: {
    alignItems: "center",
    borderRadius: Radii.control,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  personalHeadingCopy: {
    flex: 1,
    gap: Spacing.half,
  },
  personalSummaryRow: {
    flexDirection: "row",
    gap: Spacing.two,
  },
  personalSummaryTile: {
    borderRadius: Radii.large,
    flex: 1,
    gap: Spacing.one,
    minWidth: 0,
    padding: Spacing.three,
  },
  summaryTileHeading: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.two,
  },
  summaryTileIcon: {
    alignItems: "center",
    borderRadius: Radii.control,
    height: 34,
    justifyContent: "center",
    width: 34,
  },
  disclosureToggle: {
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: Spacing.two,
    justifyContent: "space-between",
    minHeight: 52,
    paddingTop: Spacing.two,
  },
  disclosureCopy: {
    flex: 1,
    gap: Spacing.half,
  },
  paymentDetails: {
    gap: Spacing.two,
  },
  personalMetric: {
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: Spacing.three,
    paddingTop: Spacing.two,
  },
  activityCard: {
    gap: Spacing.two,
    padding: Spacing.three,
  },
  activityHeading: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  expenseRow: {
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: Spacing.two,
    paddingTop: Spacing.two,
  },
  expenseIcon: {
    alignItems: "center",
    borderRadius: Radii.control,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  expenseCopy: {
    flex: 1,
    minWidth: 0,
  },
  expenseAmount: {
    maxWidth: "34%",
    textAlign: "right",
  },
  moreExpenses: {
    marginTop: Spacing.one,
  },
  viewAllButton: {
    marginTop: Spacing.one,
  },
});
