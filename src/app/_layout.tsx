import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { BottomTabBar } from "@/components/travel-ui";
import { AuthProvider, useAuth } from "@/context/auth-context";
import { TravelProvider } from "@/context/travel-context";
import { useColorScheme } from "@/hooks/use-color-scheme";

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const isAuthenticated = Boolean(session);
  const colorScheme = useColorScheme();

  return (
    <View style={{ flex: 1 }}>
      <StatusBar
        hidden={false}
        style={colorScheme === "dark" ? "light" : "dark"}
      />
      <Stack
        screenOptions={{ headerShown: false, animation: "slide_from_right" }}
      >
        <Stack.Screen name="index" />
        <Stack.Protected
          guard={!isLoading && isAuthenticated}
          redirectTo={isLoading ? "/" : "/login"}
        >
          <Stack.Screen name="(authenticated)" />
          <Stack.Screen name="trip-details" />
          <Stack.Screen name="trip-members" />
          <Stack.Screen name="invite-members" />
          <Stack.Screen name="invitations" />
          <Stack.Screen name="accept-invitation" />
          <Stack.Screen name="settings" />
          <Stack.Screen name="privacy-and-security" />
          <Stack.Screen name="about-travelmate" />
          <Stack.Screen name="language-and-currency" />
          <Stack.Screen name="search" />
          <Stack.Screen name="saved" />
          <Stack.Screen name="places" />
          <Stack.Screen name="itinerary" />
          <Stack.Screen name="itinerary-day-details" />
          <Stack.Screen name="add-activity" />
          <Stack.Screen name="notifications" />
          <Stack.Screen name="create-trip" />
          <Stack.Screen name="help" />
          <Stack.Screen name="edit-trip" />
          <Stack.Screen name="edit-profile" />
          <Stack.Screen name="destination" />
          <Stack.Screen name="feedback" />
          <Stack.Screen name="add-expense" />
          <Stack.Screen name="budget-details" />
          <Stack.Screen name="trip-budget" />
          <Stack.Screen name="all-expenses" />
          <Stack.Screen name="expense-details" />
          <Stack.Screen name="expense-categories" />
        </Stack.Protected>
        <Stack.Protected
          guard={!isLoading && !isAuthenticated}
          redirectTo={isLoading ? "/" : "/home"}
        >
          <Stack.Screen name="onboarding" />
          <Stack.Screen name="login" />
          <Stack.Screen name="signup" />
        </Stack.Protected>
      </Stack>
      {!isLoading && isAuthenticated ? <BottomTabBar /> : null}
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <SafeAreaProvider>
        <TravelProvider>
          <RootNavigator />
        </TravelProvider>
      </SafeAreaProvider>
    </AuthProvider>
  );
}
