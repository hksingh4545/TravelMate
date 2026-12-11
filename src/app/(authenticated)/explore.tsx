import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Pressable,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  CollapsibleHeaderBar,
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
import { useDestinationList } from "@/hooks/use-destination-catalog";
import type { DestinationSummary } from "@/services/destinationCatalogService";
import { getAvailablePopularCategories } from "@/utils/destination-categories";
import { useTheme } from "@/hooks/use-theme";

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    screen: {
      backgroundColor: theme.background,
      flex: 1,
    },
    scrollContent: {
      alignItems: "center",
      paddingBottom: Spacing.five,
    },
    content: {
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    exploreHeader: {
      backgroundColor: theme.header,
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      marginHorizontal: -Spacing.medium,
      overflow: "hidden",
      paddingBottom: Spacing.four,
      paddingHorizontal: Spacing.medium,
    },
    brandRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    brandLockup: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    brandMark: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderRadius: Radii.control,
      height: 36,
      justifyContent: "center",
      width: 36,
    },
    brandName: {
      ...Typography.label,
      color: theme.onImage,
      fontSize: 16,
    },
    exploreTitle: {
      ...Typography.headline,
      color: theme.onImage,
      marginTop: Spacing.four,
    },
    exploreSubtitle: {
      ...Typography.bodySmall,
      color: theme.onImage,
      marginTop: Spacing.one,
      opacity: 0.9,
    },
    headerActions: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    iconButton: {
      alignItems: "center",
      backgroundColor: "rgba(255, 255, 255, 0.12)",
      borderColor: "rgba(255, 255, 255, 0.24)",
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 46,
      justifyContent: "center",
      width: 46,
      ...Elevation.card,
      shadowColor: theme.shadow,
    },
    notificationBadge: {
      backgroundColor: theme.accent,
      borderColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 11,
      position: "absolute",
      right: 1,
      top: 1,
      width: 11,
    },
    searchBox: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 54,
      paddingLeft: Spacing.three,
      paddingRight: Spacing.two,
      marginTop: Spacing.three,
    },
    searchInput: {
      ...Typography.bodySmall,
      color: theme.text,
      flex: 1,
      minHeight: 50,
      paddingVertical: Spacing.two,
    },
    searchButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      justifyContent: "center",
      height: 38,
      width: 38,
    },
    section: {
      marginBottom: Spacing.five,
    },
    sectionHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.two,
    },
    sectionTitle: {
      ...Typography.title,
      color: theme.text,
      fontSize: 22,
      lineHeight: 28,
      marginTop: Spacing.one,
    },
    sectionSubtitle: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.one,
    },
    heroCard: {
      borderRadius: Radii.hero,
      height: 154,
      overflow: "hidden",
      position: "relative",
      ...Elevation.card,
      shadowColor: theme.shadow,
    },
    featuredWrap: {
      position: "relative",
    },
    featuredSection: {
      marginTop: Spacing.small,
    },
    heroScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.imageScrim,
    },
    heroContent: {
      flex: 1,
      justifyContent: "flex-end",
      padding: Spacing.three,
    },
    heroTitle: {
      ...Typography.title,
      color: theme.onImage,
    },
    heroLocation: {
      ...Typography.body,
      color: theme.onImage,
    },
    heroAction: {
      alignItems: "center",
      bottom: Spacing.two,
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      height: 40,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.two,
      width: 40,
    },
    featuredSaveButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      height: 38,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.two,
      top: Spacing.two,
      width: 38,
    },
    regionList: {
      gap: Spacing.two,
      paddingRight: Spacing.medium,
    },
    regionCard: {
      borderRadius: Radii.large,
      height: 90,
      overflow: "hidden",
      position: "relative",
      width: 96,
    },
    regionImage: {
      ...StyleSheet.absoluteFill,
    },
    regionScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(16, 28, 39, 0.34)",
    },
    regionCopy: {
      bottom: Spacing.two,
      left: Spacing.two,
      position: "absolute",
      right: Spacing.two,
    },
    regionTitle: {
      ...Typography.label,
      color: theme.onImage,
    },
    regionCount: {
      ...Typography.caption,
      color: theme.onImage,
      marginTop: Spacing.half,
    },
    popularCategoryList: {
      gap: Spacing.two,
      paddingRight: Spacing.medium,
    },
    popularCategory: {
      alignItems: "center",
      gap: Spacing.one,
      width: 78,
    },
    popularCategoryIcon: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 54,
      justifyContent: "center",
      width: 54,
    },
    popularCategoryText: {
      ...Typography.caption,
      color: theme.text,
      textAlign: "center",
    },
    sectionAction: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.half,
      minHeight: 36,
      paddingLeft: Spacing.two,
    },
    sectionActionText: {
      ...Typography.caption,
      color: theme.primary,
    },
    destinationGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.three,
    },
    destinationCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexBasis: "47%",
      flexGrow: 1,
      maxWidth: "48.5%",
      minWidth: 145,
      overflow: "hidden",
      ...Elevation.card,
      shadowColor: theme.shadow,
    },
    destinationImageWrap: {
      aspectRatio: 0.92,
      backgroundColor: theme.surfaceElevated,
      overflow: "hidden",
      position: "relative",
    },
    destinationImage: {
      height: "100%",
      width: "100%",
    },
    categoryTag: {
      backgroundColor: theme.surface,
      borderRadius: Radii.pill,
      left: Spacing.two,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.one,
      position: "absolute",
      top: Spacing.two,
    },
    categoryTagText: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "600",
    },
    saveButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 38,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.two,
      top: Spacing.two,
      width: 38,
    },
    destinationInfo: {
      padding: Spacing.three,
    },
    destinationName: {
      ...Typography.title,
      color: theme.text,
    },
    destinationLocation: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      marginTop: Spacing.half,
    },
    destinationDescription: {
      ...Typography.caption,
      color: theme.textMuted,
      marginTop: Spacing.two,
    },
    errorText: {
      ...Typography.bodySmall,
      color: theme.danger,
      marginBottom: Spacing.three,
    },
    emptyState: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      padding: Spacing.four,
    },
    emptyStateText: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
    },
  });
}

function DestinationPhoto({
  destination,
  style,
}: {
  destination: DestinationSummary;
  style: StyleProp<ViewStyle>;
}) {
  return (
    <DestinationImage
      accessibilityLabel={`${destination.name}, ${destination.location}`}
      source={destination.image ?? undefined}
      style={style}
      variant="destination"
    />
  );
}

type RegionGroup = {
  name: string;
  count: number;
  destination: DestinationSummary;
};

function getRegionGroups(destinations: DestinationSummary[]): RegionGroup[] {
  const grouped = new Map<string, DestinationSummary[]>();
  for (const destination of destinations) {
    const region = destination.category.trim();
    if (!region) continue;
    const entries = grouped.get(region) ?? [];
    entries.push(destination);
    grouped.set(region, entries);
  }
  return [...grouped.entries()]
    .map(([name, entries]) => ({
      name,
      count: entries.length,
      destination: entries.find((entry) => Boolean(entry.image)) ?? entries[0],
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

function getRegionLabel(region: string): string {
  return region.replace(/\s+India$/i, "");
}

export default function ExploreScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const { isDestinationSaved, toggleSavedDestination, notifications } =
    useTravel();
  const destinationState = useDestinationList();
  const destinations = useMemo(
    () => destinationState.data ?? [],
    [destinationState.data],
  );
  const [query, setQuery] = useState("");
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingDestinationId, setSavingDestinationId] = useState<string | null>(
    null,
  );
  const regions = useMemo(() => getRegionGroups(destinations), [destinations]);
  const popularCategories = useMemo(
    () => getAvailablePopularCategories(destinations),
    [destinations],
  );
  const featuredDestination =
    destinations.find((destination) => destination.image) ??
    destinations[0] ??
    null;
  const unreadCount = notifications.some(
    (notification) => !notification.isRead,
  );
  const notificationsAction = (
    <Pressable
      accessibilityLabel={unreadCount ? "Notifications, unread" : "Notifications"}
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
      {unreadCount ? <View style={styles.notificationBadge} /> : null}
    </Pressable>
  );

  const openSearch = (searchQuery = query, region?: string) => {
    router.push({
      pathname: "/search" as any,
      params: { query: searchQuery.trim(), category: region ?? "All" },
    });
  };

  const openDestination = (destinationId: string) => {
    router.push({
      pathname: "/destination" as any,
      params: { id: destinationId },
    });
  };

  const toggleSave = async (destination: DestinationSummary) => {
    if (savingDestinationId) return;
    setSaveError(null);
    setSavingDestinationId(destination.id);
    try {
      await toggleSavedDestination(destination.id);
    } catch (error: unknown) {
      setSaveError(
        error instanceof Error
          ? error.message
          : "Destination could not be saved.",
      );
    } finally {
      setSavingDestinationId(null);
    }
  };

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingTop: insets.top + Spacing.medium,
            paddingLeft: insets.left,
            paddingRight: insets.right,
            paddingBottom:
              Platform.OS === "web"
                ? 104
                : BottomTabInset + Spacing.three + insets.bottom,
          },
        ]}
        keyboardShouldPersistTaps="handled"
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View
            style={[
              styles.exploreHeader,
              {
                marginTop: -insets.top - Spacing.medium,
                paddingTop: insets.top + Spacing.two,
              },
            ]}
          >
            <View style={styles.brandRow}>
              <View style={styles.brandLockup}>
                <View style={styles.brandMark}>
                  <SymbolView
                    name={{
                      ios: "mountain.2.fill",
                      android: "landscape",
                      web: "landscape",
                    }}
                    size={21}
                    tintColor={theme.onImage}
                  />
                </View>
                <Text style={styles.brandName}>TravelMate</Text>
              </View>
              {notificationsAction}
            </View>
            <Text style={styles.exploreTitle}>Explore Destinations</Text>
            <Text style={styles.exploreSubtitle}>
              Discover amazing places across India
            </Text>
            <View style={styles.searchBox}>
              <SymbolView
                name={{
                  ios: "magnifyingglass",
                  android: "search",
                  web: "search",
                }}
                size={19}
                tintColor={theme.textSecondary}
              />
              <TextInput
                accessibilityLabel="Search destinations"
                onChangeText={setQuery}
                onSubmitEditing={() => openSearch()}
                placeholder="Search destinations..."
                placeholderTextColor={theme.textMuted}
                returnKeyType="search"
                style={styles.searchInput}
                value={query}
              />
              <Pressable
                accessibilityLabel="Search destinations"
                accessibilityRole="button"
                onPress={() => openSearch()}
                style={styles.searchButton}
              >
                <SymbolView
                  name={{
                    ios: "arrow.right",
                    android: "arrow_forward",
                    web: "arrow_forward",
                  }}
                  size={18}
                  tintColor={theme.primary}
                />
              </Pressable>
            </View>
          </View>

          {destinationState.loading ? (
            <Text style={styles.sectionSubtitle}>
              Loading destination catalogue…
            </Text>
          ) : null}
          {destinationState.error ? (
            <Pressable onPress={destinationState.retry}>
              <Text accessibilityRole="alert" style={styles.errorText}>
                {destinationState.error} Tap to retry.
              </Text>
            </Pressable>
          ) : null}
          {saveError ? (
            <Text accessibilityRole="alert" style={styles.errorText}>
              {saveError}
            </Text>
          ) : null}

          {!destinationState.loading &&
          !destinationState.error &&
          featuredDestination ? (
            <View style={[styles.section, styles.featuredSection]}>
              <View style={styles.featuredWrap}>
                <Pressable
                  accessibilityLabel={`Discover ${featuredDestination.name}, ${featuredDestination.location}`}
                  accessibilityRole="button"
                  onPress={() => openDestination(featuredDestination.id)}
                  style={styles.heroCard}
                >
                  <DestinationPhoto
                    destination={featuredDestination}
                    style={StyleSheet.absoluteFill}
                  />
                  <View style={styles.heroScrim} />
                  <View style={styles.heroContent}>
                    <Text numberOfLines={1} style={styles.heroTitle}>
                      {featuredDestination.name}
                    </Text>
                    <View style={styles.headerActions}>
                      <SymbolView
                        name={{
                          ios: "mappin.and.ellipse",
                          android: "location_on",
                          web: "location_on",
                        }}
                        size={16}
                        tintColor={theme.onImage}
                      />
                      <Text numberOfLines={1} style={styles.heroLocation}>
                        {featuredDestination.location}
                      </Text>
                    </View>
                  </View>
                  <View pointerEvents="none" style={styles.heroAction}>
                    <SymbolView
                      name={{
                        ios: "arrow.right",
                        android: "arrow_forward",
                        web: "arrow_forward",
                      }}
                      size={18}
                      tintColor={theme.primary}
                    />
                  </View>
                </Pressable>
                <Pressable
                  accessibilityLabel={
                    savingDestinationId === featuredDestination.id
                      ? `Saving ${featuredDestination.name}`
                      : isDestinationSaved(
                      featuredDestination.name,
                      featuredDestination.location,
                    )
                      ? `Remove ${featuredDestination.name} from saved places`
                      : `Save ${featuredDestination.name}`
                  }
                  accessibilityRole="button"
                  accessibilityState={{
                    selected: isDestinationSaved(
                      featuredDestination.name,
                      featuredDestination.location,
                    ),
                    busy: savingDestinationId === featuredDestination.id,
                    disabled: Boolean(savingDestinationId),
                  }}
                  disabled={Boolean(savingDestinationId)}
                  onPress={() => void toggleSave(featuredDestination)}
                  style={styles.featuredSaveButton}
                >
                  {savingDestinationId === featuredDestination.id ? (
                    <ActivityIndicator
                      accessibilityLabel={`Saving ${featuredDestination.name}`}
                      color={theme.accent}
                      size="small"
                    />
                  ) : (
                    <SymbolView
                      name={{
                        ios: isDestinationSaved(
                          featuredDestination.name,
                          featuredDestination.location,
                        )
                          ? "heart.fill"
                          : "heart",
                        android: isDestinationSaved(
                          featuredDestination.name,
                          featuredDestination.location,
                        )
                          ? "favorite"
                          : "favorite_border",
                        web: isDestinationSaved(
                          featuredDestination.name,
                          featuredDestination.location,
                        )
                          ? "favorite"
                          : "favorite_border",
                      }}
                      size={19}
                      tintColor={theme.accent}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          ) : null}

          {!destinationState.loading &&
          !destinationState.error &&
          regions.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Explore by Region</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSearch("")}
                  style={styles.sectionAction}
                >
                  <Text style={styles.sectionActionText}>See all</Text>
                  <SymbolView
                    name={{
                      ios: "chevron.right",
                      android: "chevron_right",
                      web: "chevron_right",
                    }}
                    size={14}
                    tintColor={theme.primary}
                  />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.regionList}
                horizontal
                showsHorizontalScrollIndicator={false}
              >
                {regions.map((region) => (
                  <Pressable
                    key={region.name}
                    accessibilityLabel={`Explore ${region.name}, ${region.count} destinations`}
                    accessibilityRole="button"
                    onPress={() => openSearch("", region.name)}
                    style={styles.regionCard}
                  >
                    <DestinationPhoto
                      destination={region.destination}
                      style={styles.regionImage}
                    />
                    <View style={styles.regionScrim} />
                    <View style={styles.regionCopy}>
                      <Text numberOfLines={1} style={styles.regionTitle}>
                        {getRegionLabel(region.name)}
                      </Text>
                      <Text style={styles.regionCount}>
                        {region.count} {region.count === 1 ? "place" : "places"}
                      </Text>
                    </View>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {!destinationState.loading &&
          !destinationState.error &&
          popularCategories.length > 0 ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Popular Categories</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSearch("")}
                  style={styles.sectionAction}
                >
                  <Text style={styles.sectionActionText}>See all</Text>
                  <SymbolView
                    name={{
                      ios: "chevron.right",
                      android: "chevron_right",
                      web: "chevron_right",
                    }}
                    size={14}
                    tintColor={theme.primary}
                  />
                </Pressable>
              </View>
              <ScrollView
                contentContainerStyle={styles.popularCategoryList}
                horizontal
                showsHorizontalScrollIndicator={false}
              >
                {popularCategories.map((category) => (
                  <Pressable
                    key={category.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Search ${category.label} destinations`}
                    onPress={() => openSearch(category.query)}
                    style={styles.popularCategory}
                  >
                    <View style={styles.popularCategoryIcon}>
                      <SymbolView
                        name={category.icon}
                        size={25}
                        tintColor={theme.primary}
                      />
                    </View>
                    <Text numberOfLines={2} style={styles.popularCategoryText}>
                      {category.label}
                    </Text>
                  </Pressable>
                ))}
              </ScrollView>
            </View>
          ) : null}

          {!destinationState.loading && !destinationState.error ? (
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>All destinations</Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openSearch("")}
                  style={styles.sectionAction}
                >
                  <Text style={styles.sectionActionText}>See all</Text>
                  <SymbolView
                    name={{
                      ios: "chevron.right",
                      android: "chevron_right",
                      web: "chevron_right",
                    }}
                    size={14}
                    tintColor={theme.primary}
                  />
                </Pressable>
              </View>
              {destinations.length === 0 ? (
                <View style={styles.emptyState}>
                  <Text style={styles.emptyStateText}>
                    No destinations are available yet.
                  </Text>
                </View>
              ) : (
                <View style={styles.destinationGrid}>
                  {destinations.map((destination) => {
                    const saved = isDestinationSaved(
                      destination.name,
                      destination.location,
                    );
                    return (
                      <View key={destination.id} style={styles.destinationCard}>
                        <Pressable
                          accessibilityLabel={`Open ${destination.name}, ${destination.location}`}
                          accessibilityRole="button"
                          onPress={() => openDestination(destination.id)}
                        >
                          <View style={styles.destinationImageWrap}>
                            <DestinationPhoto
                              destination={destination}
                              style={styles.destinationImage}
                            />
                            <View style={styles.categoryTag}>
                              <Text style={styles.categoryTagText}>
                                {destination.category}
                              </Text>
                            </View>
                          </View>
                        </Pressable>
                        <Pressable
                          accessibilityLabel={
                            savingDestinationId === destination.id
                              ? `Saving ${destination.name}`
                              : saved
                              ? `Remove ${destination.name} from saved places`
                              : `Save ${destination.name}`
                          }
                          accessibilityRole="button"
                          accessibilityState={{
                            selected: saved,
                            busy: savingDestinationId === destination.id,
                            disabled: Boolean(savingDestinationId),
                          }}
                          disabled={Boolean(savingDestinationId)}
                          onPress={() => {
                            void toggleSave(destination);
                          }}
                          style={styles.saveButton}
                        >
                          {savingDestinationId === destination.id ? (
                            <ActivityIndicator
                              accessibilityLabel={`Saving ${destination.name}`}
                              color={saved ? theme.accent : theme.primary}
                              size="small"
                            />
                          ) : (
                            <SymbolView
                              name={
                                saved
                                  ? {
                                      ios: "bookmark.fill",
                                      android: "bookmark",
                                      web: "bookmark",
                                    }
                                  : {
                                      ios: "bookmark",
                                      android: "bookmark_border",
                                      web: "bookmark_border",
                                    }
                              }
                              size={18}
                              tintColor={saved ? theme.accent : theme.primary}
                            />
                          )}
                        </Pressable>
                        <Pressable
                          accessibilityLabel={`View ${destination.name} details`}
                          accessibilityRole="button"
                          onPress={() => openDestination(destination.id)}
                          style={styles.destinationInfo}
                        >
                          <Text
                            numberOfLines={1}
                            style={styles.destinationName}
                          >
                            {destination.name}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={styles.destinationLocation}
                          >
                            {destination.location}
                          </Text>
                          <Text
                            numberOfLines={2}
                            style={styles.destinationDescription}
                          >
                            {destination.description}
                          </Text>
                        </Pressable>
                      </View>
                    );
                  })}
                </View>
              )}
            </View>
          ) : null}
        </View>
      </Animated.ScrollView>
      <CollapsibleHeaderBar
        rightAction={notificationsAction}
        safeAreaTop={false}
        scrollOffset={scrollOffset}
        subtitle="Discover amazing places across India"
        title="Explore Destinations"
      />
    </View>
  );
}
