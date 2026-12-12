import { router, useFocusEffect } from "expo-router";
import { Image } from "expo-image";
import { SymbolView } from "expo-symbols";
import { useCallback, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Polyline } from "react-native-svg";

import { DestinationImage } from "@/components/destination-image";
import {
  Card,
  ErrorState,
  LoadingState,
  Screen,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatExpenseCurrency } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

const categoryColors: Record<string, string> = {
  TRAVEL: "#2675A6",
  STAY: "#4A90A4",
  FOOD: "#F06B5F",
  SHOPPING: "#F0A35E",
  SIGHTSEEING: "#7A78B8",
  TRANSPORT: "#56A8D8",
  OTHER: "#8D98A4",
};

const categoryLabels: Record<string, string> = {
  TRAVEL: "Flights",
  STAY: "Accommodation",
  FOOD: "Food & Drinks",
  SHOPPING: "Shopping",
  SIGHTSEEING: "Sightseeing",
  TRANSPORT: "Transport",
  OTHER: "Others",
};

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
    noTripsCard: {
      alignItems: "center",
      gap: Spacing.two,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.four,
    },
    noTripsIllustration: {
      height: 176,
      width: 240,
    },
    noTripsTitle: {
      color: theme.text,
      textAlign: "center",
    },
    noTripsMessage: {
      color: theme.textSecondary,
      maxWidth: 300,
      textAlign: "center",
    },
    noTripsAction: {
      alignItems: "center",
      borderRadius: Radii.pill,
      justifyContent: "center",
      marginTop: Spacing.one,
      minHeight: 52,
      width: "100%",
    },
    summaryHeader: {
      alignItems: "center",
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      flexDirection: "row",
      marginHorizontal: -Spacing.medium,
      marginTop: -Spacing.medium,
      minHeight: 112,
      paddingBottom: Spacing.three,
      paddingHorizontal: Spacing.medium,
    },
    summaryHeaderBack: {
      alignItems: "center",
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    summaryHeaderCopy: {
      flex: 1,
      gap: Spacing.half,
    },
    aggregateTabs: {
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      flexDirection: "row",
      padding: 3,
    },
    aggregateTab: {
      alignItems: "center",
      borderRadius: Radii.pill,
      flex: 1,
      justifyContent: "center",
      minHeight: 42,
    },
    aggregateSummaryCard: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.three,
      padding: Spacing.three,
    },
    aggregateSummaryIcon: {
      alignItems: "center",
      borderRadius: Radii.control,
      height: 48,
      justifyContent: "center",
      width: 48,
    },
    aggregateSummaryCopy: {
      flex: 1,
    },
    trendCard: {
      padding: Spacing.three,
    },
    trendChart: {
      height: 176,
      justifyContent: "flex-end",
    },
    trendLabels: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: Spacing.one,
    },
    trendColumn: {
      alignItems: "center",
      flex: 1,
      height: "100%",
    },
    trendBarTrack: {
      alignItems: "flex-end",
      flex: 1,
      justifyContent: "flex-end",
      width: "100%",
    },
    trendBar: {
      alignSelf: "center",
      borderRadius: Radii.pill,
      maxHeight: "100%",
      width: "45%",
    },
    trendLabel: {
      height: 20,
      marginTop: Spacing.one,
      textAlign: "center",
    },
    emptyCategoryCard: {
      gap: Spacing.three,
      padding: Spacing.three,
    },
    emptyCategoryHeading: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    emptyCategoryBody: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.three,
    },
    emptyCategoryRing: {
      alignItems: "center",
      borderRadius: 62,
      borderWidth: 26,
      height: 124,
      justifyContent: "center",
      width: 124,
    },
    emptyCategoryInner: {
      alignItems: "center",
      borderRadius: 42,
      height: 84,
      justifyContent: "center",
      width: 84,
    },
    emptyCategoryList: {
      flex: 1,
      gap: Spacing.one,
    },
    emptyCategoryRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
    },
    categoryDonut: {
      alignItems: "center",
      height: 124,
      justifyContent: "center",
      position: "relative",
      width: 124,
    },
    categoryDonutCenter: {
      alignItems: "center",
      justifyContent: "center",
      left: 18,
      position: "absolute",
      right: 18,
    },
    categoryColorDot: {
      borderRadius: 3,
      height: 6,
      width: 6,
    },
    locationRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    locationImage: {
      borderRadius: 8,
      height: 44,
      width: 44,
    },
    locationCopy: {
      flex: 1,
      gap: Spacing.half,
    },
    expenseRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    expenseIcon: {
      alignItems: "center",
      borderRadius: 8,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    emptyCategoryName: {
      flex: 1,
    },
    emptyCategoryAmount: {
      minWidth: 58,
      textAlign: "right",
    },
    emptyTimeline: {
      alignItems: "center",
      flexDirection: "row",
      height: 24,
      justifyContent: "space-between",
    },
    emptyTimelineLine: {
      height: 2,
      left: 0,
      position: "absolute",
      right: 0,
    },
    emptyTimelineDot: {
      borderRadius: 5,
      height: 10,
      width: 10,
    },
    noExpensesIllustrationCard: {
      alignItems: "center",
      gap: Spacing.one,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.three,
    },
    noExpensesIllustration: {
      height: 176,
      width: 240,
    },
    noExpensesAction: {
      alignItems: "center",
      borderRadius: Radii.pill,
      justifyContent: "center",
      marginTop: Spacing.two,
      minHeight: 52,
      maxWidth: 248,
      width: "100%",
    },
    lowerCards: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
    },
    lowerCard: {
      flexBasis: "48%",
      flexGrow: 1,
      gap: Spacing.three,
      minWidth: 220,
      padding: Spacing.three,
    },
    lowerCardHeading: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    lowerCardMessage: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    lowerCardCopy: {
      flex: 1,
      gap: Spacing.half,
    },
  });
}

export default function BudgetTripSelectionScreen() {
  const {
    trips,
    tripsState,
    expenses,
    expensesState,
    refreshTrips,
    refreshExpenses,
  } = useTravel();
  const destinationState = useDestinationList();
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  const { onScroll } = usePhotoHeaderScroll();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const [summaryPeriod, setSummaryPeriod] = useState<"Month" | "Year" | "Trip">("Month");
  useFocusEffect(
    useCallback(() => {
      void refreshExpenses().catch(() => undefined);
    }, [refreshExpenses]),
  );

  const activeExpenses = useMemo(
    () => expenses.filter((expense) => expense.status === "active"),
    [expenses],
  );
  const baseCurrency =
    activeExpenses[0]?.currencyCode ??
    trips[0]?.currency ??
    "INR";
  const compatibleExpenses = activeExpenses.filter(
    (expense) => expense.currencyCode === baseCurrency,
  );
  const totalSpent = compatibleExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );
  const displayCategoryBreakdown = useMemo(() => {
    const primaryKeys = ["TRAVEL", "STAY", "FOOD", "TRANSPORT"] as const;
    const grouped = new Map<string, number>(
      primaryKeys.map((key) => [key, 0]),
    );
    grouped.set("OTHER", 0);
    compatibleExpenses.forEach((expense) => {
      const key = primaryKeys.includes(expense.category as (typeof primaryKeys)[number])
        ? expense.category
        : "OTHER";
      grouped.set(key, (grouped.get(key) ?? 0) + expense.amount);
    });
    return ([...grouped.entries()] as [string, number][])
      .filter(([, amount]) => amount > 0)
      .map(([category, amount]) => ({
        category,
        amount,
        percentage: totalSpent > 0 ? (amount / totalSpent) * 100 : 0,
      }))
      .sort((left, right) => right.amount - left.amount);
  }, [compatibleExpenses, totalSpent]);
  const trendData = useMemo(() => {
    const latestDate =
      compatibleExpenses
        .map((expense) => expense.expenseDate)
        .sort()
        .at(-1) ?? new Date().toISOString().slice(0, 10);
    const latest = new Date(`${latestDate.slice(0, 10)}T00:00:00`);
    return Array.from({ length: 6 }, (_, index) => {
      const date = new Date(latest.getFullYear(), latest.getMonth() - (5 - index), 1);
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
      const amount = compatibleExpenses
        .filter((expense) => expense.expenseDate.startsWith(key))
        .reduce((sum, expense) => sum + expense.amount, 0);
      return {
        label: date.toLocaleString("en-US", { month: "short" }),
        amount,
      };
    });
  }, [compatibleExpenses]);
  const topTripLocations = trips
    .map((trip) => ({
      trip,
      spent: compatibleExpenses
        .filter((expense) => expense.tripId === trip.id)
        .reduce((sum, expense) => sum + expense.amount, 0),
    }))
    .filter((item) => item.spent > 0)
    .sort((left, right) => right.spent - left.spent)
    .slice(0, 2);

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{ onScroll, scrollEventThrottle: 16 }}
    >
      <View
        style={[
          styles.summaryHeader,
          {
            backgroundColor: theme.header,
            paddingTop: insets.top + Spacing.two,
          },
        ]}
      >
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.summaryHeaderBack}
        >
          <SymbolView
            name={{ ios: "chevron.left", android: "arrow_back", web: "arrow_back" }}
            size={21}
            tintColor={theme.onImage}
          />
        </Pressable>
        <View style={styles.summaryHeaderCopy}>
          <Text style={[Typography.title, { color: theme.onImage }]}>
            Expenditure Summary
          </Text>
          <Text style={[Typography.caption, { color: theme.onImage, opacity: 0.78 }]}>
            Combined finances across all trips
          </Text>
        </View>
        <SymbolView
          name={{ ios: "chart.bar.fill", android: "bar_chart", web: "bar_chart" }}
          size={21}
          tintColor={theme.onImage}
        />
      </View>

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
        <Card style={styles.noTripsCard}>
          <Image
            accessibilityLabel="No trips illustration"
            contentFit="contain"
            source={require("../../../assets/images/no-expense-wallet.png")}
            style={styles.noTripsIllustration}
          />
          <Text style={[Typography.title, styles.noTripsTitle]}>
            No trips yet
          </Text>
          <Text
            style={[Typography.bodySmall, styles.noTripsMessage]}
          >
            Create a trip first, then its budget and expenses will appear here.
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/create-trip" as any)}
            style={[
              styles.noTripsAction,
              { backgroundColor: theme.primary },
            ]}
          >
            <Text style={[Typography.label, { color: theme.onPrimary }]}>
              Create trip
            </Text>
          </Pressable>
        </Card>
      ) : null}
      {!tripsState.loading &&
      !tripsState.error &&
      trips.length > 0 &&
      !expensesState.loading &&
      activeExpenses.length === 0 ? (
        <>
          <View style={styles.aggregateTabs}>
            {(["Month", "Year", "Trip"] as const).map((period) => (
              <Pressable
                key={period}
                accessibilityRole="tab"
                accessibilityState={{ selected: summaryPeriod === period }}
                onPress={() => setSummaryPeriod(period)}
                style={[
                  styles.aggregateTab,
                  summaryPeriod === period && { backgroundColor: theme.primary },
                ]}
              >
                <Text
                  style={[
                    Typography.label,
                    {
                      color:
                        summaryPeriod === period
                          ? theme.onPrimary
                          : theme.textSecondary,
                    },
                  ]}
                >
                  {period}
                </Text>
              </Pressable>
            ))}
          </View>

          <Card style={styles.aggregateSummaryCard}>
            <View
              style={[
                styles.aggregateSummaryIcon,
                { backgroundColor: theme.accentSurface },
              ]}
            >
              <SymbolView
                name={{ ios: "wallet.pass", android: "account_balance_wallet", web: "account_balance_wallet" }}
                tintColor={theme.primary}
                size={28}
              />
            </View>
            <View style={styles.aggregateSummaryCopy}>
              <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
                Total Spent
              </Text>
              <Text style={[Typography.display, { color: theme.text }]}>
                {formatExpenseCurrency(0, baseCurrency)}
              </Text>
            </View>
            <View>
              <Text style={[Typography.label, { color: theme.success }]}>↑ 0%</Text>
              <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                vs last month
              </Text>
            </View>
          </Card>

          <Card style={styles.emptyCategoryCard}>
            <View style={styles.emptyCategoryHeading}>
              <Text style={[Typography.title, { color: theme.text }]}>By Category</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all expense categories"
                onPress={() => router.push("/expense-categories" as any)}
              >
                <Text style={[Typography.caption, { color: theme.primary }]}>View All →</Text>
              </Pressable>
            </View>
            <View style={styles.emptyCategoryBody}>
              <View style={[styles.emptyCategoryRing, { borderColor: theme.borderStrong }]}>
                <View style={[styles.emptyCategoryInner, { backgroundColor: theme.surface }]}>
                  <Text style={[Typography.title, { color: theme.textSecondary }]}>
                    {formatExpenseCurrency(0, baseCurrency)}
                  </Text>
                  <Text style={[Typography.caption, { color: theme.textSecondary }]}>Total</Text>
                </View>
              </View>
              <View style={styles.emptyCategoryList}>
                {[
                  ["TRAVEL", "Flights"],
                  ["STAY", "Accommodation"],
                  ["FOOD", "Food & Drinks"],
                  ["TRANSPORT", "Transport"],
                  ["OTHER", "Others"],
                ].map(([category, label]) => (
                  <View key={category} style={styles.emptyCategoryRow}>
                    <Text numberOfLines={1} style={[Typography.bodySmall, styles.emptyCategoryName, { color: theme.text }]}>
                      {label}
                    </Text>
                    <Text style={[Typography.caption, { color: theme.textSecondary }]}>--%</Text>
                    <Text style={[Typography.label, styles.emptyCategoryAmount, { color: theme.text }]}>
                      {formatExpenseCurrency(0, baseCurrency)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
            <View style={styles.emptyTimeline}>
              <View style={[styles.emptyTimelineLine, { backgroundColor: theme.borderStrong }]} />
              {[0, 1, 2, 3, 4, 5, 6].map((point) => (
                <View key={point} style={[styles.emptyTimelineDot, { backgroundColor: theme.borderStrong }]} />
              ))}
            </View>
          </Card>

          <Card style={styles.noExpensesIllustrationCard}>
            <Image
              accessibilityLabel="No expenses illustration"
              contentFit="contain"
              source={require("../../../assets/images/no-expense-wallet.png")}
              style={styles.noExpensesIllustration}
            />
            <Text style={[Typography.title, { color: theme.text }]}>No expenses yet</Text>
            <Text style={[Typography.bodySmall, { color: theme.textSecondary, textAlign: "center" }]}>
              Start tracking your trip expenses
            </Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push("/trips" as any)}
              style={[styles.noExpensesAction, { backgroundColor: theme.primary }]}
            >
              <Text style={[Typography.label, { color: theme.onPrimary }]}>Add First Expense</Text>
            </Pressable>
          </Card>

          <View style={styles.lowerCards}>
            <Card style={styles.lowerCard}>
              <View style={styles.lowerCardHeading}>
                <Text style={[Typography.label, { color: theme.text }]}>Top Trip Locations</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View all trips"
                  onPress={() => router.push("/trips" as any)}
                >
                  <Text style={[Typography.caption, { color: theme.primary }]}>View All →</Text>
                </Pressable>
              </View>
              <View style={styles.lowerCardMessage}>
                <SymbolView
                  name={{ ios: "mappin.and.ellipse", android: "location_on", web: "location_on" }}
                  tintColor={theme.textSecondary}
                  size={30}
                />
                <View style={styles.lowerCardCopy}>
                  <Text style={[Typography.label, { color: theme.text }]}>No trips yet</Text>
                  <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                    Add a trip to see locations here
                  </Text>
                </View>
              </View>
            </Card>
          </View>
        </>
      ) : null}

      {!tripsState.loading &&
      !tripsState.error &&
      trips.length > 0 &&
      !expensesState.loading &&
      activeExpenses.length > 0 ? (
        <>
          <View style={styles.aggregateTabs}>
            {(["Month", "Year", "Trip"] as const).map((period) => (
              <Pressable
                key={period}
                accessibilityRole="tab"
                accessibilityState={{ selected: summaryPeriod === period }}
                onPress={() => setSummaryPeriod(period)}
                style={[
                  styles.aggregateTab,
                  summaryPeriod === period && { backgroundColor: theme.primary },
                ]}
              >
                <Text
                  style={[
                    Typography.label,
                    {
                      color:
                        summaryPeriod === period
                          ? theme.onPrimary
                          : theme.textSecondary,
                    },
                  ]}
                >
                  {period}
                </Text>
              </Pressable>
            ))}
          </View>
          <Card style={styles.aggregateSummaryCard}>
            <View
              style={[
                styles.aggregateSummaryIcon,
                { backgroundColor: theme.accentSurface },
              ]}
            >
              <SymbolView
                name={{ ios: "wallet.pass", android: "account_balance_wallet", web: "account_balance_wallet" }}
                tintColor={theme.primary}
                size={28}
              />
            </View>
            <View style={styles.aggregateSummaryCopy}>
              <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>Total Spent</Text>
              <Text style={[Typography.display, { color: theme.text }]}>
                {formatExpenseCurrency(totalSpent, baseCurrency)}
              </Text>
            </View>
            <View>
              <Text style={[Typography.label, { color: theme.success }]}>↑ 0%</Text>
              <Text style={[Typography.caption, { color: theme.textSecondary }]}>vs last month</Text>
            </View>
          </Card>
          <Card style={styles.trendCard}>
            {(() => {
              const maxAmount = trendData.reduce(
                (maximum, point) => Math.max(maximum, point.amount),
                0,
              );
              const width = 300;
              const height = 150;
              const points = trendData
                .map((point, index) => {
                  const x = trendData.length === 1
                    ? width / 2
                    : (index * width) / (trendData.length - 1);
                  const y =
                    height -
                    (maxAmount > 0
                      ? (point.amount / maxAmount) * (height - 18)
                      : 18);
                  return `${x},${y}`;
                })
                .join(" ");
              return (
                <View style={styles.trendChart}>
                  <Svg height={height} width="100%" viewBox={`0 0 ${width} ${height}`}>
                    <Polyline
                      fill="none"
                      points={points}
                      stroke={theme.primary}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth="4"
                    />
                    {trendData.map((point, index) => {
                      const x = trendData.length === 1
                        ? width / 2
                        : (index * width) / (trendData.length - 1);
                      const y =
                        height -
                        (maxAmount > 0
                          ? (point.amount / maxAmount) * (height - 18)
                          : 18);
                      return (
                        <Circle
                          key={point.label}
                          cx={x}
                          cy={y}
                          fill={theme.primary}
                          r="5"
                        />
                      );
                    })}
                  </Svg>
                  <View style={styles.trendLabels}>
                    {trendData.map((point) => (
                      <Text key={point.label} style={[Typography.caption, { color: theme.textSecondary }]}>
                        {point.label}
                      </Text>
                    ))}
                  </View>
                </View>
              );
            })()}
          </Card>
          <Card style={styles.emptyCategoryCard}>
            <View style={styles.emptyCategoryHeading}>
              <Text style={[Typography.title, { color: theme.text }]}>By Category</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="View all expense categories"
                onPress={() => router.push("/expense-categories" as any)}
              >
                <Text style={[Typography.caption, { color: theme.primary }]}>View All →</Text>
              </Pressable>
            </View>
            <View style={styles.emptyCategoryBody}>
              <View style={styles.categoryDonut}>
                <Svg height="124" width="124" viewBox="0 0 124 124">
                  <Circle cx="62" cy="62" fill="none" r="43" stroke={theme.borderStrong} strokeWidth="26" />
                  {(() => {
                    let offset = 0;
                    const circumference = 2 * Math.PI * 43;
                    return displayCategoryBreakdown.map((item) => {
                      const length = totalSpent > 0
                        ? (item.amount / totalSpent) * circumference
                        : 0;
                      const currentOffset = -offset;
                      offset += length;
                      return (
                        <Circle
                          key={item.category}
                          cx="62"
                          cy="62"
                          fill="none"
                          r="43"
                          stroke={categoryColors[item.category] ?? categoryColors.OTHER}
                          strokeDasharray={`${length} ${circumference - length}`}
                          strokeDashoffset={currentOffset}
                          strokeLinecap="butt"
                          strokeWidth="26"
                          transform="rotate(-90 62 62)"
                        />
                      );
                    });
                  })()}
                </Svg>
                <View style={styles.categoryDonutCenter}>
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={[Typography.label, { color: theme.textSecondary }]}
                  >
                    {formatExpenseCurrency(totalSpent, baseCurrency)}
                  </Text>
                  <Text style={[Typography.caption, { color: theme.textSecondary }]}>Total</Text>
                </View>
              </View>
              <View style={styles.emptyCategoryList}>
                {displayCategoryBreakdown.map((item) => (
                  <View key={item.category} style={styles.emptyCategoryRow}>
                    <View
                      style={[
                        styles.categoryColorDot,
                        { backgroundColor: categoryColors[item.category] ?? categoryColors.OTHER },
                      ]}
                    />
                    <Text numberOfLines={1} style={[Typography.bodySmall, styles.emptyCategoryName, { color: theme.text }]}>
                      {categoryLabels[item.category] ?? item.category}
                    </Text>
                    <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                      {item.percentage.toFixed(1)}%
                    </Text>
                    <Text style={[Typography.label, styles.emptyCategoryAmount, { color: theme.text }]}>
                      {formatExpenseCurrency(item.amount, baseCurrency)}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          </Card>
          <View style={styles.lowerCards}>
            <Card style={styles.lowerCard}>
              <View style={styles.lowerCardHeading}>
                <Text style={[Typography.label, { color: theme.text }]}>Top Trip Locations</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="View all trips"
                  onPress={() => router.push("/trips" as any)}
                >
                  <Text style={[Typography.caption, { color: theme.primary }]}>View All →</Text>
                </Pressable>
              </View>
              {topTripLocations.length > 0 ? (
                topTripLocations.map(({ trip, spent }) => (
                  <Pressable
                    key={trip.id}
                    onPress={() => router.push({ pathname: "/budget-details", params: { tripId: trip.id } })}
                    style={styles.locationRow}
                  >
                    <DestinationImage
                      accessibilityLabel={`${trip.destination} trip`}
                      source={trip.coverImageUrl ?? undefined}
                      style={styles.locationImage}
                      variant="trip"
                    />
                    <View style={styles.locationCopy}>
                      <Text numberOfLines={1} style={[Typography.bodySmall, { color: theme.text }]}>
                      {trip.destination}
                      </Text>
                      <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                        {formatExpenseCurrency(spent, baseCurrency)}
                      </Text>
                    </View>
                  </Pressable>
                ))
              ) : (
                <Text style={[Typography.caption, { color: theme.textSecondary }]}>No trip locations yet</Text>
              )}
            </Card>
          </View>
        </>
      ) : null}
    </Screen>
  );
}
