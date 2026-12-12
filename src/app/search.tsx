import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  LoadingState,
  PrimaryButton,
  SecondaryButton,
} from "@/components/ui/design-system";
import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import {
  useDestinationList,
  useDestinationSearch,
} from "@/hooks/use-destination-catalog";
import {
  getAvailablePopularCategories,
  matchesPopularCategory,
} from "@/utils/destination-categories";
import { useTheme } from "@/hooks/use-theme";
import { SavedBookmarkIcon } from "@/components/saved-bookmark-icon";

type Theme = ReturnType<typeof useTheme>;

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
    content: {
      alignSelf: "center",
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    header: {
      backgroundColor: theme.header,
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      marginHorizontal: -Spacing.medium,
      overflow: "hidden",
      paddingBottom: Spacing.two,
      paddingHorizontal: Spacing.medium,
    },
    headerRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 44,
    },
    backButton: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderColor: "rgba(255,255,255,0.22)",
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    title: {
      ...Typography.title,
      color: theme.onImage,
      flex: 1,
      fontSize: 18,
    },
    filterButton: {
      alignItems: "center",
      backgroundColor: "rgba(255,255,255,0.12)",
      borderColor: "rgba(255,255,255,0.22)",
      borderRadius: Radii.control,
      borderWidth: 1,
      height: 40,
      justifyContent: "center",
      width: 40,
    },
    searchField: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      marginTop: Spacing.two,
      minHeight: 46,
      paddingHorizontal: Spacing.three,
    },
    searchInput: {
      ...Typography.bodySmall,
      color: theme.text,
      flex: 1,
      minHeight: 44,
      paddingVertical: Spacing.two,
    },
    clearSearch: {
      alignItems: "center",
      height: 32,
      justifyContent: "center",
      width: 32,
    },
    chipList: {
      gap: Spacing.two,
      paddingRight: Spacing.medium,
      paddingTop: Spacing.two,
    },
    filterChip: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.pill,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.one,
      minHeight: 32,
      paddingHorizontal: Spacing.three,
    },
    filterChipSelected: {
      borderColor: theme.primary,
      borderWidth: 1.5,
    },
    filterChipText: {
      ...Typography.caption,
      color: theme.textSecondary,
      fontWeight: "600",
    },
    filterChipTextSelected: {
      color: theme.primary,
    },
    results: {
      gap: Spacing.two,
      paddingTop: Spacing.three,
    },
    resultCount: {
      ...Typography.caption,
      color: theme.textSecondary,
      marginBottom: Spacing.one,
    },
    emptyResults: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: 410,
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.four,
    },
    emptyIllustration: {
      height: 176,
      marginBottom: Spacing.two,
      position: "relative",
      width: 250,
    },
    emptyMountainBack: {
      borderBottomColor: theme.backgroundSelected,
      borderBottomWidth: 93,
      borderLeftColor: "transparent",
      borderLeftWidth: 67,
      borderRightColor: "transparent",
      borderRightWidth: 67,
      bottom: 45,
      left: 56,
      position: "absolute",
    },
    emptyMountainLeft: {
      borderBottomColor: theme.accentSurface,
      borderBottomWidth: 67,
      borderLeftColor: "transparent",
      borderLeftWidth: 50,
      borderRightColor: "transparent",
      borderRightWidth: 50,
      bottom: 45,
      left: 20,
      position: "absolute",
    },
    emptyMountainRight: {
      borderBottomColor: theme.backgroundSelected,
      borderBottomWidth: 72,
      borderLeftColor: "transparent",
      borderLeftWidth: 51,
      borderRightColor: "transparent",
      borderRightWidth: 51,
      bottom: 45,
      right: 15,
      position: "absolute",
    },
    emptySnowCap: {
      borderBottomColor: theme.surface,
      borderBottomWidth: 22,
      borderLeftColor: "transparent",
      borderLeftWidth: 16,
      borderRightColor: "transparent",
      borderRightWidth: 16,
      left: 99,
      position: "absolute",
      top: 34,
    },
    emptyGround: {
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.large,
      bottom: 22,
      height: 32,
      left: 22,
      position: "absolute",
      right: 22,
    },
    emptyTree: {
      borderBottomColor: theme.header,
      borderBottomWidth: 44,
      borderLeftColor: "transparent",
      borderLeftWidth: 19,
      borderRightColor: "transparent",
      borderRightWidth: 19,
      bottom: 35,
      position: "absolute",
    },
    emptyTreeLeft: {
      left: 33,
    },
    emptyTreeRight: {
      right: 34,
    },
    emptyTreeTrunk: {
      backgroundColor: theme.header,
      bottom: 22,
      height: 20,
      position: "absolute",
      width: 5,
    },
    emptyTrunkLeft: {
      left: 48,
    },
    emptyTrunkRight: {
      right: 48,
    },
    emptySearchHandle: {
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      height: 9,
      left: 141,
      position: "absolute",
      top: 87,
      transform: [{ rotate: "45deg" }],
      width: 40,
      zIndex: 2,
    },
    emptySearchLens: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.primary,
      borderRadius: Radii.pill,
      borderWidth: 7,
      height: 64,
      justifyContent: "center",
      left: 91,
      position: "absolute",
      top: 28,
      width: 64,
      zIndex: 3,
    },
    emptySearchShine: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 5,
      position: "absolute",
      right: 9,
      top: 10,
      transform: [{ rotate: "-35deg" }],
      width: 18,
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
    emptyActions: {
      gap: Spacing.two,
      marginTop: Spacing.three,
      maxWidth: 280,
      width: "100%",
    },
    resultCard: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 104,
      padding: Spacing.two,
    },
    resultOpen: {
      alignItems: "center",
      flex: 1,
      flexDirection: "row",
      gap: Spacing.two,
      minHeight: 88,
    },
    image: {
      backgroundColor: theme.surfaceElevated,
      borderRadius: Radii.control,
      height: 88,
      width: 88,
    },
    resultCopy: {
      flex: 1,
      gap: Spacing.one,
      justifyContent: "center",
      minWidth: 0,
    },
    destinationName: {
      ...Typography.label,
      color: theme.text,
      fontSize: 16,
    },
    location: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    description: {
      ...Typography.caption,
      color: theme.textMuted,
    },
    saveButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    errorText: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    modalRoot: {
      flex: 1,
      justifyContent: "flex-end",
    },
    modalBackdrop: {
      ...StyleSheet.absoluteFill,
      backgroundColor: theme.overlay,
    },
    filterSheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: Radii.hero,
      borderTopRightRadius: Radii.hero,
      gap: Spacing.three,
      maxHeight: "85%",
      paddingBottom: Spacing.four,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.four,
    },
    sheetHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    sheetTitle: {
      ...Typography.title,
      color: theme.text,
    },
    closeButton: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      height: 36,
      justifyContent: "center",
      width: 36,
    },
    sheetSubtitle: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    regionOptions: {
      gap: Spacing.two,
      paddingBottom: Spacing.two,
    },
    filterGroup: {
      gap: Spacing.one,
    },
    filterDropdown: {
      alignItems: "center",
      backgroundColor: theme.background,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 58,
      paddingHorizontal: Spacing.three,
    },
    filterDropdownCopy: {
      flex: 1,
      gap: Spacing.half,
    },
    filterDropdownLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    filterDropdownValue: {
      ...Typography.bodySmall,
      color: theme.text,
      fontWeight: "600",
    },
    filterActions: {
      flexDirection: "row",
      gap: Spacing.two,
      paddingTop: Spacing.one,
    },
    filterActionButton: {
      alignItems: "center",
      borderRadius: Radii.control,
      flex: 1,
      justifyContent: "center",
      minHeight: 46,
      paddingHorizontal: Spacing.three,
    },
    clearFilterAction: {
      backgroundColor: theme.backgroundSelected,
    },
    applyFilterAction: {
      backgroundColor: theme.primary,
    },
    clearFilterActionText: {
      ...Typography.label,
      color: theme.text,
    },
    applyFilterActionText: {
      ...Typography.label,
      color: theme.onPrimary,
    },
    regionOption: {
      alignItems: "center",
      backgroundColor: theme.background,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 48,
      paddingHorizontal: Spacing.three,
    },
    regionOptionSelected: {
      backgroundColor: theme.backgroundSelected,
      borderColor: theme.primary,
    },
    regionOptionText: {
      ...Typography.bodySmall,
      color: theme.text,
    },
    regionCount: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
  });
}

export default function SearchScreen() {
  const params = useLocalSearchParams<{
    query?: string;
    category?: string;
    state?: string;
  }>();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const initialQuery = String(params.query ?? "");
  const initialRegion = String(params.category ?? "All");
  const initialState = String(params.state ?? "All");
  const [query, setQuery] = useState(initialQuery);
  const [activeCategory, setActiveCategory] = useState("All");
  const [activeRegion, setActiveRegion] = useState(
    initialRegion === "All" ? undefined : initialRegion,
  );
  const [activeState, setActiveState] = useState(
    initialState === "All" ? undefined : initialState,
  );
  const [expandedFilter, setExpandedFilter] = useState<
    "category" | "region" | "state" | null
  >(null);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [savingDestinationId, setSavingDestinationId] = useState<string | null>(
    null,
  );
  const [filtersVisible, setFiltersVisible] = useState(false);
  const { isDestinationSaved, toggleSavedDestination } = useTravel();
  const catalogueList = useDestinationList();
  const destinationSearch = useDestinationSearch({
    query,
    region: activeRegion,
  });
  const destinations = useMemo(
    () => catalogueList.data ?? [],
    [catalogueList.data],
  );
  const popularCategories = useMemo(
    () => getAvailablePopularCategories(destinations),
    [destinations],
  );
  const categoryFilters = [
    "All",
    ...popularCategories.map((category) => category.label),
  ];
  const regions = useMemo(
    () =>
      [
        ...new Set(destinations.map((destination) => destination.category)),
      ].sort((left, right) => left.localeCompare(right)),
    [destinations],
  );
  const states = useMemo(
    () =>
      [
        ...new Set(
          destinations
            .map((destination) => destination.stateOrUt)
            .filter((state): state is string => Boolean(state)),
        ),
      ].sort((left, right) => left.localeCompare(right)),
    [destinations],
  );
  const filteredDestinations = useMemo(() => {
    const results = destinationSearch.data ?? [];
    const selectedCategory =
      activeCategory === "All"
        ? undefined
        : popularCategories.find(
            (category) => category.label === activeCategory,
          );
    return results.filter((destination) => {
      const matchesCategory =
        !selectedCategory ||
        matchesPopularCategory(destination, selectedCategory);
      const matchesState =
        !activeState || destination.stateOrUt === activeState;
      return matchesCategory && matchesState;
    });
  }, [activeCategory, activeState, destinationSearch.data, popularCategories]);

  const updateRouteParams = (
    nextRegion: string | undefined = activeRegion,
    nextQuery = query,
    nextState: string | undefined = activeState,
  ) => {
    router.replace({
      pathname: "/search" as any,
      params: {
        query: nextQuery.trim(),
        category: nextRegion ?? "All",
        state: nextState ?? "All",
      },
    });
  };

  const handleSearch = () => updateRouteParams();

  const clearFilters = () => {
    setQuery("");
    setActiveCategory("All");
    setActiveRegion(undefined);
    setActiveState(undefined);
    updateRouteParams(undefined, "", undefined);
  };

  const clearLocationFilters = () => {
    setActiveCategory("All");
    setActiveRegion(undefined);
    setActiveState(undefined);
    updateRouteParams(undefined, query, undefined);
  };

  const applyLocationFilters = () => {
    updateRouteParams(activeRegion, query, activeState);
    setFiltersVisible(false);
  };

  const backToExplore = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/explore" as any);
    }
  };

  const handleSave = async (destinationId: string) => {
    if (savingDestinationId) return;
    setSaveError(null);
    setSavingDestinationId(destinationId);
    try {
      await toggleSavedDestination(destinationId);
    } catch (error) {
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
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.content}>
          <View
            style={[
              styles.header,
              {
                marginTop: 0,
                paddingTop: insets.top + Spacing.two,
              },
            ]}
          >
            <View style={styles.headerRow}>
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
                  size={19}
                  tintColor={theme.onImage}
                />
              </Pressable>
              <Text accessibilityRole="header" style={styles.title}>
                Search Destinations
              </Text>
              <Pressable
                accessibilityLabel="Open destination filters"
                accessibilityRole="button"
                accessibilityState={{ expanded: filtersVisible }}
                onPress={() => {
                  setExpandedFilter("region");
                  setFiltersVisible(true);
                }}
                style={styles.filterButton}
              >
                <SymbolView
                  name={{
                    ios: "slider.horizontal.3",
                    android: "tune",
                    web: "tune",
                  }}
                  size={20}
                  tintColor={theme.onImage}
                />
              </Pressable>
            </View>

            <View style={styles.searchField}>
              <SymbolView
                name={{
                  ios: "magnifyingglass",
                  android: "search",
                  web: "search",
                }}
                size={18}
                tintColor={theme.textSecondary}
              />
              <TextInput
                accessibilityLabel="Search destinations by name"
                onChangeText={setQuery}
                onSubmitEditing={handleSearch}
                placeholder="Search by name..."
                placeholderTextColor={theme.textMuted}
                returnKeyType="search"
                style={styles.searchInput}
                value={query}
              />
              {query.length > 0 ? (
                <Pressable
                  accessibilityLabel="Clear search"
                  accessibilityRole="button"
                  onPress={() => {
                    setQuery("");
                    updateRouteParams(activeRegion, "");
                  }}
                  style={styles.clearSearch}
                >
                  <SymbolView
                    name={{
                      ios: "xmark.circle.fill",
                      android: "cancel",
                      web: "cancel",
                    }}
                    size={17}
                    tintColor={theme.textMuted}
                  />
                </Pressable>
              ) : null}
            </View>

            <ScrollView
              contentContainerStyle={styles.chipList}
              horizontal
              showsHorizontalScrollIndicator={false}
            >
              {categoryFilters.map((category) => {
                const selected = activeCategory === category;
                return (
                  <Pressable
                    key={category}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => setActiveCategory(category)}
                    style={[
                      styles.filterChip,
                      selected && styles.filterChipSelected,
                    ]}
                  >
                    <Text
                      style={[
                        styles.filterChipText,
                        selected && styles.filterChipTextSelected,
                      ]}
                    >
                      {category}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>

          <View style={styles.results}>
            {saveError ? (
              <Text accessibilityRole="alert" style={styles.errorText}>
                {saveError}
              </Text>
            ) : null}
            {catalogueList.error ? (
              <Pressable onPress={catalogueList.retry}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {catalogueList.error} Tap to retry.
                </Text>
              </Pressable>
            ) : null}
            {destinationSearch.error ? (
              <Pressable onPress={destinationSearch.retry}>
                <Text accessibilityRole="alert" style={styles.errorText}>
                  {destinationSearch.error} Tap to retry.
                </Text>
              </Pressable>
            ) : null}

            {catalogueList.error ||
            destinationSearch.error ? null : destinationSearch.loading ||
              catalogueList.loading ? (
              <LoadingState label="Searching destinations" />
            ) : !destinationSearch.error &&
              !catalogueList.error &&
              filteredDestinations.length === 0 ? (
              <View style={styles.emptyResults}>
                <View
                  accessibilityElementsHidden
                  accessible={false}
                  style={styles.emptyIllustration}
                >
                  <View style={styles.emptyMountainBack} />
                  <View style={styles.emptyMountainLeft} />
                  <View style={styles.emptyMountainRight} />
                  <View style={styles.emptySnowCap} />
                  <View style={styles.emptyGround} />
                  <View style={[styles.emptyTree, styles.emptyTreeLeft]} />
                  <View style={[styles.emptyTree, styles.emptyTreeRight]} />
                  <View
                    style={[styles.emptyTreeTrunk, styles.emptyTrunkLeft]}
                  />
                  <View
                    style={[styles.emptyTreeTrunk, styles.emptyTrunkRight]}
                  />
                  <View style={styles.emptySearchHandle} />
                  <View style={styles.emptySearchLens}>
                    <View style={styles.emptySearchShine} />
                  </View>
                </View>
                <Text accessibilityRole="header" style={styles.emptyTitle}>
                  No destinations found
                </Text>
                <Text style={styles.emptyMessage}>
                  Try adjusting your search or filters to find more places.
                </Text>
                <View style={styles.emptyActions}>
                  <PrimaryButton onPress={clearFilters} title="Clear Filters" />
                  <SecondaryButton
                    onPress={backToExplore}
                    title="Back to Explore"
                  />
                </View>
              </View>
            ) : (
              <>
                <Text style={styles.resultCount}>
                  {filteredDestinations.length}{" "}
                  {filteredDestinations.length === 1
                    ? "destination"
                    : "destinations"}
                </Text>
                {filteredDestinations.map((destination) => {
                  const saved = isDestinationSaved(
                    destination.name,
                    destination.location,
                    destination.id,
                  );
                  const location =
                    destination.location.split(",")[0]?.trim() ||
                    destination.location;
                  const knownFor =
                    destination.knownFor?.[0] ?? destination.description;
                  return (
                    <View key={destination.id} style={styles.resultCard}>
                      <Pressable
                        accessibilityLabel={`View ${destination.name}, ${location}`}
                        accessibilityRole="button"
                        onPress={() =>
                          router.push({
                            pathname: "/destination" as any,
                            params: { id: destination.id },
                          })
                        }
                        style={styles.resultOpen}
                      >
                        <DestinationImage
                          accessibilityLabel={`${destination.name}, ${location}`}
                          source={destination.image}
                          style={styles.image}
                          variant="destination"
                        />
                        <View style={styles.resultCopy}>
                          <Text
                            numberOfLines={1}
                            style={styles.destinationName}
                          >
                            {destination.name}
                          </Text>
                          <Text numberOfLines={1} style={styles.location}>
                            {location}
                          </Text>
                          <Text numberOfLines={1} style={styles.description}>
                            {knownFor}
                          </Text>
                        </View>
                        <SymbolView
                          name={{
                            ios: "chevron.right",
                            android: "chevron_right",
                            web: "chevron_right",
                          }}
                          size={18}
                          tintColor={theme.textSecondary}
                        />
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
                        onPress={() => void handleSave(destination.id)}
                        style={styles.saveButton}
                      >
                        {savingDestinationId === destination.id ? (
                          <ActivityIndicator
                            accessibilityLabel={`Saving ${destination.name}`}
                            color={theme.primary}
                            size="small"
                          />
                        ) : (
                          <SavedBookmarkIcon
                            saved={saved}
                            color={saved ? theme.accent : theme.primary}
                            size={19}
                          />
                        )}
                      </Pressable>
                    </View>
                  );
                })}
              </>
            )}
          </View>
        </View>
      </ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={applyLocationFilters}
        transparent
        visible={filtersVisible}
      >
        <View style={styles.modalRoot}>
          <Pressable
            accessibilityLabel="Close destination filters"
            accessibilityRole="button"
            onPress={applyLocationFilters}
            style={styles.modalBackdrop}
          />
          <View
            accessibilityViewIsModal
            style={[
              styles.filterSheet,
              { paddingBottom: Math.max(insets.bottom, Spacing.four) },
            ]}
          >
            <View style={styles.sheetHeader}>
              <Text accessibilityRole="header" style={styles.sheetTitle}>
                Destination filters
              </Text>
              <Pressable
                accessibilityLabel="Close filters"
                accessibilityRole="button"
                onPress={applyLocationFilters}
                style={styles.closeButton}
              >
                <SymbolView
                  name={{ ios: "xmark", android: "close", web: "close" }}
                  size={16}
                  tintColor={theme.text}
                />
              </Pressable>
            </View>
            <Text style={styles.sheetSubtitle}>
              Filter by category, region, and state or union territory.
            </Text>
            <ScrollView
              contentContainerStyle={styles.regionOptions}
              showsVerticalScrollIndicator={false}
            >
              <View style={styles.filterGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    expanded: expandedFilter === "category",
                  }}
                  onPress={() =>
                    setExpandedFilter((current) =>
                      current === "category" ? null : "category",
                    )
                  }
                  style={styles.filterDropdown}
                >
                  <View style={styles.filterDropdownCopy}>
                    <Text style={styles.filterDropdownLabel}>Category</Text>
                    <Text style={styles.filterDropdownValue}>
                      {activeCategory}
                    </Text>
                  </View>
                  <SymbolView
                    name={{
                      ios:
                        expandedFilter === "category"
                          ? "chevron.up"
                          : "chevron.down",
                      android:
                        expandedFilter === "category"
                          ? "expand_less"
                          : "expand_more",
                      web:
                        expandedFilter === "category"
                          ? "expand_less"
                          : "expand_more",
                    }}
                    size={18}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                {expandedFilter === "category" ? (
                  <FilterOption
                    count={destinations.length}
                    label="All categories"
                    selected={activeCategory === "All"}
                    styles={styles}
                    onPress={() => setActiveCategory("All")}
                    theme={theme}
                  />
                ) : null}
                {expandedFilter === "category"
                  ? popularCategories.map((category) => {
                      const count = destinations.filter(
                        (destination) =>
                          matchesPopularCategory(destination, category) &&
                          (!activeRegion ||
                            destination.category === activeRegion) &&
                          (!activeState ||
                            destination.stateOrUt === activeState),
                      ).length;
                      return (
                        <FilterOption
                          key={category.label}
                          count={count}
                          label={category.label}
                          selected={activeCategory === category.label}
                          styles={styles}
                          onPress={() => setActiveCategory(category.label)}
                          theme={theme}
                        />
                      );
                    })
                  : null}
              </View>
              <View style={styles.filterGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    expanded: expandedFilter === "region",
                  }}
                  onPress={() =>
                    setExpandedFilter((current) =>
                      current === "region" ? null : "region",
                    )
                  }
                  style={styles.filterDropdown}
                >
                  <View style={styles.filterDropdownCopy}>
                    <Text style={styles.filterDropdownLabel}>Region</Text>
                    <Text style={styles.filterDropdownValue}>
                      {activeRegion ?? "All regions"}
                    </Text>
                  </View>
                  <SymbolView
                    name={{
                      ios:
                        expandedFilter === "region"
                          ? "chevron.up"
                          : "chevron.down",
                      android:
                        expandedFilter === "region"
                          ? "expand_less"
                          : "expand_more",
                      web:
                        expandedFilter === "region"
                          ? "expand_less"
                          : "expand_more",
                    }}
                    size={18}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                {expandedFilter === "region" ? (
                  <FilterOption
                    count={destinations.length}
                    label="All regions"
                    selected={!activeRegion}
                    styles={styles}
                    onPress={() => setActiveRegion(undefined)}
                    theme={theme}
                  />
                ) : null}
                {expandedFilter === "region"
                  ? regions.map((region) => (
                      <FilterOption
                        key={region}
                        count={
                          destinations.filter(
                            (destination) =>
                              destination.category === region &&
                              (!activeState ||
                                destination.stateOrUt === activeState),
                          ).length
                        }
                        label={region}
                        selected={activeRegion === region}
                        styles={styles}
                        onPress={() => setActiveRegion(region)}
                        theme={theme}
                      />
                    ))
                  : null}
              </View>
              <View style={styles.filterGroup}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{
                    expanded: expandedFilter === "state",
                  }}
                  onPress={() =>
                    setExpandedFilter((current) =>
                      current === "state" ? null : "state",
                    )
                  }
                  style={styles.filterDropdown}
                >
                  <View style={styles.filterDropdownCopy}>
                    <Text style={styles.filterDropdownLabel}>State / UT</Text>
                    <Text style={styles.filterDropdownValue}>
                      {activeState ?? "All states and UTs"}
                    </Text>
                  </View>
                  <SymbolView
                    name={{
                      ios:
                        expandedFilter === "state"
                          ? "chevron.up"
                          : "chevron.down",
                      android:
                        expandedFilter === "state"
                          ? "expand_less"
                          : "expand_more",
                      web:
                        expandedFilter === "state"
                          ? "expand_less"
                          : "expand_more",
                    }}
                    size={18}
                    tintColor={theme.textSecondary}
                  />
                </Pressable>
                {expandedFilter === "state" ? (
                  <FilterOption
                    count={destinations.length}
                    label="All states and UTs"
                    selected={!activeState}
                    styles={styles}
                    onPress={() => setActiveState(undefined)}
                    theme={theme}
                  />
                ) : null}
                {expandedFilter === "state"
                  ? states.map((state) => (
                      <FilterOption
                        key={state}
                        count={
                          destinations.filter(
                            (destination) =>
                              destination.stateOrUt === state &&
                              (!activeRegion ||
                                destination.category === activeRegion),
                          ).length
                        }
                        label={state}
                        selected={activeState === state}
                        styles={styles}
                        onPress={() => setActiveState(state)}
                        theme={theme}
                      />
                    ))
                  : null}
              </View>
            </ScrollView>
            <View style={styles.filterActions}>
              <Pressable
                accessibilityRole="button"
                onPress={clearLocationFilters}
                style={[
                  styles.filterActionButton,
                  styles.clearFilterAction,
                ]}
              >
                <Text style={styles.clearFilterActionText}>Clear</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={applyLocationFilters}
                style={[
                  styles.filterActionButton,
                  styles.applyFilterAction,
                ]}
              >
                <Text style={styles.applyFilterActionText}>
                  Show {filteredDestinations.length}{" "}
                  {filteredDestinations.length === 1
                    ? "destination"
                    : "destinations"}
                </Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

function FilterOption({
  count,
  label,
  selected,
  styles,
  onPress,
  theme,
}: {
  count: number;
  label: string;
  selected: boolean;
  styles: ReturnType<typeof createStyles>;
  onPress: () => void;
  theme: Theme;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.regionOption, selected && styles.regionOptionSelected]}
    >
      <Text style={styles.regionOptionText}>{label}</Text>
      <View
        style={{ alignItems: "center", flexDirection: "row", gap: Spacing.two }}
      >
        <Text style={styles.regionCount}>
          {count} {count === 1 ? "place" : "places"}
        </Text>
        {selected ? (
          <SymbolView
            name={{ ios: "checkmark", android: "check", web: "check" }}
            size={17}
            tintColor={theme.primary}
          />
        ) : null}
      </View>
    </Pressable>
  );
}
