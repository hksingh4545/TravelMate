import * as Clipboard from "expo-clipboard";
import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  ConfirmationDialog,
  Screen,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTravel } from "@/context/travel-context";
import { useTheme } from "@/hooks/use-theme";
import { supabase } from "@/lib/supabase";

type PrivacyRowProps = {
  title: string;
  subtitle: string;
  icon: SymbolViewProps["name"];
  onPress: () => void;
  danger?: boolean;
};

function PrivacyRow({
  title,
  subtitle,
  icon,
  onPress,
  danger = false,
}: PrivacyRowProps) {
  const theme = useTheme();

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        { borderBottomColor: theme.divider },
        pressed && { backgroundColor: theme.backgroundSelected },
      ]}
    >
      <View
        style={[
          styles.icon,
          {
            backgroundColor: danger ? theme.dangerSurface : theme.accentSurface,
          },
        ]}
      >
        <SymbolView
          name={icon}
          size={20}
          tintColor={danger ? theme.danger : theme.primary}
        />
      </View>
      <View style={styles.rowCopy}>
        <Text
          style={[
            Typography.label,
            { color: danger ? theme.danger : theme.text },
          ]}
        >
          {title}
        </Text>
        <Text style={[Typography.bodySmall, { color: theme.textSecondary }]}>
          {subtitle}
        </Text>
      </View>
      <SymbolView
        name={{
          ios: "chevron.right",
          android: "chevron_right",
          web: "chevron_right",
        }}
        size={18}
        tintColor={theme.textMuted}
      />
    </Pressable>
  );
}

export default function PrivacyAndSecurityScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const { profile, session } = useAuth();
  const { trips, places, expenses } = useTravel();
  const [resetVisible, setResetVisible] = useState(false);
  const [deleteVisible, setDeleteVisible] = useState(false);
  const [visibilityVisible, setVisibilityVisible] = useState(false);
  const [dataVisible, setDataVisible] = useState(false);
  const [privacyVisible, setPrivacyVisible] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const exportData = useMemo(
    () => ({
      profile: profile
        ? {
            fullName: profile.full_name,
            bio: profile.bio,
            homeCity: profile.home_city,
          }
        : null,
      trips,
      places,
      expenses,
    }),
    [expenses, places, profile, trips],
  );

  const sendPasswordReset = async () => {
    const email = session?.user.email;
    if (!email) {
      setNotice("You must be signed in to reset your password.");
      setResetVisible(false);
      return;
    }
    setBusy(true);
    setNotice(null);
    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim());
      if (error) throw error;
      setNotice("Password reset instructions have been sent to your email.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Password reset could not be requested.",
      );
    } finally {
      setBusy(false);
      setResetVisible(false);
    }
  };

  const copyMyData = async () => {
    setBusy(true);
    setNotice(null);
    try {
      await Clipboard.setStringAsync(JSON.stringify(exportData, null, 2));
      setNotice("A copy of your available TravelMate data was copied.");
    } catch (error) {
      setNotice(
        error instanceof Error
          ? error.message
          : "Your data could not be copied.",
      );
    } finally {
      setBusy(false);
      setDataVisible(false);
    }
  };

  return (
    <Screen edges={["top", "left", "right"]} style={styles.screen}>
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
            Privacy &amp; Security
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <Card style={styles.card}>
          <PrivacyRow
            title="Account Security"
            subtitle="Manage your account security"
            icon={{ ios: "shield.fill", android: "shield", web: "shield" }}
            onPress={() => setResetVisible(true)}
          />
          <PrivacyRow
            title="Data Privacy"
            subtitle="Control your data and privacy"
            icon={{ ios: "lock.fill", android: "lock", web: "lock" }}
            onPress={() => setPrivacyVisible(true)}
          />
          <PrivacyRow
            title="Who Can See Your Profile"
            subtitle="Manage profile visibility"
            icon={{ ios: "eye.fill", android: "visibility", web: "visibility" }}
            onPress={() => setVisibilityVisible(true)}
          />
          <PrivacyRow
            title="Download Your Data"
            subtitle="Get a copy of your data"
            icon={{
              ios: "arrow.down.to.line",
              android: "download",
              web: "download",
            }}
            onPress={() => setDataVisible(true)}
          />
          <PrivacyRow
            danger
            title="Delete Account"
            subtitle="Permanent account deletion"
            icon={{ ios: "trash.fill", android: "delete", web: "delete" }}
            onPress={() => setDeleteVisible(true)}
          />
        </Card>

        {notice ? (
          <View
            style={[
              styles.notice,
              { backgroundColor: theme.infoSurface, borderColor: theme.border },
            ]}
          >
            <Text
              style={[Typography.bodySmall, { color: theme.onInfoSurface }]}
            >
              {notice}
            </Text>
          </View>
        ) : null}

        <View
          style={[
            styles.safetyNote,
            {
              backgroundColor: theme.neutralSurface,
              borderColor: theme.border,
            },
          ]}
        >
          <SymbolView
            name={{ ios: "info.circle.fill", android: "info", web: "info" }}
            size={19}
            tintColor={theme.primary}
          />
          <Text
            style={[
              Typography.bodySmall,
              styles.safetyText,
              { color: theme.textSecondary },
            ]}
          >
            Your data is protected through authenticated access and trip-level
            permissions.
          </Text>
        </View>
      </ScrollView>

      <ConfirmationDialog
        busy={busy}
        cancelLabel="Cancel"
        confirmLabel="Send reset email"
        message="We’ll send a password reset link to your account email."
        onCancel={() => setResetVisible(false)}
        onConfirm={() => void sendPasswordReset()}
        title="Reset account password?"
        visible={resetVisible}
      />
      <ConfirmationDialog
        cancelLabel="Keep account"
        confirmLabel="Open feedback"
        message="Account deletion is not available automatically in this app. Open Feedback to request account deletion from support."
        onCancel={() => setDeleteVisible(false)}
        onConfirm={() => {
          setDeleteVisible(false);
          router.push("/feedback");
        }}
        title="Request account deletion?"
        visible={deleteVisible}
      />
      <ConfirmationDialog
        cancelLabel="Close"
        confirmLabel="Edit profile"
        message="Your public profile fields are visible to eligible trip members according to active trip membership. Private account fields remain restricted."
        onCancel={() => setVisibilityVisible(false)}
        onConfirm={() => {
          setVisibilityVisible(false);
          router.push("/edit-profile");
        }}
        title="Profile visibility"
        visible={visibilityVisible}
      />
      <ConfirmationDialog
        busy={busy}
        cancelLabel="Cancel"
        confirmLabel="Copy data"
        message="Copy your currently loaded profile, trips, saved places, and expenses to the clipboard."
        onCancel={() => setDataVisible(false)}
        onConfirm={() => void copyMyData()}
        title="Copy your data?"
        visible={dataVisible}
      />
      <ConfirmationDialog
        cancelLabel="Close"
        confirmLabel="Manage profile"
        message="TravelMate uses authenticated access and shared-trip permissions. You can manage profile fields and saved places from your account."
        onCancel={() => setPrivacyVisible(false)}
        onConfirm={() => {
          setPrivacyVisible(false);
          router.push("/edit-profile");
        }}
        title="Data privacy"
        visible={privacyVisible}
      />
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
  card: {
    gap: 0,
    overflow: "hidden",
    padding: 0,
  },
  row: {
    alignItems: "center",
    borderBottomWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    gap: Spacing.three,
    minHeight: 74,
    paddingHorizontal: Spacing.three,
    paddingVertical: Spacing.small,
  },
  icon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 40,
    justifyContent: "center",
    width: 40,
  },
  rowCopy: {
    flex: 1,
    gap: Spacing.half,
  },
  notice: {
    borderRadius: Radii.control,
    borderWidth: 1,
    padding: Spacing.three,
  },
  safetyNote: {
    alignItems: "flex-start",
    borderRadius: Radii.control,
    borderWidth: 1,
    flexDirection: "row",
    gap: Spacing.two,
    padding: Spacing.three,
  },
  safetyText: {
    flex: 1,
  },
});
