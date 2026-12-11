import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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

const LANGUAGES = [
  { label: "English", available: true },
  { label: "Hindi", available: false },
  { label: "Tamil", available: false },
  { label: "Malayalam", available: false },
] as const;

const CURRENCY_SYMBOLS: Record<
  (typeof SUPPORTED_TRIP_CURRENCIES)[number],
  string
> = {
  INR: "₹",
  USD: "$",
  EUR: "€",
  GBP: "£",
};

export default function LanguageAndCurrencyScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { userPreferences, userPreferencesReady, setUserPreferences } =
    useTravel();
  const [draftCurrency, setDraftCurrency] = useState(userPreferences.currency);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    setSaving(true);
    setError(null);
    try {
      await setUserPreferences({
        currency: draftCurrency,
        appLanguage: "English",
      });
      router.back();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Preferences could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + Spacing.five },
      ]}
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
    >
      <View
        style={[
          styles.header,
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
          Language &amp; Currency
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <SectionHeading
        title="App Language"
        subtitle="Choose your preferred language"
      />
      <Card style={styles.card}>
        {LANGUAGES.map((language, index) => {
          const selected = language.available;
          return (
            <View
              key={language.label}
              style={[
                styles.option,
                index < LANGUAGES.length - 1 && {
                  borderBottomColor: theme.divider,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <View
                style={[
                  styles.radio,
                  {
                    borderColor: selected ? theme.primary : theme.borderStrong,
                  },
                ]}
              >
                {selected ? (
                  <View
                    style={[
                      styles.radioInner,
                      { backgroundColor: theme.primary },
                    ]}
                  />
                ) : null}
              </View>
              <Text
                style={[
                  Typography.label,
                  {
                    color: language.available ? theme.text : theme.textMuted,
                    flex: 1,
                  },
                ]}
              >
                {language.label}
              </Text>
              {!language.available ? (
                <Text style={[Typography.caption, { color: theme.textMuted }]}>
                  Coming soon
                </Text>
              ) : null}
            </View>
          );
        })}
      </Card>

      <SectionHeading
        title="Currency"
        subtitle="Select your preferred currency"
      />
      <Card style={styles.card}>
        {SUPPORTED_TRIP_CURRENCIES.map((currency, index) => {
          const selected = draftCurrency === currency;
          return (
            <Pressable
              accessibilityRole="radio"
              accessibilityState={{ selected }}
              key={currency}
              onPress={() => setDraftCurrency(currency)}
              style={[
                styles.option,
                index < SUPPORTED_TRIP_CURRENCIES.length - 1 && {
                  borderBottomColor: theme.divider,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
              ]}
            >
              <View
                style={[
                  styles.radio,
                  {
                    borderColor: selected ? theme.primary : theme.borderStrong,
                  },
                ]}
              >
                {selected ? (
                  <View
                    style={[
                      styles.radioInner,
                      { backgroundColor: theme.primary },
                    ]}
                  />
                ) : null}
              </View>
              <Text style={[Typography.label, { color: theme.text }]}>
                {currency} ({CURRENCY_SYMBOLS[currency]})
              </Text>
            </Pressable>
          );
        })}
      </Card>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[Typography.bodySmall, styles.error]}
        >
          {error}
        </Text>
      ) : null}
      <PrimaryButton
        disabled={!userPreferencesReady}
        loading={saving}
        onPress={() => void save()}
        style={styles.saveButton}
        title="Save Changes"
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: {
    alignSelf: "center",
    gap: Spacing.three,
    maxWidth: 760,
    padding: Spacing.medium,
    width: "100%",
  },
  header: {
    alignItems: "center",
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
    color: "#FFFFFF",
    flex: 1,
    fontSize: 20,
    textAlign: "center",
  },
  headerSpacer: {
    width: 44,
  },
  card: {
    gap: 0,
    padding: 0,
  },
  option: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.three,
    minHeight: 54,
    paddingHorizontal: Spacing.three,
  },
  radio: {
    alignItems: "center",
    borderRadius: Radii.pill,
    borderWidth: 2,
    height: 20,
    justifyContent: "center",
    width: 20,
  },
  radioInner: {
    borderRadius: Radii.pill,
    height: 10,
    width: 10,
  },
  error: {
    color: "#B6534D",
  },
  saveButton: {
    borderRadius: Radii.pill,
    marginTop: Spacing.two,
  },
});
