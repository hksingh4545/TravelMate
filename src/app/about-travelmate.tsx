import Constants from "expo-constants";
import { router } from "expo-router";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { useState } from "react";
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  Card,
  PrimaryButton,
  Screen,
  SectionHeading,
} from "@/components/ui/design-system";
import { Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

type LegalDocument = "privacy" | "terms" | "licenses";

const legalContent: Record<LegalDocument, { title: string; body: string }> = {
  privacy: {
    title: "Privacy Policy",
    body: "TravelMate uses authenticated account access, trip membership permissions, and Supabase storage for profile, itinerary, place, and finance data. Profile photos and private account fields are restricted according to the app’s authorization rules. Trip members can access only information permitted by active membership and trip permissions.",
  },
  terms: {
    title: "Terms of Service",
    body: "TravelMate is intended to help users plan and collaborate on trips. You remain responsible for the accuracy of trips, activities, expenses, and shared content. Use the app lawfully and respect the permissions and privacy of other trip members.",
  },
  licenses: {
    title: "Open Source Licenses",
    body: "TravelMate uses React, React Native, Expo, Expo Router, Expo Web Browser, Supabase, and supporting open-source packages. Their licenses are included with the respective upstream packages and package distributions.",
  },
};

export default function AboutTravelMateScreen() {
  const insets = useSafeAreaInsets();
  const theme = useTheme();
  const [document, setDocument] = useState<LegalDocument | null>(null);
  const version = Constants.expoConfig?.version ?? "1.0.0";

  const openDocument = (value: LegalDocument) => setDocument(value);

  const links: {
    title: string;
    icon: SymbolViewProps["name"];
    document: LegalDocument;
  }[] = [
    {
      title: "Privacy Policy",
      icon: { ios: "lock.doc.fill", android: "policy", web: "policy" },
      document: "privacy",
    },
    {
      title: "Terms of Service",
      icon: {
        ios: "checkmark.shield.fill",
        android: "verified_user",
        web: "verified_user",
      },
      document: "terms",
    },
    {
      title: "Open Source Licenses",
      icon: { ios: "info.circle.fill", android: "source", web: "source" },
      document: "licenses",
    },
  ];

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
            styles.hero,
            {
              backgroundColor: theme.header,
              paddingTop: insets.top + Spacing.two,
            },
          ]}
        >
          <View style={styles.heroHeader}>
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
            <Text accessibilityRole="header" style={styles.heroTitle}>
              About TravelMate
            </Text>
            <View style={styles.headerSpacer} />
          </View>

          <View style={styles.brandBlock}>
            <View style={styles.brandMark}>
              <SymbolView
                name={{
                  ios: "mountain.2.fill",
                  android: "landscape",
                  web: "landscape",
                }}
                size={42}
                tintColor={theme.onPrimary}
              />
            </View>
            <View>
              <Text style={styles.brandName}>TravelMate</Text>
              <Text style={styles.brandTagline}>
                Plan · Explore · Travel More
              </Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionHeading title="App Information" />
          <Card style={styles.infoCard}>
            <View style={styles.infoRow}>
              <Text
                style={[
                  Typography.body,
                  styles.infoLabel,
                  { color: theme.text },
                ]}
              >
                Version
              </Text>
              <Text style={[Typography.body, { color: theme.primary }]}>
                {version}
              </Text>
            </View>
            <View style={[styles.infoRow, { borderTopColor: theme.divider }]}>
              <Text
                style={[
                  Typography.body,
                  styles.infoLabel,
                  { color: theme.text },
                ]}
              >
                Built with
              </Text>
              <Text style={[Typography.body, { color: theme.primary }]}>
                React Native &amp; Expo
              </Text>
            </View>
          </Card>
        </View>

        <View style={styles.section}>
          <SectionHeading title="Links" />
          <Card style={styles.linksCard}>
            {links.map((link, index) => (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={link.title}
                key={link.document}
                onPress={() => openDocument(link.document)}
                style={({ pressed }) => [
                  styles.linkRow,
                  index < links.length - 1 && {
                    borderBottomColor: theme.divider,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                  },
                  pressed && { backgroundColor: theme.backgroundSelected },
                ]}
              >
                <View
                  style={[
                    styles.linkIcon,
                    { backgroundColor: theme.accentSurface },
                  ]}
                >
                  <SymbolView
                    name={link.icon}
                    size={19}
                    tintColor={theme.primary}
                  />
                </View>
                <Text
                  style={[
                    Typography.label,
                    styles.linkTitle,
                    { color: theme.text },
                  ]}
                >
                  {link.title}
                </Text>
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
            ))}
          </Card>
        </View>

        <Text
          style={[
            Typography.caption,
            styles.footer,
            { color: theme.textSecondary },
          ]}
        >
          Made with care for travelers like you
        </Text>
      </ScrollView>

      <Modal
        animationType="fade"
        onRequestClose={() => setDocument(null)}
        transparent
        visible={document !== null}
      >
        <View
          style={[styles.modalBackdrop, { backgroundColor: theme.overlay }]}
        >
          <Card style={styles.modalCard}>
            <SectionHeading
              title={document ? legalContent[document].title : ""}
              subtitle="TravelMate"
            />
            <Text style={[Typography.body, { color: theme.textSecondary }]}>
              {document ? legalContent[document].body : ""}
            </Text>
            <PrimaryButton onPress={() => setDocument(null)} title="Close" />
          </Card>
        </View>
      </Modal>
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
  hero: {
    borderBottomLeftRadius: Radii.hero,
    borderBottomRightRadius: Radii.hero,
    marginHorizontal: -Spacing.medium,
    marginTop: -Spacing.medium,
    minHeight: 210,
    overflow: "hidden",
  },
  heroHeader: {
    alignItems: "center",
    flexDirection: "row",
    minHeight: 64,
    paddingHorizontal: Spacing.three,
  },
  backButton: {
    alignItems: "center",
    height: 44,
    justifyContent: "center",
    width: 44,
  },
  heroTitle: {
    ...Typography.title,
    color: "#FFFFFF",
    flex: 1,
    fontSize: 20,
    textAlign: "center",
  },
  headerSpacer: {
    width: 44,
  },
  brandBlock: {
    alignItems: "center",
    flex: 1,
    flexDirection: "row",
    gap: Spacing.three,
    paddingHorizontal: Spacing.four,
    paddingVertical: Spacing.four,
  },
  brandMark: {
    alignItems: "center",
    backgroundColor: "#2675A6",
    borderColor: "rgba(255,255,255,0.35)",
    borderRadius: Radii.pill,
    borderWidth: 2,
    height: 72,
    justifyContent: "center",
    width: 72,
  },
  brandName: {
    ...Typography.display,
    color: "#FFFFFF",
  },
  brandTagline: {
    ...Typography.bodySmall,
    color: "rgba(255,255,255,0.82)",
    marginTop: Spacing.half,
  },
  section: {
    gap: Spacing.two,
  },
  infoCard: {
    gap: 0,
    padding: 0,
  },
  infoRow: {
    alignItems: "center",
    borderTopWidth: StyleSheet.hairlineWidth,
    flexDirection: "row",
    justifyContent: "space-between",
    minHeight: 56,
    paddingHorizontal: Spacing.three,
  },
  infoLabel: {
    fontWeight: "600",
  },
  linksCard: {
    gap: 0,
    overflow: "hidden",
    padding: 0,
  },
  linkRow: {
    alignItems: "center",
    flexDirection: "row",
    gap: Spacing.three,
    minHeight: 64,
    paddingHorizontal: Spacing.three,
  },
  linkIcon: {
    alignItems: "center",
    borderRadius: Radii.pill,
    height: 38,
    justifyContent: "center",
    width: 38,
  },
  linkTitle: {
    flex: 1,
  },
  footer: {
    marginTop: Spacing.two,
    textAlign: "center",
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
});
