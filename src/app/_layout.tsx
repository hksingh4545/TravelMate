import { Stack } from 'expo-router';

import { AuthProvider, useAuth } from '@/context/auth-context';
import { TravelProvider } from '@/context/travel-context';

function RootNavigator() {
  const { session, isLoading } = useAuth();
  const isAuthenticated = Boolean(session);

  return (
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="index" />
      <Stack.Protected
        guard={!isLoading && isAuthenticated}
        redirectTo={isLoading ? '/' : '/login'}
      >
        <Stack.Screen name="home" />
        <Stack.Screen name="trips" />
        <Stack.Screen name="trip-details" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="search" />
        <Stack.Screen name="saved" />
        <Stack.Screen name="profile" />
        <Stack.Screen name="places" />
        <Stack.Screen name="itinerary" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="create-trip" />
        <Stack.Screen name="help" />
        <Stack.Screen name="explore" />
        <Stack.Screen name="edit-trip" />
        <Stack.Screen name="edit-profile" />
        <Stack.Screen name="destination" />
        <Stack.Screen name="budget" />
      </Stack.Protected>
      <Stack.Protected
        guard={!isLoading && !isAuthenticated}
        redirectTo={isLoading ? '/' : '/home'}
      >
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="login" />
        <Stack.Screen name="signup" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <TravelProvider>
        <RootNavigator />
      </TravelProvider>
    </AuthProvider>
  );
}
