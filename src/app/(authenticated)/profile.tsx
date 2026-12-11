import { router } from "expo-router";
import { useCallback, useEffect, useState } from "react";
import {
  Animated,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SymbolView, type SymbolViewProps } from "expo-symbols";

import { ProfileAvatar } from "@/components/profile/profile-avatar";
import {
  Card,
  ConfirmationDialog,
  ErrorState,
  LoadingState,
  PrimaryButton,
  PhotoHeader,
  SectionHeading,
  Screen,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { BottomTabInset, Radii, Spacing, Typography } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";
import { getMyTripStats, type TripStats } from "@/services/profileService";

const profileLinks = [
  {
    label: "Saved Places",
    description: "Your favourite destinations",
    path: "/saved",
    icon: { ios: "bookmark.fill", android: "bookmarks" },
  },
  {
    label: "My Trips",
    description: "Manage your trips",
    path: "/trips",
    icon: { ios: "map.fill", android: "map" },
  },
  {
    label: "Budget Overview",
    description: "Your travel spending",
    path: "/budget",
    icon: { ios: "wallet.pass.fill", android: "wallet" },
  },
  {
    label: "Feedback",
    description: "Share your thoughts",
    path: "/feedback",
    icon: { ios: "bubble.left.fill", android: "feedback" },
  },
  {
    label: "Notifications",
    description: "Travel updates and reminders",
    path: "/notifications",
    icon: { ios: "bell.fill", android: "notifications" },
  },
  {
    label: "Settings",
    description: "App preferences and more",
    path: "/settings",
    icon: { ios: "gearshape", android: "settings" },
  },
  {
    label: "Help & Support",
    description: "Get help when you need it",
    path: "/help",
    icon: { ios: "questionmark.circle", android: "help" },
  },
] as const;

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { profile, profileError, session, isLoading, refreshProfile, signOut } =
    useAuth();
  const theme = useTheme();
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const [statsState, setStatsState] = useState<{
    userId: string;
    stats: TripStats | null;
    error: string | null;
    loading: boolean;
  } | null>(null);
  const [statsRequest, setStatsRequest] = useState(0);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [avatarRefresh, setAvatarRefresh] = useState(0);

  const userId = session?.user.id ?? "";
  const currentStatsState = statsState?.userId === userId ? statsState : null;
  const stats = currentStatsState?.stats ?? null;
  const statsError = currentStatsState?.error ?? null;
  const statsLoading = !currentStatsState || currentStatsState.loading;
  const email = session?.user.email ?? "";
  const name =
    profile?.full_name?.trim() ||
    (typeof session?.user.user_metadata?.full_name === "string"
      ? session.user.user_metadata.full_name.trim()
      : "");
  const handleAvatarError = useCallback((message: string | null) => {
    setAvatarError(message);
  }, []);

  useEffect(() => {
    let active = true;
    if (!userId)
      return () => {
        active = false;
      };

    void getMyTripStats()
      .then((result) => {
        if (active)
          setStatsState({ userId, stats: result, error: null, loading: false });
      })
      .catch((error: unknown) => {
        if (active) {
          setStatsState({
            userId,
            stats: null,
            error:
              error instanceof Error
                ? error.message
                : "Trip statistics could not be loaded.",
            loading: false,
          });
        }
      });

    return () => {
      active = false;
    };
  }, [statsRequest, userId]);

  const retryStats = () => {
    setStatsState({ userId, stats: null, error: null, loading: true });
    setStatsRequest((request) => request + 1);
  };

  const handleLogout = async () => {
    setLogoutError(null);
    setIsSigningOut(true);
    try {
      await signOut();
      setLogoutVisible(false);
      router.replace("/login");
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? error.message
          : "Unable to log out. Please try again.",
      );
    } finally {
      setIsSigningOut(false);
    }
  };

  const settingsAction = (
    <Pressable
      accessibilityLabel="Open settings"
      accessibilityRole="button"
      onPress={() => router.push("/settings")}
      style={({ pressed }) => [
        styles.heroSettingsButton,
        pressed && { opacity: 0.82 },
      ]}
    >
      <SymbolView
        name={{
          ios: "gearshape.fill",
          android: "settings",
          web: "settings",
        }}
        size={21}
        tintColor={theme.onImage}
      />
    </Pressable>
  );

  return (
    <Screen
      edges={["top", "left", "right"]}
      style={styles.screen}
      collapsibleHeader={{
        title: "Profile",
        rightAction: settingsAction,
        scrollOffset,
      }}
    >
      <Animated.ScrollView
        contentContainerStyle={[
          styles.content,
          {
            paddingBottom:
              Platform.OS === "web"
                ? 104
                : BottomTabInset + Spacing.three + insets.bottom,
          },
        ]}
        showsVerticalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        style={styles.scroll}
      >
        <PhotoHeader
          scrollOffset={scrollOffset}
          height={220}
          imageLabel="Travel profile cover"
          title=""
          rightAction={settingsAction}
        />

        {isLoading && !profile ? (
          <LoadingState label="Loading your profile…" style={styles.feedback} />
        ) : profileError && !profile ? (
          <ErrorState
            message={profileError}
            onRetry={() => void refreshProfile()}
            style={styles.feedback}
            title="Profile unavailable"
          />
        ) : null}

        <Card style={styles.identityCard} variant="raised">
          <Pressable
            accessibilityLabel="Edit your profile photo"
            accessibilityRole="button"
            onPress={() => router.push("/edit-profile")}
            style={styles.avatarWrap}
          >
            <ProfileAvatar
              avatarPath={profile?.avatar_path ?? null}
              fullName={name}
              onError={handleAvatarError}
              refreshToken={avatarRefresh}
              size={96}
              userId={session?.user.id ?? ""}
            />
            <View
              style={[
                styles.avatarCamera,
                { backgroundColor: theme.primary, borderColor: theme.surface },
              ]}
            >
              <SymbolView
                name={{
                  ios: "camera.fill",
                  android: "photo_camera",
                  web: "photo_camera",
                }}
                size={15}
                tintColor={theme.onPrimary}
              />
            </View>
          </Pressable>
          <View style={styles.identityCopy}>
            <Text
              accessibilityRole="header"
              style={[Typography.title, { color: theme.text }]}
            >
              {name || "Traveler"}
            </Text>
            <Text
              accessibilityLabel={email}
              ellipsizeMode="middle"
              numberOfLines={1}
              style={[
                Typography.bodySmall,
                { color: theme.textSecondary, marginTop: 2 },
              ]}
            >
              {email}
            </Text>
            {profile?.home_city ? (
              <View style={styles.locationRow}>
                <SymbolView
                  name={{ ios: "location.fill", android: "location_on" }}
                  size={15}
                  tintColor={theme.accent}
                />
                <Text
                  style={[Typography.caption, { color: theme.textSecondary }]}
                >
                  {profile.home_city}
                </Text>
              </View>
            ) : null}
          </View>
          <PrimaryButton
            accessibilityLabel="Edit your profile"
            onPress={() => router.push("/edit-profile")}
            style={styles.editButton}
            title="Edit"
          />
        </Card>
        {avatarError ? (
          <ErrorState
            message={avatarError}
            onRetry={() => {
              setAvatarError(null);
              setAvatarRefresh((request) => request + 1);
            }}
            retryLabel="Reload photo"
            style={styles.feedback}
            title="Photo unavailable"
          />
        ) : null}

        {profile?.bio ? (
          <Card style={styles.bioCard}>
            <Text style={[Typography.body, { color: theme.text }]}>
              {profile.bio}
            </Text>
          </Card>
        ) : null}

        <SectionHeading
          style={styles.sectionHeading}
          title="Travel statistics"
        />
        {statsLoading && !stats ? (
          <LoadingState label="Counting your trips…" style={styles.feedback} />
        ) : statsError && !stats ? (
          <ErrorState
            message={statsError}
            onRetry={retryStats}
            style={styles.feedback}
            title="Statistics unavailable"
          />
        ) : stats ? (
          <View style={styles.statsGrid}>
            <Card
              style={[
                styles.statTile,
                { backgroundColor: theme.accentSurface },
              ]}
            >
              <Stat
                icon={{ ios: "map.fill", android: "map", web: "map" }}
                label="Created"
                value={stats.tripsCreated}
              />
            </Card>
            <Card
              style={[
                styles.statTile,
                { backgroundColor: theme.accentSurface },
              ]}
            >
              <Stat
                icon={{ ios: "person.2.fill", android: "group", web: "group" }}
                label="Joined"
                value={stats.tripsJoined}
              />
            </Card>
            <Card
              style={[
                styles.statTile,
                { backgroundColor: theme.accentSurface },
              ]}
            >
              <Stat
                icon={{
                  ios: "checkmark.seal.fill",
                  android: "verified",
                  web: "verified",
                }}
                label="Completed"
                value={stats.completedTrips}
              />
            </Card>
          </View>
        ) : null}

        <SectionHeading
          style={styles.sectionHeading}
          title="Account & travel"
        />
        <Card style={styles.linksCard}>
          {profileLinks.map((item, index) => (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={item.label}
              key={item.label}
              onPress={() => router.push(item.path)}
              style={({ pressed }) => [
                styles.link,
                index < profileLinks.length - 1 && {
                  borderBottomColor: theme.border,
                  borderBottomWidth: StyleSheet.hairlineWidth,
                },
                pressed && { backgroundColor: theme.backgroundSelected },
              ]}
            >
              <View style={styles.linkLabel}>
                <View
                  style={[
                    styles.linkIcon,
                    { backgroundColor: theme.accentSurface },
                  ]}
                >
                  <SymbolView
                    name={item.icon}
                    size={18}
                    tintColor={theme.primary}
                  />
                </View>
                <View style={styles.linkCopy}>
                  <Text
                    style={[
                      Typography.body,
                      styles.linkTitle,
                      { color: theme.text },
                    ]}
                  >
                    {item.label}
                  </Text>
                  <Text
                    style={[Typography.caption, { color: theme.textSecondary }]}
                  >
                    {item.description}
                  </Text>
                </View>
              </View>
              <SymbolView
                name={{ ios: "chevron.right", android: "chevron_right" }}
                size={18}
                tintColor={theme.textMuted}
              />
            </Pressable>
          ))}
        </Card>

        {logoutError ? (
          <Text
            accessibilityRole="alert"
            style={[Typography.bodySmall, { color: theme.danger }]}
          >
            {logoutError}
          </Text>
        ) : null}
        <PrimaryButton
          onPress={() => setLogoutVisible(true)}
          style={styles.logoutButton}
          title="Log out"
          tone="danger"
        />
      </Animated.ScrollView>

      <ConfirmationDialog
        busy={isSigningOut}
        cancelLabel="Stay signed in"
        confirmLabel={isSigningOut ? "Signing out…" : "Log out"}
        destructive
        message="You will need to sign in again to access your trips."
        onCancel={() => setLogoutVisible(false)}
        onConfirm={() => void handleLogout()}
        title="Log out?"
        visible={logoutVisible}
      />
    </Screen>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: SymbolViewProps["name"];
  label: string;
  value: number;
}) {
  const theme = useTheme();
  return (
    <View style={styles.stat}>
      <SymbolView name={icon} size={17} tintColor={theme.primary} />
      <Text
        style={[Typography.title, styles.statValue, { color: theme.primary }]}
      >
        {value}
      </Text>
      <Text
        numberOfLines={1}
        style={[Typography.caption, { color: theme.textSecondary }]}
      >
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  scroll: { flex: 1 },
  content: {
    alignSelf: "center",
    gap: Spacing.three,
    maxWidth: 760,
    padding: Spacing.medium,
    paddingBottom: Spacing.five,
    width: "100%",
  },
  feedback: { marginVertical: Spacing.two },
  identityCard: {
    alignItems: "center",
    flexDirection: "column",
    gap: Spacing.three,
    marginTop: -48,
    padding: Spacing.three,
    paddingTop: 60,
    position: "relative",
  },
  avatarWrap: {
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    position: "absolute",
    top: -52,
    zIndex: 1,
  },
  heroSettingsButton: {
    alignItems: "center",
    backgroundColor: "rgba(255, 255, 255, 0.14)",
    borderColor: "rgba(255, 255, 255, 0.3)",
    borderRadius: Radii.pill,
    borderWidth: 1,
    height: 46,
    justifyContent: "center",
    width: 46,
  },
  avatarCamera: {
    alignItems: "center",
    borderRadius: 16,
    borderWidth: 2,
    bottom: 0,
    height: 32,
    justifyContent: "center",
    position: "absolute",
    right: 0,
    width: 32,
  },
  identityCopy: { alignItems: "center", minWidth: 0 },
  locationRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.one,
    marginTop: Spacing.two,
  },
  editButton: {
    alignSelf: "center",
    minWidth: 72,
    paddingHorizontal: Spacing.three,
  },
  bioCard: { padding: Spacing.three },
  sectionHeading: { marginBottom: -Spacing.one, marginTop: Spacing.two },
  statsGrid: { flexDirection: "row", gap: Spacing.two },
  statTile: {
    alignItems: "center",
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.three,
  },
  stat: { alignItems: "center", flex: 1, gap: Spacing.one },
  statValue: { fontSize: 20, lineHeight: 24 },
  linksCard: { overflow: "hidden", padding: 0 },
  link: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 68,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.small,
  },
  linkLabel: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: Spacing.three,
  },
  linkIcon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 36,
    justifyContent: "center",
    width: 36,
  },
  linkCopy: { flex: 1, gap: Spacing.half },
  linkTitle: { fontWeight: "600" },
  logoutButton: { marginTop: Spacing.two },
});
