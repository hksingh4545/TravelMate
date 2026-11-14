import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { PrimaryButton } from '@/components/travel-ui';
import { useTravel } from '@/context/travel-context';
import { formatDate } from '@/data/travelData';

export default function NotificationsScreen() {
  const { notifications, notificationsState, refreshNotifications, markNotificationRead, markAllNotificationsRead } = useTravel();
  const [actionError, setActionError] = useState<string | null>(null);

  const handleMarkAllRead = async () => {
    setActionError(null);
    try {
      await markAllNotificationsRead();
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Notifications could not be updated.');
    }
  };

  const handleNotificationPress = async (notificationId: string, tripId: string | null, isRead: boolean) => {
    setActionError(null);
    try {
      if (!isRead) await markNotificationRead(notificationId);
      if (tripId) {
        router.push({ pathname: '/trip-details' as any, params: { tripId } });
      }
    } catch (error) {
      setActionError(error instanceof Error ? error.message : 'Notification could not be updated.');
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView contentContainerStyle={styles.content}>
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} style={styles.backButton}>
            <Text style={styles.backText}>←</Text>
          </Pressable>
          <Text style={styles.title}>Notifications</Text>
        </View>

        <PrimaryButton title="Mark All as Read" onPress={() => void handleMarkAllRead()} style={styles.markAllButton} />

        {notificationsState.loading ? <Text style={styles.noticeText}>Loading notifications…</Text> : null}
        {notificationsState.error ? (
          <View style={styles.notice}>
            <Text accessibilityRole="alert" style={styles.errorText}>{notificationsState.error}</Text>
            <PrimaryButton title="Retry" onPress={() => void refreshNotifications().catch(() => undefined)} />
          </View>
        ) : null}
        {actionError ? <Text accessibilityRole="alert" style={styles.errorText}>{actionError}</Text> : null}
        {!notificationsState.loading && !notificationsState.error && notifications.length === 0 ? (
          <View style={styles.notice}><Text style={styles.noticeText}>You’re all caught up. No notifications yet.</Text></View>
        ) : null}
        {notifications.map((notification) => (
          <Pressable
            key={notification.id}
            onPress={() => void handleNotificationPress(notification.id, notification.tripId, notification.isRead)}
            style={[styles.notice, !notification.isRead && styles.noticeUnread]}
          >
            <Text style={styles.noticeTitle}>{notification.title}</Text>
            <Text style={styles.noticeText}>{notification.message}</Text>
            <Text style={styles.noticeTime}>{formatDate(notification.createdAt)}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  backButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#EAF2FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  backText: { fontSize: 24, color: '#155EEF', fontWeight: '700' },
  title: { fontSize: 24, fontWeight: '700', color: '#101828' },
  markAllButton: { marginBottom: 16 },
  notice: {
    backgroundColor: '#fff',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#E5E7EB',
    padding: 16,
    marginBottom: 12,
  },
  noticeUnread: {
    borderColor: '#C7D2FE',
    backgroundColor: '#F8FAFF',
  },
  noticeTitle: { fontSize: 16, fontWeight: '700', color: '#101828' },
  noticeText: { marginTop: 6, color: '#475467' },
  noticeTime: { marginTop: 8, color: '#667085', fontSize: 12 },
  errorText: { color: '#B42318', marginBottom: 10 },
});
