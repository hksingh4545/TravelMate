import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { Card, Screen, ScreenHeader } from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatExpenseCurrency, formatDate } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";
import type { TravelExpense } from "@/services/expenseService";

type CategoryKey = "TRAVEL" | "STAY" | "FOOD" | "TRANSPORT" | "OTHER";

const categoryConfig: Record<
  CategoryKey,
  { label: string; color: string; icon: SymbolViewProps["name"] }
> = {
  TRAVEL: {
    label: "Flights",
    color: "#2675A6",
    icon: { ios: "airplane", android: "flight", web: "flight" },
  },
  STAY: {
    label: "Accommodation",
    color: "#4A90A4",
    icon: { ios: "bed.double", android: "hotel", web: "hotel" },
  },
  FOOD: {
    label: "Food & Drinks",
    color: "#F06B5F",
    icon: { ios: "fork.knife", android: "restaurant", web: "restaurant" },
  },
  TRANSPORT: {
    label: "Transport",
    color: "#56A8D8",
    icon: { ios: "train.side.front.car", android: "train", web: "train" },
  },
  OTHER: {
    label: "Others",
    color: "#8D98A4",
    icon: { ios: "ellipsis.circle", android: "more_horiz", web: "more_horiz" },
  },
};

function getCategoryKey(expense: TravelExpense): CategoryKey {
  if (expense.category === "TRAVEL") return "TRAVEL";
  if (expense.category === "STAY") return "STAY";
  if (expense.category === "FOOD") return "FOOD";
  if (expense.category === "TRANSPORT") return "TRANSPORT";
  return "OTHER";
}

export default function ExpenseCategoriesScreen() {
  const theme = useTheme();
  const { trips, expenses, expensesState } = useTravel();

  const activeExpenses = useMemo(
    () => expenses.filter((expense) => expense.status === "active"),
    [expenses],
  );
  const currency =
    activeExpenses[0]?.currencyCode ?? trips[0]?.currency ?? "INR";
  const compatibleExpenses = activeExpenses.filter(
    (expense) => expense.currencyCode === currency,
  );
  const total = compatibleExpenses.reduce(
    (sum, expense) => sum + expense.amount,
    0,
  );

  const categories = useMemo(() => {
    const grouped = new Map<CategoryKey, TravelExpense[]>();
    (["TRAVEL", "STAY", "FOOD", "TRANSPORT", "OTHER"] as CategoryKey[]).forEach(
      (key) => grouped.set(key, []),
    );
    compatibleExpenses.forEach((expense) => {
      const key = getCategoryKey(expense);
      grouped.get(key)?.push(expense);
    });
    return ([...grouped.entries()] as [CategoryKey, TravelExpense[]][])
      .map(([key, items]) => {
        const amount = items.reduce((sum, expense) => sum + expense.amount, 0);
        return {
          key,
          items,
          amount,
          percentage: total > 0 ? (amount / total) * 100 : 0,
        };
      })
      .filter((category) => category.items.length > 0)
      .sort((left, right) => right.amount - left.amount);
  }, [compatibleExpenses, total]);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        content: {
          alignSelf: "center",
          gap: Spacing.three,
          maxWidth: 760,
          padding: Spacing.medium,
          paddingBottom: 104,
          width: "100%",
        },
        summaryCard: {
          backgroundColor: theme.header,
          borderRadius: Radii.hero,
          gap: Spacing.half,
          padding: Spacing.four,
        },
        categoryCard: {
          gap: Spacing.two,
          padding: Spacing.three,
        },
        categoryHeader: {
          alignItems: "center",
          flexDirection: "row",
          gap: Spacing.two,
        },
        categoryIcon: {
          alignItems: "center",
          borderRadius: Radii.control,
          height: 44,
          justifyContent: "center",
          width: 44,
        },
        categoryCopy: {
          flex: 1,
          gap: Spacing.half,
        },
        categoryValues: {
          alignItems: "flex-end",
        },
        progressTrack: {
          backgroundColor: theme.backgroundSelected,
          borderRadius: Radii.pill,
          height: 7,
          overflow: "hidden",
        },
        progressFill: {
          borderRadius: Radii.pill,
          height: "100%",
        },
        expenseList: {
          borderTopColor: theme.divider,
          borderTopWidth: 1,
          gap: Spacing.two,
          paddingTop: Spacing.two,
        },
        expenseRow: {
          alignItems: "center",
          flexDirection: "row",
          gap: Spacing.two,
        },
        expenseCopy: {
          flex: 1,
          gap: Spacing.half,
          minWidth: 0,
        },
        emptyCard: {
          alignItems: "center",
          gap: Spacing.two,
          padding: Spacing.four,
        },
      }),
    [theme],
  );

  return (
    <Screen scroll contentContainerStyle={styles.content}>
      <ScreenHeader
        onBack={() => router.back()}
        title="Expense Categories"
        subtitle="Combined spending across all trips"
      />

      <Card style={styles.summaryCard}>
        <Text style={[Typography.caption, { color: theme.onImage, opacity: 0.78 }]}>
          Total spending
        </Text>
        <Text style={[Typography.display, { color: theme.onImage }]}>
          {formatExpenseCurrency(total, currency)}
        </Text>
        <Text style={[Typography.caption, { color: theme.onImage, opacity: 0.78 }]}>
          {compatibleExpenses.length} active{" "}
          {compatibleExpenses.length === 1 ? "expense" : "expenses"}
        </Text>
      </Card>

      {expensesState.loading ? (
        <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
          Loading category spending…
        </Text>
      ) : null}

      {!expensesState.loading && categories.length === 0 ? (
        <Card style={styles.emptyCard}>
          <SymbolView
            name={{ ios: "tray", android: "inbox", web: "inbox" }}
            size={42}
            tintColor={theme.textMuted}
          />
          <Text style={[Typography.title, { color: theme.text }]}>No category spending</Text>
          <Text style={[Typography.bodySmall, { color: theme.textSecondary, textAlign: "center" }]}>
            Active expenses across your trips will appear here.
          </Text>
        </Card>
      ) : null}

      {categories.map((category) => {
        const config = categoryConfig[category.key];
        return (
          <Card key={category.key} style={styles.categoryCard}>
            <View style={styles.categoryHeader}>
              <View
                style={[
                  styles.categoryIcon,
                  { backgroundColor: `${config.color}22` },
                ]}
              >
                <SymbolView name={config.icon} size={21} tintColor={config.color} />
              </View>
              <View style={styles.categoryCopy}>
                <Text numberOfLines={1} style={[Typography.title, { color: theme.text }]}>
                  {config.label}
                </Text>
                <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                  {category.items.length}{" "}
                  {category.items.length === 1 ? "expense" : "expenses"}
                </Text>
              </View>
              <View style={styles.categoryValues}>
                <Text style={[Typography.label, { color: theme.text }]}>
                  {formatExpenseCurrency(category.amount, currency)}
                </Text>
                <Text style={[Typography.caption, { color: theme.textSecondary }]}>
                  {category.percentage.toFixed(1)}%
                </Text>
              </View>
            </View>

            <View style={styles.progressTrack}>
              <View
                style={[
                  styles.progressFill,
                  {
                    backgroundColor: config.color,
                    width: `${Math.max(0, Math.min(100, category.percentage))}%`,
                  },
                ]}
              />
            </View>

            <View style={styles.expenseList}>
              {category.items
                .slice()
                .sort((left, right) => right.expenseDate.localeCompare(left.expenseDate))
                .slice(0, 4)
                .map((expense) => {
                  const trip = trips.find((item) => item.id === expense.tripId);
                  return (
                    <Pressable
                      key={expense.id}
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/expense-details",
                          params: { tripId: expense.tripId, expenseId: expense.id },
                        })
                      }
                      style={styles.expenseRow}
                    >
                      <View style={styles.expenseCopy}>
                        <Text numberOfLines={1} style={[Typography.label, { color: theme.text }]}>
                          {expense.title}
                        </Text>
                        <Text numberOfLines={1} style={[Typography.caption, { color: theme.textSecondary }]}>
                          {trip?.title ?? "Trip"} · {formatDate(expense.expenseDate)}
                        </Text>
                      </View>
                      <Text style={[Typography.label, { color: theme.text }]}>
                        {formatExpenseCurrency(expense.amount, expense.currencyCode)}
                      </Text>
                    </Pressable>
                  );
                })}
            </View>
          </Card>
        );
      })}
    </Screen>
  );
}
