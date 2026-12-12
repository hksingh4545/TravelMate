import {
  TabList,
  TabSlot,
  TabTrigger,
  type TabListProps,
  type TabTriggerSlotProps,
  Tabs,
} from "expo-router/ui";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import {
  Pressable,
  StyleSheet,
  Text,
  View,
  type ViewProps,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { MaxContentWidth, Radii, Spacing, Typography } from "@/constants/theme";
import { useTheme } from "@/hooks/use-theme";

export default function AppTabs() {
  const theme = useTheme();

  return (
    <Tabs>
      <TabSlot style={[styles.slot, { backgroundColor: theme.background }]} />
      <TabList asChild>
        <TabBar>
          <TabTrigger name="home" href="/home" asChild>
            <TabButton
              icon={{ ios: "house.fill", android: "home", web: "home" }}
            >
              Home
            </TabButton>
          </TabTrigger>
          <TabTrigger name="trips" href="/trips" asChild>
            <TabButton
              icon={{
                ios: "suitcase.fill",
                android: "luggage",
                web: "luggage",
              }}
            >
              Trips
            </TabButton>
          </TabTrigger>
          <TabTrigger name="budget" href="/budget" asChild>
            <TabButton
              icon={{
                ios: "chart.bar.fill",
                android: "bar_chart",
                web: "bar_chart",
              }}
            >
              Finance
            </TabButton>
          </TabTrigger>
          <TabTrigger name="explore" href="/explore" asChild>
            <TabButton
              icon={{ ios: "safari.fill", android: "explore", web: "explore" }}
            >
              Explore
            </TabButton>
          </TabTrigger>
          <TabTrigger name="profile" href="/profile" asChild>
            <TabButton
              icon={{
                ios: "person.crop.circle.fill",
                android: "account_circle",
                web: "account_circle",
              }}
            >
              Profile
            </TabButton>
          </TabTrigger>
        </TabBar>
      </TabList>
    </Tabs>
  );
}

function TabBar({ children, ...props }: TabListProps & ViewProps) {
  const insets = useSafeAreaInsets();
  const theme = useTheme();

  return (
    <View
      {...props}
      style={[
        styles.tabBar,
        {
          backgroundColor: theme.surface,
          borderTopColor: theme.divider,
          paddingBottom: Math.max(insets.bottom, Spacing.two),
        },
      ]}
    >
      <View style={styles.tabBarContent}>{children}</View>
    </View>
  );
}

function TabButton({
  children,
  icon,
  isFocused,
  ...props
}: TabTriggerSlotProps & { icon: SymbolViewProps["name"] }) {
  const theme = useTheme();
  const { ref: _ref, ...pressableProps } = props as typeof props & {
    ref?: unknown;
  };

  return (
    <Pressable
      {...pressableProps}
      accessibilityRole="tab"
      accessibilityState={{ selected: isFocused }}
      style={({ pressed }) => [styles.tabButton, pressed && styles.pressed]}
    >
      <SymbolView
        name={icon}
        size={18}
        tintColor={isFocused ? theme.primary : theme.textSecondary}
        style={styles.tabIcon}
      />
      <Text
        numberOfLines={1}
        style={[
          Typography.caption,
          styles.tabLabel,
          { color: isFocused ? theme.primary : theme.textSecondary },
        ]}
      >
        {children}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  slot: {
    flex: 1,
  },
  tabBar: {
    position: "absolute",
    right: 0,
    bottom: 0,
    left: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: Radii.large,
    borderTopRightRadius: Radii.large,
    paddingHorizontal: Spacing.three,
    paddingTop: Spacing.two,
  },
  tabBarContent: {
    width: "100%",
    maxWidth: MaxContentWidth,
    alignSelf: "center",
    flexDirection: "row",
    justifyContent: "space-around",
    gap: Spacing.one,
  },
  tabButton: {
    minWidth: 48,
    minHeight: 48,
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: Spacing.one,
    paddingHorizontal: Spacing.one,
    paddingVertical: Spacing.one,
  },
  tabIcon: {
    width: 20,
    height: 20,
  },
  tabLabel: {
    fontWeight: "600",
  },
  pressed: {
    opacity: 0.75,
  },
});
