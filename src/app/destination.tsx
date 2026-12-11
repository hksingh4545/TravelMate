import { router, useLocalSearchParams } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  CollapsibleHeaderBar,
  ParallaxImage,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatCurrency } from "@/data/travelData";
import { useDestinationDetails } from "@/hooks/use-destination-catalog";
import type {
  DestinationCatalogEntry,
  DestinationImageRecord,
} from "@/services/destinationCatalogService";
import { toDestinationSummary } from "@/services/destinationCatalogService";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;
type DestinationSection = "overview" | "best-time" | "places";

const monthNames = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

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
    gallery: {
      height: 254,
      overflow: "hidden",
      position: "relative",
      width: "100%",
    },
    galleryImage: {
      height: "100%",
    },
    galleryControls: {
      flexDirection: "row",
      justifyContent: "space-between",
      left: Spacing.medium,
      position: "absolute",
      right: Spacing.medium,
    },
    galleryButton: {
      alignItems: "center",
      backgroundColor: "rgba(16, 28, 39, 0.38)",
      borderColor: "rgba(255,255,255,0.28)",
      borderRadius: Radii.pill,
      borderWidth: 1,
      height: 42,
      justifyContent: "center",
      width: 42,
    },
    imageCount: {
      ...Typography.caption,
      backgroundColor: "rgba(16, 28, 39, 0.62)",
      borderRadius: Radii.pill,
      bottom: Spacing.three,
      color: theme.onImage,
      overflow: "hidden",
      paddingHorizontal: Spacing.two,
      paddingVertical: Spacing.one,
      position: "absolute",
      right: Spacing.three,
    },
    pageDots: {
      alignItems: "center",
      bottom: Spacing.three,
      flexDirection: "row",
      gap: Spacing.one,
      left: Spacing.three,
      position: "absolute",
    },
    pageDot: {
      backgroundColor: "rgba(255,255,255,0.52)",
      borderRadius: Radii.pill,
      height: 5,
      width: 5,
    },
    pageDotActive: {
      backgroundColor: theme.onImage,
      width: 16,
    },
    detailPanel: {
      alignSelf: "center",
      backgroundColor: theme.background,
      borderTopLeftRadius: Radii.card,
      borderTopRightRadius: Radii.card,
      marginTop: -Spacing.two,
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.three,
      width: "100%",
    },
    heading: {
      gap: Spacing.one,
    },
    destinationName: {
      ...Typography.headline,
      color: theme.text,
      fontSize: 24,
      lineHeight: 30,
    },
    locationRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
    },
    location: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      flex: 1,
    },
    sectionTabs: {
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      marginTop: Spacing.three,
    },
    tab: {
      alignItems: "center",
      borderBottomColor: "transparent",
      borderBottomWidth: 2,
      flex: 1,
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: Spacing.one,
    },
    tabActive: {
      borderBottomColor: theme.primary,
    },
    tabLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
      fontWeight: "600",
    },
    tabLabelActive: {
      color: theme.primary,
    },
    sectionContent: {
      gap: Spacing.three,
      paddingTop: Spacing.three,
    },
    description: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      lineHeight: 22,
    },
    stats: {
      gap: Spacing.one,
    },
    statCard: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.three,
      minHeight: 56,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    statIcon: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.control,
      height: 38,
      justifyContent: "center",
      width: 38,
    },
    statCopy: {
      flex: 1,
      gap: Spacing.half,
    },
    statLabel: {
      ...Typography.caption,
      color: theme.primary,
    },
    statValue: {
      ...Typography.bodySmall,
      color: theme.text,
      fontWeight: "600",
    },
    sectionHeading: {
      ...Typography.title,
      color: theme.text,
    },
    monthChips: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
    },
    monthChip: {
      backgroundColor: theme.backgroundSelected,
      borderRadius: Radii.pill,
      paddingHorizontal: Spacing.three,
      paddingVertical: Spacing.two,
    },
    monthChipText: {
      ...Typography.caption,
      color: theme.text,
      fontWeight: "600",
    },
    tipCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.one,
      padding: Spacing.three,
    },
    dayCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.control,
      borderWidth: 1,
      gap: Spacing.two,
      padding: Spacing.three,
    },
    dayTitle: {
      ...Typography.label,
      color: theme.text,
    },
    stopRow: {
      borderTopColor: theme.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      gap: Spacing.half,
      paddingTop: Spacing.two,
    },
    stopName: {
      ...Typography.bodySmall,
      color: theme.text,
      fontWeight: "600",
    },
    stopMeta: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    tipsTitle: {
      ...Typography.label,
      color: theme.text,
    },
    footer: {
      alignSelf: "center",
      backgroundColor: theme.background,
      borderTopColor: theme.border,
      borderTopWidth: StyleSheet.hairlineWidth,
      gap: Spacing.two,
      maxWidth: MaxContentWidth,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.two,
      width: "100%",
    },
    planButton: {
      alignItems: "center",
      backgroundColor: theme.header,
      borderRadius: Radii.pill,
      justifyContent: "center",
      minHeight: 46,
      paddingHorizontal: Spacing.four,
    },
    planButtonPressed: {
      opacity: 0.82,
    },
    planButtonDisabled: {
      opacity: 0.58,
    },
    planButtonText: {
      ...Typography.label,
      color: theme.onImage,
    },
    saveButton: {
      alignItems: "center",
      borderColor: theme.borderStrong,
      borderRadius: Radii.pill,
      borderWidth: 1,
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "center",
      minHeight: 42,
      paddingHorizontal: Spacing.four,
    },
    saveButtonText: {
      ...Typography.label,
      color: theme.text,
    },
    linkButton: {
      alignSelf: "center",
      minHeight: 32,
      justifyContent: "center",
      paddingHorizontal: Spacing.two,
    },
    linkText: {
      ...Typography.caption,
      color: theme.primary,
      fontWeight: "600",
    },
    feedback: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    errorPanel: {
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
    errorTitle: {
      ...Typography.title,
      color: theme.text,
    },
    errorMessage: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    retryButton: {
      alignItems: "center",
      backgroundColor: theme.primary,
      borderRadius: Radii.pill,
      justifyContent: "center",
      minHeight: 44,
      paddingHorizontal: Spacing.four,
    },
    retryText: {
      ...Typography.label,
      color: theme.onPrimary,
    },
  });
}

function getImageUrl(image: DestinationImageRecord): string | null {
  const candidates =
    typeof image === "string"
      ? [image]
      : ["local_image_path", "image_url", "url", "src", "uri"].map(
          (key) => image[key],
        );
  return (
    candidates
      .find(
        (candidate): candidate is string =>
          typeof candidate === "string" &&
          (/^https?:\/\//i.test(candidate.trim()) ||
            /^assets\/images\/places\//i.test(candidate.trim())),
      )
      ?.trim() ?? null
  );
}

function getGalleryImages(
  entry: DestinationCatalogEntry,
  fallbackImage?: string,
): string[] {
  const images = entry.images
    .map(getImageUrl)
    .filter((image): image is string => Boolean(image));
  if (
    fallbackImage &&
    (/^https?:\/\//i.test(fallbackImage.trim()) ||
      /^assets\/images\/places\//i.test(fallbackImage.trim()))
  ) {
    images.push(fallbackImage.trim());
  }
  return [...new Set(images)];
}

function formatMonthRanges(months: number[]): string {
  const sortedMonths = [...new Set(months)].sort((a, b) => a - b);
  const ranges: string[] = [];
  let start = sortedMonths[0];
  let previous = start;

  for (const month of sortedMonths.slice(1)) {
    if (month === previous + 1) {
      previous = month;
      continue;
    }
    ranges.push(
      start === previous
        ? monthNames[start - 1]
        : `${monthNames[start - 1]}–${monthNames[previous - 1]}`,
    );
    start = month;
    previous = month;
  }
  if (start !== undefined) {
    ranges.push(
      start === previous
        ? monthNames[start - 1]
        : `${monthNames[start - 1]}–${monthNames[previous - 1]}`,
    );
  }
  return ranges.join(", ");
}

function openCreateTrip(destinationId: string, templateId?: string) {
  router.push({
    pathname: "/create-trip" as any,
    params: {
      destinationId,
      ...(templateId ? { templateId } : {}),
    },
  });
}

export default function DestinationScreen() {
  const params = useLocalSearchParams<{ id?: string }>();
  const destinationState = useDestinationDetails(params.id);
  const catalogueEntry = destinationState.data;
  const destination = catalogueEntry
    ? toDestinationSummary(catalogueEntry)
    : null;
  const { isDestinationSaved, toggleSavedDestination } = useTravel();
  const { width: windowWidth } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const [activeSection, setActiveSection] =
    useState<DestinationSection>("overview");
  const [activeImage, setActiveImage] = useState(0);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const pageWidth = Math.min(windowWidth, MaxContentWidth);
  const galleryImages = useMemo(
    () =>
      catalogueEntry
        ? getGalleryImages(catalogueEntry, destination?.image)
        : [],
    [catalogueEntry, destination?.image],
  );
  const saved = destination
    ? isDestinationSaved(destination.name, destination.location)
    : false;
  const sections: { key: DestinationSection; label: string }[] = [
    { key: "overview", label: "Overview" },
    ...(catalogueEntry?.destination.best_time_to_visit ||
    catalogueEntry?.destination.best_months.length
      ? [{ key: "best-time" as const, label: "Best Time" }]
      : []),
    ...(catalogueEntry?.itinerary_days.length
      ? [{ key: "places" as const, label: "Places" }]
      : []),
  ];

  const handleBack = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/explore" as any);
    }
  };

  const handleGalleryScroll = (
    event: NativeSyntheticEvent<NativeScrollEvent>,
  ) => {
    if (pageWidth > 0) {
      setActiveImage(Math.round(event.nativeEvent.contentOffset.x / pageWidth));
    }
  };

  const handleSave = async () => {
    if (!destination || isSaving) return;
    setSaveError(null);
    setIsSaving(true);
    try {
      await toggleSavedDestination(destination.id);
    } catch (error) {
      setSaveError(
        error instanceof Error ? error.message : "Place could not be saved.",
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (!destination || !catalogueEntry) {
    return (
      <View style={styles.screen}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingTop: insets.top },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <View style={[styles.errorPanel, { marginTop: Spacing.five }]}>
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={handleBack}
              style={styles.galleryButton}
            >
              <SymbolView
                name={{
                  ios: "arrow.left",
                  android: "arrow_back",
                  web: "arrow_back",
                }}
                size={20}
                tintColor={theme.text}
              />
            </Pressable>
            <Text accessibilityRole="header" style={styles.errorTitle}>
              {destinationState.loading
                ? "Loading destination…"
                : destinationState.error
                  ? "Destination details unavailable"
                  : "Destination not found"}
            </Text>
            <Text style={styles.errorMessage}>
              {destinationState.error ??
                (destinationState.loading
                  ? "Please wait while destination information loads."
                  : "This destination link may be invalid or the destination may no longer be available.")}
            </Text>
            {destinationState.error ? (
              <Pressable
                accessibilityRole="button"
                onPress={destinationState.retry}
                style={styles.retryButton}
              >
                <Text style={styles.retryText}>Try again</Text>
              </Pressable>
            ) : null}
          </View>
        </ScrollView>
      </View>
    );
  }

  const startBudget = catalogueEntry.cost_estimate.budget.total_per_person;
  const premiumBudget = catalogueEntry.cost_estimate.premium.total_per_person;
  const recommendedMonths = formatMonthRanges(
    catalogueEntry.destination.best_months,
  );
  const location =
    catalogueEntry.destination.state_or_ut ?? destination.location;

  return (
    <View style={styles.screen}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.gallery,
            { width: pageWidth, height: 254 + insets.top },
          ]}
        >
          <ParallaxImage
            height={254 + insets.top}
            scrollOffset={scrollOffset}
            style={StyleSheet.absoluteFill}
          >
            <ScrollView
              horizontal
              pagingEnabled
              scrollEnabled={galleryImages.length > 1}
              showsHorizontalScrollIndicator={false}
              onMomentumScrollEnd={handleGalleryScroll}
              style={StyleSheet.absoluteFill}
            >
              {galleryImages.length > 0 ? (
                galleryImages.map((image, index) => (
                <DestinationImage
                  key={`${image}-${index}`}
                  accessibilityLabel={`${destination.name} photo ${index + 1}`}
                  source={image}
                  style={[styles.galleryImage, { width: pageWidth }]}
                  variant="destination"
                />
                ))
              ) : (
                <DestinationImage
                  accessibilityLabel={`${destination.name}, ${location}`}
                  style={[styles.galleryImage, { width: pageWidth }]}
                  variant="destination"
                />
              )}
            </ScrollView>
          </ParallaxImage>
          <View
            style={[styles.galleryControls, { top: insets.top + Spacing.two }]}
          >
            <Pressable
              accessibilityLabel="Go back"
              accessibilityRole="button"
              onPress={handleBack}
              style={styles.galleryButton}
            >
              <SymbolView
                name={{
                  ios: "arrow.left",
                  android: "arrow_back",
                  web: "arrow_back",
                }}
                size={20}
                tintColor={theme.onImage}
              />
            </Pressable>
            <Pressable
              accessibilityLabel={
                saved
                  ? `Remove ${destination.name} from saved places`
                  : `Save ${destination.name}`
              }
              accessibilityRole="button"
              accessibilityState={{
                selected: saved,
                busy: isSaving,
                disabled: isSaving,
              }}
              disabled={isSaving}
              onPress={() => void handleSave()}
              style={styles.galleryButton}
            >
              {isSaving ? (
                <ActivityIndicator
                  accessibilityLabel={`Saving ${destination.name}`}
                  color={theme.onImage}
                  size="small"
                />
              ) : (
                <SymbolView
                  name={{
                    ios: saved ? "heart.fill" : "heart",
                    android: saved ? "favorite" : "favorite_border",
                    web: saved ? "favorite" : "favorite_border",
                  }}
                  size={20}
                  tintColor={theme.onImage}
                />
              )}
            </Pressable>
          </View>
          {galleryImages.length > 1 ? (
            <View style={styles.pageDots}>
              {galleryImages.map((image, index) => (
                <View
                  key={`${image}-dot`}
                  style={[
                    styles.pageDot,
                    activeImage === index && styles.pageDotActive,
                  ]}
                />
              ))}
            </View>
          ) : null}
          <Text style={styles.imageCount}>
            {galleryImages.length > 0 ? activeImage + 1 : 1}/
            {Math.max(galleryImages.length, 1)}
          </Text>
        </View>

        <View style={[styles.detailPanel, { width: pageWidth }]}>
          <View style={styles.heading}>
            <Text accessibilityRole="header" style={styles.destinationName}>
              {destination.name}
            </Text>
            <View style={styles.locationRow}>
              <SymbolView
                name={{
                  ios: "mappin.and.ellipse",
                  android: "location_on",
                  web: "location_on",
                }}
                size={16}
                tintColor={theme.primary}
              />
              <Text style={styles.location}>{location}</Text>
            </View>
          </View>

          <View style={styles.sectionTabs}>
            {sections.map((section) => (
              <Pressable
                key={section.key}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeSection === section.key }}
                onPress={() => setActiveSection(section.key)}
                style={[
                  styles.tab,
                  activeSection === section.key && styles.tabActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabLabel,
                    activeSection === section.key && styles.tabLabelActive,
                  ]}
                >
                  {section.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <View style={styles.sectionContent}>
            {activeSection === "overview" ? (
              <>
                <Text style={styles.description}>
                  {catalogueEntry.destination.description ||
                    destination.description}
                </Text>
                <View style={styles.stats}>
                  <InfoRow
                    icon={{
                      ios: "calendar",
                      android: "calendar_month",
                      web: "calendar_month",
                    }}
                    label="Best time"
                    value={
                      recommendedMonths ||
                      catalogueEntry.destination.best_time_to_visit ||
                      "Not specified"
                    }
                    styles={styles}
                    theme={theme}
                  />
                  <InfoRow
                    icon={{
                      ios: "calendar.badge.clock",
                      android: "event_available",
                      web: "event_available",
                    }}
                    label="Recommended days"
                    value={`${catalogueEntry.destination.recommended_days ?? catalogueEntry.cost_estimate.recommended_days} days`}
                    styles={styles}
                    theme={theme}
                  />
                  <InfoRow
                    icon={{
                      ios: "wallet.bifold",
                      android: "account_balance_wallet",
                      web: "account_balance_wallet",
                    }}
                    label={`Estimated cost · per person · ${catalogueEntry.cost_estimate.currency}`}
                    value={`${formatCurrency(startBudget, catalogueEntry.cost_estimate.currency)} – ${formatCurrency(premiumBudget, catalogueEntry.cost_estimate.currency)}`}
                    styles={styles}
                    theme={theme}
                  />
                </View>
                {catalogueEntry.destination.known_for.length > 0 ? (
                  <View style={styles.tipCard}>
                    <Text style={styles.tipsTitle}>Known for</Text>
                    <Text style={styles.description}>
                      {catalogueEntry.destination.known_for.join(" · ")}
                    </Text>
                  </View>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  onPress={() => openCreateTrip(destination.id)}
                  style={styles.linkButton}
                >
                  <Text style={styles.linkText}>Plan without an itinerary</Text>
                </Pressable>
              </>
            ) : null}

            {activeSection === "best-time" ? (
              <>
                <Text style={styles.sectionHeading}>Best time to visit</Text>
                {recommendedMonths ? (
                  <View style={styles.monthChips}>
                    {recommendedMonths.split(", ").map((monthRange) => (
                      <View key={monthRange} style={styles.monthChip}>
                        <Text style={styles.monthChipText}>{monthRange}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {catalogueEntry.destination.best_time_to_visit ? (
                  <Text style={styles.description}>
                    {catalogueEntry.destination.best_time_to_visit}
                  </Text>
                ) : null}
                {catalogueEntry.destination.travel_tips.length > 0 ? (
                  <>
                    <Text style={styles.sectionHeading}>Travel tips</Text>
                    {catalogueEntry.destination.travel_tips.map(
                      (tip, index) => (
                        <View key={`${index}-${tip}`} style={styles.tipCard}>
                          <Text style={styles.description}>{tip}</Text>
                        </View>
                      ),
                    )}
                  </>
                ) : null}
              </>
            ) : null}

            {activeSection === "places" ? (
              <>
                <Text style={styles.sectionHeading}>
                  {catalogueEntry.itinerary_template.template_name}
                </Text>
                <Text style={styles.description}>
                  {catalogueEntry.itinerary_template.overview}
                </Text>
                {catalogueEntry.itinerary_days.map((day) => (
                  <View key={day.itinerary_day_id} style={styles.dayCard}>
                    <Text style={styles.dayTitle}>
                      Day {day.day_number}: {day.day_title}
                    </Text>
                    {day.day_description ? (
                      <Text style={styles.description}>
                        {day.day_description}
                      </Text>
                    ) : null}
                    {day.stops.map((stop) => (
                      <View key={stop.stop_id} style={styles.stopRow}>
                        <Text style={styles.stopName}>{stop.place_name}</Text>
                        {stop.estimated_visit_duration ? (
                          <Text style={styles.stopMeta}>
                            {stop.estimated_visit_duration}
                          </Text>
                        ) : null}
                        {stop.description ? (
                          <Text style={styles.description}>
                            {stop.description}
                          </Text>
                        ) : null}
                      </View>
                    ))}
                  </View>
                ))}
              </>
            ) : null}
          </View>
        </View>
      </Animated.ScrollView>

      <CollapsibleHeaderBar
        title={destination.name}
        subtitle={location}
        onBack={handleBack}
        scrollOffset={scrollOffset}
        safeAreaTop={false}
      />

      <View style={styles.footer}>
        {saveError ? (
          <Text accessibilityRole="alert" style={styles.feedback}>
            {saveError}
          </Text>
        ) : null}
        <Pressable
          accessibilityRole="button"
          onPress={() =>
            openCreateTrip(
              destination.id,
              catalogueEntry.itinerary_template.itinerary_id,
            )
          }
          style={({ pressed }) => [
            styles.planButton,
            pressed && styles.planButtonPressed,
          ]}
        >
          <Text style={styles.planButtonText}>Plan This Trip</Text>
        </Pressable>
        <Pressable
          accessibilityLabel={
            saved
              ? `Remove ${destination.name} from saved places`
              : `Save ${destination.name}`
          }
          accessibilityRole="button"
          accessibilityState={{
            selected: saved,
            busy: isSaving,
            disabled: isSaving,
          }}
          disabled={isSaving}
          onPress={() => void handleSave()}
          style={styles.saveButton}
        >
          {isSaving ? (
            <ActivityIndicator
              accessibilityLabel={`Saving ${destination.name}`}
              color={theme.primary}
              size="small"
            />
          ) : (
            <SymbolView
              name={{
                ios: saved ? "bookmark.fill" : "bookmark",
                android: saved ? "bookmark" : "bookmark_border",
                web: saved ? "bookmark" : "bookmark_border",
              }}
              size={18}
              tintColor={theme.primary}
            />
          )}
          <Text style={styles.saveButtonText}>
            {isSaving ? "Saving..." : saved ? "Saved Place" : "Save Place"}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

function InfoRow({
  icon,
  label,
  value,
  styles,
  theme,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  value: string;
  styles: ReturnType<typeof createStyles>;
  theme: Theme;
}) {
  return (
    <View style={styles.statCard}>
      <View style={styles.statIcon}>
        <SymbolView name={icon} size={20} tintColor={theme.primary} />
      </View>
      <View style={styles.statCopy}>
        <Text style={styles.statLabel}>{label}</Text>
        <Text style={styles.statValue}>{value}</Text>
      </View>
    </View>
  );
}
