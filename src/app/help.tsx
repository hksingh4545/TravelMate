import { router } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui/design-system";
import { BottomTabInset, Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type Theme = ReturnType<typeof useTheme>;

const faqItems = [
  {
    question: "How do I update a trip?",
    answer:
      "Open Trips, select a trip, and choose Edit to update the destination, dates, or travelers.",
  },
  {
    question: "Can I remove a trip?",
    answer:
      "Open the trip to see its available management actions. Shared-trip permissions determine which actions are available.",
  },
  {
    question: "How do I track my budget?",
    answer:
      "Use the Budget tab to review your spending, category totals, and remaining balance for the selected trip.",
  },
  {
    question: "How do I invite someone to a trip?",
    answer:
      "Open a trip, expand the traveler panel, and use the invitation control if you have permission to invite members.",
  },
];

function createStyles(theme: Theme) {
  return StyleSheet.create({
    scroll: {
      flex: 1,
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
    headerBack: {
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
    content: {
      alignSelf: "center",
      gap: Spacing.three,
      maxWidth: 760,
      padding: Spacing.medium,
      paddingBottom: BottomTabInset + Spacing.five,
      width: "100%",
    },
    card: {
      gap: Spacing.three,
      padding: Spacing.three,
    },
    questionRow: {
      alignItems: "center",
      flexDirection: "row",
      gap: Spacing.two,
      justifyContent: "space-between",
      minHeight: 44,
    },
    question: {
      ...Typography.label,
      color: theme.text,
      flex: 1,
    },
    toggle: {
      alignItems: "center",
      justifyContent: "center",
      minHeight: 44,
      minWidth: 44,
    },
    answer: {
      ...Typography.body,
      color: theme.textSecondary,
      lineHeight: 23,
    },
    divider: {
      borderBottomColor: theme.divider,
      borderBottomWidth: StyleSheet.hairlineWidth,
    },
    contactCopy: {
      ...Typography.bodySmall,
      color: theme.textSecondary,
    },
  });
}

export default function HelpScreen() {
  const insets = useSafeAreaInsets();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const theme = useTheme();
  const styles = useMemo(() => createStyles(theme), [theme]);

  return (
    <Screen
      scroll
      contentContainerStyle={styles.content}
      scrollViewProps={{
        showsVerticalScrollIndicator: false,
        style: styles.scroll,
      }}
    >
      <View style={[styles.header, { paddingTop: insets.top + Spacing.two }]}>
        <Pressable
          accessibilityLabel="Go back"
          accessibilityRole="button"
          onPress={() => router.back()}
          style={styles.headerBack}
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
          Help &amp; Support
        </Text>
        <View style={styles.headerSpacer} />
      </View>

      <Card style={styles.card}>
        <SectionHeading title="Frequently asked" />
        {faqItems.map((item, index) => {
          const isOpen = openIndex === index;
          return (
            <View key={item.question}>
              {index > 0 ? <View style={styles.divider} /> : null}
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ expanded: isOpen }}
                onPress={() => setOpenIndex(isOpen ? null : index)}
                style={({ pressed }) => [
                  styles.questionRow,
                  pressed && { opacity: 0.72 },
                ]}
              >
                <Text style={styles.question}>{item.question}</Text>
                <View accessibilityElementsHidden style={styles.toggle}>
                  <SymbolView
                    name={
                      isOpen
                        ? {
                            ios: "chevron.up",
                            android: "expand_less",
                            web: "expand_less",
                          }
                        : {
                            ios: "chevron.down",
                            android: "expand_more",
                            web: "expand_more",
                          }
                    }
                    size={18}
                    tintColor={theme.primary}
                  />
                </View>
              </Pressable>
              {isOpen ? <Text style={styles.answer}>{item.answer}</Text> : null}
            </View>
          );
        })}
      </Card>

      <Card style={styles.card}>
        <SectionHeading
          title="Contact support"
          subtitle="We’re here to help with your next trip."
        />
        <Text style={styles.contactCopy}>
          Share a question or suggestion through the feedback form.
        </Text>
        <PrimaryButton
          title="Send Feedback"
          onPress={() => router.push("/feedback" as any)}
        />
      </Card>
    </Screen>
  );
}
