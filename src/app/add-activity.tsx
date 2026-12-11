import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PrimaryButton,
  SecondaryButton,
  TextInput,
} from "@/components/ui/design-system";
import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
    scrollContent: {
      alignItems: "center",
      paddingBottom: 112,
    },
    content: {
      maxWidth: MaxContentWidth,
      width: "100%",
    },
    header: {
      alignItems: "center",
      backgroundColor: theme.header,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 52,
      paddingHorizontal: Spacing.medium,
    },
    backButton: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderRadius: Radii.pill,
      height: 36,
      justifyContent: "center",
      width: 36,
    },
    headerTitle: {
      ...Typography.label,
      color: theme.onImage,
      fontSize: 16,
    },
    photo: {
      borderRadius: Radii.card,
      height: 100,
      marginHorizontal: Spacing.medium,
      marginTop: Spacing.two,
      overflow: "hidden",
    },
    photoImage: {
      ...StyleSheet.absoluteFill,
    },
    photoLabel: {
      ...Typography.caption,
      backgroundColor: "rgba(8, 39, 67, 0.78)",
      borderRadius: Radii.pill,
      bottom: Spacing.two,
      color: theme.onImage,
      fontWeight: "600",
      overflow: "hidden",
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.one,
      position: "absolute",
      right: Spacing.two,
    },
    form: {
      gap: Spacing.three,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.three,
    },
    fieldRow: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    field: {
      flex: 1,
      minWidth: 0,
    },
    durationHint: {
      ...Typography.caption,
      color: theme.textSecondary,
      marginTop: -Spacing.two,
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    actions: {
      gap: Spacing.two,
      paddingTop: Spacing.half,
    },
    stateWrap: {
      gap: Spacing.three,
      padding: Spacing.medium,
    },
  });
}

function toMinutes(value: string): number | null {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

function formatDuration(startTime: string, endTime: string): string | null {
  const start = toMinutes(startTime);
  const end = toMinutes(endTime);
  if (start === null || end === null || end <= start) return null;

  const minutes = end - start;
  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;
  if (hours > 0 && remainingMinutes > 0) {
    return `${hours} hr ${remainingMinutes} min`;
  }
  if (hours > 0) return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
  return `${remainingMinutes} min`;
}

function formatDayDate(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  if (![year, month, day].every(Number.isFinite)) return date;
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export default function AddActivityScreen() {
  const params = useLocalSearchParams<{ tripId?: string; dayId?: string }>();
  const { trips, tripsState, itinerary, itineraryState, addActivity } =
    useTravel();
  const trip = trips.find((candidate) => candidate.id === params.tripId);
  const day = itinerary.find(
    (candidate) =>
      candidate.id === params.dayId && candidate.tripId === params.tripId,
  );
  const destinationState = useDestinationList();
  const destinationImage = destinationState.data?.find(
    (destination) =>
      destination.name.trim().toLocaleLowerCase() ===
      trip?.destination.trim().toLocaleLowerCase(),
  )?.image;
  const imageSource = trip?.coverImageUrl?.trim() || destinationImage;
  const [title, setTitle] = useState("");
  const [location, setLocation] = useState("");
  const [notes, setNotes] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const duration = formatDuration(startTime, endTime);

  const goBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else if (trip) {
      router.replace({
        pathname: "/itinerary" as any,
        params: { tripId: trip.id },
      });
    } else {
      router.replace("/trips" as any);
    }
  };

  const handleSave = async () => {
    if (saving) return;
    if (!day || !title.trim()) {
      setError("Enter an activity name.");
      return;
    }
    const startMinutes = startTime ? toMinutes(startTime) : null;
    const endMinutes = endTime ? toMinutes(endTime) : null;
    if (
      (startTime && startMinutes === null) ||
      (endTime && endMinutes === null)
    ) {
      setError("Enter times in 24-hour HH:MM format.");
      return;
    }
    if (
      startMinutes !== null &&
      endMinutes !== null &&
      endMinutes <= startMinutes
    ) {
      setError("The end time must be after the start time.");
      return;
    }

    setError(null);
    setSaving(true);
    try {
      await addActivity(day.id, {
        title: title.trim(),
        description: notes.trim(),
        location: location.trim() || null,
        startTime: startTime || null,
        endTime: endTime || null,
      });
      goBack();
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Activity could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const loadError = tripsState.error || itineraryState.error;
  const loading = tripsState.loading || itineraryState.loading;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View
            style={[
              styles.content,
              { paddingTop: insets.top, paddingBottom: Spacing.four },
            ]}
          >
            <View style={styles.header}>
              <Pressable
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={goBack}
                style={styles.backButton}
              >
                <SymbolView
                  name={{
                    ios: "arrow.left",
                    android: "arrow_back",
                    web: "arrow_back",
                  }}
                  size={19}
                  tintColor={theme.onImage}
                />
              </Pressable>
              <Text accessibilityRole="header" style={styles.headerTitle}>
                Add Activity
              </Text>
            </View>

            {trip && day ? (
              <>
                <View style={styles.photo}>
                  <DestinationImage
                    accessibilityLabel={`${trip.destination} trip cover`}
                    source={imageSource}
                    style={styles.photoImage}
                    variant="activity"
                  />
                  <Text style={styles.photoLabel}>Trip cover</Text>
                </View>

                <View style={styles.form}>
                  {error ? (
                    <Text accessibilityRole="alert" style={styles.error}>
                      {error}
                    </Text>
                  ) : null}
                  <TextInput
                    autoCapitalize="sentences"
                    label="Activity name *"
                    onChangeText={setTitle}
                    placeholder="What are you doing?"
                    returnKeyType="next"
                    value={title}
                  />

                  <View>
                    <Text
                      style={[
                        Typography.label,
                        { color: theme.text, marginBottom: Spacing.two },
                      ]}
                    >
                      Date &amp; time
                    </Text>
                    <View style={styles.fieldRow}>
                      <TextInput
                        containerStyle={styles.field}
                        editable={false}
                        label="Date"
                        leadingElement={
                          <SymbolView
                            name={{
                              ios: "calendar",
                              android: "calendar_month",
                              web: "calendar_month",
                            }}
                            size={17}
                            tintColor={theme.primary}
                          />
                        }
                        value={formatDayDate(day.date)}
                      />
                      <TextInput
                        containerStyle={styles.field}
                        keyboardType="numbers-and-punctuation"
                        label="Start time"
                        onChangeText={setStartTime}
                        placeholder="HH:MM"
                        value={startTime}
                      />
                    </View>
                  </View>

                  <View style={styles.fieldRow}>
                    <TextInput
                      containerStyle={styles.field}
                      keyboardType="numbers-and-punctuation"
                      label="End time"
                      onChangeText={setEndTime}
                      placeholder="HH:MM"
                      value={endTime}
                    />
                    <TextInput
                      containerStyle={styles.field}
                      editable={false}
                      label="Duration"
                      leadingElement={
                        <SymbolView
                          name={{
                            ios: "clock",
                            android: "schedule",
                            web: "schedule",
                          }}
                          size={17}
                          tintColor={theme.primary}
                        />
                      }
                      value={duration ?? "—"}
                    />
                  </View>
                  <Text style={styles.durationHint}>
                    Duration is calculated from the start and end times.
                  </Text>

                  <TextInput
                    autoCapitalize="words"
                    label="Location (optional)"
                    onChangeText={setLocation}
                    placeholder="Place or venue"
                    value={location}
                  />
                  <TextInput
                    autoCapitalize="sentences"
                    label="Notes (optional)"
                    multiline
                    onChangeText={setNotes}
                    placeholder="Add any notes..."
                    style={{ minHeight: 60, textAlignVertical: "top" }}
                    value={notes}
                  />

                  <View style={styles.actions}>
                    <PrimaryButton
                      disabled={saving}
                      loading={saving}
                      onPress={() => void handleSave()}
                      title="Save Activity"
                    />
                    <SecondaryButton
                      disabled={saving}
                      onPress={goBack}
                      title="Cancel"
                    />
                  </View>
                </View>
              </>
            ) : (
              <View style={styles.stateWrap}>
                {loading ? (
                  <LoadingState label="Loading itinerary day…" />
                ) : loadError ? (
                  <ErrorState message={loadError} />
                ) : (
                  <EmptyState
                    actionLabel="Back to itinerary"
                    message="This itinerary day is no longer available."
                    onAction={goBack}
                    title="Day not found"
                  />
                )}
              </View>
            )}
          </View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}
