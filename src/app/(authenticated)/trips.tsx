import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  Animated,
  Pressable,
  Platform,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  CollapsibleHeaderBar,
  IconButton,
  PrimaryButton,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import {
  BottomTabInset,
  Elevation,
  MaxContentWidth,
  Radii,
  Spacing,
  Typography,
} from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate, type Trip, type TripStatus } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;
type TripFilter = "All" | "Upcoming" | "Ongoing" | "Past";

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
    scrollContent: {
      alignItems: "center",
      paddingBottom: Spacing.five,
    },
    hero: {
      backgroundColor: theme.header,
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      overflow: "hidden",
      width: "100%",
    },
    heroDecoration: {
      backgroundColor: "rgba(255, 255, 255, 0.045)",
      borderRadius: Radii.pill,
      height: 220,
      position: "absolute",
      right: -72,
      top: -118,
      width: 220,
    },
    heroContent: {
      alignSelf: "center",
      maxWidth: MaxContentWidth,
      paddingBottom: Spacing.four,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    heroHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    heroTitle: {
      ...Typography.headline,
      color: theme.onImage,
    },
    heroSubtitle: {
      ...Typography.bodySmall,
      color: theme.onImage,
      marginTop: Spacing.one,
      opacity: 0.88,
    },
    content: {
      gap: Spacing.two,
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    createButton: {
      borderColor: "rgba(255, 255, 255, 0.7)",
      borderRadius: Radii.pill,
      height: 44,
      width: 44,
    },
    filters: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexDirection: "row",
      marginBottom: Spacing.two,
      marginTop: -Spacing.two,
      padding: Spacing.one,
      ...Elevation.card,
      shadowColor: theme.shadow,
    },
    filterButton: {
      alignItems: "center",
      borderRadius: Radii.control,
      flex: 1,
      flexDirection: "row",
      gap: Spacing.one,
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: Spacing.one,
    },
    filterButtonSelected: {
      borderBottomColor: theme.primary,
      borderBottomWidth: 3,
    },
    filterText: {
      ...Typography.caption,
      color: theme.textSecondary,
      flexShrink: 1,
      fontWeight: "600",
    },
    filterTextSelected: {
      color: theme.primary,
    },
    filterCount: {
      ...Typography.caption,
      color: theme.textMuted,
    },
    filterCountSelected: {
      color: theme.primary,
    },
    statusMessage: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      paddingVertical: Spacing.three,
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
      marginBottom: Spacing.two,
    },
    retryButton: {
      alignSelf: "flex-start",
      minHeight: 40,
      paddingHorizontal: Spacing.three,
    },
    joinTripRow: {
      alignItems: "center",
      alignSelf: "flex-end",
      flexDirection: "row",
      gap: Spacing.one,
      marginBottom: Spacing.one,
      minHeight: 36,
      paddingHorizontal: Spacing.one,
    },
    joinTripText: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "600",
    },
    tripList: {
      gap: Spacing.three,
    },
    tripCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 120,
      padding: Spacing.two,
      ...Elevation.card,
      shadowColor: theme.shadow,
    },
    cover: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: Radii.control,
      height: 104,
      overflow: "hidden",
      position: "relative",
      width: 104,
      flexShrink: 0,
    },
    coverImage: {
      ...StyleSheet.absoluteFill,
    },
    tripInfo: {
      flex: 1,
      justifyContent: "space-between",
      minWidth: 0,
      paddingVertical: Spacing.half,
    },
    tripTitle: {
      ...Typography.label,
      color: theme.text,
      fontWeight: "700",
    },
    tripDestination: {
      ...Typography.caption,
      color: theme.textSecondary,
      marginTop: Spacing.half,
    },
    tripMetadata: {
      gap: Spacing.one,
      marginTop: Spacing.one,
    },
    metadataItem: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
    },
    metadataText: {
      ...Typography.caption,
      color: theme.textSecondary,
      flexShrink: 1,
    },
    cardFooter: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: Spacing.one,
    },
    statusBadge: {
      alignSelf: "flex-start",
      borderRadius: Radii.pill,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.half,
    },
    statusText: {
      ...Typography.caption,
      fontWeight: "700",
    },
    cardChevron: {
      alignSelf: "center",
      height: 18,
      marginLeft: Spacing.one,
      width: 18,
    },
    emptyCard: {
      alignItems: "flex-start",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.hero,
      borderWidth: 1,
      padding: Spacing.four,
    },
    emptyIcon: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.large,
      height: 52,
      justifyContent: "center",
      marginBottom: Spacing.three,
      width: 52,
    },
    emptyTitle: {
      ...Typography.title,
      color: theme.text,
    },
    emptyDescription: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.one,
      maxWidth: 480,
    },
    emptyAction: {
      marginTop: Spacing.three,
    },
  });
}

function getTripImage(
  trip: Trip,
  catalogDestinations: ReturnType<typeof useDestinationList>["data"],
): string | null {
  return (
    trip.coverImageUrl?.trim() ||
    (catalogDestinations?.find(
      (destination) =>
        destination.name.trim().toLowerCase() ===
        trip.destination.trim().toLowerCase(),
    )?.image ??
      null)
  );
}

function getDateLabel(startDate: string, endDate: string): string {
  if (startDate && endDate) {
    return `${formatDate(startDate)} – ${formatDate(endDate)}`;
  }
  if (startDate) return `From ${formatDate(startDate)}`;
  if (endDate) return `Until ${formatDate(endDate)}`;
  return "Dates to be decided";
}

function getStatusColors(status: TripStatus, theme: Theme) {
  if (status === "ONGOING") {
    return {
      backgroundColor: theme.successSurface,
      color: theme.onSuccessSurface,
    };
  }
  if (status === "PAST") {
    return {
      backgroundColor: theme.neutralSurface,
      color: theme.onNeutralSurface,
    };
  }
  return { backgroundColor: theme.backgroundSelected, color: theme.primary };
}

function TripCover({
  destination,
  imageSource,
  imageStyle,
}: {
  destination: string;
  imageSource: string | null;
  imageStyle: StyleProp<ViewStyle>;
}) {
  return (
    <DestinationImage
      accessibilityLabel={`${destination} trip`}
      source={imageSource ?? undefined}
      style={imageStyle}
      variant="trip"
    />
  );
}

function getEmptyCopy(filter: TripFilter) {
  if (filter === "All") {
    return {
      title: "Your travel journal begins here.",
      message: "Plan your first trip and keep every journey in one place.",
      action: "Plan a trip",
    };
  }
  if (filter === "Upcoming") {
    return {
      title: "Nothing on the horizon just yet.",
      message: "A new journey can start whenever you are ready.",
      action: "Plan a trip",
    };
  }
  if (filter === "Ongoing") {
    return {
      title: "No journeys underway.",
      message: "Trips in progress will find a place here.",
      action: null,
    };
  }
  return {
    title: "Your travel journal begins here.",
    message:
      "Past journeys will be gathered here when their dates have passed.",
    action: null,
  };
}

export default function TripsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const { trips, tripsState, refreshTrips } = useTravel();
  const destinationCatalogState = useDestinationList();
  const catalogDestinations = destinationCatalogState.data;
  const [filter, setFilter] = useState<TripFilter>("All");
  const filterCounts: Record<TripFilter, number> = {
    All: trips.length,
    Upcoming: trips.filter((trip) => trip.status === "UPCOMING").length,
    Ongoing: trips.filter((trip) => trip.status === "ONGOING").length,
    Past: trips.filter((trip) => trip.status === "PAST").length,
  };
  const filters: TripFilter[] = [
    "All",
    "Upcoming",
    ...(filterCounts.Ongoing > 0 || filter === "Ongoing"
      ? ["Ongoing" as const]
      : []),
    "Past",
  ];

  const visibleTrips = trips.filter((trip) => {
    if (filter === "All") return true;
    if (filter === "Upcoming") return trip.status === "UPCOMING";
    if (filter === "Ongoing") return trip.status === "ONGOING";
    return trip.status === "PAST";
  });

  const emptyCopy = getEmptyCopy(filter);
  const createTripAction = (
    <IconButton
      accessibilityLabel="Create a trip"
      icon={
        <SymbolView
          name={{ ios: "plus", android: "add", web: "add" }}
          size={20}
          tintColor={theme.primary}
        />
      }
      onPress={() => router.push("/create-trip" as any)}
      style={styles.createButton}
      variant="surface"
    />
  );

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingLeft: insets.left,
            paddingRight: insets.right,
            paddingBottom:
              Platform.OS === "web"
                ? 104
                : BottomTabInset + Spacing.three + insets.bottom,
          },
        ]}
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.hero}>
          <View style={styles.heroDecoration} />
          <View
            style={[
              styles.heroContent,
              { paddingTop: insets.top + Spacing.medium },
            ]}
          >
            <View style={styles.heroHeader}>
              <Text accessibilityRole="header" style={styles.heroTitle}>
                My Trips
              </Text>
              {createTripAction}
            </View>
            <Text style={styles.heroSubtitle}>
              Plan your adventures and manage your trips
            </Text>
          </View>
        </View>

        <View style={styles.content}>
          <View accessibilityRole="tablist" style={styles.filters}>
            {filters.map((item) => {
              const selected = filter === item;
              const label = item === "All" ? "All Trips" : item;
              return (
                <Pressable
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  key={item}
                  onPress={() => setFilter(item)}
                  style={[
                    styles.filterButton,
                    selected && styles.filterButtonSelected,
                  ]}
                >
                  <Text
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={[
                      styles.filterText,
                      selected && styles.filterTextSelected,
                    ]}
                  >
                    {label}
                  </Text>
                  <Text
                    style={[
                      styles.filterCount,
                      selected && styles.filterCountSelected,
                    ]}
                  >
                    ({filterCounts[item]})
                  </Text>
                </Pressable>
              );
            })}
          </View>

          <View
            style={{
              alignItems: "center",
              flexDirection: "row",
              justifyContent: "space-between",
              marginBottom: Spacing.one,
            }}
          >
            <Pressable
              accessibilityLabel="View trip invitations"
              accessibilityRole="button"
              onPress={() => router.push("/invitations" as any)}
              style={styles.joinTripRow}
            >
              <SymbolView
                name={{
                  ios: "envelope",
                  android: "mail",
                  web: "mail",
                }}
                size={16}
                tintColor={theme.primary}
              />
              <Text style={styles.joinTripText}>Invitations</Text>
            </Pressable>
            <Pressable
              accessibilityLabel="Join a trip with an invitation code"
              accessibilityRole="button"
              onPress={() => router.push("/accept-invitation" as any)}
              style={styles.joinTripRow}
            >
              <SymbolView
                name={{
                  ios: "ticket",
                  android: "confirmation_number",
                  web: "confirmation_number",
                }}
                size={16}
                tintColor={theme.primary}
              />
              <Text style={styles.joinTripText}>Join with an invite code</Text>
            </Pressable>
          </View>

          {tripsState.loading ? (
            <Text style={styles.statusMessage}>Gathering your journeys…</Text>
          ) : null}
          {tripsState.error ? (
            <View style={styles.errorCard}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {tripsState.error}
              </Text>
              <PrimaryButton
                onPress={() => void refreshTrips().catch(() => undefined)}
                style={styles.retryButton}
                title="Try again"
              />
            </View>
          ) : null}
          {destinationCatalogState.error ? (
            <View style={styles.errorCard}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {destinationCatalogState.error}
              </Text>
              <PrimaryButton
                onPress={destinationCatalogState.retry}
                style={styles.retryButton}
                title="Retry destination catalogue"
              />
            </View>
          ) : null}

          {!tripsState.loading &&
          !tripsState.error &&
          visibleTrips.length === 0 ? (
            <View style={styles.emptyCard}>
              <View style={styles.emptyIcon}>
                <SymbolView
                  name={
                    filter === "Past"
                      ? {
                          ios: "book.closed",
                          android: "menu_book",
                          web: "menu_book",
                        }
                      : {
                          ios: "suitcase.rolling",
                          android: "luggage",
                          web: "luggage",
                        }
                  }
                  size={24}
                  tintColor={theme.accent}
                />
              </View>
              <Text style={styles.emptyTitle}>{emptyCopy.title}</Text>
              <Text style={styles.emptyDescription}>{emptyCopy.message}</Text>
              {emptyCopy.action ? (
                <PrimaryButton
                  onPress={() => router.push("/create-trip" as any)}
                  style={styles.emptyAction}
                  title={emptyCopy.action}
                />
              ) : null}
            </View>
          ) : null}

          {visibleTrips.length > 0 ? (
            <View style={styles.tripList}>
              {visibleTrips.map((trip) => {
                const statusColors = getStatusColors(trip.status, theme);
                const travelerLabel =
                  Number.isFinite(trip.travelers) && trip.travelers > 0
                    ? `${trip.travelers} ${trip.travelers === 1 ? "Traveler" : "Travelers"}`
                    : null;
                const tripImage = getTripImage(trip, catalogDestinations);

                return (
                  <Pressable
                    accessibilityLabel={`Open ${trip.title}, ${trip.destination}${trip.country ? `, ${trip.country}` : ""}`}
                    accessibilityRole="button"
                    key={trip.id}
                    onPress={() =>
                      router.push({
                        pathname: "/trip-details" as any,
                        params: { tripId: trip.id },
                      })
                    }
                    style={styles.tripCard}
                  >
                    <View style={styles.cover}>
                      <TripCover
                        destination={trip.destination}
                        imageSource={tripImage}
                        imageStyle={styles.coverImage}
                      />
                    </View>
                    <View style={styles.tripInfo}>
                      <View>
                        <Text numberOfLines={1} style={styles.tripTitle}>
                          {trip.title}
                        </Text>
                        <Text numberOfLines={1} style={styles.tripDestination}>
                          {trip.country
                            ? `${trip.destination}, ${trip.country}`
                            : trip.destination}
                        </Text>
                      </View>
                      <View style={styles.tripMetadata}>
                        <View style={styles.metadataItem}>
                          <SymbolView
                            name={{
                              ios: "calendar",
                              android: "calendar_month",
                              web: "calendar_month",
                            }}
                            size={15}
                            tintColor={theme.textSecondary}
                          />
                          <Text numberOfLines={1} style={styles.metadataText}>
                            {getDateLabel(trip.startDate, trip.endDate)}
                          </Text>
                        </View>
                        {travelerLabel ? (
                          <View style={styles.metadataItem}>
                            <SymbolView
                              name={{
                                ios: "person.2",
                                android: "group",
                                web: "group",
                              }}
                              size={16}
                              tintColor={theme.textSecondary}
                            />
                            <Text style={styles.metadataText}>
                              {travelerLabel}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                      <View style={styles.cardFooter}>
                        <View
                          style={[
                            styles.statusBadge,
                            { backgroundColor: statusColors.backgroundColor },
                          ]}
                        >
                          <Text
                            style={[
                              styles.statusText,
                              { color: statusColors.color },
                            ]}
                          >
                            {trip.status.toLowerCase()}
                          </Text>
                        </View>
                      </View>
                    </View>
                    <SymbolView
                      name={{
                        ios: "chevron.right",
                        android: "chevron_right",
                        web: "chevron_right",
                      }}
                      size={18}
                      style={styles.cardChevron}
                      tintColor={theme.primary}
                    />
                  </Pressable>
                );
              })}
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>
      <CollapsibleHeaderBar
        rightAction={createTripAction}
        safeAreaTop={false}
        scrollOffset={scrollOffset}
        title="My Trips"
      />
    </View>
  );
}
