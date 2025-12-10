import { View, FlatList, TouchableOpacity, StyleSheet, RefreshControl } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import Text from '../components/Text';
import Avatar from '../components/Avatar';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDistanceToNow } from 'date-fns';

// Notification data payloads
interface NotificationData {
  duel_id?: string;
  user_id?: string;
  feed_event_id?: string;
  check_in_id?: string;
  [key: string]: string | undefined;
}

type Notification = {
  id: string;
  type: string;
  title: string;
  body: string;
  data: NotificationData;
  read: boolean;
  created_at: string;
};

function NotificationsScreen() {
  const { theme } = useTheme();
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetchNotifications = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .eq('recipient_id', user.id)
        .order('created_at', { ascending: false })
        .limit(50);

      if (error) throw error;
      setNotifications(data || []);
    } catch (error) {
      debugError('Error fetching notifications:', error);
    }
  };

  const markAsRead = async (notificationId: string) => {
    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId);

      setNotifications(prev =>
        prev.map(n => (n.id === notificationId ? { ...n, read: true } : n))
      );
    } catch (error) {
      debugError('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('recipient_id', user.id)
        .eq('read', false);

      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (error) {
      debugError('Error marking all as read:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

  useEffect(() => {
    fetchNotifications();
  }, []);

  const getIcon = (type: string) => {
    switch (type) {
      case 'reaction':
        return 'flame';
      case 'comment':
        return 'chatbubble';
      case 'duel_accepted':
        return 'checkmark-circle';
      case 'duel_completed':
        return 'trophy';
      case 'duel_invite':
        return 'shield';
      case 'opponent_checked_in':
        return 'camera';
      case 'truce_request':
        return 'flag';
      case 'friend_request':
        return 'person-add';
      case 'friend_accepted':
        return 'people';
      case 'nudge':
        return 'notifications';
      default:
        return 'notifications';
    }
  };

  const handleNotificationPress = async (notification: Notification) => {
    debugLog('Notification pressed:', notification.type, notification.data);
    
    // Mark as read
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    // Use data.type if type is general
    const notifType = notification.data?.type || notification.type;
    
    // Navigate based on type
    switch (notifType) {
      case 'duel_accepted':
      case 'duel_completed':
      case 'opponent_checked_in':
      case 'truce_request':
      case 'duel_invite':
      case 'nudge':
        if (notification.data?.duel_id) {
          debugLog('Navigating to duel:', notification.data.duel_id);
          router.push(`/duel/${notification.data.duel_id}` as any);
        }
        break;
        
      case 'reaction':
      case 'comment':
        // Navigate to feed tab
        router.push('/feed' as any);
        break;
        
      case 'friend_request':
      case 'friend_accepted':
        debugLog('Navigating to home with friends modal');
        router.push({ pathname: '/(tabs)', params: { openFriends: 'true' } } as any);
        break;
        
      default:
        debugLog('Default navigation to home, type:', notifType);
        router.push('/' as any);
        break;
    }
  };

  const renderNotification = ({ item }: { item: Notification }) => {
    const timeAgo = formatDistanceToNow(new Date(item.created_at), { addSuffix: true });

    return (
      <TouchableOpacity
        onPress={() => handleNotificationPress(item)}
        style={[styles.notification, !item.read && styles.unread]}
      >
        <View style={[styles.iconContainer, { backgroundColor: theme.primary }]}>
          <Ionicons name={getIcon(item.type)} size={20} color="white" />
        </View>
        <View style={styles.notificationContent}>
          <Text variant="body" weight="semibold">{item.title}</Text>
          <Text variant="body" color="secondary" style={{ marginTop: 4 }}>
            {item.body}
          </Text>
          <Text variant="caption" color="secondary" style={{ marginTop: 8 }}>
            {timeAgo}
          </Text>
        </View>
        {!item.read && <View style={[styles.unreadDot, { backgroundColor: theme.primary }]} />}
      </TouchableOpacity>
    );
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="white" />
        </TouchableOpacity>
        <Text variant="title" weight="bold">Notifications</Text>
        {unreadCount > 0 ? (
          <TouchableOpacity onPress={markAllAsRead} style={styles.markAllButton}>
            <Text variant="caption" weight="medium" style={{ color: theme.primary }}>
              Mark all read
            </Text>
          </TouchableOpacity>
        ) : (
          <View style={{ width: 80 }} />
        )}
      </View>

      {/* Notifications List */}
      <FlatList
        data={notifications}
        renderItem={renderNotification}
        keyExtractor={item => item.id}
        contentContainerStyle={styles.content}
        // Performance optimizations
        removeClippedSubviews={true}
        maxToRenderPerBatch={10}
        windowSize={10}
        initialNumToRender={10}
        ListEmptyComponent={
          <View style={styles.emptyState}>
            <View style={styles.emptyIconContainer}>
              <Ionicons name="notifications" size={40} color="#666" />
            </View>
            <Text variant="title" weight="bold" center style={{ marginTop: 20 }}>
              No Notifications
            </Text>
            <Text variant="body" color="secondary" center style={{ marginTop: 8 }}>
              You're all caught up! 🎉
            </Text>
          </View>
        }
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#F97316" colors={["#F97316"]} />
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markAllButton: {
    width: 80,
    alignItems: 'flex-end',
  },
  content: {
    flexGrow: 1,
  },
  notification: {
    flexDirection: 'row',
    padding: 16,
    backgroundColor: '#1A1A1A',
    marginHorizontal: 20,
    marginBottom: 12,
    borderRadius: 12,
    alignItems: 'center',
    gap: 12,
  },
  unread: {
    backgroundColor: '#262626',
  },
  iconContainer: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notificationContent: {
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 100,
    paddingHorizontal: 40,
  },
  emptyIconContainer: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
});

export default function NotificationsScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <NotificationsScreen />
    </ScreenErrorBoundary>
  );
}