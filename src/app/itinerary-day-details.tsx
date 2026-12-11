import { router, useLocalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import * as Linking from "expo-linking";
import { useMemo, useState } from "react";
import {
  Animated,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ConfirmationModal } from "@/components/travel-ui";
import { DestinationImage } from "@/components/destination-image";
import {
  CollapsibleHeaderBar,
  ErrorState,
  LoadingState,
  ParallaxImage,
  PrimaryButton,
  SecondaryButton,
  TextInput,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import type { ItineraryActivity } from "@/services/itineraryService";
import { useTravel } from "@/context/travel-context";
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
      paddingBottom: Spacing.four,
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
    headerButton: {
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
      flex: 1,
      fontSize: 16,
    },
    hero: {
      height: 172,
      overflow: "hidden",
      position: "relative",
    },
    heroImage: {
      ...StyleSheet.absoluteFill,
    },
    contentPanel: {
      alignSelf: "center",
      backgroundColor: theme.background,
      borderTopLeftRadius: Radii.card,
      borderTopRightRadius: Radii.card,
      gap: Spacing.three,
      marginTop: -Spacing.two,
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.three,
      width: "100%",
    },
    activityTitle: {
      ...Typography.title,
      color: theme.text,
      fontSize: 20,
      lineHeight: 26,
    },
    infoLine: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    infoText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      flex: 1,
    },
    description: {
      ...Typography.bodySmall,
      color: theme.text,
      lineHeight: 22,
    },
    actions: {
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "space-between",
    },
    action: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flex: 1,
      gap: Spacing.one,
      justifyContent: "center",
      minHeight: 62,
      paddingHorizontal: Spacing.one,
      paddingVertical: Spacing.two,
    },
    actionDisabled: {
      opacity: 0.5,
    },
    actionIcon: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 28,
      justifyContent: "center",
      width: 28,
    },
    actionLabel: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "600",
    },
    reorderPanel: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    reorderTitle: {
      ...Typography.label,
      color: theme.text,
    },
    reorderActions: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    section: {
      gap: Spacing.two,
    },
    sectionTitle: {
      ...Typography.label,
      color: theme.text,
    },
    noteRow: {
      alignItems: "flex-start",
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      gap: Spacing.two,
      paddingVertical: Spacing.two,
    },
    noteText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      flex: 1,
    },
    imageList: {
      gap: Spacing.two,
      paddingRight: Spacing.medium,
    },
    placeImage: {
      borderRadius: Radii.control,
      height: 76,
      width: 82,
    },
    mapNotice: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    form: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      gap: Spacing.three,
      padding: Spacing.three,
    },
    formTitle: {
      ...Typography.title,
      color: theme.text,
    },
    timeRow: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    timeInput: {
      flex: 1,
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    emptyState: {
      alignSelf: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      gap: Spacing.three,
      margin: Spacing.medium,
      maxWidth: MaxContentWidth,
      padding: Spacing.four,
      width: "100%",
    },
    emptyTitle: {
      ...Typography.title,
      color: theme.text,
    },
    emptyText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
  });
}

function formatTime(time: string): string {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return time.slice(0, 5);
  }
  const period = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`;
}

function formatDuration(
  startTime: string | null,
  endTime: string | null,
): string | null {
  if (!startTime || !endTime) return null;
  const [startHour, startMinute] = startTime.slice(0, 5).split(":").map(Number);
  const [endHour, endMinute] = endTime.slice(0, 5).split(":").map(Number);
  if (![startHour, startMinute, endHour, endMinute].every(Number.isFinite)) {
    return null;
  }
  const minutes = endHour * 60 + endMinute - (startHour * 60 + startMinute);
  if (minutes <= 0) return null;
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  if (hours > 0 && remainder > 0) return `${hours} hr ${remainder} min`;
  if (hours > 0) return `${hours} ${hours === 1 ? "hr" : "hrs"}`;
  return `${remainder} min`;
}

function normalizeText(value: string | null | undefined): string {
  return value?.trim().toLocaleLowerCase() ?? "";
}

function getActivityPlace(
  activity: ItineraryActivity,
  places: ReturnType<typeof useTravel>["places"],
  tripId: string,
) {
  const activityTitle = normalizeText(activity.title);
  const activityLocation = normalizeText(activity.location);
  return places.find((place) => {
    if (place.tripId !== tripId) return false;
    const placeName = normalizeText(place.name);
    const placeLocation = normalizeText(place.location);
    return (
      placeName === activityTitle ||
      (activityLocation.length > 0 && placeName === activityLocation) ||
      (activityLocation.length > 0 && placeLocation === activityLocation)
    );
  });
}

export default function ItineraryDayDetailsScreen() {
  const params = useLocalSearchParams<{
    tripId?: string;
    dayId?: string;
    activityId?: string;
  }>();
  const {
    trips,
    tripsState,
    itinerary,
    itineraryState,
    places,
    placesState,
    refreshPlaces,
    updateActivity,
    deleteActivity,
    reorderActivities,
  } = useTravel();
  const trip = trips.find((candidate) => candidate.id === params.tripId);
  const day = itinerary.find(
    (candidate) =>
      candidate.id === params.dayId && candidate.tripId === params.tripId,
  );
  const activity = day?.activities.find(
    (candidate) => candidate.id === params.activityId,
  );
  const place =
    trip && activity ? getActivityPlace(activity, places, trip.id) : undefined;
  const hasCoordinates =
    place?.latitude !== null &&
    place?.latitude !== undefined &&
    place?.longitude !== null &&
    place?.longitude !== undefined;
  const [editing, setEditing] = useState(false);
  const [reordering, setReordering] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const [form, setForm] = useState<{
    title: string;
    description: string;
    location: string;
    startTime: string;
    endTime: string;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const tripCover = trip?.coverImageUrl?.trim();

  const backToItinerary = () => {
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

  const openMap = async () => {
    setMapNotice(null);
    if (!place || !hasCoordinates) {
      setMapNotice(
        "Map is unavailable because this activity has no linked place coordinates.",
      );
      return;
    }
    try {
      await Linking.openURL(
        `https://www.google.com/maps/search/?api=1&query=${place.latitude},${place.longitude}`,
      );
    } catch (openError) {
      setMapNotice(
        openError instanceof Error
          ? `Map could not be opened: ${openError.message}`
          : "Map could not be opened.",
      );
    }
  };

  const openEdit = () => {
    if (!activity) return;
    setForm({
      title: activity.title,
      description: activity.description,
      location: activity.location ?? "",
      startTime: activity.startTime?.slice(0, 5) ?? "",
      endTime: activity.endTime?.slice(0, 5) ?? "",
    });
    setError(null);
    setEditing(true);
  };

  const handleSave = async () => {
    if (!activity || !form) return;
    if (!form.title.trim()) {
      setError("Activity name is required.");
      return;
    }
    const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
    if (
      (form.startTime && !timePattern.test(form.startTime)) ||
      (form.endTime && !timePattern.test(form.endTime))
    ) {
      setError("Enter times in 24-hour HH:MM format.");
      return;
    }
    if (form.startTime && form.endTime && form.endTime <= form.startTime) {
      setError("The end time must be after the start time.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await updateActivity(activity.id, {
        title: form.title.trim(),
        description: form.description.trim(),
        location: form.location.trim() || null,
        startTime: form.startTime || null,
        endTime: form.endTime || null,
      });
      setEditing(false);
      setForm(null);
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

  const moveActivity = async (direction: -1 | 1) => {
    if (!day || !activity) return;
    const activities = [...day.activities].sort(
      (left, right) => left.sortOrder - right.sortOrder,
    );
    const currentIndex = activities.findIndex(
      (item) => item.id === activity.id,
    );
    const nextIndex = currentIndex + direction;
    if (currentIndex < 0 || nextIndex < 0 || nextIndex >= activities.length) {
      return;
    }
    [activities[currentIndex], activities[nextIndex]] = [
      activities[nextIndex],
      activities[currentIndex],
    ];
    setError(null);
    try {
      await reorderActivities(
        day.id,
        activities.map((item) => item.id),
      );
    } catch (reorderError) {
      setError(
        reorderError instanceof Error
          ? reorderError.message
          : "Activity order could not be saved.",
      );
    }
  };

  const handleDelete = async () => {
    if (!activity || deleting) return;
    setDeleting(true);
    setError(null);
    try {
      await deleteActivity(activity.id);
      setDeleteVisible(false);
      backToItinerary();
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Activity could not be deleted.",
      );
      setDeleteVisible(false);
    } finally {
      setDeleting(false);
    }
  };

  if (!trip || !day || !activity) {
    const isLoading =
      tripsState.loading || itineraryState.loading || placesState.loading;
    const loadError =
      tripsState.error || itineraryState.error || placesState.error;
    return (
      <View style={styles.screen}>
        <View
          style={[
            styles.content,
            {
              flex: 1,
              justifyContent: "center",
              padding: Spacing.medium,
            },
          ]}
        >
          <Pressable
            accessibilityLabel="Go back"
            accessibilityRole="button"
            onPress={backToItinerary}
            style={styles.headerButton}
          >
            <SymbolView
              name={{
                ios: "arrow.left",
                android: "arrow_back",
                web: "arrow_back",
              }}
              size={19}
              tintColor={theme.primary}
            />
          </Pressable>
          {isLoading ? (
            <LoadingState label="Loading activity details…" />
          ) : loadError ? (
            <>
              <ErrorState message={loadError} />
              {placesState.error ? (
                <SecondaryButton
                  onPress={() => void refreshPlaces()}
                  title="Retry loading places"
                />
              ) : null}
            </>
          ) : (
            <View style={styles.emptyState}>
              <Text style={styles.emptyTitle}>Activity not found</Text>
              <Text style={styles.emptyText}>
                This activity may have been removed from the itinerary.
              </Text>
              <SecondaryButton
                onPress={backToItinerary}
                title="Back to itinerary"
              />
            </View>
          )}
        </View>
      </View>
    );
  }

  const timeLabel = [
    activity.startTime ? formatTime(activity.startTime) : "",
    activity.endTime ? formatTime(activity.endTime) : "",
  ]
    .filter(Boolean)
    .join(" – ");
  const duration = formatDuration(activity.startTime, activity.endTime);
  const canMoveEarlier = day.activities.some(
    (candidate) => candidate.sortOrder < activity.sortOrder,
  );
  const canMoveLater = day.activities.some(
    (candidate) => candidate.sortOrder > activity.sortOrder,
  );
  const heroImage = place?.imageUrl?.trim() || tripCover || undefined;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <View style={styles.screen}>
        <Animated.ScrollView
          onScroll={onScroll}
          scrollEventThrottle={16}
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
                onPress={backToItinerary}
                style={styles.headerButton}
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
              <Text style={styles.headerTitle}>Day {day.day} Details</Text>
            </View>

            <View style={styles.hero}>
              <ParallaxImage
                height={172}
                scrollOffset={scrollOffset}
                style={StyleSheet.absoluteFill}
              >
                <DestinationImage
                  accessibilityLabel={
                    place?.imageUrl
                      ? `${place.name} photo`
                      : `${trip.destination} trip cover`
                  }
                  source={heroImage}
                  style={styles.heroImage}
                  variant={place?.imageUrl ? "place" : "trip"}
                />
              </ParallaxImage>
            </View>

            <View style={styles.contentPanel}>
              <Text accessibilityRole="header" style={styles.activityTitle}>
                {activity.title}
              </Text>
              {timeLabel ? (
                <View style={styles.infoLine}>
                  <SymbolView
                    name={{
                      ios: "clock",
                      android: "schedule",
                      web: "schedule",
                    }}
                    size={17}
                    tintColor={theme.primary}
                  />
                  <Text style={styles.infoText}>
                    {timeLabel}
                    {duration ? ` · ${duration}` : ""}
                  </Text>
                </View>
              ) : null}
              {activity.location ? (
                <View style={styles.infoLine}>
                  <SymbolView
                    name={{
                      ios: "mappin.and.ellipse",
                      android: "location_on",
                      web: "location_on",
                    }}
                    size={17}
                    tintColor={theme.primary}
                  />
                  <Text style={styles.infoText}>
                    {[activity.location, place?.location]
                      .filter(
                        (value, index, values) =>
                          value && values.indexOf(value) === index,
                      )
                      .join(", ")}
                  </Text>
                </View>
              ) : null}
              {activity.description ? (
                <Text style={styles.description}>{activity.description}</Text>
              ) : null}

              <View style={styles.actions}>
                <ActivityAction
                  icon={{ ios: "map", android: "map", web: "map" }}
                  label="Map"
                  disabled={!hasCoordinates}
                  styles={styles}
                  theme={theme}
                  onPress={() => void openMap()}
                />
                <ActivityAction
                  icon={{ ios: "pencil", android: "edit", web: "edit" }}
                  label="Edit"
                  styles={styles}
                  theme={theme}
                  onPress={openEdit}
                />
                <ActivityAction
                  icon={{ ios: "trash", android: "delete", web: "delete" }}
                  label="Delete"
                  styles={styles}
                  theme={theme}
                  danger
                  onPress={() => setDeleteVisible(true)}
                />
                <ActivityAction
                  icon={{
                    ios: "arrow.up.arrow.down",
                    android: "swap_vert",
                    web: "swap_vert",
                  }}
                  label={reordering ? "Done" : "Reorder"}
                  styles={styles}
                  theme={theme}
                  onPress={() => setReordering((current) => !current)}
                />
              </View>

              {mapNotice ? (
                <Text accessibilityRole="alert" style={styles.mapNotice}>
                  {mapNotice}
                </Text>
              ) : null}
              {!hasCoordinates ? (
                <Text style={styles.mapNotice}>
                  Link this activity to a saved place with coordinates to open
                  it on a map.
                </Text>
              ) : null}

              {reordering ? (
                <View style={styles.reorderPanel}>
                  <Text style={styles.reorderTitle}>Change activity order</Text>
                  <View style={styles.reorderActions}>
                    <SecondaryButton
                      disabled={!canMoveEarlier}
                      onPress={() => void moveActivity(-1)}
                      title="Move earlier"
                    />
                    <SecondaryButton
                      disabled={!canMoveLater}
                      onPress={() => void moveActivity(1)}
                      title="Move later"
                    />
                  </View>
                </View>
              ) : null}

              {error ? (
                <Text accessibilityRole="alert" style={styles.error}>
                  {error}
                </Text>
              ) : null}

              {day.notes.trim() ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Notes</Text>
                  <View style={styles.noteRow}>
                    <SymbolView
                      name={{
                        ios: "note.text",
                        android: "sticky_note_2",
                        web: "sticky_note_2",
                      }}
                      size={17}
                      tintColor={theme.primary}
                    />
                    <Text style={styles.noteText}>{day.notes}</Text>
                  </View>
                </View>
              ) : null}

              {place?.imageUrl?.trim() ? (
                <View style={styles.section}>
                  <Text style={styles.sectionTitle}>Images</Text>
                  <ScrollView
                    contentContainerStyle={styles.imageList}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                  >
                    <DestinationImage
                      accessibilityLabel={`${place.name} image`}
                      source={place.imageUrl}
                      style={styles.placeImage}
                      variant="place"
                    />
                  </ScrollView>
                </View>
              ) : null}

              {editing && form ? (
                <View style={styles.form}>
                  <Text style={styles.formTitle}>Edit activity</Text>
                  <TextInput
                    label="Activity name"
                    onChangeText={(title) =>
                      setForm((current) =>
                        current ? { ...current, title } : current,
                      )
                    }
                    value={form.title}
                  />
                  <TextInput
                    label="Description"
                    multiline
                    onChangeText={(description) =>
                      setForm((current) =>
                        current ? { ...current, description } : current,
                      )
                    }
                    value={form.description}
                  />
                  <TextInput
                    label="Location"
                    onChangeText={(location) =>
                      setForm((current) =>
                        current ? { ...current, location } : current,
                      )
                    }
                    value={form.location}
                  />
                  <View style={styles.timeRow}>
                    <TextInput
                      containerStyle={styles.timeInput}
                      label="Start time"
                      onChangeText={(startTime) =>
                        setForm((current) =>
                          current ? { ...current, startTime } : current,
                        )
                      }
                      placeholder="HH:MM"
                      value={form.startTime}
                    />
                    <TextInput
                      containerStyle={styles.timeInput}
                      label="End time"
                      onChangeText={(endTime) =>
                        setForm((current) =>
                          current ? { ...current, endTime } : current,
                        )
                      }
                      placeholder="HH:MM"
                      value={form.endTime}
                    />
                  </View>
                  <PrimaryButton
                    disabled={saving}
                    loading={saving}
                    onPress={() => void handleSave()}
                    title="Save changes"
                  />
                  <SecondaryButton
                    disabled={saving}
                    onPress={() => {
                      setEditing(false);
                      setForm(null);
                      setError(null);
                    }}
                    title="Cancel"
                  />
                </View>
              ) : null}
            </View>
          </View>
        </Animated.ScrollView>

        <CollapsibleHeaderBar
          title={`Day ${day.day} Details`}
          subtitle={trip.destination}
          onBack={backToItinerary}
          scrollOffset={scrollOffset}
          safeAreaTop={false}
        />

        <ConfirmationModal
          visible={deleteVisible}
          title="Delete activity?"
          message="This activity will be removed from the itinerary."
          primaryText={deleting ? "Deleting…" : "Delete"}
          secondaryText="Cancel"
          onPrimary={() => void handleDelete()}
          onSecondary={() => {
            if (!deleting) setDeleteVisible(false);
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function ActivityAction({
  icon,
  label,
  disabled = false,
  danger = false,
  styles,
  theme,
  onPress,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  disabled?: boolean;
  danger?: boolean;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, disabled && styles.actionDisabled]}
    >
      <View style={styles.actionIcon}>
        <SymbolView
          name={icon}
          size={17}
          tintColor={danger ? theme.danger : theme.primary}
        />
      </View>
      <Text style={[styles.actionLabel, danger && { color: theme.danger }]}>
        {label}
      </Text>
    </Pressable>
  );
}
