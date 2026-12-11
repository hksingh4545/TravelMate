import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import Constants from "expo-constants";
import { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { SUPPORTED_TRIP_CURRENCIES, useTravel } from "@/context/travel-context";
import { useTheme } from "@/hooks/use-theme";
import {
  getAdsPrivacyOptionsRequired,
  showAdsPrivacyOptions,
} from "@/lib/ads/ads-service";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    scroll: {
      flex: 1,
    },
    header: {
      alignSelf: "stretch",
      backgroundColor: theme.header,
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      marginBottom: Spacing.three,
      marginHorizontal: -Spacing.medium,
      marginTop: -Spacing.medium,
      overflow: "hidden",
      paddingBottom: Spacing.three,
      paddingHorizontal: Spacing.medium,
    },
    headerRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 64,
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
    headerBack: {
      alignItems: "center",
      borderRadius: Radii.pill,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    notificationButton: {
      alignItems: "center",
      borderRadius: Radii.pill,
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    appIdentity: {
      alignItems: "center",
      alignSelf: "stretch",
      flexDirection: "row",
      gap: Spacing.three,
      paddingTop: Spacing.two,
    },
    appMark: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderColor: "rgba(255,255,255,0.18)",
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 72,
      justifyContent: "center",
      width: 72,
    },
    appName: {
      ...Typography.title,
      color: theme.onImage,
      fontSize: 20,
    },
    appVersion: {
      ...Typography.bodySmall,
      color: "rgba(255,255,255,0.78)",
      marginTop: Spacing.half,
    },
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: Spacing.six,
      width: "100%",
    },
    card: {
      gap: 0,
      padding: 0,
      overflow: "hidden",
    },
    sectionHeading: {
      marginBottom: Spacing.one,
      marginTop: Spacing.one,
    },
    row: {
      alignItems: "center",
      borderBottomColor: theme.divider,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: Spacing.three,
      justifyContent: "space-between",
      minHeight: 68,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.small,
    },
    rowCopy: {
      flex: 1,
      gap: Spacing.one,
      minWidth: 0,
    },
    rowLeading: {
      alignItems: "center",
      flex: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minWidth: 0,
    },
    rowIcon: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.pill,
      height: 40,
      justifyContent: "center",
      width: 40,
    },
    rowTitle: {
      ...Typography.label,
      color: theme.text,
    },
    rowSubtitle: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    rowValue: {
      alignItems: "flex-end",
      flexDirection: "row",
      gap: Spacing.two,
    },
    rowValueText: {
      ...Typography.bodySmall,
      color: theme.primary,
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
    option: {
      alignItems: "center",
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 52,
      paddingHorizontal: Spacing.three,
    },
    optionSelected: {
      backgroundColor: theme.backgroundSelected,
      borderColor: theme.primary,
    },
    optionText: {
      ...Typography.label,
      color: theme.text,
    },
    errorText: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
  });
}

function SettingsRow({
  title,
  subtitle,
  value,
  onPress,
  icon,
  theme,
}: {
  title: string;
  subtitle?: string;
  value?: string;
  onPress: () => void;
  icon: SymbolViewProps["name"];
  theme: Theme;
}) {
  const styles = useMemo(() => createStyles(theme), [theme]);
  return (
    <Pressable
      accessibilityLabel={`${title}${value ? `, ${value}` : ""}`}
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.72 }]}
    >
      <View style={styles.rowLeading}>
        <View style={styles.rowIcon}>
          <SymbolView name={icon} size={19} tintColor={theme.primary} />
        </View>
        <View style={styles.rowCopy}>
          <Text style={styles.rowTitle}>{title}</Text>
          {subtitle ? <Text style={styles.rowSubtitle}>{subtitle}</Text> : null}
        </View>
      </View>
      <View style={styles.rowValue}>
        {value ? <Text style={styles.rowValueText}>{value}</Text> : null}
        <SymbolView
          name={{
            ios: "chevron.right",
            android: "chevron_right",
            web: "chevron_right",
          }}
          size={18}
          tintColor={theme.textMuted}
        />
      </View>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const insets = useSafeAreaInsets();
  const {
    userPreferences,
    userPreferencesReady,
    userPreferencesError,
    setUserPreferences,
  } = useTravel();
  const [activePicker, setActivePicker] = useState<
    "currency" | "language" | "appearance" | null
  >(null);
  const [pickerError, setPickerError] = useState<string | null>(null);
  const [privacyOptionsRequired, setPrivacyOptionsRequired] = useState(false);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  useEffect(() => {
    let active = true;

    void getAdsPrivacyOptionsRequired()
      .then((required) => {
        if (active) setPrivacyOptionsRequired(required);
      })
      .catch((error: unknown) => {
        if (active)
          console.error("Could not read the ad privacy options status.", error);
      });

    return () => {
      active = false;
    };
  }, []);

  const selectCurrency = async (value: string) => {
    const currency = SUPPORTED_TRIP_CURRENCIES.find(
      (option) => option === value,
    );
    if (!currency) return;
    setPickerError(null);
    try {
      await setUserPreferences({ currency });
      setActivePicker(null);
    } catch (error) {
      setPickerError(
        error instanceof Error
          ? error.message
          : "Currency preference could not be saved.",
      );
    }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        style: styles.scroll,
      }}
    >
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <View style={styles.headerRow}>
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.headerBack}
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
            Settings
          </Text>
          <Pressable
            accessibilityLabel="Open notifications"
            accessibilityRole="button"
            onPress={() => router.push("/notifications")}
            style={styles.notificationButton}
          >
            <SymbolView
              name={{
                ios: "bell.fill",
                android: "notifications",
                web: "notifications",
              }}
              size={21}
              tintColor={theme.onImage}
            />
          </Pressable>
        </View>
        <View style={styles.appIdentity}>
          <View style={styles.appMark}>
            <SymbolView
              name={{
                ios: "mountain.2.fill",
                android: "landscape",
                web: "landscape",
              }}
              size={38}
              tintColor={theme.primary}
            />
          </View>
          <View>
            <Text style={styles.appName}>TravelMate</Text>
            <Text style={styles.appVersion}>
              Version {Constants.expoConfig?.version ?? "1.0.0"}
            </Text>
          </View>
        </View>
      </View>

      <SectionHeading style={styles.sectionHeading} title="Preferences" />
      <Card style={styles.card}>
        <SettingsRow
          icon={{ ios: "globe", android: "language", web: "language" }}
          onPress={() => router.push("/language-and-currency" as any)}
          subtitle="TravelMate display language"
          theme={theme}
          title="Language"
          value="English"
        />
        {userPreferencesError ? (
          <Text accessibilityRole="alert" style={styles.errorText}>
            {userPreferencesError}
          </Text>
        ) : null}
        <SettingsRow
          icon={{ ios: "dollarsign.circle", android: "currency_exchange" }}
          onPress={() => router.push("/language-and-currency" as any)}
          subtitle="Default for new trips"
          theme={theme}
          title="Currency"
          value={
            userPreferencesReady
              ? `${userPreferences.currency} (${
                  userPreferences.currency === "INR"
                    ? "₹"
                    : userPreferences.currency === "EUR"
                      ? "€"
                      : "$"
                })`
              : "Loading"
          }
        />
        <SettingsRow
          icon={{
            ios: "bell.fill",
            android: "notifications",
            web: "notifications",
          }}
          onPress={() => router.push("/notifications")}
          subtitle="Manage notifications"
          theme={theme}
          title="Notifications"
        />
        <SettingsRow
          icon={{ ios: "sun.max.fill", android: "contrast", web: "contrast" }}
          onPress={() => setActivePicker("appearance")}
          subtitle="Follow your device appearance"
          theme={theme}
          title="Appearance"
          value="System"
        />
      </Card>

      <SectionHeading style={styles.sectionHeading} title="Account & Privacy" />
      <Card style={styles.card}>
        <SettingsRow
          icon={{ ios: "lock.fill", android: "lock", web: "lock" }}
          onPress={() => router.push("/privacy-and-security" as any)}
          subtitle="Profile, trips, and account controls"
          theme={theme}
          title="Privacy & Security"
        />
        <SettingsRow
          icon={{
            ios: "questionmark.circle.fill",
            android: "help",
            web: "help",
          }}
          onPress={() => router.push("/help")}
          subtitle="Get help and support"
          theme={theme}
          title="Help & Support"
        />
        <SettingsRow
          icon={{ ios: "info.circle.fill", android: "info", web: "info" }}
          onPress={() => router.push("/about-travelmate" as any)}
          subtitle="App information"
          theme={theme}
          title="About TravelMate"
        />
        {privacyOptionsRequired ? (
          <SettingsRow
            icon={{ ios: "hand.raised", android: "privacy_tip" }}
            onPress={() => {
              void showAdsPrivacyOptions().catch((error: unknown) => {
                console.error("Could not open ad privacy options.", error);
                Alert.alert(
                  "Privacy options unavailable",
                  "Please try again later.",
                );
              });
            }}
            subtitle="Manage your advertising privacy choices"
            theme={theme}
            title="Ad privacy choices"
            value="Manage"
          />
        ) : null}
      </Card>

      <Modal
        animationType="fade"
        onRequestClose={() => setActivePicker(null)}
        transparent
        visible={activePicker !== null}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <SectionHeading
              title={
                activePicker === "currency"
                  ? "Choose currency"
                  : activePicker === "language"
                    ? "Choose language"
                    : "Choose appearance"
              }
              subtitle={
                activePicker === "currency"
                  ? "Used for new trips only; no currency conversion is applied."
                  : activePicker === "language"
                    ? "TravelMate currently uses English."
                    : "TravelMate follows your device setting."
              }
            />
            {pickerError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {pickerError}
              </Text>
            ) : null}
            {(activePicker === "currency"
              ? [...SUPPORTED_TRIP_CURRENCIES]
              : activePicker === "language"
                ? ["English"]
                : ["System"]
            ).map((option) => (
              <Pressable
                accessibilityRole="button"
                accessibilityState={{
                  selected:
                    activePicker === "currency"
                      ? option === userPreferences.currency
                      : true,
                }}
                key={option}
                onPress={() =>
                  activePicker === "currency"
                    ? void selectCurrency(option)
                    : setActivePicker(null)
                }
                style={({ pressed }) => [
                  styles.option,
                  (activePicker !== "currency" ||
                    option === userPreferences.currency) &&
                    styles.optionSelected,
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={styles.optionText}>{option}</Text>
                <SymbolView
                  name={{ ios: "checkmark", android: "check", web: "check" }}
                  size={18}
                  tintColor={theme.primary}
                />
              </Pressable>
            ))}
            <PrimaryButton
              onPress={() => setActivePicker(null)}
              title="Close"
            />
          </Card>
        </View>
      </Modal>
    </Screen>
  );
}
