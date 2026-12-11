import { router, useLocalSearchParams } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  PrimaryButton,
  Screen,
  TextInput,
} from "@/components/ui/design-system";
import { BottomTabInset, Radii, Spacing, Typography } from "@/constants/theme";
import { useTravel } from "@/context/travel-context";
import { useTheme } from "@/hooks/use-theme";
import { acceptTripInvitation } from "@/services/collaborationService";
import type { InvitationOutcome } from "@/services/collaborationService";

type Theme = ReturnType<typeof useTheme>;

function createStyles(theme: Theme) {
  return StyleSheet.create({
    screen: {
      flex: 1,
    },
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: BottomTabInset + Spacing.four,
      width: "100%",
    },
    header: {
      alignItems: "center",
      alignSelf: "stretch",
      backgroundColor: theme.header,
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
      color: theme.onImage,
      flex: 1,
      fontSize: 20,
      textAlign: "center",
    },
    headerSpacer: {
      width: 44,
    },
    illustrationWrap: {
      alignItems: "center",
      marginTop: Spacing.four,
    },
    globeIllustration: {
      alignItems: "center",
      backgroundColor: theme.accentSurface,
      borderRadius: Radii.pill,
      height: 180,
      justifyContent: "center",
      overflow: "hidden",
      position: "relative",
      width: 180,
    },
    globe: {
      alignItems: "center",
      backgroundColor: "#55A9D1",
      borderRadius: Radii.pill,
      height: 118,
      justifyContent: "center",
      width: 118,
    },
    globeLand: {
      backgroundColor: "#2675A6",
      borderRadius: Radii.pill,
      height: 72,
      position: "absolute",
      width: 72,
    },
    plane: {
      alignItems: "center",
      position: "absolute",
      right: 6,
      top: 22,
    },
    copyBlock: {
      alignItems: "center",
      paddingHorizontal: Spacing.three,
    },
    title: {
      ...Typography.title,
      color: theme.text,
      fontSize: 20,
      textAlign: "center",
    },
    helper: {
      ...Typography.body,
      color: theme.textSecondary,
      marginTop: Spacing.one,
      textAlign: "center",
    },
    codeInput: {
      marginTop: Spacing.one,
    },
    joinButton: {
      borderRadius: Radii.pill,
      marginTop: Spacing.one,
    },
    message: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
      textAlign: "center",
    },
    success: {
      ...Typography.bodySmall,
      color: theme.success,
    },
  });
}

function getOutcomeMessage(outcome: InvitationOutcome): string {
  switch (outcome) {
    case "invalid_or_expired":
      return "This invitation is invalid, revoked, or expired. Ask the trip organizer for a new code.";
    case "rate_limited":
      return "Too many attempts. Please wait a while before trying another invitation.";
    case "already_member":
      return "You already have access to this trip. Opening it now.";
    case "accepted":
      return "Invitation accepted. Opening your shared trip.";
  }
}

function errorText(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The invitation could not be accepted. Please try again.";
}

export default function AcceptInvitationScreen() {
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ code?: string; token?: string }>();
  const initialCode = Array.isArray(params.code)
    ? (params.code[0] ?? "")
    : (params.code ??
      (Array.isArray(params.token)
        ? (params.token[0] ?? "")
        : (params.token ?? "")));
  const [code, setCode] = useState(initialCode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [acceptedTripId, setAcceptedTripId] = useState<string | null>(null);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);
  const { refreshTrips } = useTravel();

  const openAcceptedTrip = async (tripId: string) => {
    setError(null);
    try {
      await refreshTrips();
      router.replace({ pathname: "/trip-details" as any, params: { tripId } });
    } catch (refreshError) {
      setError(
        `Your invitation was accepted, but shared trips could not be refreshed: ${errorText(refreshError)}`,
      );
    }
  };

  const handleAccept = async () => {
    const invitationCode = code.trim();
    if (!invitationCode) {
      setError("Enter an invitation code or token to continue.");
      setSuccess(null);
      return;
    }

    setSubmitting(true);
    setError(null);
    setSuccess(null);
    setAcceptedTripId(null);
    try {
      const result = await acceptTripInvitation(invitationCode);
      if (
        result.outcome === "invalid_or_expired" ||
        result.outcome === "rate_limited"
      ) {
        setError(getOutcomeMessage(result.outcome));
        return;
      }
      if (result.outcome === "accepted" && !result.accepted) {
        throw new Error(
          "The invitation was not accepted. Please try again or request a new code.",
        );
      }
      if (!result.tripId) {
        throw new Error("The invitation response did not include a trip.");
      }

      setAcceptedTripId(result.tripId);
      setSuccess(getOutcomeMessage(result.outcome));
      await openAcceptedTrip(result.tripId);
    } catch (acceptError) {
      setError(errorText(acceptError));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Screen
      contentContainerStyle={styles.content}
      scroll
      scrollViewProps={{ showsVerticalScrollIndicator: false }}
      style={styles.screen}
    >
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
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
          Join a Trip
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.illustrationWrap}>
        <View style={styles.globeIllustration}>
          <View style={styles.globe}>
            <View style={styles.globeLand} />
          </View>
          <View style={styles.plane}>
            <SymbolView
              name={{ ios: "airplane", android: "flight", web: "flight" }}
              size={38}
              tintColor={theme.primary}
            />
          </View>
        </View>
      </View>

      <View style={styles.copyBlock}>
        <Text accessibilityRole="header" style={styles.title}>
          Enter Invitation Code
        </Text>
        <Text style={styles.helper}>
          Get the code from a friend to join their trip.
        </Text>
      </View>

      <View style={styles.codeInput}>
        <TextInput
          autoCapitalize="none"
          autoCorrect={false}
          label="Invitation Code"
          leadingElement={
            <SymbolView
              name={{
                ios: "ticket",
                android: "confirmation_number",
                web: "confirmation_number",
              }}
              size={19}
              tintColor={theme.textSecondary}
            />
          }
          onChangeText={setCode}
          placeholder="Enter invitation code"
          value={code}
        />
      </View>

      {error ? (
        <Text
          accessibilityRole="alert"
          style={[styles.message, { color: theme.danger }]}
        >
          {error}
        </Text>
      ) : null}
      {success ? (
        <Text
          accessibilityLiveRegion="polite"
          style={[styles.message, { color: theme.success }]}
        >
          {success}
        </Text>
      ) : null}
      <PrimaryButton
        disabled={submitting}
        loading={submitting}
        onPress={() => void handleAccept()}
        style={styles.joinButton}
        title={submitting ? "Joining…" : "Join Trip"}
      />
      {acceptedTripId ? (
        <PrimaryButton
          disabled={submitting}
          onPress={() => void openAcceptedTrip(acceptedTripId)}
          style={styles.joinButton}
          title="Open Joined Trip"
        />
      ) : null}
    </Screen>
  );
}
