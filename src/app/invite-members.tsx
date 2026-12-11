import * as Clipboard from "expo-clipboard";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import {
  Platform,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  PrimaryButton,
  Screen,
  SecondaryButton,
  TextInput,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { formatDate } from "@/data/travelData";
import { useTheme } from "@/hooks/use-theme";
import {
  createTripInvitation,
  fetchTripCollaborationPermissions,
} from "@/services/collaborationService";
import type { CreatedTripInvitation } from "@/services/collaborationService";

export default function InviteMembersScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const params = useLocalSearchParams<{ tripId?: string }>();
  const tripId = Array.isArray(params.tripId)
    ? params.tripId[0]
    : params.tripId;
  const { trips } = useTravel();
  const trip = trips.find((item) => item.id === tripId) ?? null;
  const [email, setEmail] = useState("");
  const [invitation, setInvitation] = useState<CreatedTripInvitation | null>(
    null,
  );
  const [creating, setCreating] = useState(false);
  const [copying, setCopying] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [learnMore, setLearnMore] = useState(false);

  const createInvitation = async () => {
    if (!tripId) {
      setNotice("Trip could not be found.");
      return;
    }
    setCreating(true);
    setNotice(null);
    try {
      const permissions = await fetchTripCollaborationPermissions(tripId);
      if (!permissions.canInviteMembers) {
        throw new Error("You do not have permission to invite members.");
      }
      const created = await createTripInvitation(tripId, email.trim());
      setInvitation(created);
      setNotice("Invitation code created. Copy or share it now.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Invitation could not be created.",
      );
    } finally {
      setCreating(false);
    }
  };

  const copyInvitation = async () => {
    if (!invitation) return;
    setCopying(true);
    try {
      await Clipboard.setStringAsync(invitation.code);
      setNotice("Invitation code copied.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Invitation code could not be copied.",
      );
    } finally {
      setCopying(false);
    }
  };

  const shareInvitation = async () => {
    if (!invitation) return;
    setSharing(true);
    try {
      const text = `Join ${trip?.title ?? "my trip"} on TravelMate\nInvitation code: ${invitation.code}\nExpires: ${formatDate(invitation.expiresAt)}\nOpen TravelMate and enter this code under Join a Trip.`;
      if (Platform.OS === "web") {
        const navigatorWithShare = navigator as Navigator & {
          share?: (data: { title: string; text: string }) => Promise<void>;
        };
        if (!navigatorWithShare.share) {
          throw new Error(
            "Sharing is unavailable in this browser. Use Copy Code instead.",
          );
        }
        await navigatorWithShare.share({
          title: "TravelMate trip invitation",
          text,
        });
      } else {
        await Share.share({
          title: "TravelMate trip invitation",
          message: text,
        });
      }
      setNotice("Invitation shared.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Invitation could not be shared.",
      );
    } finally {
      setSharing(false);
    }
  };

  return (
    <Screen
      edges={["left", "right"]}
      scroll
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + Spacing.five },
      ]}
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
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
          Invite Members
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.illustrationWrap}>
        <View
          style={[
            styles.illustration,
            { backgroundColor: theme.accentSurface },
          ]}
        >
          <View
            style={[
              styles.personCircle,
              { backgroundColor: theme.surface, borderColor: theme.border },
            ]}
          >
            <SymbolView
              name={{
                ios: "person.2.fill",
                android: "group",
                web: "group",
              }}
              size={54}
              tintColor={theme.primary}
            />
          </View>
          <View
            style={[styles.shareBubble, { backgroundColor: theme.primary }]}
          >
            <SymbolView
              name={{
                ios: "square.and.arrow.up",
                android: "share",
                web: "share",
              }}
              size={25}
              tintColor={theme.onPrimary}
            />
          </View>
        </View>
      </View>

      <View style={styles.copyBlock}>
        <Text
          accessibilityRole="header"
          style={[styles.title, { color: theme.text }]}
        >
          Invite Your Travel Companions
        </Text>
        <Text style={[styles.description, { color: theme.textSecondary }]}>
          Share this invitation code with friends
          {"\n"}and family to add them to your trip.
        </Text>
      </View>

      {invitation ? (
        <Card style={styles.codeCard}>
          <Text style={[styles.codeLabel, { color: theme.textSecondary }]}>
            Invitation Code
          </Text>
          <View style={styles.codeRow}>
            <Text selectable style={[styles.code, { color: theme.primary }]}>
              {invitation.code}
            </Text>
            <Pressable
              accessibilityLabel="Copy invitation code"
              accessibilityRole="button"
              disabled={copying}
              onPress={() => void copyInvitation()}
              style={styles.copyButton}
            >
              <SymbolView
                name={{
                  ios: "doc.on.doc",
                  android: "content_copy",
                  web: "content_copy",
                }}
                size={21}
                tintColor={theme.primary}
              />
            </Pressable>
          </View>
          <Text style={[styles.expiry, { color: theme.textSecondary }]}>
            Expires {formatDate(invitation.expiresAt)}
          </Text>
        </Card>
      ) : (
        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          label="Email (optional)"
          onChangeText={setEmail}
          placeholder="name@example.com"
          value={email}
        />
      )}

      {notice ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.notice, { color: theme.textSecondary }]}
        >
          {notice}
        </Text>
      ) : null}

      {learnMore ? (
        <Text style={[styles.learnMoreText, { color: theme.textSecondary }]}>
          Send the code to a friend. They can enter it using Join a Trip. Codes
          expire after seven days and can be revoked by an authorized trip
          member.
        </Text>
      ) : null}

      {!invitation ? (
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
          disabled={creating}
          loading={creating}
          onPress={() => void createInvitation()}
          style={styles.shareButton}
          title={creating ? "Creating code…" : "Create Invitation Code"}
        />
      ) : (
        <PrimaryButton
          leadingIcon={
            <SymbolView
              name={{
                ios: "square.and.arrow.up",
                android: "share",
                web: "share",
              }}
              size={19}
              tintColor={theme.onPrimary}
            />
          }
          disabled={sharing}
          loading={sharing}
          onPress={() => void shareInvitation()}
          style={styles.shareButton}
          title="Share Invite Link"
        />
      )}

      <SecondaryButton
        onPress={() => setLearnMore((current) => !current)}
        style={styles.learnMoreButton}
        title={learnMore ? "Hide Details" : "Learn More"}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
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
  illustrationWrap: {
    alignItems: "center",
  },
  illustration: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 160,
    justifyContent: "center",
    position: "relative",
    width: "72%",
  },
  personCircle: {
    alignItems: "center",
    borderRadius: Radii.pill,
    borderWidth: 1,
    height: 100,
    justifyContent: "center",
    width: 100,
  },
  shareBubble: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 56,
    justifyContent: "center",
    position: "absolute",
    right: 18,
    top: 18,
    width: 56,
  },
  copyBlock: {
    alignItems: "center",
  },
  title: {
    ...Typography.title,
    fontSize: 20,
    textAlign: "center",
  },
  description: {
    ...Typography.body,
    marginTop: Spacing.one,
    textAlign: "center",
  },
  codeCard: {
    alignItems: "center",
    padding: Spacing.four,
  },
  codeLabel: {
    ...Typography.label,
  },
  codeRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.two,
  },
  code: {
    ...Typography.headline,
    letterSpacing: 2,
  },
  copyButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  expiry: {
    ...Typography.caption,
  },
  notice: {
    ...Typography.bodySmall,
    textAlign: "center",
  },
  learnMoreText: {
    ...Typography.bodySmall,
    textAlign: "center",
  },
  shareButton: {
    borderRadius: Radii.pill,
  },
  learnMoreButton: {
    alignSelf: "center",
    borderColor: "transparent",
  },
});
