/**
 * UNIFIED NOTIFICATION SERVICE
 * 
 * This is the ONLY file you need for notifications in Dap.
 * It handles:
 * - Push token registration
 * - Sending notifications (in-app + push)
 * - Notification listeners
 * - Local reminders
 * 
 * DELETE these files after migrating:
 * - lib/notifications.ts
 * - lib/notificationTriggers.ts
 * - lib/pushService.ts
 * - lib/pushNotifications.ts
 */

import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import { Platform } from 'react-native';
import { supabase } from './supabase';
import { debugLog, debugError } from './debug';

// ============================================
// CONFIGURATION
// ============================================

const EXPO_PUSH_URL = 'https://exp.host/--/api/v2/push/send';
const EXPO_PROJECT_ID = '9c6c991c-294d-4c70-a892-28f4b5455c0c';

// Configure notification behavior when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ============================================
// TYPES
// ============================================

export type NotificationType =
  | 'duel_invite'
  | 'duel_accepted'
  | 'duel_completed'
  | 'opponent_checked_in'
  | 'battle_invite'
  | 'battle_started'
  | 'battle_check_in'
  | 'friend_request'
  | 'friend_accepted'
  | 'reaction'
  | 'comment'
  | 'nudge'
  | 'truce_request'
  | 'streak_milestone'
  | 'daily_reminder';

export interface NotificationData {
  type?: string;
  duel_id?: string;
  battle_id?: string;
  user_id?: string;
  event_id?: string;
  [key: string]: string | undefined;
}

// ============================================
// PUSH TOKEN REGISTRATION
// ============================================

/**
 * Register for push notifications and save token to profile
 * Call this after user logs in
 */
export async function registerPushNotifications(userId: string): Promise<string | null> {
  try {
    // Only works on physical devices
    if (!Device.isDevice) {
      debugLog('Push notifications require a physical device');
      return null;
    }

    // Check/request permissions
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      debugLog('Push notification permission denied');
      return null;
    }

    // Get Expo push token
    const tokenData = await Notifications.getExpoPushTokenAsync({
      projectId: EXPO_PROJECT_ID,
    });
    const token = tokenData.data;

    debugLog('Got push token:', token);

    // Save to profile
    const { error } = await supabase
      .from('profiles')
      .update({ push_token: token })
      .eq('id', userId);

    if (error) {
      debugError('Failed to save push token:', error);
    } else {
      debugLog('Push token saved to profile');
    }

    // Configure Android channel
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'Dap Notifications',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#F97316',
        sound: 'default',
      });
    }

    return token;
  } catch (error) {
    debugError('Error registering push notifications:', error);
    return null;
  }
}

/**
 * Clear push token from profile (on logout)
 */
export async function clearPushToken(userId: string): Promise<void> {
  try {
    await supabase
      .from('profiles')
      .update({ push_token: null })
      .eq('id', userId);
    debugLog('Push token cleared');
  } catch (error) {
    debugError('Error clearing push token:', error);
  }
}

// ============================================
// NOTIFICATION LISTENERS
// ============================================

type NotificationHandler = (notification: Notifications.Notification) => void;
type ResponseHandler = (data: NotificationData) => void;

/**
 * Set up notification listeners
 * Returns cleanup function
 */
export function setupNotificationListeners(
  onReceived?: NotificationHandler,
  onTapped?: ResponseHandler
): () => void {
  // When notification is received while app is open
  const receivedSub = Notifications.addNotificationReceivedListener((notification) => {
    debugLog('Notification received:', notification.request.content);
    onReceived?.(notification);
  });

  // When user taps on notification
  const responseSub = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as NotificationData;
    debugLog('Notification tapped:', data);
    onTapped?.(data);
  });

  return () => {
    receivedSub.remove();
    responseSub.remove();
  };
}

// ============================================
// SENDING PUSH NOTIFICATIONS
// ============================================

/**
 * Send push notification directly to Expo
 */
async function sendExpoPush(
  pushToken: string,
  title: string,
  body: string,
  data?: NotificationData
): Promise<boolean> {
  try {
    const response = await fetch(EXPO_PUSH_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      },
      body: JSON.stringify({
        to: pushToken,
        title,
        body,
        data: data || {},
        sound: 'default',
        priority: 'high',
        badge: 1,
        channelId: 'default',
      }),
    });

    const result = await response.json();

    // Check for errors
    if (result.data?.[0]?.status === 'error') {
      const errorMessage = result.data[0].message;
      debugError('Expo push error:', errorMessage);

      // Handle invalid token - clear it from profile
      if (errorMessage?.includes('DeviceNotRegistered')) {
        debugLog('Device not registered, token is stale');
      }

      return false;
    }

    debugLog('Push sent successfully:', result);
    return true;
  } catch (error) {
    debugError('Error sending Expo push:', error);
    return false;
  }
}

/**
 * Send notification to a user (in-app + push)
 * This is the main function to use for all notifications
 */
export async function sendNotification(
  recipientId: string,
  type: NotificationType,
  title: string,
  body: string,
  data?: NotificationData,
  senderId?: string
): Promise<boolean> {
  try {
    // 1. Create in-app notification
    const { error: insertError } = await supabase.from('notifications').insert({
      recipient_id: recipientId,
      sender_id: senderId || null,
      type,
      title,
      body,
      data: { ...data, type },
      read: false,
      sent: false,
    });

    if (insertError) {
      debugError('Error creating notification:', insertError);
      // Continue to try push anyway
    }

    // 2. Get recipient's push token
    const { data: profile } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', recipientId)
      .single();

    if (!profile?.push_token) {
      debugLog('No push token for recipient:', recipientId);
      return true; // In-app notification was created, that's OK
    }

    // 3. Send push notification
    const pushSent = await sendExpoPush(profile.push_token, title, body, { ...data, type });

    debugLog(`Notification sent to ${recipientId}: ${type}`);
    return pushSent;
  } catch (error) {
    debugError('Error in sendNotification:', error);
    return false;
  }
}

/**
 * Send push only (no in-app notification)
 * Use for reminders that don't need to be stored
 */
export async function sendPushOnly(
  recipientId: string,
  title: string,
  body: string,
  data?: NotificationData
): Promise<boolean> {
  try {
    const { data: profile } = await supabase
      .from('profiles')
      .select('push_token')
      .eq('id', recipientId)
      .single();

    if (!profile?.push_token) {
      return false;
    }

    return await sendExpoPush(profile.push_token, title, body, data);
  } catch (error) {
    debugError('Error in sendPushOnly:', error);
    return false;
  }
}

// ============================================
// NOTIFICATION HELPERS
// These are convenience functions for common notification types
// Username parameters are optional - if not provided, they'll be fetched
// ============================================

/**
 * Duel invite notification
 */
export async function notifyDuelInvite(
  duelId: string,
  opponentId: string,
  creatorId: string,
  creatorUsername?: string,
  habitName?: string
): Promise<void> {
  let username = creatorUsername;
  let habit = habitName;

  // Fetch missing data
  if (!username || !habit) {
    const [{ data: profile }, { data: duel }] = await Promise.all([
      !username ? supabase.from('profiles').select('username').eq('id', creatorId).single() : { data: null },
      !habit ? supabase.from('duels').select('habit_name').eq('id', duelId).single() : { data: null },
    ]);
    username = username || profile?.username || 'Someone';
    habit = habit || duel?.habit_name || 'a duel';
  }

  await sendNotification(
    opponentId,
    'duel_invite',
    '⚔️ Duel Challenge!',
    `${username} challenged you to ${habit}`,
    { duel_id: duelId },
    creatorId
  );
}

/**
 * Duel accepted notification
 */
export async function notifyDuelAccepted(
  duelId: string,
  creatorId: string,
  opponentId: string,
  opponentUsername?: string,
  habitName?: string
): Promise<void> {
  let username = opponentUsername;
  let habit = habitName;

  // Fetch missing data
  if (!username || !habit) {
    const [{ data: profile }, { data: duel }] = await Promise.all([
      !username ? supabase.from('profiles').select('username').eq('id', opponentId).single() : { data: null },
      !habit ? supabase.from('duels').select('habit_name').eq('id', duelId).single() : { data: null },
    ]);
    username = username || profile?.username || 'Your opponent';
    habit = habit || duel?.habit_name || 'your duel';
  }

  await sendNotification(
    creatorId,
    'duel_accepted',
    '✅ Challenge Accepted!',
    `${username} accepted your ${habit} challenge`,
    { duel_id: duelId },
    opponentId
  );
}

/**
 * Opponent checked in notification
 */
export async function notifyOpponentCheckedIn(
  duelId: string,
  checkerId: string,
  recipientId: string,
  checkerUsername?: string,
  habitName?: string
): Promise<void> {
  let username = checkerUsername;
  let habit = habitName;

  // Fetch missing data
  if (!username || !habit) {
    const [{ data: profile }, { data: duel }] = await Promise.all([
      !username ? supabase.from('profiles').select('username').eq('id', checkerId).single() : { data: null },
      !habit ? supabase.from('duels').select('habit_name').eq('id', duelId).single() : { data: null },
    ]);
    username = username || profile?.username || 'Your opponent';
    habit = habit || duel?.habit_name || 'your duel';
  }

  await sendNotification(
    recipientId,
    'opponent_checked_in',
    '📸 Opponent Checked In!',
    `${username} just checked in for ${habit}. Your turn!`,
    { duel_id: duelId },
    checkerId
  );
}

/**
 * Duel completed notification
 * Use for forfeit, truce, or natural completion
 */
export async function notifyDuelCompleted(
  recipientId: string,
  duelId: string,
  title: string,
  body: string,
  senderId?: string
): Promise<void> {
  await sendNotification(
    recipientId,
    'duel_completed',
    title,
    body,
    { duel_id: duelId },
    senderId
  );
}

/**
 * Friend request notification
 */
export async function notifyFriendRequest(
  recipientId: string,
  senderId: string,
  senderUsername?: string
): Promise<void> {
  let username = senderUsername;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', senderId).single();
    username = profile?.username || 'Someone';
  }

  await sendNotification(
    recipientId,
    'friend_request',
    '👋 Friend Request',
    `${username} wants to be friends`,
    { user_id: senderId },
    senderId
  );
}

/**
 * Friend accepted notification
 */
export async function notifyFriendAccepted(
  recipientId: string,
  accepterId: string,
  accepterUsername?: string
): Promise<void> {
  let username = accepterUsername;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', accepterId).single();
    username = profile?.username || 'Someone';
  }

  await sendNotification(
    recipientId,
    'friend_accepted',
    '🎉 Friend Added!',
    `${username} accepted your friend request`,
    { user_id: accepterId },
    accepterId
  );
}

/**
 * Reaction notification
 * If recipientId is not provided, it will be fetched from the feed_event
 */
export async function notifyReaction(
  eventId: string,
  reactorId: string,
  recipientId?: string,
  reactorUsername?: string
): Promise<void> {
  let recipient = recipientId;
  let username = reactorUsername;
  
  // Fetch recipient from event if not provided
  if (!recipient) {
    const { data: event } = await supabase.from('feed_events').select('actor_id').eq('id', eventId).single();
    if (!event) return;
    recipient = event.actor_id;
  }

  // Don't notify yourself
  if (recipient === reactorId) return;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', reactorId).single();
    username = profile?.username || 'Someone';
  }

  await sendNotification(
    recipient,
    'reaction',
    '🔥 New Reaction',
    `${username} reacted to your post`,
    { event_id: eventId },
    reactorId
  );
}

/**
 * Comment notification
 * If recipientId is not provided, it will be fetched from the feed_event
 */
export async function notifyComment(
  eventId: string,
  commenterId: string,
  commentPreview: string,
  recipientId?: string,
  commenterUsername?: string
): Promise<void> {
  let recipient = recipientId;
  let username = commenterUsername;
  
  // Fetch recipient from event if not provided
  if (!recipient) {
    const { data: event } = await supabase.from('feed_events').select('actor_id').eq('id', eventId).single();
    if (!event) return;
    recipient = event.actor_id;
  }

  // Don't notify yourself
  if (recipient === commenterId) return;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', commenterId).single();
    username = profile?.username || 'Someone';
  }

  const preview = commentPreview.length > 50 ? `${commentPreview.substring(0, 50)}...` : commentPreview;

  await sendNotification(
    recipient,
    'comment',
    '💬 New Comment',
    `${username}: "${preview}"`,
    { event_id: eventId },
    commenterId
  );
}

/**
 * Nudge notification
 */
export async function notifyNudge(
  recipientId: string,
  senderId: string,
  duelId: string,
  senderUsername?: string
): Promise<void> {
  let username = senderUsername;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', senderId).single();
    username = profile?.username || 'Your opponent';
  }

  await sendNotification(
    recipientId,
    'nudge',
    '👆 Nudge!',
    `${username} is waiting for you to check in!`,
    { duel_id: duelId },
    senderId
  );
}

/**
 * Truce request notification
 */
export async function notifyTruceRequest(
  recipientId: string,
  senderId: string,
  duelId: string,
  habitName: string,
  senderUsername?: string
): Promise<void> {
  let username = senderUsername;
  
  if (!username) {
    const { data: profile } = await supabase.from('profiles').select('username').eq('id', senderId).single();
    username = profile?.username || 'Your opponent';
  }

  await sendNotification(
    recipientId,
    'truce_request',
    'Truce Requested 🤝',
    `${username} wants to end "${habitName}" in a draw`,
    { duel_id: duelId },
    senderId
  );
}

// ============================================
// TRIPLE THREAT NOTIFICATIONS
// ============================================

/**
 * Battle invite notification
 */
export async function notifyBattleInvite(
  battleId: string,
  recipientId: string,
  creatorId: string,
  creatorUsername?: string,
  habitName?: string
): Promise<void> {
  let username = creatorUsername;
  let habit = habitName;

  // Fetch missing data
  if (!username || !habit) {
    const [{ data: profile }, { data: battle }] = await Promise.all([
      !username ? supabase.from('profiles').select('username').eq('id', creatorId).single() : { data: null },
      !habit ? supabase.from('battles').select('habit_name').eq('id', battleId).single() : { data: null },
    ]);
    username = username || profile?.username || 'Someone';
    habit = habit || battle?.habit_name || 'a battle';
  }

  await sendNotification(
    recipientId,
    'battle_invite',
    '⚔️ Triple Threat!',
    `${username} invited you to battle: ${habit}`,
    { battle_id: battleId },
    creatorId
  );
}

/**
 * Battle started notification (all accepted)
 */
export async function notifyBattleStarted(
  battleId: string,
  participantIds: string[],
  habitName?: string
): Promise<void> {
  let habit = habitName;

  if (!habit) {
    const { data: battle } = await supabase.from('battles').select('habit_name').eq('id', battleId).single();
    habit = battle?.habit_name || 'the battle';
  }

  await Promise.all(
    participantIds.map((userId) =>
      sendNotification(
        userId,
        'battle_started',
        '🏆 Triple Threat Started!',
        `All players accepted! Your ${habit} battle begins now.`,
        { battle_id: battleId }
      )
    )
  );
}

/**
 * Battle check-in notification
 */
export async function notifyBattleCheckIn(
  battleId: string,
  checkerId: string,
  otherParticipantIds: string[],
  checkerUsername?: string,
  habitName?: string
): Promise<void> {
  let username = checkerUsername;
  let habit = habitName;

  // Fetch missing data
  if (!username || !habit) {
    const [{ data: profile }, { data: battle }] = await Promise.all([
      !username ? supabase.from('profiles').select('username').eq('id', checkerId).single() : { data: null },
      !habit ? supabase.from('battles').select('habit_name').eq('id', battleId).single() : { data: null },
    ]);
    username = username || profile?.username || 'Someone';
    habit = habit || battle?.habit_name || 'the battle';
  }

  await Promise.all(
    otherParticipantIds.map((userId) =>
      sendNotification(
        userId,
        'battle_check_in',
        '📸 Battle Update',
        `${username} checked in for ${habit}!`,
        { battle_id: battleId },
        checkerId
      )
    )
  );
}

// ============================================
// LOCAL NOTIFICATIONS (Reminders)
// ============================================

/**
 * Schedule a local notification
 */
export async function scheduleLocalNotification(
  title: string,
  body: string,
  data: NotificationData,
  triggerSeconds: number
): Promise<string> {
  const id = await Notifications.scheduleNotificationAsync({
    content: {
      title,
      body,
      data,
      sound: true,
      badge: 1,
    },
    trigger: {
      seconds: triggerSeconds,
    },
  });

  return id;
}

/**
 * Schedule daily reminder at specific hour
 */
export async function scheduleDailyReminder(hour: number = 20): Promise<void> {
  // Cancel existing daily reminders
  const scheduled = await Notifications.getAllScheduledNotificationsAsync();
  for (const n of scheduled) {
    if (n.content.data?.type === 'daily_reminder') {
      await Notifications.cancelScheduledNotificationAsync(n.identifier);
    }
  }

  // Schedule new reminder
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '⏰ Time to Check In!',
      body: "Don't break your streak! Check in now.",
      data: { type: 'daily_reminder' },
      sound: true,
    },
    trigger: {
      hour,
      minute: 0,
      repeats: true,
    },
  });

  debugLog(`Daily reminder scheduled for ${hour}:00`);
}

/**
 * Cancel all scheduled notifications
 */
export async function cancelAllScheduledNotifications(): Promise<void> {
  await Notifications.cancelAllScheduledNotificationsAsync();
}

// ============================================
// BADGE MANAGEMENT
// ============================================

/**
 * Get current badge count
 */
export async function getBadgeCount(): Promise<number> {
  return await Notifications.getBadgeCountAsync();
}

/**
 * Set badge count
 */
export async function setBadgeCount(count: number): Promise<void> {
  await Notifications.setBadgeCountAsync(count);
}

/**
 * Clear all notifications and badge
 */
export async function clearAllNotifications(): Promise<void> {
  await Notifications.dismissAllNotificationsAsync();
  await setBadgeCount(0);
}