import { router, useLocalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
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
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;
type ItineraryTab = "itinerary" | "map" | "details";
type DeleteTarget = { type: "day"; id: string } | null;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
    scrollContent: {
      alignItems: "center",
      flexGrow: 1,
      paddingBottom: Spacing.four,
    },
    content: {
      maxWidth: MaxContentWidth,
      width: "100%",
    },
    topBar: {
      alignItems: "center",
      backgroundColor: theme.header,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 52,
      paddingHorizontal: Spacing.medium,
    },
    topBackButton: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderRadius: Radii.pill,
      height: 36,
      justifyContent: "center",
      width: 36,
    },
    topTitle: {
      ...Typography.label,
      color: theme.onImage,
      fontSize: 16,
    },
    hero: {
      height: 166,
      overflow: "hidden",
      position: "relative",
    },
    heroImage: {
      ...StyleSheet.absoluteFill,
    },
    heroScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(9, 24, 35, 0.42)",
    },
    heroCopy: {
      bottom: Spacing.three,
      left: Spacing.medium,
      position: "absolute",
      right: 68,
    },
    tripTitle: {
      ...Typography.title,
      color: theme.onImage,
      fontSize: 20,
      lineHeight: 26,
    },
    tripMeta: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
      marginTop: Spacing.one,
    },
    tripMetaText: {
      ...Typography.caption,
      color: theme.onImage,
    },
    editTripButton: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.9)",
      borderRadius: Radii.pill,
      bottom: Spacing.three,
      height: 38,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.medium,
      width: 38,
    },
    tabRow: {
      backgroundColor: theme.surface,
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      paddingHorizontal: Spacing.two,
    },
    tab: {
      alignItems: "center",
      borderBottomColor: "transparent",
      borderBottomWidth: 2,
      flex: 1,
      flexDirection: "row",
      gap: Spacing.one,
      justifyContent: "center",
      minHeight: 48,
      paddingHorizontal: Spacing.two,
    },
    tabActive: {
      borderBottomColor: theme.primary,
    },
    tabText: {
      ...Typography.caption,
      color: theme.textSecondary,
      fontWeight: "600",
    },
    tabTextActive: {
      color: theme.primary,
    },
    body: {
      gap: Spacing.three,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.three,
    },
    emptyScreen: {
      alignItems: "center",
      flex: 1,
      justifyContent: "center",
      minHeight: 450,
      paddingHorizontal: Spacing.medium,
      paddingVertical: Spacing.four,
    },
    emptyArtwork: {
      alignItems: "center",
      height: 170,
      justifyContent: "center",
      marginBottom: Spacing.two,
      width: "100%",
    },
    emptyMap: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: 28,
      height: 100,
      justifyContent: "center",
      transform: [{ rotate: "-7deg" }],
      width: 194,
    },
    emptyPin: {
      left: "48%",
      position: "absolute",
      top: 24,
    },
    emptyPlane: {
      position: "absolute",
      right: "20%",
      top: 22,
      transform: [{ rotate: "18deg" }],
    },
    emptyTitle: {
      ...Typography.title,
      color: theme.text,
      fontSize: 19,
      textAlign: "center",
    },
    emptyMessage: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      maxWidth: 280,
      textAlign: "center",
    },
    emptyAction: {
      marginTop: Spacing.three,
      maxWidth: 280,
      width: "100%",
    },
    daysRow: {
      gap: Spacing.two,
      paddingRight: Spacing.medium,
    },
    dayTab: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      justifyContent: "center",
      minHeight: 38,
      minWidth: 70,
      paddingHorizontal: Spacing.three,
    },
    dayTabActive: {
      backgroundColor: theme.header,
      borderColor: theme.header,
    },
    dayTabText: {
      ...Typography.caption,
      color: theme.text,
      fontWeight: "600",
    },
    dayTabTextActive: {
      color: theme.onImage,
    },
    dayHeading: {
      gap: Spacing.half,
    },
    dayTitle: {
      ...Typography.title,
      color: theme.text,
      fontSize: 17,
    },
    dayDate: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    activityList: {
      gap: Spacing.two,
    },
    activityCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      overflow: "hidden",
    },
    activityRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 76,
      padding: Spacing.two,
    },
    activityIcon: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.control,
      height: 56,
      justifyContent: "center",
      width: 56,
    },
    activityCopy: {
      flex: 1,
      gap: Spacing.half,
      minWidth: 0,
    },
    activityName: {
      ...Typography.label,
      color: theme.text,
      fontSize: 14,
    },
    activityTime: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    activityDescription: {
      ...Typography.caption,
      color: theme.textMuted,
    },
    disabled: {
      opacity: 0.42,
    },
    addActivityButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "center",
      minHeight: 44,
    },
    addActivityIcon: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.pill,
      height: 24,
      justifyContent: "center",
      width: 24,
    },
    addActivityText: {
      ...Typography.label,
      color: theme.text,
    },
    inlineError: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    stickyFooter: {
      backgroundColor: theme.background,
      borderTopColor: theme.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.two,
    },
    mapPlaceholder: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.four,
    },
    placeholderTitle: {
      ...Typography.title,
      color: theme.text,
      textAlign: "center",
    },
    placeholderText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
    },
    detailCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      gap: Spacing.three,
      padding: Spacing.three,
    },
    detailLine: {
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      gap: Spacing.half,
      paddingBottom: Spacing.two,
    },
    detailLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    detailValue: {
      ...Typography.bodySmall,
      color: theme.text,
      fontWeight: "600",
    },
  });
}

function getDayDate(startDate: string, dayNumber: number): string {
  const [year, month, day] = startDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day + dayNumber - 1))
    .toISOString()
    .slice(0, 10);
}

function formatDayLabel(date: string): string {
  const [year, month, day] = date.split("-").map(Number);
  return new Intl.DateTimeFormat("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function formatTime(time: string): string {
  const [hours, minutes] = time.slice(0, 5).split(":").map(Number);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes)) {
    return time.slice(0, 5);
  }
  const period = hours >= 12 ? "PM" : "AM";
  return `${hours % 12 || 12}:${String(minutes).padStart(2, "0")} ${period}`;
}

function getTripDuration(startDate: string, endDate: string): number {
  if (!startDate || !endDate) return 0;
  const start = Date.parse(`${startDate}T00:00:00Z`);
  const end = Date.parse(`${endDate}T00:00:00Z`);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return 0;
  return Math.round((end - start) / 86_400_000) + 1;
}

function getTripDateLabel(startDate: string, endDate: string): string {
  if (!startDate && !endDate) return "Dates to be decided";
  if (!startDate) return `Until ${formatDate(endDate)}`;
  if (!endDate) return `From ${formatDate(startDate)}`;
  return `${formatDate(startDate)} – ${formatDate(endDate)}`;
}

export default function ItineraryScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const {
    trips,
    tripsState,
    refreshTrips,
    itinerary,
    itineraryState,
    addItineraryDay,
    deleteItineraryDay,
  } = useTravel();
  const trip = trips.find((item) => item.id === params.tripId);
  const tripItinerary = useMemo(
    () =>
      itinerary
        .filter((item) => item.tripId === trip?.id)
        .sort((left, right) => left.day - right.day),
    [itinerary, trip?.id],
  );
  const destinationState = useDestinationList();
  const destinationImage = destinationState.data?.find(
    (destination) =>
      destination.name.trim().toLocaleLowerCase() ===
      trip?.destination.trim().toLocaleLowerCase(),
  )?.image;
  const coverImage = trip?.coverImageUrl?.trim() || destinationImage;
  const [selectedDayId, setSelectedDayId] = useState("");
  const [activeTab, setActiveTab] = useState<ItineraryTab>("itinerary");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget>(null);
  const [deleting, setDeleting] = useState(false);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const currentDay =
    tripItinerary.find((item) => item.id === selectedDayId) ?? tripItinerary[0];
  const hasActivities = tripItinerary.some((day) => day.activities.length > 0);
  const canEditTrip = trip?.membershipRole === "owner";
  const duration = trip ? getTripDuration(trip.startDate, trip.endDate) : 0;

  const openAddActivity = (dayId: string) => {
    if (!trip) return;
    router.push({
      pathname: "/add-activity" as any,
      params: { tripId: trip.id, dayId },
    });
  };

  const handleAddDay = async (addActivityAfter = false) => {
    if (saving) return;
    if (!trip?.startDate || !trip.endDate) {
      setError("Set trip start and end dates before adding itinerary days.");
      return;
    }
    const day = (tripItinerary.at(-1)?.day ?? 0) + 1;
    const date = getDayDate(trip.startDate, day);
    if (date > trip.endDate) {
      setError("All trip dates already have an itinerary day.");
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const created = await addItineraryDay(trip.id, {
        day,
        date,
        title: `Day ${day}`,
      });
      setActiveTab("itinerary");
      if (addActivityAfter) {
        openAddActivity(created.id);
      } else {
        setSelectedDayId(created.id);
      }
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Itinerary day could not be added.",
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget || deleting) return;
    setError(null);
    setDeleting(true);
    try {
      await deleteItineraryDay(deleteTarget.id);
      setSelectedDayId("");
    } catch (deleteError) {
      setError(
        deleteError instanceof Error
          ? deleteError.message
          : "Item could not be deleted.",
      );
    } finally {
      setDeleting(false);
      setDeleteTarget(null);
    }
  };

  if (!trip) {
    return (
      <View style={styles.screen}>
        <View style={[styles.content, { flex: 1, justifyContent: "center" }]}>
          <Text
            accessibilityRole="header"
            style={[
              Typography.headline,
              { color: theme.text, margin: Spacing.medium },
            ]}
          >
            {tripsState.loading ? "Loading trip…" : "Trip not found"}
          </Text>
          {tripsState.error ? (
            <ErrorState
              message={tripsState.error}
              onRetry={() => void refreshTrips()}
            />
          ) : null}
          <SecondaryButton
            onPress={() => router.replace("/trips" as any)}
            title="Back to trips"
          />
        </View>
      </View>
    );
  }

  const tabs: {
    key: ItineraryTab;
    label: string;
    icon: SymbolViewProps["name"];
  }[] = [
    {
      key: "itinerary",
      label: "Itinerary",
      icon: {
        ios: "list.bullet",
        android: "format_list_bulleted",
        web: "format_list_bulleted",
      },
    },
    {
      key: "map",
      label: "Map",
      icon: { ios: "map", android: "map", web: "map" },
    },
    {
      key: "details",
      label: "Details",
      icon: { ios: "info.circle", android: "info", web: "info" },
    },
  ];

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
              {
                flex: hasActivities ? undefined : 1,
                paddingTop: insets.top,
                paddingBottom: Spacing.three,
              },
            ]}
          >
            <View style={styles.topBar}>
              <Pressable
                accessibilityLabel="Go back"
                accessibilityRole="button"
                onPress={() => router.back()}
                style={styles.topBackButton}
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
              <Text style={styles.topTitle}>My Trip</Text>
            </View>

            {hasActivities ? (
              <>
                <View style={styles.hero}>
                  <ParallaxImage
                    height={166}
                    scrollOffset={scrollOffset}
                    style={StyleSheet.absoluteFill}
                  >
                    <DestinationImage
                      accessibilityLabel={`${trip.destination} trip`}
                      source={coverImage ?? undefined}
                      style={styles.heroImage}
                      variant="trip"
                    />
                  </ParallaxImage>
                  <View pointerEvents="none" style={styles.heroScrim} />
                  <View style={styles.heroCopy}>
                    <Text numberOfLines={1} style={styles.tripTitle}>
                      {trip.title}
                    </Text>
                    <View style={styles.tripMeta}>
                      <SymbolView
                        name={{
                          ios: "calendar",
                          android: "calendar_month",
                          web: "calendar_month",
                        }}
                        size={14}
                        tintColor={theme.onImage}
                      />
                      <Text numberOfLines={1} style={styles.tripMetaText}>
                        {getTripDateLabel(trip.startDate, trip.endDate)}
                        {duration > 0 ? ` · ${duration} Days` : ""}
                      </Text>
                    </View>
                  </View>
                  {canEditTrip ? (
                    <Pressable
                      accessibilityLabel="Edit trip"
                      accessibilityRole="button"
                      onPress={() =>
                        router.push({
                          pathname: "/edit-trip" as any,
                          params: { tripId: trip.id },
                        })
                      }
                      style={styles.editTripButton}
                    >
                      <SymbolView
                        name={{ ios: "pencil", android: "edit", web: "edit" }}
                        size={17}
                        tintColor={theme.primary}
                      />
                    </Pressable>
                  ) : null}
                </View>

                <View style={styles.tabRow}>
                  {tabs.map((tab) => (
                    <Pressable
                      key={tab.key}
                      accessibilityRole="tab"
                      accessibilityState={{ selected: activeTab === tab.key }}
                      onPress={() => setActiveTab(tab.key)}
                      style={[
                        styles.tab,
                        activeTab === tab.key && styles.tabActive,
                      ]}
                    >
                      <SymbolView
                        name={tab.icon}
                        size={16}
                        tintColor={
                          activeTab === tab.key
                            ? theme.primary
                            : theme.textSecondary
                        }
                      />
                      <Text
                        style={[
                          styles.tabText,
                          activeTab === tab.key && styles.tabTextActive,
                        ]}
                      >
                        {tab.label}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </>
            ) : null}

            {itineraryState.loading ? (
              <View
                style={[
                  styles.body,
                  { minHeight: 140, justifyContent: "center" },
                ]}
              >
                <LoadingState label="Loading itinerary…" />
              </View>
            ) : itineraryState.error ? (
              <View style={styles.body}>
                <ErrorState message={itineraryState.error} />
              </View>
            ) : !hasActivities ? (
              <>
                {error ? (
                  <Text accessibilityRole="alert" style={styles.inlineError}>
                    {error}
                  </Text>
                ) : null}
                <ItineraryEmptyState
                  loading={saving}
                  message="Start adding places to your itinerary for this trip."
                  onAction={() =>
                    currentDay
                      ? openAddActivity(currentDay.id)
                      : void handleAddDay(true)
                  }
                  styles={styles}
                  theme={theme}
                  title="No activities yet!"
                />
              </>
            ) : activeTab === "itinerary" ? (
              <View style={styles.body}>
                {tripItinerary.length > 0 ? (
                  <ScrollView
                    contentContainerStyle={styles.daysRow}
                    horizontal
                    showsHorizontalScrollIndicator={false}
                  >
                    {tripItinerary.map((day) => {
                      const selected = currentDay?.id === day.id;
                      return (
                        <Pressable
                          key={day.id}
                          accessibilityRole="tab"
                          accessibilityState={{ selected }}
                          onPress={() => {
                            setSelectedDayId(day.id);
                            setError(null);
                          }}
                          style={[
                            styles.dayTab,
                            selected && styles.dayTabActive,
                          ]}
                        >
                          <Text
                            style={[
                              styles.dayTabText,
                              selected && styles.dayTabTextActive,
                            ]}
                          >
                            Day {day.day}
                          </Text>
                        </Pressable>
                      );
                    })}
                    <Pressable
                      accessibilityRole="button"
                      accessibilityState={{ disabled: saving }}
                      disabled={saving}
                      onPress={() => void handleAddDay()}
                      style={[styles.dayTab, saving && styles.disabled]}
                    >
                      <Text style={styles.dayTabText}>
                        {saving ? "Adding…" : "+ Day"}
                      </Text>
                    </Pressable>
                  </ScrollView>
                ) : null}

                {error ? (
                  <Text accessibilityRole="alert" style={styles.inlineError}>
                    {error}
                  </Text>
                ) : null}

                {currentDay ? (
                  <>
                    <View style={styles.dayHeading}>
                      <Text style={styles.dayTitle}>
                        Day {currentDay.day} – {formatDayLabel(currentDay.date)}
                      </Text>
                    </View>

                    {currentDay.activities.length > 0 ? (
                      <View style={styles.activityList}>
                        {currentDay.activities.map((activity) => {
                          const startTime = activity.startTime
                            ? formatTime(activity.startTime)
                            : "";
                          const endTime = activity.endTime
                            ? formatTime(activity.endTime)
                            : "";
                          const timeLabel =
                            startTime && endTime
                              ? `${startTime} – ${endTime}`
                              : startTime || endTime;
                          return (
                            <View key={activity.id} style={styles.activityCard}>
                              <Pressable
                                accessibilityRole="button"
                                accessibilityLabel={`View details for ${activity.title}`}
                                onPress={() =>
                                  router.push({
                                    pathname: "/itinerary-day-details" as any,
                                    params: {
                                      tripId: trip.id,
                                      dayId: currentDay.id,
                                      activityId: activity.id,
                                    },
                                  })
                                }
                                style={styles.activityRow}
                              >
                                <View style={styles.activityIcon}>
                                  <SymbolView
                                    name={{
                                      ios: "mappin.and.ellipse",
                                      android: "place",
                                      web: "place",
                                    }}
                                    size={23}
                                    tintColor={theme.primary}
                                  />
                                </View>
                                <View style={styles.activityCopy}>
                                  <Text
                                    numberOfLines={1}
                                    style={styles.activityName}
                                  >
                                    {activity.title}
                                  </Text>
                                  {timeLabel ? (
                                    <Text
                                      numberOfLines={1}
                                      style={styles.activityTime}
                                    >
                                      {timeLabel}
                                    </Text>
                                  ) : null}
                                  {activity.location ? (
                                    <Text
                                      numberOfLines={1}
                                      style={styles.activityDescription}
                                    >
                                      {activity.location}
                                    </Text>
                                  ) : activity.description ? (
                                    <Text
                                      numberOfLines={1}
                                      style={styles.activityDescription}
                                    >
                                      {activity.description}
                                    </Text>
                                  ) : null}
                                </View>
                                <SymbolView
                                  name={{
                                    ios: "chevron.right",
                                    android: "chevron_right",
                                    web: "chevron_right",
                                  }}
                                  size={20}
                                  tintColor={theme.primary}
                                />
                              </Pressable>
                            </View>
                          );
                        })}
                      </View>
                    ) : (
                      <ItineraryEmptyState
                        message="Add an activity to start planning this day."
                        onAction={() => openAddActivity(currentDay.id)}
                        styles={styles}
                        theme={theme}
                        title="No activities for this day yet"
                      />
                    )}

                    <SecondaryButton
                      disabled={saving}
                      onPress={() =>
                        setDeleteTarget({ type: "day", id: currentDay.id })
                      }
                      title="Delete day"
                    />
                  </>
                ) : (
                  <>
                    {error ? (
                      <Text
                        accessibilityRole="alert"
                        style={styles.inlineError}
                      >
                        {error}
                      </Text>
                    ) : null}
                    <ItineraryEmptyState
                      loading={saving}
                      message="Start adding places to your itinerary for this trip."
                      onAction={() => void handleAddDay(true)}
                      styles={styles}
                      theme={theme}
                      title="No activities yet!"
                    />
                  </>
                )}
              </View>
            ) : activeTab === "map" ? (
              <View style={styles.body}>
                <View style={styles.mapPlaceholder}>
                  <SymbolView
                    name={{ ios: "map", android: "map", web: "map" }}
                    size={30}
                    tintColor={theme.primary}
                  />
                  <Text style={styles.placeholderTitle}>
                    Map preview unavailable
                  </Text>
                  <Text style={styles.placeholderText}>
                    This itinerary stores activity names and optional place
                    labels, but not map coordinates.
                  </Text>
                  <SecondaryButton
                    onPress={() =>
                      router.push({
                        pathname: "/places" as any,
                        params: { tripId: trip.id },
                      })
                    }
                    title="View saved places"
                  />
                </View>
              </View>
            ) : (
              <View style={styles.body}>
                <View style={styles.detailCard}>
                  <DetailLine
                    label="Trip name"
                    value={trip.title}
                    styles={styles}
                  />
                  <DetailLine
                    label="Destination"
                    value={[trip.destination, trip.country]
                      .filter(Boolean)
                      .join(", ")}
                    styles={styles}
                  />
                  <DetailLine
                    label="Dates"
                    value={getTripDateLabel(trip.startDate, trip.endDate)}
                    styles={styles}
                  />
                  <DetailLine
                    label="Duration"
                    value={duration > 0 ? `${duration} days` : "Not set"}
                    styles={styles}
                  />
                  <DetailLine
                    label="Travelers"
                    value={`${trip.travelers} ${trip.travelers === 1 ? "traveler" : "travelers"}`}
                    styles={styles}
                  />
                  {trip.description ? (
                    <DetailLine
                      label="Notes"
                      value={trip.description}
                      styles={styles}
                    />
                  ) : null}
                </View>
              </View>
            )}
          </View>
        </Animated.ScrollView>

        <CollapsibleHeaderBar
          title={trip?.title ?? "My Trip"}
          subtitle={trip?.destination}
          onBack={() => router.back()}
          scrollOffset={scrollOffset}
          safeAreaTop={false}
        />

        {activeTab === "itinerary" &&
        currentDay &&
        currentDay.activities.length > 0 ? (
          <View style={[styles.stickyFooter, { paddingBottom: Spacing.two }]}>
            <Pressable
              accessibilityRole="button"
              onPress={() => openAddActivity(currentDay.id)}
              style={styles.addActivityButton}
            >
              <View style={styles.addActivityIcon}>
                <SymbolView
                  name={{ ios: "plus", android: "add", web: "add" }}
                  size={18}
                  tintColor={theme.primary}
                />
              </View>
              <Text style={styles.addActivityText}>Add Activity</Text>
            </Pressable>
          </View>
        ) : null}

        <ConfirmationModal
          visible={deleteTarget !== null}
          title="Delete itinerary day?"
          message="This day and its activities will be removed."
          primaryText={deleting ? "Deleting…" : "Delete"}
          secondaryText="Cancel"
          onPrimary={() => void confirmDelete()}
          onSecondary={() => {
            if (!deleting) setDeleteTarget(null);
          }}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

function DetailLine({
  label,
  value,
  styles,
}: {
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.detailLine}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

function ItineraryEmptyState({
  title,
  message,
  onAction,
  styles,
  theme,
  loading = false,
}: {
  title: string;
  message: string;
  onAction: () => void;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
  loading?: boolean;
}) {
  return (
    <View style={styles.emptyScreen}>
      <View accessible={false} style={styles.emptyArtwork}>
        <View style={styles.emptyMap}>
          <SymbolView
            name={{ ios: "map.fill", android: "map", web: "map" }}
            size={112}
            tintColor={theme.primary}
          />
        </View>
        <View style={styles.emptyPin}>
          <SymbolView
            name={{
              ios: "mappin.circle.fill",
              android: "location_on",
              web: "location_on",
            }}
            size={34}
            tintColor={theme.accent}
          />
        </View>
        <View style={styles.emptyPlane}>
          <SymbolView
            name={{ ios: "airplane", android: "flight", web: "flight" }}
            size={23}
            tintColor={theme.primary}
          />
        </View>
      </View>
      <Text accessibilityRole="header" style={styles.emptyTitle}>
        {title}
      </Text>
      <Text style={styles.emptyMessage}>{message}</Text>
      <View style={styles.emptyAction}>
        <PrimaryButton
          disabled={loading}
          loading={loading}
          onPress={onAction}
          title={loading ? "Creating day…" : "Add Activity"}
        />
      </View>
    </View>
  );
}
