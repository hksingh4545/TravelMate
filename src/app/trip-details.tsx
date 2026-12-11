import { SymbolView } from "expo-symbols";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Animated,
  Modal,
  Pressable,
  Platform,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  ConfirmationDialog,
  IconButton,
  PrimaryButton,
  PhotoHeader,
  usePhotoHeaderScroll,
  Screen,
  SectionHeading,
  StatusBadge,
  SecondaryButton,
} from "@/components/ui/design-system";
import { TripCollaborationPanel } from "@/components/trip-collaboration-panel";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate, formatExpenseCurrency } from "@/data/travelData";
import type { TripRole } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";
import { fetchTripById } from "@/services/tripService";

type Theme = ReturnType<typeof useTheme>;

function getTripDateLabel(startDate: string, endDate: string): string {
  if (startDate && endDate)
    return `${formatDate(startDate)} - ${formatDate(endDate)}`;
  if (startDate) return `From ${formatDate(startDate)}`;
  if (endDate) return `Until ${formatDate(endDate)}`;
  return "Dates to be decided";
}

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      alignSelf: "center",
      gap: Spacing.four,
      maxWidth: 760,
      paddingHorizontal: Spacing.medium,
      width: "100%",
    },
    emptyContent: {
      flex: 1,
      gap: Spacing.three,
      justifyContent: "center",
      padding: Spacing.medium,
    },
    heroCopy: {
      gap: Spacing.two,
    },
    heroTitle: {
      ...Typography.display,
      color: theme.onImage,
    },
    heroDateRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    heroLocationRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
    },
    heroDateText: {
      ...Typography.bodySmall,
      color: theme.onImage,
      opacity: 0.9,
    },
    heroShareButton: {
      backgroundColor: "rgba(255, 255, 255, 0.14)",
      borderColor: "rgba(255, 255, 255, 0.3)",
      borderWidth: 1,
    },
    quickGrid: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    quickAction: {
      alignItems: "center",
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      flex: 1,
      gap: Spacing.two,
      justifyContent: "center",
      minHeight: 92,
      paddingHorizontal: Spacing.one,
      paddingVertical: Spacing.two,
    },
    quickActionIcon: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.pill,
      height: 40,
      justifyContent: "center",
      width: 40,
    },
    quickActionLabel: {
      ...Typography.caption,
      color: theme.text,
      fontWeight: "600",
      textAlign: "center",
    },
    section: {
      gap: Spacing.two,
    },
    overviewCard: {
      gap: Spacing.two,
      padding: Spacing.three,
    },
    overviewCopy: {
      ...Typography.body,
      color: theme.textSecondary,
    },
    statsRow: {
      flexDirection: "row",
      gap: Spacing.two,
    },
    statCard: {
      backgroundColor: theme.surface,
      borderColor: theme.border,
      borderRadius: Radii.card,
      borderWidth: 1,
      flex: 1,
      gap: Spacing.one,
      minHeight: 112,
      padding: Spacing.two,
    },
    budgetStatCard: {
      flex: 1.35,
    },
    statLabel: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    statValue: {
      ...Typography.bodySmall,
      color: theme.text,
      fontWeight: "700",
    },
    statMeta: {
      ...Typography.caption,
      color: theme.textSecondary,
    },
    centeredButton: {
      alignSelf: "center",
      width: "100%",
    },
    itineraryMeta: {
      ...Typography.caption,
      color: theme.textSecondary,
      textAlign: "center",
    },
    membersSection: {
      gap: Spacing.two,
    },
    membersAction: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.one,
      padding: Spacing.one,
    },
    membersActionText: {
      ...Typography.bodySmall,
      color: theme.primary,
      fontWeight: "600",
    },
    error: {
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
    modalSheet: {
      backgroundColor: theme.surface,
      borderTopLeftRadius: Radii.hero,
      borderTopRightRadius: Radii.hero,
      gap: Spacing.three,
      padding: Spacing.four,
    },
    modalHeader: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "space-between",
    },
    modalTitle: {
      ...Typography.title,
      color: theme.text,
    },
    modalActions: {
      gap: Spacing.two,
    },
  });
}

export default function TripDetailsScreen() {
  const params = useLocalSearchParams<{ tripId?: string }>();
  const { trips, tripsState, itinerary, deleteTrip, expenseTotals } =
    useTravel();
  const destinationState = useDestinationList();
  const trip = trips.find((item) => item.id === params.tripId);
  const [showDelete, setShowDelete] = useState(false);
  const [showMore, setShowMore] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [verifiedMembership, setVerifiedMembership] = useState<{
    tripId: string;
    role: TripRole | null;
  } | null>(null);
  const [membershipError, setMembershipError] = useState<{
    tripId: string;
    message: string;
  } | null>(null);
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const tripId = trip?.id;
  const tripMembershipRole = trip?.membershipRole;
  const destinationImage = destinationState.data?.find(
    (destination) =>
      destination.name.trim().toLowerCase() ===
      trip?.destination.trim().toLowerCase(),
  )?.image;
  const coverImage = trip?.coverImageUrl?.trim() || destinationImage;

  useEffect(() => {
    if (!tripId || tripMembershipRole !== undefined) return;

    let active = true;
    void fetchTripById(tripId)
      .then((loadedTrip) => {
        if (active) {
          setVerifiedMembership({
            tripId,
            role: loadedTrip.membershipRole ?? null,
          });
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setMembershipError({
            tripId,
            message:
              error instanceof Error
                ? error.message
                : "Trip access could not be verified.",
          });
        }
      });

    return () => {
      active = false;
    };
  }, [tripId, tripMembershipRole]);

  const membershipRole =
    trip?.membershipRole ??
    (verifiedMembership?.tripId === tripId
      ? (verifiedMembership?.role ?? null)
      : null);
  const isTripOwner = membershipRole === "owner";
  const tripItinerary = trip
    ? itinerary.filter((item) => item.tripId === trip.id)
    : [];
  const totalExpenses = trip ? expenseTotals(trip.id).total : 0;
  const hasBudget = Boolean(
    trip && Number.isFinite(trip.estimatedBudget) && trip.estimatedBudget > 0,
  );
  const overBudget = Boolean(
    trip && hasBudget && totalExpenses > trip.estimatedBudget,
  );
  const budgetDetail = trip
    ? hasBudget
      ? `${overBudget ? "Over by" : "Remaining"} ${formatExpenseCurrency(Math.abs(trip.estimatedBudget - totalExpenses), trip.currency)}`
      : `Spent ${formatExpenseCurrency(totalExpenses, trip.currency)}`
    : "";

  const handleMembersQuickAction = () => {
    if (trip) {
      router.push({
        pathname: "/trip-members" as any,
        params: { tripId: trip.id },
      });
    }
  };

  const handleMembersToggle = () => {
    if (trip) {
      router.push({
        pathname: "/trip-members" as any,
        params: { tripId: trip.id },
      });
    }
  };

  const handleShare = async () => {
    if (!trip) return;
    setActionError(null);
    const details = [
      trip.title,
      `${trip.destination}${trip.country ? `, ${trip.country}` : ""}`,
      getTripDateLabel(trip.startDate, trip.endDate),
    ].join("\n");
    try {
      if (Platform.OS === "web") {
        const webNavigator = navigator as Navigator & {
          share?: (data: { title: string; text: string }) => Promise<void>;
        };
        if (typeof webNavigator.share !== "function") {
          throw new Error("Sharing is unavailable in this browser.");
        }
        await webNavigator.share({ title: trip.title, text: details });
      } else {
        await Share.share({ message: details, title: trip.title });
      }
    } catch (error) {
      setActionError(
        error instanceof Error ? error.message : "Trip could not be shared.",
      );
    }
  };

  const shareAction = (
    <IconButton
      accessibilityLabel="Share trip"
      icon={
        <SymbolView
          name={{
            ios: "square.and.arrow.up",
            android: "ios_share",
            web: "ios_share",
          }}
          size={20}
          tintColor={theme.onImage}
        />
      }
      onPress={() => void handleShare()}
      style={styles.heroShareButton}
    />
  );

  const handleDelete = async () => {
    if (!trip) return;
    setDeleting(true);
    setActionError(null);
    try {
      await deleteTrip(trip.id);
      setShowDelete(false);
      router.replace("/home" as any);
    } catch (error) {
      setShowDelete(false);
      setActionError(
        error instanceof Error ? error.message : "Trip could not be deleted.",
      );
    } finally {
      setDeleting(false);
    }
  };

  if (!trip) {
    return (
      <Screen style={styles.screen}>
        <View style={styles.emptyContent}>
          <Text
            accessibilityRole="header"
            style={[Typography.headline, { color: theme.text }]}
          >
            {tripsState.loading ? "Loading trip…" : "Trip not found"}
          </Text>
          {tripsState.error ? (
            <Text style={styles.error}>{tripsState.error}</Text>
          ) : null}
          <SecondaryButton
            title="Back to Trips"
            onPress={() => router.replace("/trips" as any)}
          />
        </View>
      </Screen>
    );
  }

  return (
    <Screen
      safeArea={false}
      style={styles.screen}
      collapsibleHeader={{
        title: trip.title,
        subtitle: trip.destination,
        onBack: () => {
          if (router.canGoBack()) router.back();
          else router.replace("/trips" as any);
        },
        rightAction: shareAction,
        scrollOffset,
      }}
    >
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom: Math.max(insets.bottom, Spacing.three) + 96,
            paddingTop: insets.top + Spacing.medium,
          },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <PhotoHeader
          scrollOffset={scrollOffset}
          height={296}
          imageLabel={`${trip.destination} trip`}
          imageSource={coverImage}
          imageVariant="trip"
          onBack={() => {
            if (router.canGoBack()) router.back();
            else router.replace("/trips" as any);
          }}
          rightAction={shareAction}
          title=""
          subtitle=""
        >
          <View style={styles.heroCopy}>
            <StatusBadge
              label={trip.status.toLowerCase()}
              tone={
                trip.status === "ONGOING"
                  ? "success"
                  : trip.status === "PAST"
                    ? "neutral"
                    : "brand"
              }
            />
            <Text accessibilityRole="header" style={styles.heroTitle}>
              {trip.title}
            </Text>
            <View style={styles.heroLocationRow}>
              <SymbolView
                name={{
                  ios: "mappin.and.ellipse",
                  android: "location_on",
                  web: "location_on",
                }}
                size={16}
                tintColor={theme.onImage}
              />
              <Text numberOfLines={1} style={styles.heroDateText}>
                {trip.destination}
                {trip.country ? `, ${trip.country}` : ""}
              </Text>
            </View>
            <View style={styles.heroDateRow}>
              <SymbolView
                name={{
                  ios: "calendar",
                  android: "calendar_month",
                  web: "calendar_month",
                }}
                size={16}
                tintColor={theme.onImage}
              />
              <Text style={styles.heroDateText}>
                {getTripDateLabel(trip.startDate, trip.endDate)}
              </Text>
            </View>
          </View>
        </PhotoHeader>

        {actionError ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {actionError}
          </Text>
        ) : null}

        <View style={styles.quickGrid}>
          <Pressable
            accessibilityLabel="Open itinerary"
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/itinerary" as any,
                params: { tripId: trip.id },
              })
            }
            style={styles.quickAction}
          >
            <View style={styles.quickActionIcon}>
              <SymbolView
                name={{ ios: "map", android: "map", web: "map" }}
                size={20}
                tintColor={theme.primary}
              />
            </View>
            <Text style={styles.quickActionLabel}>Itinerary</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="Open budget and expenses"
            accessibilityRole="button"
            onPress={() =>
              router.push({
                pathname: "/budget-details" as any,
                params: { tripId: trip.id },
              })
            }
            style={styles.quickAction}
          >
            <View style={styles.quickActionIcon}>
              <SymbolView
                name={{
                  ios: "creditcard",
                  android: "credit_card",
                  web: "credit_card",
                }}
                size={20}
                tintColor={theme.primary}
              />
            </View>
            <Text style={styles.quickActionLabel}>Budget</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="View trip members"
            accessibilityRole="button"
            onPress={handleMembersQuickAction}
            style={styles.quickAction}
          >
            <View style={styles.quickActionIcon}>
              <SymbolView
                name={{ ios: "person.2", android: "group", web: "group" }}
                size={20}
                tintColor={theme.primary}
              />
            </View>
            <Text style={styles.quickActionLabel}>Members</Text>
          </Pressable>
          <Pressable
            accessibilityLabel="More trip actions"
            accessibilityRole="button"
            onPress={() => setShowMore(true)}
            style={styles.quickAction}
          >
            <View style={styles.quickActionIcon}>
              <SymbolView
                name={{
                  ios: "ellipsis",
                  android: "more_horiz",
                  web: "more_horiz",
                }}
                size={20}
                tintColor={theme.primary}
              />
            </View>
            <Text style={styles.quickActionLabel}>More</Text>
          </Pressable>
        </View>

        <View style={styles.section}>
          <SectionHeading title="Trip Overview" />
          <Card style={styles.overviewCard}>
            <Text style={styles.overviewCopy}>
              {trip.description?.trim() || "No trip description added yet."}
            </Text>
          </Card>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Travelers</Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.statValue}
            >
              {trip.travelers} {trip.travelers === 1 ? "person" : "people"}
            </Text>
          </View>
          <View style={[styles.statCard, styles.budgetStatCard]}>
            <Text style={styles.statLabel}>Estimated budget</Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.statValue}
            >
              {hasBudget
                ? formatExpenseCurrency(trip.estimatedBudget, trip.currency)
                : "Not set"}
            </Text>
            <Text numberOfLines={2} style={styles.statMeta}>
              {budgetDetail}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>Currency</Text>
            <Text
              adjustsFontSizeToFit
              numberOfLines={1}
              style={styles.statValue}
            >
              {trip.currency}
            </Text>
          </View>
        </View>

        <PrimaryButton
          onPress={() =>
            router.push({
              pathname: "/itinerary" as any,
              params: { tripId: trip.id },
            })
          }
          style={styles.centeredButton}
          title="View Itinerary"
        />
        <Text style={styles.itineraryMeta}>
          {tripItinerary.length}{" "}
          {tripItinerary.length === 1
            ? "itinerary activity"
            : "itinerary activities"}
        </Text>

        <View style={styles.membersSection}>
          <SectionHeading
            action={
              <Pressable
                accessibilityLabel={"See all trip members"}
                accessibilityRole="button"
                onPress={handleMembersToggle}
                style={styles.membersAction}
              >
                <Text style={styles.membersActionText}>See All</Text>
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
            }
            subtitle={
              trip.memberCount !== undefined
                ? `${trip.memberCount} active ${trip.memberCount === 1 ? "member" : "members"}`
                : `${trip.travelers} ${trip.travelers === 1 ? "traveler" : "travelers"}`
            }
            title="Trip Members"
          />
          <TripCollaborationPanel
            compactMembers
            hideMembersHeading
            key={trip.id}
            membershipRole={membershipRole}
            onTripLeft={() => router.replace("/trips" as any)}
            showAllMembers={false}
            tripId={trip.id}
            tripTitle={trip.title}
          />
        </View>

        {membershipError?.tripId === trip.id ? (
          <Text accessibilityRole="alert" style={styles.error}>
            {membershipError.message}
          </Text>
        ) : null}
      </Animated.ScrollView>

      <Modal
        animationType="slide"
        onRequestClose={() => setShowMore(false)}
        transparent
        visible={showMore}
      >
        <View
          style={[
            styles.modalRoot,
            { paddingBottom: Math.max(insets.bottom, Spacing.two) },
          ]}
        >
          <Pressable
            accessibilityLabel="Close trip actions"
            accessibilityRole="button"
            onPress={() => setShowMore(false)}
            style={styles.modalBackdrop}
          />
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <Text accessibilityRole="header" style={styles.modalTitle}>
                Trip actions
              </Text>
              <IconButton
                accessibilityLabel="Close"
                icon={
                  <SymbolView
                    name={{ ios: "xmark", android: "close", web: "close" }}
                    size={18}
                    tintColor={theme.text}
                  />
                }
                onPress={() => setShowMore(false)}
              />
            </View>
            <View style={styles.modalActions}>
              <SecondaryButton
                onPress={() => {
                  setShowMore(false);
                  router.push({
                    pathname: "/places" as any,
                    params: { tripId: trip.id },
                  });
                }}
                title="Places to visit"
              />
              {isTripOwner ? (
                <>
                  <SecondaryButton
                    onPress={() => {
                      setShowMore(false);
                      router.push({
                        pathname: "/edit-trip" as any,
                        params: { tripId: trip.id },
                      });
                    }}
                    title="Edit trip"
                  />
                  <PrimaryButton
                    onPress={() => {
                      setShowMore(false);
                      setShowDelete(true);
                    }}
                    title="Archive trip"
                    tone="danger"
                  />
                </>
              ) : null}
            </View>
          </View>
        </View>
      </Modal>

      {isTripOwner ? (
        <ConfirmationDialog
          busy={deleting}
          cancelLabel="Cancel"
          confirmLabel={deleting ? "Archiving…" : "Confirm archive"}
          destructive
          message="This trip will be archived. Its itinerary and history will remain accessible."
          onCancel={() => setShowDelete(false)}
          onConfirm={() => void handleDelete()}
          title="Archive trip?"
          visible={showDelete}
        />
      ) : null}
    </Screen>
  );
}
