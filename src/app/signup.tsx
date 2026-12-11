import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  PrimaryButton,
  Screen,
  TextInput,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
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
  content: {
    alignSelf: "center",
    gap: Spacing.three,
    maxWidth: 760,
    padding: Spacing.medium,
    width: "100%",
  },
  form: {
    alignSelf: "center",
    gap: Spacing.two,
    width: "100%",
  },
  brandBlock: {
    alignItems: "center",
    paddingTop: Spacing.four,
  },
  brandName: {
    ...Typography.display,
    fontSize: 28,
  },
  subtitle: {
    ...Typography.body,
    marginTop: Spacing.one,
    textAlign: "center",
  },
  message: {
    ...Typography.bodySmall,
  },
  submit: {
    borderRadius: Radii.pill,
  },
  signinRow: {
    alignItems: "center",
    flexDirection: "row",
    justifyContent: "center",
  },
  signinText: {
    ...Typography.bodySmall,
  },
  signinLink: {
    ...Typography.label,
  },
});

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to create your account. Please try again.";
}

export default function SignupScreen() {
  const insets = useSafeAreaInsets();
  const { signUp } = useAuth();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const theme = useTheme();

  const handleSignup = async () => {
    setError(null);
    setNotice(null);

    if (!fullName.trim() || !email.trim() || !password) {
      setError("Enter your name, email, and password.");
      return;
    }
    if (password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }

    setIsSubmitting(true);
    try {
      const signedIn = await signUp(email, password, fullName);
      if (signedIn) {
        router.replace("/home" as any);
      } else {
        setNotice(
          "Account created. Check your email to confirm your address, then sign in.",
        );
      }
    } catch (signUpError) {
      setError(getErrorMessage(signUpError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{
        keyboardShouldPersistTaps: "handled",
        showsVerticalScrollIndicator: false,
        style: styles.scroll,
      }}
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
          Create Account
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <View style={styles.brandBlock}>
        <SymbolView
          name={{
            ios: "mountain.2.fill",
            android: "landscape",
            web: "landscape",
          }}
          size={42}
          tintColor={theme.primary}
        />
        <Text
          accessibilityRole="header"
          style={[styles.brandName, { color: theme.text }]}
        >
          TravelMate
        </Text>
        <Text style={[styles.subtitle, { color: theme.textSecondary }]}>
          Start planning your adventures
        </Text>
      </View>

      <View style={styles.form}>
        <TextInput
          autoComplete="name"
          leadingElement={
            <SymbolView
              name={{ ios: "person", android: "person", web: "person" }}
              size={19}
              tintColor={theme.textSecondary}
            />
          }
          onChangeText={setFullName}
          placeholder="Full Name"
          value={fullName}
        />
        <TextInput
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
          leadingElement={
            <SymbolView
              name={{ ios: "envelope", android: "mail", web: "mail" }}
              size={19}
              tintColor={theme.textSecondary}
            />
          }
          onChangeText={setEmail}
          placeholder="Email Address"
          value={email}
        />
        <TextInput
          autoCapitalize="none"
          autoComplete="new-password"
          leadingElement={
            <SymbolView
              name={{ ios: "lock", android: "lock", web: "lock" }}
              size={19}
              tintColor={theme.textSecondary}
            />
          }
          onChangeText={setPassword}
          placeholder="Password"
          secureTextEntry
          value={password}
        />
        {error ? (
          <Text
            accessibilityRole="alert"
            style={[styles.message, { color: theme.danger }]}
          >
            {error}
          </Text>
        ) : null}
        {notice ? (
          <Text
            accessibilityRole="alert"
            style={[styles.message, { color: theme.success }]}
          >
            {notice}
          </Text>
        ) : null}
        <PrimaryButton
          disabled={isSubmitting}
          loading={isSubmitting}
          onPress={() => void handleSignup()}
          style={styles.submit}
          title={isSubmitting ? "Creating account…" : "Create account"}
        />
        <View style={styles.signinRow}>
          <Text style={[styles.signinText, { color: theme.text }]}>
            Already have an account?{" "}
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace("/login" as any)}
          >
            <Text style={[styles.signinLink, { color: theme.primary }]}>
              Sign In
            </Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}
