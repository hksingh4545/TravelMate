import { supabase } from '@/lib/supabase';
import { getAuthenticatedUserId } from '@/services/dataService';

export type TravelNotification = {
  id: string;
  userId: string;
  tripId: string | null;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  createdAt: string;
};

type NotificationRow = {
  id: string;
  user_id: string;
  trip_id: string | null;
  title: string;
  message: string;
  notification_type: string;
  is_read: boolean;
  created_at: string;
};

function mapNotification(row: NotificationRow): TravelNotification {
  return {
    id: row.id,
    userId: row.user_id,
    tripId: row.trip_id,
    title: row.title,
    message: row.message,
    type: row.notification_type,
    isRead: row.is_read,
    createdAt: row.created_at,
  };
}

const notificationColumns = 'id, user_id, trip_id, title, message, notification_type, is_read, created_at';

export async function fetchNotifications(): Promise<TravelNotification[]> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('notifications')
    .select(notificationColumns)
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) throw error;
  return (data as NotificationRow[]).map(mapNotification);
}

export async function markNotificationRead(notificationId: string): Promise<TravelNotification> {
  const userId = await getAuthenticatedUserId();
  const { data, error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('id', notificationId)
    .eq('user_id', userId)
    .select(notificationColumns)
    .single();

  if (error) throw error;
  return mapNotification(data as NotificationRow);
}

export async function markAllNotificationsRead(): Promise<void> {
  const userId = await getAuthenticatedUserId();
  const { error } = await supabase
    .from('notifications')
    .update({ is_read: true })
    .eq('user_id', userId)
    .eq('is_read', false);

  if (error) throw error;
}
