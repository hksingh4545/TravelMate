import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo } from "react";
import {
  Animated,
  Pressable,
  Platform,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { BannerAd } from "@/components/ads/banner-ad";
import { DestinationImage } from "@/components/destination-image";
import {
  Card,
  CollapsibleHeaderBar,
  ParallaxImage,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import {
  BottomTabInset,
  MaxContentWidth,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate, type Trip } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";
import { getInclusiveDayCount } from "@/services/itineraryTemplateService";
import type { DestinationSummary } from "@/services/destinationCatalogService";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: theme.background,
    },
    scrollContent: {
      alignItems: "center",
      paddingBottom: Spacing.five,
    },
    hero: {
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      height: 282,
      overflow: "hidden",
      position: "relative",
      width: "100%",
    },
    heroImage: {
      ...StyleSheet.absoluteFill,
    },
    heroScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.imageScrim,
    },
    heroContent: {
      alignSelf: "center",
      flex: 1,
      justifyContent: "space-between",
      maxWidth: MaxContentWidth,
      paddingBottom: Spacing.two,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    brandRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    brand: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
    },
    brandMark: {
      height: 28,
      width: 28,
    },
    brandName: {
      ...Typography.label,
      color: theme.onImage,
      fontWeight: "700",
    },
    greetingBlock: {
      marginBottom: Spacing.three,
    },
    greetingTitle: {
      ...Typography.headline,
      color: theme.onImage,
      fontSize: 28,
      lineHeight: 34,
    },
    greetingSubtitle: {
      ...Typography.bodySmall,
      color: theme.onImage,
      marginTop: Spacing.one,
    },
    content: {
      width: "100%",
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.three,
    },
    iconButton: {
      alignItems: "center",
      backgroundColor: "rgba(255, 255, 255, 0.12)",
      borderColor: "rgba(255, 255, 255, 0.24)",
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 48,
      justifyContent: "center",
      width: 48,
    },
    notificationBadge: {
      alignItems: "center",
      backgroundColor: theme.primary,
      borderColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 18,
      justifyContent: "center",
      minWidth: 18,
      paddingHorizontal: 3,
      position: "absolute",
      right: -2,
      top: -2,
    },
    notificationBadgeText: {
      color: theme.onPrimary,
      fontFamily: Typography.caption.fontFamily,
      fontSize: 9,
      fontWeight: "700",
      lineHeight: 12,
    },
    searchButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.three,
      minHeight: 56,
      paddingHorizontal: Spacing.three,
    },
    searchIcon: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 32,
      justifyContent: "center",
      width: 32,
    },
    searchText: {
      ...Typography.body,
      fontSize: 16,
      color: theme.textMuted,
      flex: 1,
    },
    banner: {
      marginBottom: Spacing.two,
    },
    section: {
      marginBottom: 28,
      width: "100%",
    },
    sectionHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.two,
    },
    sectionTitle: {
      ...Typography.body,
      fontSize: 18,
      fontWeight: "600",
      letterSpacing: -0.25,
      lineHeight: 24,
      color: theme.text,
    },
    textAction: {
      ...Typography.label,
      color: theme.primary,
    },
    sectionAction: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
      justifyContent: "center",
      minHeight: 44,
      paddingLeft: Spacing.two,
    },
    tripCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      overflow: "hidden",
    },
    tripPhotoFrame: {
      borderRadius: Radii.control,
      height: 82,
      width: 88,
      overflow: "hidden",
      position: "relative",
      flexShrink: 0,
    },
    tripPhoto: {
      height: "100%",
      width: "100%",
    },
    imageScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.imageScrim,
    },
    tripBottomRow: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 38,
      paddingHorizontal: Spacing.three,
    },
    tripDestinationCopy: {
      flex: 1,
      minWidth: 0,
      paddingVertical: Spacing.one,
    },
    tripCardMain: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
      padding: Spacing.two,
    },
    tripTitleRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
      justifyContent: "space-between",
    },
    tripTitle: {
      ...Typography.body,
      color: theme.text,
      fontSize: 16,
      fontWeight: "600",
      letterSpacing: -0.25,
      lineHeight: 21,
      flex: 1,
      minWidth: 0,
    },
    tripDestination: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    tripMetaRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
      marginTop: Spacing.one,
    },
    tripMetaText: {
      ...Typography.caption,
      color: theme.textSecondary,
      flexShrink: 1,
    },
    tripDaysBadge: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.half,
    },
    tripOngoingBadge: {
      backgroundColor: theme.successSurface,
    },
    tripDaysText: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "600",
    },
    tripOngoingText: {
      color: theme.onSuccessSurface,
    },
    tripActionText: {
      ...Typography.label,
      color: theme.primary,
    },
    feedbackCard: {
      alignItems: "flex-start",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      padding: Spacing.four,
    },
    feedbackTitle: {
      ...Typography.body,
      color: theme.text,
      fontSize: 18,
      fontWeight: "600",
      lineHeight: 24,
    },
    feedbackDescription: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.one,
    },
    primaryAction: {
      alignItems: "center",
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      justifyContent: "center",
      marginTop: Spacing.three,
      minHeight: 48,
      paddingHorizontal: Spacing.four,
    },
    primaryActionText: {
      ...Typography.label,
      color: theme.onPrimary,
    },
    errorCard: {
      backgroundColor: theme.dangerSurface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      marginBottom: Spacing.three,
      padding: Spacing.three,
    },
    errorText: {
      ...Typography.bodySmall,
      color: theme.onDangerSurface,
    },
    retryAction: {
      ...Typography.label,
      color: theme.primary,
      marginTop: Spacing.two,
      minHeight: 44,
      paddingTop: Spacing.two,
    },
    loadingText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      paddingVertical: Spacing.three,
    },
    quickActions: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    quickActionsTitle: {
      ...Typography.body,
      color: theme.text,
      fontSize: 18,
      fontWeight: "600",
      lineHeight: 24,
      marginBottom: Spacing.two,
    },
    quickAction: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flex: 1,
      minHeight: 92,
      minWidth: 0,
      justifyContent: "center",
      paddingHorizontal: Spacing.one,
      paddingVertical: Spacing.two,
    },
    quickActionIcon: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      height: 40,
      justifyContent: "center",
      width: 40,
    },
    quickActionLabel: {
      ...Typography.label,
      color: theme.text,
      fontSize: 13,
      lineHeight: 18,
      marginTop: Spacing.one,
      textAlign: "center",
    },
    destinationGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
    },
    destinationCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexShrink: 0,
      width: 145,
      overflow: "hidden",
    },
    destinationPhotoFrame: {
      overflow: "hidden",
      position: "relative",
    },
    destinationPhoto: {
      height: "100%",
      width: "100%",
    },
    destinationName: {
      ...Typography.label,
      color: theme.onImage,
      fontWeight: "600",
    },
    destinationLocation: {
      ...Typography.caption,
      color: theme.onImage,
      marginTop: Spacing.one,
    },
    destinationCopy: {
      bottom: Spacing.two,
      left: Spacing.two,
      position: "absolute",
      right: Spacing.two,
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

function getGreeting(date = new Date()): string {
  const hour = date.getHours();
  if (hour < 12) return "Good Morning";
  if (hour < 17) return "Good Afternoon";
  return "Good Evening";
}

function getTripLocation(
  trip: Trip,
  destinations: DestinationSummary[],
): string {
  const destination = destinations.find(
    (item) =>
      item.name.toLocaleLowerCase() === trip.destination.toLocaleLowerCase(),
  );
  return destination?.location || trip.country || "";
}

function compareRelevantTrips(first: Trip, second: Trip): number {
  if (first.status !== second.status) {
    return first.status === "ONGOING" ? -1 : 1;
  }
  return (first.startDate || "9999-12-31").localeCompare(
    second.startDate || "9999-12-31",
  );
}

function getTripImage(trip: Trip, destinations: DestinationSummary[]) {
  return (
    trip.coverImageUrl?.trim() ||
    destinations.find(
      (destination) =>
        destination.name.toLocaleLowerCase() ===
        trip.destination.toLocaleLowerCase(),
    )?.image
  );
}

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const { trips, tripsState, refreshTrips, notifications } = useTravel();
  const destinationState = useDestinationList();
  const destinations = destinationState.data ?? [];
  const relevantTrips = useMemo(
    () =>
      trips
        .filter(
          (trip) => trip.status === "ONGOING" || trip.status === "UPCOMING",
        )
        .sort(compareRelevantTrips),
    [trips],
  );
  const itineraryTrip = relevantTrips[0] ?? null;
  const itineraryDuration = itineraryTrip
    ? getInclusiveDayCount(itineraryTrip.startDate, itineraryTrip.endDate)
    : 0;
  const unreadCount = notifications.filter(
    (notification) => !notification.isRead,
  ).length;
  const heroImage = itineraryTrip
    ? getTripImage(itineraryTrip, destinations)
    : destinations[0]?.image;
  const destinationCardWidth = Math.min(
    145,
    Math.max(
      (windowWidth -
        insets.left -
        insets.right -
        Spacing.medium * 2 -
        Spacing.two) /
        2,
      112,
    ),
  );

  const openSearch = () => {
    router.push({ pathname: "/search" as any, params: { query: "" } });
  };

  const quickActions = [
    {
      label: "Explore Destinations",
      icon: {
        ios: "safari",
        android: "travel_explore",
        web: "travel_explore",
      } as const,
      onPress: () => router.push("/explore" as any),
    },
    {
      label: "Create Trip",
      icon: { ios: "plus", android: "add", web: "add" } as const,
      onPress: () => router.push("/create-trip" as any),
    },
    {
      label: "Saved Places",
      icon: {
        ios: "bookmark",
        android: "bookmarks",
        web: "bookmarks",
      } as const,
      onPress: () => router.push("/saved" as any),
    },
  ];

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingBottom:
              Platform.OS === "web"
                ? 104
                : BottomTabInset + Spacing.three + insets.bottom,
            paddingLeft: insets.left,
            paddingRight: insets.right,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <ParallaxImage
            height={282}
            scrollOffset={scrollOffset}
            style={StyleSheet.absoluteFill}
          >
            <DestinationImage
              accessibilityLabel={
                itineraryTrip
                  ? `${itineraryTrip.destination} landscape`
                  : "Travel destination landscape"
              }
              source={heroImage}
              style={styles.heroImage}
              variant={itineraryTrip ? "trip" : "destination"}
            />
          </ParallaxImage>
          <View pointerEvents="none" style={styles.heroScrim} />
          <View
            style={[
              styles.heroContent,
              { paddingTop: insets.top + Spacing.two },
            ]}
          >
            <View style={styles.brandRow}>
              <View style={styles.brand}>
                <SymbolView
                  name={{
                    ios: "mountain.2.fill",
                    android: "landscape",
                    web: "landscape",
                  }}
                  size={26}
                  style={styles.brandMark}
                  tintColor={theme.onImage}
                />
                <Text style={styles.brandName}>TravelMate</Text>
              </View>
              <Pressable
                accessibilityLabel={
                  unreadCount > 0
                    ? `Notifications, ${unreadCount} unread`
                    : "Notifications"
                }
                accessibilityRole="button"
                onPress={() => router.push("/notifications" as any)}
                style={styles.iconButton}
              >
                <SymbolView
                  name={{
                    ios: "bell",
                    android: "notifications",
                    web: "notifications",
                  }}
                  size={20}
                  tintColor={theme.onImage}
                />
                {unreadCount > 0 ? (
                  <View style={styles.notificationBadge}>
                    <Text style={styles.notificationBadgeText}>
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </Text>
                  </View>
                ) : null}
              </Pressable>
            </View>
            <View>
              <View style={styles.greetingBlock}>
                <Text accessibilityRole="header" style={styles.greetingTitle}>
                  {getGreeting()}!
                </Text>
                <Text style={styles.greetingSubtitle}>
                  Plan. Explore. Travel more.
                </Text>
              </View>
              <Pressable
                accessibilityHint="Opens destination search"
                accessibilityLabel="Search destinations"
                accessibilityRole="button"
                onPress={openSearch}
                style={({ pressed }) => [
                  styles.searchButton,
                  pressed && { opacity: 0.82 },
                ]}
              >
                <View style={styles.searchIcon}>
                  <SymbolView
                    name={{
                      ios: "magnifyingglass",
                      android: "search",
                      web: "search",
                    }}
                    size={19}
                    tintColor={theme.primary}
                  />
                </View>
                <Text style={styles.searchText}>Search destinations...</Text>
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.content}>
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Your Next Trip
              </Text>
              <Pressable
                accessibilityLabel="See all trips"
                accessibilityRole="button"
                onPress={() => router.push("/trips" as any)}
                style={styles.sectionAction}
              >
                <Text style={styles.textAction}>See All</Text>
                <SymbolView
                  name={{
                    ios: "arrow.right",
                    android: "arrow_forward",
                    web: "arrow_forward",
                  }}
                  size={17}
                  tintColor={theme.primary}
                />
              </Pressable>
            </View>

            {tripsState.error ? (
              <View style={styles.errorCard}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {tripsState.error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => void refreshTrips().catch(() => undefined)}
                >
                  <Text style={styles.retryAction}>Try again</Text>
                </Pressable>
              </View>
            ) : null}

            {tripsState.loading ? (
              <Text accessibilityLiveRegion="polite" style={styles.loadingText}>
                Gathering your trip plans…
              </Text>
            ) : null}

            {!tripsState.loading && !tripsState.error && itineraryTrip ? (
              <Pressable
                accessibilityHint="Opens this trip"
                accessibilityLabel={`${itineraryTrip.title}, ${itineraryTrip.destination}, ${getTripDateLabel(itineraryTrip)}`}
                accessibilityRole="button"
                onPress={() =>
                  router.push({
                    pathname: "/trip-details" as any,
                    params: { tripId: itineraryTrip.id },
                  })
                }
                style={({ pressed }) => [
                  styles.tripCard,
                  pressed && { opacity: 0.9 },
                ]}
              >
                <View style={styles.tripCardMain}>
                  <View style={styles.tripPhotoFrame}>
                    <DestinationImage
                      accessibilityLabel={`${itineraryTrip.destination} trip`}
                      source={getTripImage(itineraryTrip, destinations)}
                      style={styles.tripPhoto}
                      variant="trip"
                    />
                  </View>
                  <View style={styles.tripDestinationCopy}>
                    <View style={styles.tripTitleRow}>
                      <Text numberOfLines={1} style={styles.tripTitle}>
                        {itineraryTrip.title}
                      </Text>
                      <View
                        style={[
                          styles.tripDaysBadge,
                          itineraryTrip.status === "ONGOING" &&
                            styles.tripOngoingBadge,
                        ]}
                      >
                        <Text
                          style={[
                            styles.tripDaysText,
                            itineraryTrip.status === "ONGOING" &&
                              styles.tripOngoingText,
                          ]}
                        >
                          {itineraryTrip.status === "ONGOING"
                            ? "Ongoing"
                            : itineraryDuration > 0
                              ? `${itineraryDuration} ${itineraryDuration === 1 ? "Day" : "Days"}`
                              : "Upcoming"}
                        </Text>
                      </View>
                    </View>
                    <Text numberOfLines={1} style={styles.tripDestination}>
                      {getTripLocation(itineraryTrip, destinations) ||
                        itineraryTrip.destination}
                    </Text>
                    <View style={styles.tripMetaRow}>
                      <SymbolView
                        name={{
                          ios: "calendar",
                          android: "calendar_month",
                          web: "calendar_month",
                        }}
                        size={14}
                        tintColor={theme.textSecondary}
                      />
                      <Text numberOfLines={1} style={styles.tripMetaText}>
                        {getTripDateLabel(itineraryTrip)}
                      </Text>
                    </View>
                    <View style={styles.tripMetaRow}>
                      <SymbolView
                        name={{
                          ios: "person.2",
                          android: "group",
                          web: "group",
                        }}
                        size={15}
                        tintColor={theme.textSecondary}
                      />
                      <Text style={styles.tripMetaText}>
                        {itineraryTrip.travelers}{" "}
                        {itineraryTrip.travelers === 1
                          ? "Traveler"
                          : "Travelers"}
                      </Text>
                    </View>
                  </View>
                </View>
                <View style={styles.tripBottomRow}>
                  <Text style={styles.tripActionText}>View Trip</Text>
                  <SymbolView
                    name={{
                      ios: "arrow.right",
                      android: "arrow_forward",
                      web: "arrow_forward",
                    }}
                    size={16}
                    tintColor={theme.primary}
                  />
                </View>
              </Pressable>
            ) : null}

            {!tripsState.loading &&
            !tripsState.error &&
            relevantTrips.length === 0 ? (
              <Card style={styles.feedbackCard}>
                <Text style={styles.feedbackTitle}>
                  A new adventure starts here
                </Text>
                <Text style={styles.feedbackDescription}>
                  Your upcoming trips will live here. Start planning somewhere
                  new.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push("/create-trip" as any)}
                  style={styles.primaryAction}
                >
                  <Text style={styles.primaryActionText}>Create a trip</Text>
                </Pressable>
              </Card>
            ) : null}
          </View>

          <View style={styles.section}>
            <Text accessibilityRole="header" style={styles.quickActionsTitle}>
              Quick Actions
            </Text>
            <View style={styles.quickActions}>
              {quickActions.map((action) => (
                <Pressable
                  accessibilityRole="button"
                  key={action.label}
                  onPress={action.onPress}
                  style={({ pressed }) => [
                    styles.quickAction,
                    pressed && { opacity: 0.82 },
                  ]}
                >
                  <View style={styles.quickActionIcon}>
                    <SymbolView
                      name={action.icon}
                      size={19}
                      tintColor={theme.primary}
                    />
                  </View>
                  <Text numberOfLines={2} style={styles.quickActionLabel}>
                    {action.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text accessibilityRole="header" style={styles.sectionTitle}>
                Destinations to Explore
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push("/explore" as any)}
                style={styles.sectionAction}
              >
                <Text style={styles.textAction}>See All</Text>
                <SymbolView
                  name={{
                    ios: "arrow.right",
                    android: "arrow_forward",
                    web: "arrow_forward",
                  }}
                  size={17}
                  tintColor={theme.primary}
                />
              </Pressable>
            </View>

            {destinationState.loading ? (
              <Text accessibilityLiveRegion="polite" style={styles.loadingText}>
                Loading destination catalogue…
              </Text>
            ) : destinationState.error ? (
              <View style={styles.errorCard}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {destinationState.error}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={destinationState.retry}
                >
                  <Text style={styles.retryAction}>Try again</Text>
                </Pressable>
              </View>
            ) : destinations.length > 0 ? (
              <View style={styles.destinationGrid}>
                {destinations.slice(0, 2).map((destination) => (
                  <Pressable
                    accessibilityHint="Opens destination details"
                    accessibilityLabel={`Explore ${destination.name}, ${destination.location || destination.category}`}
                    accessibilityRole="button"
                    key={destination.id}
                    onPress={() =>
                      router.push({
                        pathname: "/destination" as any,
                        params: { id: destination.id },
                      })
                    }
                    style={({ pressed }) => [
                      styles.destinationCard,
                      {
                        width:
                          destinations.length === 1
                            ? "100%"
                            : destinationCardWidth,
                      },
                      pressed && { opacity: 0.9 },
                    ]}
                  >
                    <View
                      style={[
                        styles.destinationPhotoFrame,
                        { height: destinations.length === 1 ? 140 : 88 },
                      ]}
                    >
                      <DestinationImage
                        accessibilityLabel={`${destination.name}, ${destination.location}`}
                        source={destination.image}
                        style={styles.destinationPhoto}
                        variant="destination"
                      />
                      <View pointerEvents="none" style={styles.imageScrim} />
                      <View style={styles.destinationCopy}>
                        <Text numberOfLines={1} style={styles.destinationName}>
                          {destination.name}
                        </Text>
                        <Text
                          numberOfLines={1}
                          style={styles.destinationLocation}
                        >
                          {destination.location || destination.category}
                        </Text>
                      </View>
                    </View>
                  </Pressable>
                ))}
              </View>
            ) : (
              <View style={styles.feedbackCard}>
                <Text style={styles.feedbackTitle}>
                  No destinations to explore yet
                </Text>
                <Text style={styles.feedbackDescription}>
                  New places will appear here when they are added to the
                  catalogue.
                </Text>
              </View>
            )}
          </View>

          <View style={styles.banner}>
            <BannerAd />
          </View>
        </View>
      </Animated.ScrollView>
      <CollapsibleHeaderBar
        title="TravelMate"
        scrollOffset={scrollOffset}
        safeAreaTop={false}
      />
    </View>
  );
}
