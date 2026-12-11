import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMemo, useState } from "react";
import { Modal, Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui/design-system";
import { BottomTabInset, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { useTheme } from "@/hooks/use-theme";

type NotificationCategory =
  | "tripReminders"
  | "budgetAlerts"
  | "travelTips"
  | "collaboration"
  | "promotions";

const categories: {
  key: NotificationCategory;
  title: string;
  subtitle: string;
  icon: SymbolViewProps["name"];
  detail: string;
}[] = [
  {
    key: "tripReminders",
    title: "Trip Reminders",
    subtitle: "Departure, activities",
    icon: { ios: "calendar", android: "event", web: "event" },
    detail:
      "Receive reminders about upcoming departures, itinerary activities, and important trip dates.",
  },
  {
    key: "budgetAlerts",
    title: "Budget Alerts",
    subtitle: "Spending and limits",
    icon: {
      ios: "wallet.pass",
      android: "account_balance_wallet",
      web: "account_balance_wallet",
    },
    detail:
      "Show budget updates for trip spending, expense changes, and configured budget limits.",
  },
  {
    key: "travelTips",
    title: "Travel Tips",
    subtitle: "Destination tips & deals",
    icon: {
      ios: "lightbulb",
      android: "tips_and_updates",
      web: "tips_and_updates",
    },
    detail:
      "Keep destination inspiration and general travel guidance available in your notification preferences.",
  },
  {
    key: "collaboration",
    title: "Collaboration",
    subtitle: "Trip invites and updates",
    icon: { ios: "airplane", android: "flight", web: "flight" },
    detail:
      "Prefers updates from trip invitations, membership changes, and shared itinerary activity.",
  },
  {
    key: "promotions",
    title: "Promotions",
    subtitle: "Special offers and deals",
    icon: { ios: "megaphone", android: "campaign", web: "campaign" },
    detail: "Control optional promotional and special-offer notifications.",
  },
];

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { userPreferences, userPreferencesReady, setUserPreferences } =
    useTravel();
  const [activeCategory, setActiveCategory] = useState<
    (typeof categories)[number] | null
  >(null);
  const [preferenceError, setPreferenceError] = useState<string | null>(null);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        header: {
          alignItems: "center",
          alignSelf: "stretch",
          backgroundColor: theme.header,
          borderBottomLeftRadius: Radii.hero,
          borderBottomRightRadius: Radii.hero,
          flexDirection: "row",
          marginHorizontal: -Spacing.medium,
          marginTop: -Spacing.medium,
          minHeight: 72,
          paddingBottom: Spacing.two,
          paddingHorizontal: Spacing.three,
        },
        backButton: {
          alignItems: "center",
          height: 44,
          justifyContent: "center",
          width: 44,
        },
        headerTitle: {
          ...Typography.title,
          color: theme.onImage,
          flex: 1,
          fontSize: 20,
          textAlign: "center",
        },
        headerSpacer: {
          width: 44,
        },
        content: {
          alignSelf: "center",
          gap: Spacing.three,
          maxWidth: 760,
          padding: Spacing.medium,
          paddingBottom: BottomTabInset + Spacing.three,
          width: "100%",
        },
        masterCard: {
          alignItems: "center",
          flexDirection: "row",
          gap: Spacing.three,
          marginTop: Spacing.two,
          padding: Spacing.three,
        },
        masterIcon: {
          alignItems: "center",
          backgroundColor: theme.accentSurface,
          borderRadius: Radii.pill,
          height: 44,
          justifyContent: "center",
          width: 44,
        },
        masterCopy: {
          flex: 1,
          gap: Spacing.half,
        },
        masterTitle: {
          ...Typography.label,
          color: theme.text,
          fontSize: 16,
        },
        masterSubtitle: {
          ...Typography.bodySmall,
          color: theme.textSecondary,
        },
        sectionHeading: {
          marginBottom: -Spacing.one,
          marginTop: Spacing.one,
        },
        preferencesCard: {
          gap: 0,
          overflow: "hidden",
          padding: 0,
        },
        categoryRow: {
          alignItems: "center",
          borderBottomWidth: StyleSheet.hairlineWidth,
          flexDirection: "row",
          gap: Spacing.three,
          minHeight: 68,
          paddingHorizontal: Spacing.three,
          paddingVertical: Spacing.small,
        },
        categoryIcon: {
          alignItems: "center",
          backgroundColor: theme.accentSurface,
          borderRadius: Radii.pill,
          height: 40,
          justifyContent: "center",
          width: 40,
        },
        categoryCopy: {
          flex: 1,
          gap: Spacing.half,
        },
        categoryTitle: {
          ...Typography.label,
          color: theme.text,
        },
        categorySubtitle: {
          ...Typography.bodySmall,
          color: theme.textSecondary,
        },
        errorText: {
          ...Typography.bodySmall,
          color: theme.danger,
        },
        modalBackdrop: {
          ...StyleSheet.absoluteFill,
          alignItems: "center",
          backgroundColor: theme.overlay,
          justifyContent: "center",
          padding: Spacing.medium,
        },
        modalCard: {
          gap: Spacing.three,
          maxWidth: 460,
          padding: Spacing.medium,
          width: "100%",
        },
        modalDetail: {
          ...Typography.body,
          color: theme.textSecondary,
        },
      }),
    [theme],
  );

  const savePreference = async (
    partial: Parameters<typeof setUserPreferences>[0],
  ) => {
    setPreferenceError(null);
    try {
      await setUserPreferences(partial);
    } catch (error) {
      setPreferenceError(
        error instanceof Error
          ? error.message
          : "Notification preference could not be saved.",
      );
    }
  };

  return (
    <Screen
      edges={["left", "right"]}
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
    >
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.backButton}
        >
          <SymbolView
            name={{
              ios: "arrow.left",
              android: "arrow_back",
              web: "arrow_back",
            }}
            size={21}
            tintColor={theme.onImage}
          />
        </Pressable>
        <Text accessibilityRole="header" style={styles.headerTitle}>
          Notifications
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <Card style={styles.masterCard}>
        <View style={styles.masterIcon}>
          <SymbolView
            name={{
              ios: "bell.fill",
              android: "notifications",
              web: "notifications",
            }}
            size={23}
            tintColor={theme.primary}
          />
        </View>
        <View style={styles.masterCopy}>
          <Text style={styles.masterTitle}>Enable Notifications</Text>
          <Text style={styles.masterSubtitle}>
            Get trip reminders, travel tips and important updates
          </Text>
        </View>
        <Switch
          accessibilityLabel="Enable notifications"
          disabled={!userPreferencesReady}
          onValueChange={(enabled) =>
            void savePreference({ notificationsEnabled: enabled })
          }
          trackColor={{ false: theme.disabledSurface, true: theme.primary }}
          thumbColor={theme.surface}
          value={userPreferences.notificationsEnabled}
        />
      </Card>

      {preferenceError ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {preferenceError}
        </Text>
      ) : null}

      <SectionHeading
        style={styles.sectionHeading}
        title="Notification Preferences"
      />
      <Card style={styles.preferencesCard}>
        {categories.map((category, index) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${category.title}, ${category.subtitle}`}
            key={category.key}
            onPress={() => setActiveCategory(category)}
            style={({ pressed }) => [
              styles.categoryRow,
              index < categories.length - 1 && {
                borderBottomColor: theme.divider,
              },
              pressed && { backgroundColor: theme.backgroundSelected },
              !userPreferences.notificationsEnabled && { opacity: 0.55 },
            ]}
          >
            <View style={styles.categoryIcon}>
              <SymbolView
                name={category.icon}
                size={19}
                tintColor={theme.primary}
              />
            </View>
            <View style={styles.categoryCopy}>
              <Text style={styles.categoryTitle}>{category.title}</Text>
              <Text style={styles.categorySubtitle}>{category.subtitle}</Text>
            </View>
            <SymbolView
              name={{
                ios: "chevron.right",
                android: "chevron_right",
                web: "chevron_right",
              }}
              size={18}
              tintColor={theme.textMuted}
            />
          </Pressable>
        ))}
      </Card>

      <Modal
        animationType="fade"
        onRequestClose={() => setActiveCategory(null)}
        transparent
        visible={activeCategory !== null}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <SectionHeading
              title={activeCategory?.title ?? "Notification preference"}
              subtitle={activeCategory?.subtitle}
            />
            <Text style={styles.modalDetail}>{activeCategory?.detail}</Text>
            {activeCategory ? (
              <View
                style={{
                  alignItems: "center",
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text style={styles.categoryTitle}>Receive these updates</Text>
                <Switch
                  accessibilityLabel={`Receive ${activeCategory.title}`}
                  disabled={!userPreferencesReady}
                  onValueChange={(enabled) =>
                    void savePreference({ [activeCategory.key]: enabled })
                  }
                  trackColor={{
                    false: theme.disabledSurface,
                    true: theme.primary,
                  }}
                  thumbColor={theme.surface}
                  value={userPreferences[activeCategory.key]}
                />
              </View>
            ) : null}
            <PrimaryButton
              onPress={() => setActiveCategory(null)}
              title="Done"
            />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
