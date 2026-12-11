import { router } from "expo-router";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  EmptyState,
  ErrorState,
  LoadingState,
  Screen,
} from "@/components/ui/design-system";
import { DestinationImage } from "@/components/destination-image";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    scroll: {
      flex: 1,
    },
    header: {
      alignItems: "center",
      alignSelf: "stretch",
      backgroundColor: theme.header,
      borderBottomLeftRadius: 24,
      borderBottomRightRadius: 24,
      flexDirection: "row",
      marginHorizontal: -Spacing.medium,
      marginTop: -Spacing.medium,
      minHeight: 72,
      paddingBottom: Spacing.two,
      paddingHorizontal: Spacing.three,
    },
    headerBack: {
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
    headerAction: {
      alignItems: "center",
      height: 44,
      justifyContent: "center",
      width: 44,
    },
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: 120,
      width: "100%",
    },
    searchShell: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 48,
      paddingHorizontal: Spacing.three,
    },
    searchInput: {
      ...Typography.body,
      color: theme.text,
      flex: 1,
      minHeight: 46,
      paddingVertical: 0,
    },
    filterRow: {
      flexDirection: "row",
      gap: Spacing.one,
      marginBottom: -Spacing.one,
    },
    filter: {
      alignItems: "center",
      borderBottomColor: "transparent",
      borderBottomWidth: 2,
      flex: 1,
      minHeight: 44,
      justifyContent: "center",
      paddingHorizontal: Spacing.one,
    },
    filterSelected: {
      borderBottomColor: theme.primary,
    },
    filterText: {
      ...Typography.label,
      color: theme.textSecondary,
      fontSize: 13,
    },
    filterTextSelected: {
      color: theme.primary,
    },
    placeCard: {
      borderRadius: Radii.card,
      overflow: "hidden",
      position: "relative",
    },
    image: {
      height: 190,
      width: "100%",
    },
    imageFrame: {
      overflow: "hidden",
      position: "relative",
    },
    imageCaption: {
      backgroundColor: theme.overlay,
      bottom: 0,
      left: 0,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.one,
      position: "absolute",
      right: 0,
    },
    imageName: {
      ...Typography.label,
      color: theme.onPrimary,
    },
    imageLocation: {
      ...Typography.caption,
      color: theme.onPrimary,
    },
    bookmarkButton: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderRadius: 18,
      height: 36,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.two,
      top: Spacing.two,
      width: 36,
    },
    placeGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
    },
    placeInfo: {
      gap: Spacing.one,
      padding: Spacing.two,
    },
    description: {
      ...Typography.caption,
      color: theme.textSecondary,
      lineHeight: 18,
    },
  });
}

export default function SavedPlacesScreen() {
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { places, placesState, refreshPlaces, toggleSavedPlace } = useTravel();
  const destinationCatalogState = useDestinationList();
  const catalogDestinations = destinationCatalogState.data ?? [];
  const saved = places.filter(
    (place) => place.tripId === null && place.isSaved,
  );
  const [actionError, setActionError] = useState<string | null>(null);
  const [removingSavedPlaceId, setRemovingSavedPlaceId] = useState<
    string | null
  >(null);
  const [activeFilter, setActiveFilter] = useState<
    "all" | "destinations" | "places"
  >("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchVisible, setSearchVisible] = useState(false);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const cardWidth = Math.max(
    112,
    (windowWidth -
      insets.left -
      insets.right -
      Spacing.medium * 2 -
      Spacing.two) /
      2,
  );

  const findCatalogDestination = (place: (typeof saved)[number]) =>
    catalogDestinations.find(
      (destination) =>
        destination.name.toLowerCase() === place.name.toLowerCase() &&
        destination.location.toLowerCase() === place.location.toLowerCase(),
    );
  const destinationPlaces = saved.filter((place) =>
    findCatalogDestination(place),
  );
  const otherPlaces = saved.filter((place) => !findCatalogDestination(place));
  const visiblePlaces = saved.filter((place) => {
    const isDestination = Boolean(findCatalogDestination(place));
    const matchesFilter =
      activeFilter === "all" ||
      (activeFilter === "destinations" && isDestination) ||
      (activeFilter === "places" && !isDestination);
    const searchText =
      `${place.name} ${place.location} ${place.description}`.toLowerCase();
    return (
      matchesFilter && searchText.includes(searchQuery.trim().toLowerCase())
    );
  });

  const removeSavedPlace = async (placeId: string) => {
    if (removingSavedPlaceId) return;
    setActionError(null);
    setRemovingSavedPlaceId(placeId);
    try {
      await toggleSavedPlace(placeId);
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Place could not be updated.",
      );
    } finally {
      setRemovingSavedPlaceId(null);
    }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        style: styles.scroll,
        contentInsetAdjustmentBehavior: "automatic",
      }}
    >
      <View
        style={[
          styles.header,
          {
            paddingTop: insets.top + Spacing.two,
            paddingBottom: Spacing.three,
          },
        ]}
      >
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
          Saved Places
        </Text>
        <Pressable
          accessibilityLabel={
            searchVisible ? "Close search" : "Search saved places"
          }
          accessibilityRole="button"
          onPress={() => {
            setSearchVisible((visible) => !visible);
            if (searchVisible) setSearchQuery("");
          }}
          style={styles.headerAction}
        >
          <SymbolView
            name={
              searchVisible
                ? { ios: "xmark", android: "close", web: "close" }
                : { ios: "magnifyingglass", android: "search", web: "search" }
            }
            size={20}
            tintColor={theme.onImage}
          />
        </Pressable>
      </View>

      {searchVisible ? (
        <View style={styles.searchShell}>
          <SymbolView
            name={{ ios: "magnifyingglass", android: "search", web: "search" }}
            size={18}
            tintColor={theme.textSecondary}
          />
          <TextInput
            accessibilityLabel="Search saved places"
            autoFocus
            onChangeText={setSearchQuery}
            placeholder="Search saved places"
            placeholderTextColor={theme.textMuted}
            style={styles.searchInput}
            value={searchQuery}
          />
        </View>
      ) : null}

      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeFilter === "all" }}
          onPress={() => setActiveFilter("all")}
          style={[
            styles.filter,
            activeFilter === "all" && styles.filterSelected,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "all" && styles.filterTextSelected,
            ]}
          >
            All ({saved.length})
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeFilter === "destinations" }}
          onPress={() => setActiveFilter("destinations")}
          style={[
            styles.filter,
            activeFilter === "destinations" && styles.filterSelected,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "destinations" && styles.filterTextSelected,
            ]}
          >
            Destinations (
            {destinationCatalogState.loading ? "…" : destinationPlaces.length})
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: activeFilter === "places" }}
          onPress={() => setActiveFilter("places")}
          style={[
            styles.filter,
            activeFilter === "places" && styles.filterSelected,
          ]}
        >
          <Text
            style={[
              styles.filterText,
              activeFilter === "places" && styles.filterTextSelected,
            ]}
          >
            Places ({destinationCatalogState.loading ? "…" : otherPlaces.length}
            )
          </Text>
        </Pressable>
      </View>

      {placesState.loading ? (
        <LoadingState label="Loading saved places…" />
      ) : null}
      {placesState.error ? (
        <ErrorState
          message={placesState.error}
          onRetry={() => void refreshPlaces().catch(() => undefined)}
        />
      ) : null}
      {actionError ? (
        <Text
          accessibilityRole="alert"
          style={[Typography.bodySmall, { color: theme.danger }]}
        >
          {actionError}
        </Text>
      ) : null}
      {destinationCatalogState.error ? (
        <Text
          accessibilityRole="alert"
          style={[Typography.bodySmall, { color: theme.danger }]}
        >
          {destinationCatalogState.error}
        </Text>
      ) : null}
      {!placesState.loading && !placesState.error && saved.length === 0 ? (
        <EmptyState
          actionLabel="Explore destinations"
          message="Save a destination while exploring and it will be waiting here."
          onAction={() => router.replace("/home" as any)}
          title="No saved places yet"
        />
      ) : null}
      {!placesState.loading &&
      !placesState.error &&
      saved.length > 0 &&
      visiblePlaces.length === 0 &&
      !(activeFilter !== "all" && destinationCatalogState.loading) ? (
        <EmptyState
          actionLabel={searchQuery ? "Clear search" : "View all saved"}
          message={
            searchQuery
              ? "Try another name or location."
              : "There are no saved items in this category yet."
          }
          onAction={() => {
            setSearchQuery("");
            setActiveFilter("all");
          }}
          title={searchQuery ? "No matching places" : "Nothing saved here yet"}
        />
      ) : null}
      {!placesState.loading &&
      !placesState.error &&
      visiblePlaces.length > 0 ? (
        <View style={styles.placeGrid}>
          {visiblePlaces.map((place) => {
            const catalogueDestination = findCatalogDestination(place);
            return (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Saved place ${place.name}, ${place.location}`}
                key={place.id}
                onPress={() => {
                  if (catalogueDestination) {
                    router.push({
                      pathname: "/destination" as any,
                      params: { id: catalogueDestination.id },
                    });
                  }
                }}
                style={[
                  styles.placeCard,
                  {
                    backgroundColor: theme.surface,
                    borderColor: theme.border,
                    borderWidth: 1,
                    width: cardWidth,
                  },
                ]}
              >
                <View style={styles.imageFrame}>
                  <DestinationImage
                    accessibilityLabel={`${place.name} saved place`}
                    source={
                      place.imageUrl?.trim() || catalogueDestination?.image
                    }
                    style={styles.image}
                    variant="place"
                  />
                  <View style={styles.imageCaption}>
                    <Text numberOfLines={1} style={styles.imageName}>
                      {place.name}
                    </Text>
                    <Text numberOfLines={1} style={styles.imageLocation}>
                      {place.location}
                    </Text>
                  </View>
                  <Pressable
                    accessibilityLabel={
                      removingSavedPlaceId === place.id
                        ? `Removing ${place.name}`
                        : `Remove ${place.name} from saved places`
                    }
                    accessibilityRole="button"
                    accessibilityState={{
                      busy: removingSavedPlaceId === place.id,
                      disabled: Boolean(removingSavedPlaceId),
                    }}
                    disabled={Boolean(removingSavedPlaceId)}
                    onPress={() => void removeSavedPlace(place.id)}
                    style={styles.bookmarkButton}
                  >
                    {removingSavedPlaceId === place.id ? (
                      <ActivityIndicator
                        accessibilityLabel={`Removing ${place.name}`}
                        color={theme.primary}
                        size="small"
                      />
                    ) : (
                      <SymbolView
                        name={{
                          ios: "heart.fill",
                          android: "favorite",
                          web: "favorite",
                        }}
                        size={18}
                        tintColor={theme.primary}
                      />
                    )}
                  </Pressable>
                </View>
              </Pressable>
            );
          })}
        </View>
      ) : null}
    </Screen>
  );
}
