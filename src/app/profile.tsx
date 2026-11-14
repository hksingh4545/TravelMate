import { router } from 'expo-router';
import { useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { BottomTabBar, ConfirmationModal } from '@/components/travel-ui';
import { useAuth } from '@/context/auth-context';

export default function ProfileScreen() {
  const { profile, profileError, session, signOut } = useAuth();
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [logoutError, setLogoutError] = useState<string | null>(null);
  const [isSigningOut, setIsSigningOut] = useState(false);
  const email = session?.user.email ?? '';
  const name =
    profile?.full_name ||
    (typeof session?.user.user_metadata?.full_name === 'string'
      ? session.user.user_metadata.full_name
      : email.split('@')[0]) ||
    'Traveler';

  const handleLogout = async () => {
    setLogoutError(null);
    setIsSigningOut(true);
    try {
      await signOut();
      setLogoutVisible(false);
      router.replace('/login' as any);
    } catch (error) {
      setLogoutError(error instanceof Error ? error.message : 'Unable to log out. Please try again.');
    } finally {
      setIsSigningOut(false);
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <Text style={styles.title}>Profile</Text>
        <View style={styles.userCard}>
          {profile?.avatar_url ? (
            <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
          ) : (
            <View style={styles.avatar}><Text style={styles.avatarText}>{name.slice(0, 2).toUpperCase()}</Text></View>
          )}
          <View>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.email}>{email}</Text>
          </View>
        </View>
        {profileError ? <Text accessibilityRole="alert" style={styles.error}>Profile sync failed: {profileError}</Text> : null}

        {[
          ['My Trips', '/trips'],
          ['Saved Places', '/saved'],
          ['Budget Tracker', '/budget'],
          ['Notifications', '/notifications'],
          ['Settings', '/settings'],
          ['Help & Support', '/help'],
        ].map(([label, path]) => (
          <View key={String(label)} style={styles.menuItem}>
            <Text style={styles.menuText}>{String(label)}</Text>
            <Text onPress={() => router.push(String(path) as any)} style={styles.arrow}>›</Text>
          </View>
        ))}

        <Pressable
          accessibilityRole="button"
          onPress={() => setLogoutVisible(true)}
          disabled={isSigningOut}
          style={styles.logoutButton}
        >
          <Text style={styles.logoutText}>{isSigningOut ? 'Signing out…' : 'Log Out'}</Text>
        </Pressable>
        {logoutError ? <Text accessibilityRole="alert" style={styles.error}>{logoutError}</Text> : null}
      </ScrollView>
      <BottomTabBar active="profile" />
      <ConfirmationModal
        visible={logoutVisible}
        title="Log out?"
        message="You will need to sign in again to access your trips."
        primaryText={isSigningOut ? 'Signing out…' : 'Log Out'}
        secondaryText="Cancel"
        onPrimary={() => void handleLogout()}
        onSecondary={() => setLogoutVisible(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#F8FAFC' },
  content: { padding: 20, paddingBottom: 110 },
  title: { fontSize: 28, fontWeight: '700', color: '#101828', marginBottom: 20 },
  userCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#fff', borderRadius: 18, borderWidth: 1, borderColor: '#E5E7EB', padding: 18, marginBottom: 18 },
  avatar: { width: 54, height: 54, borderRadius: 27, backgroundColor: '#EAF2FF', justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  avatarImage: { width: 54, height: 54, borderRadius: 27, marginRight: 14, backgroundColor: '#EAF2FF' },
  avatarText: { color: '#155EEF', fontWeight: '700', fontSize: 18 },
  name: { fontSize: 18, fontWeight: '700', color: '#101828' },
  email: { color: '#667085', marginTop: 4 },
  menuItem: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#E5E7EB', paddingHorizontal: 16, paddingVertical: 14, marginBottom: 12 },
  menuText: { fontSize: 16, fontWeight: '600', color: '#101828' },
  arrow: { fontSize: 24, color: '#667085' },
  logoutButton: { backgroundColor: '#fff', borderRadius: 14, borderWidth: 1, borderColor: '#FDA29B', paddingVertical: 14, alignItems: 'center', marginTop: 8 },
  logoutText: { fontSize: 16, fontWeight: '700', color: '#B42318' },
  error: { color: '#B42318', lineHeight: 20, marginBottom: 14 },
});
