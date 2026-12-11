import { router, useFocusEffect } from "expo-router";
import { useCallback, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { DestinationImage } from "@/components/destination-image";
import {
  Card,
  EmptyState,
  ErrorState,
  LoadingState,
  PhotoHeader,
  Screen,
  StatusBadge,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import {
  formatDate,
  formatExpenseCurrency,
  type Trip,
} from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: 104,
      width: "100%",
    },
    tripList: {
      gap: Spacing.three,
    },
    tripCard: {
      flexDirection: "row",
      gap: Spacing.three,
      padding: Spacing.three,
    },
    tripImage: {
      borderRadius: Radii.large,
      height: 154,
      width: 106,
    },
    tripCopy: {
      flex: 1,
      gap: Spacing.one,
      justifyContent: "center",
      minWidth: 0,
    },
    tripTitle: {
      ...Typography.title,
      color: theme.text,
    },
    tripDestination: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    tripDate: {
      ...Typography.caption,
      color: theme.textMuted,
    },
    finance: {
      borderTopColor: theme.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      gap: Spacing.one,
      marginTop: Spacing.two,
      paddingTop: Spacing.two,
    },
    financeLine: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      gap: Spacing.two,
    },
    financeLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    financeValue: {
      ...Typography.label,
      color: theme.text,
      flexShrink: 1,
      textAlign: "right",
    },
    progressTrack: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 7,
      overflow: "hidden",
    },
    progressFill: {
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      height: "100%",
    },
    emptyProgress: {
      backgroundColor: theme.neutralSurface,
    },
    pressed: {
      opacity: 0.8,
    },
  });
}

function getTripDateLabel(trip: Trip): string {
  if (trip.startDate && trip.endDate) {
    return `${formatDate(trip.startDate)} – ${formatDate(trip.endDate)}`;
  }
  if (trip.startDate) return `From ${formatDate(trip.startDate)}`;
  if (trip.endDate) return `Until ${formatDate(trip.endDate)}`;
  return "Dates to be decided";
}

export default function BudgetTripSelectionScreen() {
  const {
    trips,
    tripsState,
    expensesState,
    refreshTrips,
    refreshExpenses,
    expenseTotals,
  } = useTravel();
  const destinationState = useDestinationList();
  const theme = useTheme();
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const destinations = destinationState.data ?? [];
  useFocusEffect(
    useCallback(() => {
      void refreshExpenses().catch(() => undefined);
    }, [refreshExpenses]),
  );

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{ onScroll, scrollEventThrottle: 16 }}
      collapsibleHeader={{ title: "Your budgets", scrollOffset }}
    >
      <PhotoHeader
        scrollOffset={scrollOffset}
        height={196}
        imageLabel="Travel budget destination"
        imageSource={trips[0]?.coverImageUrl?.trim() || destinations[0]?.image}
        imageVariant={trips[0]?.coverImageUrl ? "trip" : "destination"}
        subtitle="Select a trip to view its finances"
        title="Your budgets"
      />

      {tripsState.loading ? <LoadingState label="Loading your trips…" /> : null}
      {tripsState.error ? (
        <ErrorState
          message={tripsState.error}
          onRetry={() => void refreshTrips().catch(() => undefined)}
        />
      ) : null}
      {destinationState.error ? (
        <ErrorState
          title="Trip images unavailable"
          message={destinationState.error}
          onRetry={destinationState.retry}
        />
      ) : null}
      {expensesState.error ? (
        <ErrorState
          title="Trip spending unavailable"
          message={expensesState.error}
          onRetry={() => void refreshExpenses().catch(() => undefined)}
        />
      ) : null}
      {!tripsState.loading && !tripsState.error && trips.length === 0 ? (
        <EmptyState
          actionLabel="Create trip"
          message="Create a trip first, then its budget and expenses will appear here."
          onAction={() => router.push("/create-trip" as any)}
          title="No trips yet"
        />
      ) : null}
      {!tripsState.loading && !tripsState.error && trips.length > 0 ? (
        <View style={styles.tripList}>
          {trips.map((trip) => {
            const image =
              trip.coverImageUrl?.trim() ||
              destinations.find(
                (destination) =>
                  destination.name.trim().toLowerCase() ===
                  trip.destination.trim().toLowerCase(),
              )?.image;
            const statusTone: "success" | "neutral" | "brand" =
              trip.status === "ONGOING"
                ? "success"
                : trip.status === "PAST"
                  ? "neutral"
                  : "brand";
            const spent = expenseTotals(trip.id).total;
            const budget = trip.estimatedBudget;
            const hasBudget = Number.isFinite(budget) && budget > 0;
            const percentUsed = hasBudget ? (spent / budget) * 100 : null;
            const isOverBudget = hasBudget && spent > budget;
            const progressWidth =
              percentUsed === null
                ? "0%"
                : (`${Math.max(0, Math.min(100, percentUsed))}%` as `${number}%`);

            return (
              <Pressable
                accessibilityLabel={`View budget for ${trip.title}, ${trip.destination}, ${getTripDateLabel(trip)}`}
                accessibilityRole="button"
                key={trip.id}
                onPress={() =>
                  router.push({
                    pathname: "/budget-details" as any,
                    params: { tripId: trip.id },
                  })
                }
                style={({ pressed }) => (pressed ? styles.pressed : undefined)}
              >
                <Card style={styles.tripCard}>
                  <DestinationImage
                    accessibilityLabel={`${trip.destination} trip`}
                    source={image}
                    style={styles.tripImage}
                    variant="trip"
                  />
                  <View style={styles.tripCopy}>
                    <StatusBadge
                      label={trip.status.toLowerCase()}
                      tone={statusTone}
                    />
                    <Text numberOfLines={2} style={styles.tripTitle}>
                      {trip.title}
                    </Text>
                    <Text numberOfLines={1} style={styles.tripDestination}>
                      {trip.country
                        ? `${trip.destination}, ${trip.country}`
                        : trip.destination}
                    </Text>
                    <Text style={styles.tripDate}>
                      {getTripDateLabel(trip)}
                    </Text>
                    <View style={styles.finance}>
                      <View style={styles.financeLine}>
                        <Text style={styles.financeLabel}>Spent</Text>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={styles.financeValue}
                        >
                          {expensesState.loading
                            ? "Loading…"
                            : expensesState.error
                              ? "Unavailable"
                              : formatExpenseCurrency(spent, trip.currency)}
                        </Text>
                      </View>
                      <View style={styles.financeLine}>
                        <Text style={styles.financeLabel}>Budget</Text>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={styles.financeValue}
                        >
                          {hasBudget
                            ? formatExpenseCurrency(budget, trip.currency)
                            : "Not set"}
                        </Text>
                      </View>
                      <View style={styles.financeLine}>
                        <Text style={styles.financeLabel}>
                          {!hasBudget
                            ? "Status"
                            : isOverBudget
                              ? "Over budget by"
                              : "Remaining"}
                        </Text>
                        <Text
                          numberOfLines={1}
                          adjustsFontSizeToFit
                          style={styles.financeValue}
                        >
                          {!hasBudget
                            ? "No budget set"
                            : expensesState.loading
                              ? "Loading…"
                              : expensesState.error
                                ? "Unavailable"
                                : formatExpenseCurrency(
                                    isOverBudget
                                      ? spent - budget
                                      : budget - spent,
                                    trip.currency,
                                  )}
                        </Text>
                      </View>
                      {hasBudget && !expensesState.loading ? (
                        <View
                          accessibilityLabel={`${Math.round(percentUsed ?? 0)} percent of budget used`}
                          style={[
                            styles.progressTrack,
                            isOverBudget && styles.emptyProgress,
                          ]}
                        >
                          <View
                            style={[
                              styles.progressFill,
                              { width: progressWidth },
                            ]}
                          />
                        </View>
                      ) : null}
                    </View>
                  </View>
                </Card>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}
