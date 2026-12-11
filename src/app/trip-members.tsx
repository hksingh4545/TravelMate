import { router, useFocusEffect, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { DestinationImage } from "@/components/destination-image";
import {
  ErrorState,
  LoadingState,
  PrimaryButton,
  Screen,
  StatusBadge,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate } from "@/data/travelData";
import type { Trip } from "@/data/travelData";
import { useDestinationList } from "@/hooks/use-destination-catalog";
import { useTheme } from "@/hooks/use-theme";
import {
  fetchTripCollaborationPermissions,
  fetchTripMembers,
} from "@/services/collaborationService";
import type { TripMember } from "@/services/collaborationService";
import { fetchTripById } from "@/services/tripService";

function initials(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

function formatRole(role: TripMember["role"]) {
  return role.charAt(0).toUpperCase() + role.slice(1);
}

export default function TripMembersScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ tripId?: string }>();
  const tripId = Array.isArray(params.tripId)
    ? params.tripId[0]
    : params.tripId;
  const theme = useTheme();
  const { trips } = useTravel();
  const destinationState = useDestinationList();
  const destinations = destinationState.data ?? [];
  const contextTrip = trips.find((trip) => trip.id === tripId) ?? null;
  const [trip, setTrip] = useState<Trip | null>(contextTrip);
  const [members, setMembers] = useState<TripMember[]>([]);
  const [canInvite, setCanInvite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!tripId) {
      setError("Trip could not be found.");
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (!contextTrip) {
        setTrip(await fetchTripById(tripId));
      }
      const [loadedMembers, permissions] = await Promise.all([
        fetchTripMembers(tripId),
        fetchTripCollaborationPermissions(tripId),
      ]);
      setMembers(loadedMembers);
      setCanInvite(permissions.canInviteMembers);
    } catch (loadError) {
      setError(
        loadError instanceof Error
          ? loadError.message
          : "Trip members could not be loaded.",
      );
    } finally {
      setLoading(false);
    }
  }, [contextTrip, tripId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  const owner = members.find((member) => member.role === "owner") ?? null;
  const collaborators = members.filter((member) => member.role !== "owner");
  const destination = trip
    ? destinations.find(
        (item) =>
          item.name.toLocaleLowerCase() ===
          trip.destination.toLocaleLowerCase(),
      )
    : undefined;
  const coverImage =
    trip?.coverImageUrl?.trim() || destination?.image || undefined;

  return (
    <Screen edges={["left", "right"]} style={styles.screen}>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingBottom: insets.bottom + Spacing.five },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View
          style={[
            styles.header,
            {
              backgroundColor: theme.header,
              paddingTop: insets.top + Spacing.two,
            },
          ]}
        >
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
              size={21}
              tintColor={theme.onImage}
            />
          </Pressable>
          <Text accessibilityRole="header" style={styles.headerTitle}>
            Trip Members
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        {trip ? (
          <View style={styles.tripHero}>
            <DestinationImage
              accessibilityLabel={`${trip.destination} trip cover`}
              source={coverImage}
              style={styles.tripImage}
              variant="trip"
            />
            <View pointerEvents="none" style={styles.tripScrim} />
            <View style={styles.tripCopy}>
              <Text numberOfLines={1} style={styles.tripTitle}>
                {trip.title}
              </Text>
              <Text numberOfLines={1} style={styles.tripDates}>
                {formatDate(trip.startDate)} - {formatDate(trip.endDate)}
              </Text>
            </View>
          </View>
        ) : null}

        {loading ? <LoadingState label="Loading trip members…" /> : null}
        {!loading && error ? (
          <ErrorState message={error} onRetry={() => void load()} />
        ) : null}

        {!loading && !error && owner ? (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionTitle, { color: theme.text }]}
            >
              Trip Owner
            </Text>
            <View style={styles.memberRow}>
              <View
                style={[
                  styles.avatar,
                  { backgroundColor: theme.accentSurface },
                ]}
              >
                <Text style={[styles.avatarText, { color: theme.primary }]}>
                  {initials(owner.name)}
                </Text>
              </View>
              <View style={styles.memberCopy}>
                <Text
                  numberOfLines={1}
                  style={[styles.memberName, { color: theme.text }]}
                >
                  {owner.name}
                  {owner.isCurrentUser ? " (You)" : ""}
                </Text>
              </View>
              <StatusBadge label="Owner" tone="brand" />
            </View>
          </View>
        ) : null}

        {!loading && !error ? (
          <View style={styles.section}>
            <Text
              accessibilityRole="header"
              style={[styles.sectionTitle, { color: theme.text }]}
            >
              Collaborators
            </Text>
            {collaborators.length > 0 ? (
              collaborators.map((member) => (
                <View key={member.id} style={styles.memberRow}>
                  <View
                    style={[
                      styles.avatar,
                      { backgroundColor: theme.accentSurface },
                    ]}
                  >
                    <Text style={[styles.avatarText, { color: theme.primary }]}>
                      {initials(member.name)}
                    </Text>
                  </View>
                  <View style={styles.memberCopy}>
                    <Text
                      numberOfLines={1}
                      style={[styles.memberName, { color: theme.text }]}
                    >
                      {member.name}
                      {member.isCurrentUser ? " (You)" : ""}
                    </Text>
                  </View>
                  <StatusBadge label={formatRole(member.role)} tone="brand" />
                </View>
              ))
            ) : (
              <Text style={[styles.emptyText, { color: theme.textSecondary }]}>
                No other collaborators yet.
              </Text>
            )}
          </View>
        ) : null}

        {!loading && !error && canInvite ? (
          <PrimaryButton
            leadingIcon={
              <SymbolView
                name={{
                  ios: "person.badge.plus",
                  android: "person_add",
                  web: "person_add",
                }}
                size={19}
                tintColor={theme.onPrimary}
              />
            }
            onPress={() => {
              router.push({
                pathname: "/invite-members" as any,
                params: { tripId: tripId ?? "" },
              });
            }}
            style={styles.inviteButton}
            title="Invite Members"
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
  },
  content: {
    alignSelf: "center",
    gap: Spacing.three,
    maxWidth: 760,
    padding: Spacing.medium,
    width: "100%",
  },
  header: {
    alignItems: "center",
    borderBottomLeftRadius: Radii.hero,
    borderBottomRightRadius: Radii.hero,
    flexDirection: "row",
    marginHorizontal: -Spacing.medium,
    marginTop: -Spacing.medium,
    minHeight: 72,
    paddingBottom: Spacing.two,
    paddingHorizontal: Spacing.three,
  },
  backButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  headerTitle: {
    ...Typography.title,
    color: "#FFFFFF",
    flex: 1,
    fontSize: 20,
    textAlign: "center",
  },
  headerSpacer: {
    width: 44,
  },
  tripHero: {
    borderRadius: Radii.card,
    height: 138,
    overflow: "hidden",
    position: "relative",
  },
  tripImage: {
    ...StyleSheet.absoluteFill,
  },
  tripScrim: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(16,28,39,0.42)",
  },
  tripCopy: {
    bottom: Spacing.three,
    left: Spacing.three,
    position: "absolute",
  },
  tripTitle: {
    ...Typography.title,
    color: "#FFFFFF",
  },
  tripDates: {
    ...Typography.caption,
    color: "#FFFFFF",
    marginTop: Spacing.half,
  },
  section: {
    gap: Spacing.two,
  },
  sectionTitle: {
    ...Typography.title,
  },
  memberRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.three,
    minHeight: 64,
  },
  avatar: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 48,
    justifyContent: "center",
    width: 48,
  },
  avatarText: {
    ...Typography.label,
  },
  memberCopy: {
    flex: 1,
  },
  memberName: {
    ...Typography.label,
  },
  emptyText: {
    ...Typography.bodySmall,
  },
  inviteButton: {
    borderRadius: Radii.pill,
  },
  modalBackdrop: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
    padding: Spacing.medium,
  },
  modalCard: {
    gap: Spacing.three,
    maxWidth: 460,
    padding: Spacing.medium,
    width: "100%",
  },
  modalTitle: {
    ...Typography.title,
  },
  modalText: {
    ...Typography.bodySmall,
  },
  codeBox: {
    borderRadius: Radii.control,
    gap: Spacing.one,
    padding: Spacing.three,
  },
  codeLabel: {
    ...Typography.caption,
  },
  code: {
    ...Typography.headline,
  },
  notice: {
    ...Typography.bodySmall,
  },
  modalActions: {
    gap: Spacing.two,
  },
});
