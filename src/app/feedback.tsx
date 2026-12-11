import { router } from "expo-router";
import { useRef, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
  Pressable,
} from "react-native";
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
import { submitUserFeedback } from "@/services/feedbackService";

const MAX_FEEDBACK_LENGTH = 2000;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const styles = StyleSheet.create({
  keyboardAvoiding: {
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
    paddingBottom: 120,
    width: "100%",
  },
  intro: {
    alignItems: "center",
    paddingHorizontal: Spacing.medium,
    paddingTop: Spacing.four,
  },
  illustration: {
    alignItems: "center",
    backgroundColor: "#E1EEF5",
    borderRadius: Radii.pill,
    height: 112,
    justifyContent: "center",
    marginBottom: Spacing.three,
    width: 112,
  },
  introTitle: {
    ...Typography.title,
    color: "#172B3A",
    fontSize: 21,
    lineHeight: 28,
    textAlign: "center",
  },
  introText: {
    ...Typography.body,
    color: "#687681",
    marginTop: Spacing.one,
    textAlign: "center",
  },
  form: {
    gap: Spacing.two,
  },
  feedbackInput: {
    minHeight: 180,
    paddingTop: Spacing.three,
    textAlignVertical: "top",
  },
  counter: {
    alignSelf: "flex-end",
  },
  submit: {
    borderRadius: Radii.pill,
  },
});

export default function FeedbackScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const theme = useTheme();
  const [email, setEmail] = useState(session?.user.email ?? "");
  const [feedback, setFeedback] = useState("");
  const [emailError, setEmailError] = useState<string | undefined>();
  const [feedbackError, setFeedbackError] = useState<string | undefined>();
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const requestInFlight = useRef(false);

  const handleSubmit = async () => {
    if (requestInFlight.current) return;

    const normalizedEmail = email.trim();
    const normalizedFeedback = feedback.trim();
    const nextEmailError = !normalizedEmail
      ? "Enter your email address."
      : normalizedEmail.length > 320 || !EMAIL_PATTERN.test(normalizedEmail)
        ? "Enter a valid email address."
        : undefined;
    const nextFeedbackError = !normalizedFeedback
      ? "Feedback is required."
      : normalizedFeedback.length > MAX_FEEDBACK_LENGTH
        ? `Feedback must be ${MAX_FEEDBACK_LENGTH} characters or fewer.`
        : undefined;

    setEmailError(nextEmailError);
    setFeedbackError(nextFeedbackError);
    setSubmitError(null);
    setSuccessMessage(null);
    if (nextEmailError || nextFeedbackError) return;

    requestInFlight.current = true;
    setIsSubmitting(true);
    try {
      await submitUserFeedback({
        email: normalizedEmail,
        feedback: normalizedFeedback,
      });
      setFeedback("");
      setSuccessMessage("Thank you. Your feedback has been submitted.");
    } catch {
      setSubmitError("Feedback could not be submitted. Please try again.");
    } finally {
      requestInFlight.current = false;
      setIsSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={styles.keyboardAvoiding}
    >
      <Screen
        scroll
        contentContainerStyle={styles.content}
        scrollViewProps={{
          keyboardDismissMode:
            Platform.OS === "ios" ? "interactive" : "on-drag",
          keyboardShouldPersistTaps: "handled",
          showsVerticalScrollIndicator: false,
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
            Feedback
          </Text>
          <View style={styles.headerSpacer} />
        </View>

        <View style={styles.intro}>
          <View style={styles.illustration}>
            <SymbolView
              name={{
                ios: "paperplane.fill",
                android: "send",
                web: "send",
              }}
              size={58}
              tintColor={theme.primary}
            />
          </View>
          <Text style={[styles.introTitle, { color: theme.text }]}>
            We’d love to hear from you!
          </Text>
          <Text style={[styles.introText, { color: theme.textSecondary }]}>
            Share your feedback, suggestions
            {"\n"}or report an issue.
          </Text>
        </View>

        {successMessage ? (
          <Text
            accessibilityRole="alert"
            style={[Typography.bodySmall, { color: theme.success }]}
          >
            {successMessage}
          </Text>
        ) : null}
        {submitError ? (
          <Text
            accessibilityRole="alert"
            style={[Typography.bodySmall, { color: theme.danger }]}
          >
            {submitError}
          </Text>
        ) : null}
        <View style={styles.form}>
          <TextInput
            autoCapitalize="none"
            autoComplete="email"
            error={emailError}
            keyboardType="email-address"
            label="Email"
            maxLength={320}
            onChangeText={(value) => {
              setEmail(value);
              setEmailError(undefined);
              setSubmitError(null);
              setSuccessMessage(null);
            }}
            textContentType="emailAddress"
            value={email}
          />
          <TextInput
            error={feedbackError}
            label="Feedback"
            maxLength={MAX_FEEDBACK_LENGTH}
            multiline
            onChangeText={(value) => {
              setFeedback(value);
              setFeedbackError(undefined);
              setSubmitError(null);
              setSuccessMessage(null);
            }}
            placeholder="Tell us what you think or how we can improve TravelMate."
            style={styles.feedbackInput}
            value={feedback}
          />
          <Text
            style={[
              Typography.caption,
              styles.counter,
              { color: theme.textMuted },
            ]}
          >
            {Array.from(feedback).length}/{MAX_FEEDBACK_LENGTH}
          </Text>
          <PrimaryButton
            disabled={isSubmitting}
            loading={isSubmitting}
            onPress={() => void handleSubmit()}
            style={styles.submit}
            title="Submit Feedback"
          />
        </View>
      </Screen>
    </KeyboardAvoidingView>
  );
}
