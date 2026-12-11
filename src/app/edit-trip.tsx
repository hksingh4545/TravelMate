import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import DatePickerField from "@/components/date-picker-field";
import {
  Card,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SectionHeading,
  SecondaryButton,
  TextInput,
} from "@/components/ui/design-system";
import { Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import type { Trip } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 680,
      padding: Spacing.medium,
      paddingBottom: Spacing.five,
      width: "100%",
    },
    title: {
      ...Typography.headline,
      color: theme.text,
    },
    formCard: {
      gap: Spacing.three,
      padding: Spacing.medium,
    },
    textArea: {
      minHeight: 100,
      textAlignVertical: "top",
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    notFound: {
      flex: 1,
      gap: Spacing.three,
      justifyContent: "center",
      padding: Spacing.medium,
    },
  });
}

export default function EditTripScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, tripsState, updateTrip } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const [form, setForm] = useState<Trip | null>(null);
  const currentForm = form ?? trip ?? null;
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  const setField = (key: keyof Trip, value: string | number) =>
    setForm((current) => {
      const source = current ?? trip;
      return source ? { ...source, [key]: value } : current;
    });

  const handleSave = async () => {
    if (!trip || !currentForm) return;
    setError(null);
    if (!currentForm.title.trim() || !currentForm.destination.trim()) {
      setError("Trip name and destination are required.");
      return;
    }
    if (
      !currentForm.startDate ||
      !currentForm.endDate ||
      currentForm.endDate < currentForm.startDate
    ) {
      setError(
        "Enter valid trip dates. The end date must be on or after the start date.",
      );
      return;
    }
    if (
      !Number.isInteger(currentForm.travelers) ||
      currentForm.travelers < 1 ||
      currentForm.estimatedBudget < 0
    ) {
      setError(
        "Travelers must be a positive whole number and budget cannot be negative.",
      );
      return;
    }
    setSaving(true);
    try {
      await updateTrip(trip.id, currentForm);
      router.replace({
        pathname: "/trip-details" as any,
        params: { tripId: trip.id },
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Trip could not be updated.",
      );
    } finally {
      setSaving(false);
    }
  };

  if (!currentForm || !trip) {
    return (
      <Screen style={styles.screen}>
        <View style={styles.notFound}>
          <Text accessibilityRole="header" style={styles.title}>
            {tripsState.loading ? "Loading trip…" : "Trip not found"}
          </Text>
          {tripsState.error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {tripsState.error}
            </Text>
          ) : null}
          <SecondaryButton
            title="Back to Trips"
            onPress={() => router.replace("/trips" as any)}
          />
        </View>
      </Screen>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <Screen edges={["top", "left", "right"]} style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.content}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <ScreenHeader
            onBack={() => router.back()}
            title="Refine your journey"
            subtitle="Update the details of your travel plan."
          />
          <Card style={styles.formCard}>
            <SectionHeading
              title="Trip details"
              subtitle="Trip name, destination, dates, and budget."
            />
            <TextInput
              label="Trip name"
              onChangeText={(value) => setField("title", value)}
              value={currentForm.title}
            />
            <TextInput
              label="Destination"
              onChangeText={(value) => setField("destination", value)}
              value={currentForm.destination}
            />
            <TextInput
              label="Country"
              onChangeText={(value) => setField("country", value)}
              value={currentForm.country ?? ""}
            />
            <DatePickerField
              label="Start date"
              onChange={(value) => {
                setField("startDate", value);
                if (currentForm.endDate < value) {
                  setField("endDate", value);
                }
              }}
              value={currentForm.startDate}
            />
            <DatePickerField
              label="End date"
              minimumDate={currentForm.startDate}
              onChange={(value) => setField("endDate", value)}
              value={currentForm.endDate}
            />
            <TextInput
              keyboardType="numeric"
              label="Planned travelers"
              onChangeText={(value) =>
                setField("travelers", Number(value) || 1)
              }
              value={String(currentForm.travelers)}
            />
            <TextInput
              keyboardType="numeric"
              label="Estimated budget"
              onChangeText={(value) =>
                setField(
                  "estimatedBudget",
                  value === "" ? 0 : Number(value) || 0,
                )
              }
              placeholder="Enter 0 or clear to remove the budget"
              value={
                currentForm.estimatedBudget > 0
                  ? String(currentForm.estimatedBudget)
                  : ""
              }
            />
            <TextInput
              label="Description"
              multiline
              onChangeText={(value) => setField("description", value)}
              style={styles.textArea}
              value={currentForm.description}
            />
          </Card>

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>
              {error}
            </Text>
          ) : null}
          <PrimaryButton
            disabled={saving}
            onPress={() => void handleSave()}
            title={saving ? "Saving…" : "Update trip"}
          />
          <SecondaryButton onPress={() => router.back()} title="Cancel" />
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
