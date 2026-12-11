import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  EmptyState,
  PrimaryButton,
  Screen,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export default function InvitationsScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [filter, setFilter] = useState<"pending" | "past">("pending");

  return (
    <Screen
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
          Invitations
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.filters}>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: filter === "pending" }}
          onPress={() => setFilter("pending")}
          style={[
            styles.filter,
            filter === "pending" && {
              borderBottomColor: theme.primary,
            },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              {
                color:
                  filter === "pending" ? theme.primary : theme.textSecondary,
              },
            ]}
          >
            Pending
          </Text>
        </Pressable>
        <Pressable
          accessibilityRole="tab"
          accessibilityState={{ selected: filter === "past" }}
          onPress={() => setFilter("past")}
          style={[
            styles.filter,
            filter === "past" && {
              borderBottomColor: theme.primary,
            },
          ]}
        >
          <Text
            style={[
              styles.filterText,
              {
                color: filter === "past" ? theme.primary : theme.textSecondary,
              },
            ]}
          >
            Past
          </Text>
        </Pressable>
      </View>

      <EmptyState
        title={
          filter === "pending"
            ? "No pending invitations"
            : "No past invitations"
        }
        message={
          filter === "pending"
            ? "Join a trip by entering an invitation code shared by the organizer."
            : "Accepted, declined, revoked, and expired invitations will appear here when supported."
        }
      />

      {filter === "pending" ? (
        <PrimaryButton
          leadingIcon={
            <SymbolView
              name={{
                ios: "ticket",
                android: "confirmation_number",
                web: "confirmation_number",
              }}
              size={19}
              tintColor={theme.onPrimary}
            />
          }
          onPress={() => router.push("/accept-invitation" as any)}
          style={styles.joinButton}
          title="Enter Invitation Code"
        />
      ) : null}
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
  filters: {
    borderRadius: Radii.control,
    flexDirection: "row",
  },
  filter: {
    alignItems: "center",
    borderBottomWidth: 2,
    flex: 1,
    minHeight: 48,
    justifyContent: "center",
  },
  filterText: {
    ...Typography.label,
  },
  joinButton: {
    borderRadius: Radii.pill,
  },
});
