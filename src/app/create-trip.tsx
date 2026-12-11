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

import { DestinationImage } from "@/components/destination-image";
import DatePickerField from "@/components/date-picker-field";
import {
  Card,
  IconButton,
  PrimaryButton,
  Screen,
  ScreenHeader,
  SectionHeading,
  SecondaryButton,
  TextInput,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import {
  useDestinationDetails,
  useDestinationList,
} from "@/hooks/use-destination-catalog";
import type { DestinationCatalogEntry } from "@/services/destinationCatalogService";
import {
  copyTemplateItineraryToTrip,
  getInclusiveDayCount,
} from "@/services/itineraryTemplateService";
import { useTheme } from "@/hooks/use-theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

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
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    scrollContent: {
      alignItems: "center",
      gap: Spacing.three,
      paddingBottom: Spacing.five,
    },
    hero: {
      backgroundColor: theme.header,
      borderBottomLeftRadius: Radii.hero,
      borderBottomRightRadius: Radii.hero,
      width: "100%",
    },
    heroContent: {
      alignSelf: "center",
      maxWidth: 680,
      paddingBottom: Spacing.three,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    heroHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 44,
    },
    heroHeaderButton: {
      backgroundColor: "rgba(255, 255, 255, 0.12)",
      borderColor: "rgba(255, 255, 255, 0.24)",
      borderWidth: 1,
      height: 44,
      width: 44,
    },
    heroTitle: {
      ...Typography.title,
      color: theme.onImage,
      flex: 1,
      textAlign: "center",
    },
    heroSpacer: {
      width: 44,
    },
    formCard: {
      gap: Spacing.three,
      padding: Spacing.medium,
    },
    templateCard: {
      gap: Spacing.two,
      padding: Spacing.medium,
    },
    templateDescription: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    textArea: {
      minHeight: 100,
      textAlignVertical: "top",
    },
    error: {
      ...Typography.bodySmall,
      color: theme.danger,
    },
    currencyRow: {
      alignItems: "center",
      backgroundColor: theme.backgroundSelected,
      borderRadius: 12,
      flexDirection: "row",
      justifyContent: "space-between",
      minHeight: 48,
      paddingHorizontal: Spacing.three,
    },
    currencyLabel: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
    currencyValue: {
      ...Typography.label,
      color: theme.text,
    },
    stepper: {
      position: "relative",
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: Spacing.one,
      paddingTop: Spacing.one,
    },
    stepperTrack: {
      backgroundColor: theme.borderStrong,
      height: 2,
      left: Spacing.medium,
      position: "absolute",
      right: Spacing.medium,
      top: Spacing.small,
    },
    step: {
      alignItems: "center",
      flex: 1,
      gap: Spacing.one,
      zIndex: 1,
    },
    stepMark: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.borderStrong,
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 16,
      justifyContent: "center",
      width: 16,
    },
    stepMarkActive: {
      backgroundColor: theme.primary,
      borderColor: theme.primary,
    },
    stepLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
      textAlign: "center",
    },
    stepLabelActive: {
      color: theme.primary,
      fontWeight: "700",
    },
    destinationSearchResults: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: Spacing.two,
    },
    destinationOption: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.large,
      borderWidth: 1,
      flexBasis: "48%",
      flexGrow: 1,
      height: 112,
      overflow: "hidden",
      position: "relative",
    },
    destinationOptionSelected: {
      borderColor: theme.primary,
      borderWidth: 2,
    },
    destinationOptionImage: {
      ...StyleSheet.absoluteFill,
    },
    destinationOptionScrim: {
      backgroundColor: "rgba(10, 25, 38, 0.62)",
      bottom: 0,
      height: 46,
      left: 0,
      position: "absolute",
      right: 0,
    },
    destinationOptionCopy: {
      bottom: Spacing.two,
      left: Spacing.two,
      position: "absolute",
      right: Spacing.two,
    },
    destinationOptionName: {
      ...Typography.label,
      color: theme.onImage,
    },
    destinationOptionLocation: {
      ...Typography.caption,
      color: "rgba(255, 255, 255, 0.84)",
    },
    destinationSelectionMark: {
      alignItems: "center",
      backgroundColor: theme.primary,
      borderColor: theme.surface,
      borderRadius: Radii.pill,
      borderWidth: 2,
      height: 28,
      justifyContent: "center",
      position: "absolute",
      right: Spacing.two,
      top: Spacing.two,
      width: 28,
    },
    manualEntryToggle: {
      alignItems: "center",
      alignSelf: "flex-start",
      flexDirection: "row",
      gap: Spacing.one,
      minHeight: 40,
      paddingHorizontal: Spacing.one,
    },
    manualEntryText: {
      ...Typography.bodySmall,
      color: theme.primary,
      fontWeight: "600",
    },
    stepActions: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    stepAction: {
      flex: 1,
    },
    reviewLine: {
      alignItems: "center",
      borderBottomColor: theme.border,
      borderBottomWidth: StyleSheet.hairlineWidth,
      flexDirection: "row",
      justifyContent: "space-between",
      gap: Spacing.two,
      paddingVertical: Spacing.two,
    },
    reviewLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    reviewValue: {
      ...Typography.label,
      color: theme.text,
      flexShrink: 1,
      textAlign: "right",
    },
  });
}

export default function CreateTripScreen() {
  const theme = useTheme();
  const params = useLocalSearchParams<{
    destinationId?: string;
    templateId?: string;
  }>();
  const destinationId =
    typeof params.destinationId === "string" ? params.destinationId : undefined;
  const requestedTemplateId =
    typeof params.templateId === "string" ? params.templateId : undefined;
  const [selectedDestinationId, setSelectedDestinationId] =
    useState(destinationId);
  const destinationState = useDestinationDetails(selectedDestinationId);
  if (
    destinationId &&
    selectedDestinationId === destinationId &&
    destinationState.loading
  ) {
    return (
      <Screen edges={["top", "left", "right"]} style={{ flex: 1 }}>
        <View style={{ padding: Spacing.medium }}>
          <ScreenHeader onBack={() => router.back()} title="Create Trip" />
          <Text style={{ ...Typography.bodySmall, color: theme.textSecondary }}>
            Loading destination catalogue…
          </Text>
        </View>
      </Screen>
    );
  }
  return (
    <CreateTripForm
      catalogueEntry={destinationState.data}
      destinationError={destinationState.error}
      destinationId={selectedDestinationId}
      onDestinationSelected={setSelectedDestinationId}
      onRetryDestination={destinationState.retry}
      requestedTemplateId={requestedTemplateId}
    />
  );
}

function CreateTripForm({
  catalogueEntry,
  destinationError,
  destinationId,
  onDestinationSelected,
  onRetryDestination,
  requestedTemplateId,
}: {
  catalogueEntry: DestinationCatalogEntry | null;
  destinationError: string | null;
  destinationId?: string;
  onDestinationSelected: (destinationId: string) => void;
  onRetryDestination: () => void;
  requestedTemplateId?: string;
}) {
  const availableTemplate = catalogueEntry?.itinerary_template;
  const destinationList = useDestinationList();
  const {
    addTrip,
    addItineraryDay,
    addActivity,
    userPreferences,
    userPreferencesReady,
    userPreferencesError,
  } = useTravel();
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [createdTripId, setCreatedTripId] = useState<string | null>(null);
  const [selectedTemplateId, setSelectedTemplateId] =
    useState(requestedTemplateId);
  const [useTemplate, setUseTemplate] = useState(
    Boolean(
      availableTemplate &&
      requestedTemplateId === availableTemplate.itinerary_id,
    ),
  );
  const [form, setForm] = useState(() => ({
    title: "",
    destination: catalogueEntry?.destination.destination_name ?? "",
    country: catalogueEntry?.destination.country ?? "",
    startDate: "",
    endDate: "",
    travelers: "",
    estimatedBudget: "25000",
    description: "",
  }));
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const insets = useSafeAreaInsets();
  const [activeStep, setActiveStep] = useState(0);
  const [destinationQuery, setDestinationQuery] = useState("");
  const [manualEntryVisible, setManualEntryVisible] = useState(false);

  const setField = (key: string, value: string) =>
    setForm((current) => ({ ...current, [key]: value }));
  const filteredDestinations = (destinationList.data ?? []).filter(
    (destination) =>
      `${destination.name} ${destination.location}`
        .toLowerCase()
        .includes(destinationQuery.trim().toLowerCase()),
  );
  const steps = ["Destination", "Details", "Itinerary", "Review"];

  const handleNext = () => {
    setError(null);
    if (
      activeStep === 0 &&
      (!form.destination.trim() || !form.country.trim())
    ) {
      setError("Choose a destination or enter its destination and country.");
      return;
    }
    if (activeStep === 1) {
      const travelers = Number(form.travelers);
      const estimatedBudget = form.estimatedBudget.trim()
        ? Number(form.estimatedBudget)
        : 0;
      if (!form.title.trim()) {
        setError("A trip name is required.");
        return;
      }
      if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
        setError(
          "Enter valid trip dates. The end date must be on or after the start date.",
        );
        return;
      }
      if (
        !Number.isInteger(travelers) ||
        travelers < 1 ||
        !Number.isFinite(estimatedBudget) ||
        estimatedBudget < 0
      ) {
        setError(
          "Travelers must be a positive whole number and budget cannot be negative.",
        );
        return;
      }
    }
    setActiveStep((current) => Math.min(current + 1, steps.length - 1));
  };

  const handleSave = async () => {
    setError(null);
    const travelers = Number(form.travelers);
    const estimatedBudget = form.estimatedBudget.trim()
      ? Number(form.estimatedBudget)
      : 0;
    if (
      !form.title.trim() ||
      !form.destination.trim() ||
      !form.country.trim()
    ) {
      setError("Trip name, destination, and country are required.");
      return;
    }
    if (!form.startDate || !form.endDate || form.endDate < form.startDate) {
      setError(
        "Enter valid trip dates. The end date must be on or after the start date.",
      );
      return;
    }
    if (
      !Number.isInteger(travelers) ||
      travelers < 1 ||
      !Number.isFinite(estimatedBudget) ||
      estimatedBudget < 0
    ) {
      setError(
        "Travelers must be a positive whole number and budget cannot be negative.",
      );
      return;
    }
    if (
      selectedTemplateId &&
      selectedTemplateId !== availableTemplate?.itinerary_id
    ) {
      setError("The selected itinerary template is no longer available.");
      return;
    }
    if (
      useTemplate &&
      catalogueEntry &&
      form.destination.trim().toLowerCase() !==
        catalogueEntry.destination.destination_name.toLowerCase()
    ) {
      setError(
        "The selected itinerary template must match the trip destination.",
      );
      return;
    }
    const selectedTemplate =
      useTemplate && catalogueEntry ? catalogueEntry : null;
    if (
      selectedTemplate &&
      getInclusiveDayCount(form.startDate, form.endDate) <
        selectedTemplate.itinerary_days.length
    ) {
      setError(
        `The selected itinerary needs at least ${selectedTemplate.itinerary_days.length} trip days.`,
      );
      return;
    }

    setSaving(true);
    try {
      const trip = await addTrip({
        title: form.title.trim(),
        destination: form.destination.trim(),
        country: form.country.trim(),
        startDate: form.startDate,
        endDate: form.endDate,
        travelers,
        estimatedBudget,
        currency: userPreferences.currency,
        description: form.description.trim(),
      });
      if (selectedTemplate) {
        try {
          await copyTemplateItineraryToTrip(
            selectedTemplate.itinerary_days,
            form.startDate,
            (input) => addItineraryDay(trip.id, input),
            addActivity,
          );
        } catch (copyError) {
          setCreatedTripId(trip.id);
          setError(
            `Trip was created, but the itinerary template could not be fully copied: ${
              copyError instanceof Error
                ? copyError.message
                : "Please review the trip itinerary."
            }`,
          );
          return;
        }
      }
      router.replace({
        pathname: "/trip-details" as any,
        params: { tripId: trip.id },
      });
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Trip could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.screen}
    >
      <Screen safeArea={false} style={styles.screen}>
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            {
              paddingBottom: Math.max(insets.bottom, Spacing.five),
              paddingLeft: insets.left,
              paddingRight: insets.right,
            },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.hero}>
            <View
              style={[
                styles.heroContent,
                { paddingTop: insets.top + Spacing.two },
              ]}
            >
              <View style={styles.heroHeader}>
                <IconButton
                  accessibilityLabel="Go back"
                  icon={
                    <SymbolView
                      name={{
                        ios: "arrow.left",
                        android: "arrow_back",
                        web: "arrow_back",
                      }}
                      size={20}
                      tintColor={theme.onImage}
                    />
                  }
                  onPress={() => router.back()}
                  style={styles.heroHeaderButton}
                  variant="ghost"
                />
                <Text accessibilityRole="header" style={styles.heroTitle}>
                  Create Trip
                </Text>
                <View style={styles.heroSpacer} />
              </View>
            </View>
          </View>

          <View style={styles.content}>
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{
                min: 1,
                max: steps.length,
                now: activeStep + 1,
              }}
              style={styles.stepper}
            >
              <View pointerEvents="none" style={styles.stepperTrack} />
              {steps.map((step, index) => {
                const completed = index <= activeStep;
                return (
                  <View key={step} style={styles.step}>
                    <View
                      style={[
                        styles.stepMark,
                        completed && styles.stepMarkActive,
                      ]}
                    />
                    <Text
                      style={[
                        styles.stepLabel,
                        index === activeStep && styles.stepLabelActive,
                      ]}
                    >
                      {step}
                    </Text>
                  </View>
                );
              })}
            </View>
            {destinationError ? (
              <>
                <Text accessibilityRole="alert" style={styles.error}>
                  {destinationError}
                </Text>
                <SecondaryButton
                  onPress={onRetryDestination}
                  title="Retry destination lookup"
                />
              </>
            ) : null}
            {userPreferencesError ? (
              <>
                <Text accessibilityRole="alert" style={styles.error}>
                  {userPreferencesError}
                </Text>
                <SecondaryButton
                  onPress={() => router.push("/settings" as any)}
                  title="Review currency in Settings"
                />
              </>
            ) : null}
            {activeStep === 0 ? (
              <Card style={styles.formCard}>
                <SectionHeading
                  title="Select Destination"
                  subtitle="Choose a place to start planning your trip."
                />
                <TextInput
                  label="Search destinations"
                  onChangeText={setDestinationQuery}
                  placeholder="Search by destination or region"
                  value={destinationQuery}
                />
                {destinationList.error ? (
                  <>
                    <Text accessibilityRole="alert" style={styles.error}>
                      {destinationList.error}
                    </Text>
                    <SecondaryButton
                      onPress={destinationList.retry}
                      title="Retry destination catalogue"
                    />
                  </>
                ) : null}
                {destinationList.loading ? (
                  <Text style={styles.templateDescription}>
                    Loading destinations…
                  </Text>
                ) : filteredDestinations.length > 0 ? (
                  <View style={styles.destinationSearchResults}>
                    {filteredDestinations.map((destination) => {
                      const selected = destination.id === destinationId;
                      return (
                        <Pressable
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          key={destination.id}
                          onPress={() => {
                            setError(null);
                            setSelectedTemplateId(undefined);
                            setUseTemplate(false);
                            setManualEntryVisible(false);
                            setField("destination", destination.name);
                            setField("country", destination.country);
                            onDestinationSelected(destination.id);
                          }}
                          style={[
                            styles.destinationOption,
                            selected && styles.destinationOptionSelected,
                          ]}
                        >
                          <DestinationImage
                            accessibilityLabel={destination.name}
                            source={destination.image}
                            style={styles.destinationOptionImage}
                          />
                          <View
                            pointerEvents="none"
                            style={styles.destinationOptionScrim}
                          />
                          <View style={styles.destinationOptionCopy}>
                            <Text
                              numberOfLines={1}
                              style={styles.destinationOptionName}
                            >
                              {destination.name}
                            </Text>
                            <Text
                              numberOfLines={1}
                              style={styles.destinationOptionLocation}
                            >
                              {destination.location}
                            </Text>
                          </View>
                          {selected ? (
                            <View style={styles.destinationSelectionMark}>
                              <SymbolView
                                name={{
                                  ios: "checkmark",
                                  android: "check",
                                  web: "check",
                                }}
                                size={15}
                                tintColor={theme.onPrimary}
                              />
                            </View>
                          ) : null}
                        </Pressable>
                      );
                    })}
                  </View>
                ) : (
                  <Text style={styles.templateDescription}>
                    {destinationQuery.trim()
                      ? "No matching destinations in the catalogue. Use the manual-entry option below."
                      : "No destinations are available in the catalogue. Use the manual-entry option below."}
                  </Text>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityState={{ expanded: manualEntryVisible }}
                  onPress={() => setManualEntryVisible((current) => !current)}
                  style={styles.manualEntryToggle}
                >
                  <SymbolView
                    name={{
                      ios: manualEntryVisible
                        ? "chevron.up"
                        : "square.and.pencil",
                      android: manualEntryVisible ? "expand_less" : "edit",
                      web: manualEntryVisible ? "expand_less" : "edit",
                    }}
                    size={17}
                    tintColor={theme.primary}
                  />
                  <Text style={styles.manualEntryText}>
                    {manualEntryVisible
                      ? "Hide manual entry"
                      : "Can't find it? Enter manually"}
                  </Text>
                </Pressable>
                {manualEntryVisible ? (
                  <>
                    <TextInput
                      label="Destination"
                      onChangeText={(value) => {
                        setField("destination", value);
                        if (
                          value.trim().toLowerCase() !==
                          catalogueEntry?.destination.destination_name.toLowerCase()
                        ) {
                          setSelectedTemplateId(undefined);
                          setUseTemplate(false);
                          onDestinationSelected("");
                        }
                      }}
                      value={form.destination}
                    />
                    <TextInput
                      label="Country"
                      onChangeText={(value) => setField("country", value)}
                      value={form.country}
                    />
                  </>
                ) : null}
              </Card>
            ) : null}
            {activeStep === 1 ? (
              <Card style={styles.formCard}>
                <SectionHeading
                  title="Trip details"
                  subtitle="Set your dates, group size, and budget."
                />
                <TextInput
                  label="Trip name"
                  onChangeText={(value) => setField("title", value)}
                  value={form.title}
                />
                <DatePickerField
                  label="Start date"
                  onChange={(value) => {
                    setField("startDate", value);
                    if (form.endDate && form.endDate < value) {
                      setField("endDate", value);
                    }
                  }}
                  value={form.startDate}
                />
                <DatePickerField
                  label="End date"
                  minimumDate={form.startDate}
                  onChange={(value) => setField("endDate", value)}
                  value={form.endDate}
                />
                <TextInput
                  keyboardType="numeric"
                  label="Planned travelers"
                  onChangeText={(value) => setField("travelers", value)}
                  placeholder="Number of travelers"
                  value={form.travelers}
                />
                <TextInput
                  keyboardType="numeric"
                  label="Estimated budget (optional)"
                  onChangeText={(value) => setField("estimatedBudget", value)}
                  placeholder="25000; leave blank to remove budget"
                  value={form.estimatedBudget}
                />
                <View style={styles.currencyRow}>
                  <Text style={styles.currencyLabel}>New trip currency</Text>
                  <Text style={styles.currencyValue}>
                    {userPreferencesReady
                      ? userPreferences.currency
                      : "Loading…"}
                  </Text>
                </View>
                <TextInput
                  label="Description (optional)"
                  multiline
                  onChangeText={(value) => setField("description", value)}
                  style={styles.textArea}
                  value={form.description}
                />
              </Card>
            ) : null}
            {activeStep === 2 ? (
              <Card style={styles.templateCard}>
                <SectionHeading
                  title={
                    availableTemplate?.template_name ?? "Build your itinerary"
                  }
                  subtitle={
                    availableTemplate?.overview ??
                    "No suggested itinerary is available for this destination."
                  }
                />
                {catalogueEntry && availableTemplate ? (
                  <>
                    <Text style={styles.templateDescription}>
                      This itinerary has {catalogueEntry.itinerary_days.length}{" "}
                      days and their suggested stops. You can edit them
                      independently after the trip is created.
                    </Text>
                    <SecondaryButton
                      disabled={
                        form.destination.trim().toLowerCase() !==
                        catalogueEntry.destination.destination_name.toLowerCase()
                      }
                      onPress={() => setUseTemplate((current) => !current)}
                      title={
                        useTemplate
                          ? "Template selected · tap to remove"
                          : "Use this itinerary template"
                      }
                    />
                  </>
                ) : (
                  <Text style={styles.templateDescription}>
                    You can add activities to this trip from its itinerary after
                    creating it.
                  </Text>
                )}
              </Card>
            ) : null}
            {activeStep === 3 ? (
              <Card style={styles.formCard}>
                <SectionHeading
                  title="Review your trip"
                  subtitle="Check the details before creating it."
                />
                {[
                  [
                    "Destination",
                    [form.destination, form.country].filter(Boolean).join(", "),
                  ],
                  ["Trip name", form.title],
                  [
                    "Dates",
                    [form.startDate, form.endDate].filter(Boolean).join(" – "),
                  ],
                  ["Travelers", form.travelers],
                  [
                    "Estimated budget",
                    form.estimatedBudget.trim()
                      ? `${userPreferences.currency} ${form.estimatedBudget}`
                      : "Not set",
                  ],
                  [
                    "Itinerary",
                    useTemplate && availableTemplate
                      ? availableTemplate.template_name
                      : "Add activities later",
                  ],
                  ["Description", form.description.trim() || "Not added"],
                ].map(([label, value]) => (
                  <View key={label} style={styles.reviewLine}>
                    <Text style={styles.reviewLabel}>{label}</Text>
                    <Text numberOfLines={2} style={styles.reviewValue}>
                      {value}
                    </Text>
                  </View>
                ))}
              </Card>
            ) : null}

            {error ? (
              <Text accessibilityRole="alert" style={styles.error}>
                {error}
              </Text>
            ) : null}
            <View style={styles.stepActions}>
              {activeStep > 0 ? (
                <View style={styles.stepAction}>
                  <SecondaryButton
                    disabled={saving}
                    onPress={() => {
                      setError(null);
                      setActiveStep((current) => Math.max(current - 1, 0));
                    }}
                    title="Back"
                  />
                </View>
              ) : (
                <View style={styles.stepAction}>
                  <SecondaryButton
                    onPress={() => router.back()}
                    title="Cancel"
                  />
                </View>
              )}
              <View style={styles.stepAction}>
                {activeStep < steps.length - 1 ? (
                  <PrimaryButton
                    disabled={saving}
                    onPress={handleNext}
                    title={
                      activeStep === 0
                        ? "Next: Trip Details"
                        : activeStep === 1
                          ? "Next: Itinerary"
                          : "Review Trip"
                    }
                  />
                ) : (
                  <PrimaryButton
                    disabled={
                      saving ||
                      createdTripId !== null ||
                      !userPreferencesReady ||
                      Boolean(userPreferencesError)
                    }
                    onPress={() => void handleSave()}
                    title={
                      saving
                        ? "Creating trip…"
                        : createdTripId
                          ? "Trip created"
                          : userPreferencesReady
                            ? "Create trip"
                            : "Loading preferences…"
                    }
                  />
                )}
              </View>
            </View>
            {createdTripId ? (
              <SecondaryButton
                onPress={() =>
                  router.replace({
                    pathname: "/trip-details" as any,
                    params: { tripId: createdTripId },
                  })
                }
                title="Open created trip"
              />
            ) : null}
          </View>
        </ScrollView>
      </Screen>
    </KeyboardAvoidingView>
  );
}
