import { router } from "expo-router";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { SymbolView } from "expo-symbols";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  PrimaryButton,
  ParallaxImage,
  Screen,
  TextInput,
  usePhotoHeaderScroll,
} from "@/components/ui/design-system";
import { DestinationImage } from "@/components/destination-image";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useAuth } from "@/context/auth-context";
import { useTheme } from "@/hooks/use-theme";

function createStyles(theme: ReturnType<typeof useTheme>) {
  return StyleSheet.create({
    content: {
      flexGrow: 1,
      width: "100%",
    },
    hero: {
      alignItems: "center",
      alignSelf: "center",
      justifyContent: "center",
      maxWidth: 760,
      minHeight: 300,
      overflow: "hidden",
      position: "relative",
      width: "100%",
    },
    heroImage: {
      ...StyleSheet.absoluteFill,
    },
    heroScrim: {
      ...StyleSheet.absoluteFill,
      backgroundColor: "rgba(246,243,236,0.18)",
    },
    brandBlock: {
      alignItems: "center",
    },
    brandMark: {
      alignItems: "center",
      marginBottom: Spacing.two,
    },
    brandName: {
      ...Typography.display,
      color: theme.header,
      fontSize: 32,
    },
    subtitle: {
      ...Typography.body,
      color: theme.textSecondary,
      marginTop: Spacing.one,
    },
    form: {
      alignSelf: "center",
      gap: Spacing.two,
      maxWidth: 760,
      paddingHorizontal: Spacing.medium,
      paddingTop: Spacing.two,
      width: "100%",
    },
    title: {
      ...Typography.headline,
    },
    error: {
      ...Typography.bodySmall,
    },
    signupRow: {
      alignItems: "center",
      flexDirection: "row",
      justifyContent: "center",
      marginTop: Spacing.two,
    },
    signupText: {
      ...Typography.bodySmall,
      color: theme.text,
    },
    signupLink: {
      ...Typography.label,
      color: theme.primary,
    },
    submit: {
      borderRadius: Radii.pill,
    },
  });
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "Unable to sign in. Please try again.";
}

export default function LoginScreen() {
  const insets = useSafeAreaInsets();
  const { profileError, session, signIn } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const theme = useTheme();
  const styles = createStyles(theme);
  const { scrollOffset, onScroll } = usePhotoHeaderScroll();

  const handleLogin = async () => {
    setError(null);
    if (!email.trim() || !password) {
      setError("Enter your email and password.");
      return;
    }

    setIsSubmitting(true);
    try {
      await signIn(email, password);
      router.replace("/home" as any);
    } catch (signInError) {
      setError(getErrorMessage(signInError));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Screen
      scroll
      contentContainerStyle={[
        styles.content,
        { paddingBottom: insets.bottom + Spacing.four },
      ]}
      collapsibleHeader={{ title: "TravelMate", scrollOffset }}
      scrollViewProps={{
        keyboardShouldPersistTaps: "handled",
        showsVerticalScrollIndicator: false,
        onScroll,
        scrollEventThrottle: 16,
      }}
    >
      <View style={styles.hero}>
        <ParallaxImage
          height={300}
          scrollOffset={scrollOffset}
          style={StyleSheet.absoluteFill}
        >
          <DestinationImage
            accessibilityLabel="Mountain travel landscape"
            source="https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=1200&q=80"
            style={styles.heroImage}
            variant="destination"
          />
        </ParallaxImage>
        <View pointerEvents="none" style={styles.heroScrim} />
        <View style={styles.brandBlock}>
          <View style={styles.brandMark}>
            <SymbolView
              name={{
                ios: "mountain.2.fill",
                android: "landscape",
                web: "landscape",
              }}
              size={42}
              tintColor={theme.primary}
            />
          </View>
          <Text accessibilityRole="header" style={styles.brandName}>
            TravelMate
          </Text>
          <Text style={styles.subtitle}>Your next adventure awaits</Text>
        </View>
      </View>

      <View style={styles.form}>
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
          autoComplete="password"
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
            style={[styles.error, { color: theme.danger }]}
          >
            {error}
          </Text>
        ) : null}
        {!session && profileError ? (
          <Text
            accessibilityRole="alert"
            style={[styles.error, { color: theme.danger }]}
          >
            Could not restore the saved session: {profileError}
          </Text>
        ) : null}
        <PrimaryButton
          disabled={isSubmitting}
          loading={isSubmitting}
          onPress={() => void handleLogin()}
          style={styles.submit}
          title={isSubmitting ? "Signing in…" : "Sign in"}
        />
        <View style={styles.signupRow}>
          <Text style={styles.signupText}>{"Don't have an account? "}</Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push("/signup" as any)}
          >
            <Text style={styles.signupLink}>Sign Up</Text>
          </Pressable>
        </View>
      </View>
    </Screen>
  );
}
