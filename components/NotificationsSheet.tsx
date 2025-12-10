import React, { useState, useEffect, useRef } from 'react';
import { debugLog, debugError } from '../lib/debug';
import {
  View,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Modal,
  Animated,
  PanResponder,
  Dimensions,
  RefreshControl,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import Text from './Text';
import { useTheme } from '../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatDistanceToNow } from 'date-fns';
import { haptics } from '../lib/haptics';

const { height: SCREEN_HEIGHT } = Dimensions.get('window');
const DISMISS_THRESHOLD = 100;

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

type NotificationsSheetProps = {
  visible: boolean;
  onClose: () => void;
  onUpdate?: () => void;
  onOpenFriends?: () => void;
};

export default function NotificationsSheet({ visible, onClose, onUpdate, onOpenFriends }: NotificationsSheetProps) {
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const translateY = useRef(new Animated.Value(SCREEN_HEIGHT)).current;
  const backdropOpacity = useRef(new Animated.Value(0)).current;

  // Pan responder for swipe to dismiss
  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponder: (_, gestureState) => {
        // Only respond to downward swipes
        return gestureState.dy > 10;
      },
      onPanResponderMove: (_, gestureState) => {
        if (gestureState.dy > 0) {
          translateY.setValue(gestureState.dy);
        }
      },
      onPanResponderRelease: (_, gestureState) => {
        if (gestureState.dy > DISMISS_THRESHOLD || gestureState.vy > 0.5) {
          haptics.medium();
          closeModal();
        } else {
          Animated.spring(translateY, {
            toValue: 0,
            useNativeDriver: true,
            damping: 20,
          }).start();
        }
      },
    })
  ).current;

  useEffect(() => {
    if (visible) {
      openModal();
      fetchNotifications();
    }
  }, [visible]);

  const openModal = () => {
    Animated.parallel([
      Animated.spring(translateY, {
        toValue: 0,
        useNativeDriver: true,
        damping: 20,
        stiffness: 90,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 1,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const closeModal = () => {
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: SCREEN_HEIGHT,
        duration: 250,
        useNativeDriver: true,
      }),
      Animated.timing(backdropOpacity, {
        toValue: 0,
        duration: 250,
        useNativeDriver: true,
      }),
    ]).start(() => {
      onClose();
    });
  };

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

      onUpdate?.();
    } catch (error) {
      debugError('Error marking as read:', error);
    }
  };

  const markAllAsRead = async () => {
    try {
      haptics.light();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('recipient_id', user.id)
        .eq('read', false);

      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      onUpdate?.();
    } catch (error) {
      debugError('Error marking all as read:', error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await fetchNotifications();
    setRefreshing(false);
  };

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
      case 'nudge':
        return 'notifications';
      default:
        return 'notifications';
    }
  };

  const handleNotificationPress = async (notification: Notification) => {
    haptics.light();
    
    // Mark as read
    if (!notification.read) {
      await markAsRead(notification.id);
    }

    // Close modal first
    closeModal();

    // Navigate after a short delay to allow modal to close
    setTimeout(() => {
      const notifType = notification.data?.type || notification.type;
      
      switch (notifType) {
        case 'duel_accepted':
        case 'duel_completed':
        case 'opponent_checked_in':
        case 'truce_request':
        case 'duel_invite':
        case 'nudge':
          if (notification.data?.duel_id) {
            router.push(`/duel/${notification.data.duel_id}` as any);
          }
          break;
          
        case 'reaction':
        case 'comment':
          router.push('/feed' as any);
          break;
          
        case 'friend_request':
        case 'friend_accepted':
          if (onOpenFriends) {
            onOpenFriends();
          }
          break;
          
        default:
          router.push('/' as any);
          break;
      }
    }, 300);
  };

  const unreadCount = notifications.filter(n => !n.read).length;

  if (!visible) return null;

  return (
    <Modal visible={visible} transparent animationType="none" onRequestClose={closeModal}>
      {/* Backdrop */}
      <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
        <TouchableOpacity 
          style={StyleSheet.absoluteFill} 
          onPress={() => {
            haptics.light();
            closeModal();
          }}
          activeOpacity={1}
        />
      </Animated.View>

      {/* Sheet */}
      <Animated.View
        style={[
          styles.sheet,
          {
            transform: [{ translateY }],
            paddingBottom: insets.bottom,
          },
        ]}
      >
        {/* Swipeable Header Area */}
        <View {...panResponder.panHandlers}>
          {/* Drag Handle */}
          <View style={styles.handleContainer}>
            <View style={styles.handle} />
          </View>

          {/* Header */}
          <View style={styles.header}>
            <View>
              <Text variant="title" weight="bold">
                Notifications
              </Text>
              {unreadCount > 0 && (
                <Text variant="caption" color="secondary" style={{ marginTop: 2 }}>
                  {unreadCount} unread
                </Text>
              )}
            </View>
            <View style={styles.headerActions}>
              {unreadCount > 0 && (
                <TouchableOpacity onPress={markAllAsRead} style={styles.markAllButton}>
                  <Text variant="caption" weight="semibold" style={{ color: theme.primary }}>
                    Mark all read
                  </Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity 
                onPress={() => {
                  haptics.light();
                  closeModal();
                }}
                style={styles.closeButton}
              >
                <Ionicons name="close" size={28} color="white" />
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* Notifications List */}
        <FlatList
          data={notifications}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.list}
          refreshControl={
            <RefreshControl 
              refreshing={refreshing} 
              onRefresh={onRefresh}
              tintColor="#FF8500"
              colors={["#FF8500"]}
            />
          }
          renderItem={({ item }) => {
            const timeAgo = formatDistanceToNow(new Date(item.created_at), { addSuffix: true }).replace('about ', '');

            return (
              <TouchableOpacity
                onPress={() => handleNotificationPress(item)}
                style={[styles.notification, !item.read && styles.unread]}
                activeOpacity={0.7}
              >
                <View style={[styles.iconContainer, { backgroundColor: theme.primary }]}>
                  <Ionicons name={getIcon(item.type) as any} size={20} color="white" />
                </View>
                <View style={styles.notificationContent}>
                  <Text variant="body" weight="semibold">
                    {item.title}
                  </Text>
                  <Text variant="body" color="secondary" style={{ marginTop: 4, lineHeight: 20 }}>
                    {item.body}
                  </Text>
                  <View style={styles.timeRow}>
                    <Ionicons name="time-outline" size={12} color="#666" />
                    <Text variant="caption" style={{ color: '#666', marginLeft: 4 }}>
                      {timeAgo}
                    </Text>
                  </View>
                </View>
                {!item.read && <View style={styles.unreadDot} />}
              </TouchableOpacity>
            );
          }}
          ListEmptyComponent={
            <View style={styles.emptyState}>
              <Ionicons name="notifications-off-outline" size={64} color="#666" />
              <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
                No Notifications
              </Text>
              <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
                You're all caught up!
              </Text>
            </View>
          }
        />
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
  },
  sheet: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: SCREEN_HEIGHT * 0.85,
    backgroundColor: '#0F0F0F',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
  },
  handleContainer: {
    paddingVertical: 12,
    alignItems: 'center',
  },
  handle: {
    width: 40,
    height: 4,
    backgroundColor: '#333',
    borderRadius: 2,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markAllButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
  },
  closeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  list: {
    paddingHorizontal: 20,
    paddingBottom: 20,
  },
  notification: {
    flexDirection: 'row',
    backgroundColor: '#1A1A1A',
    padding: 16,
    borderRadius: 12,
    marginBottom: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  unread: {
    backgroundColor: 'rgba(249, 115, 22, 0.08)',
    borderColor: 'rgba(249, 115, 22, 0.2)',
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
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 8,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#F97316',
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 80,
  },
});