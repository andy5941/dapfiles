import { debugLog, debugError } from './debug';
import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';

const REMINDER_KEY = '@dap_daily_reminder';
const REMINDER_ENABLED_KEY = '@dap_reminder_enabled';

export interface ReminderSettings {
  enabled: boolean;
  hour: number;
  minute: number;
}

// Get current reminder settings
export const getReminderSettings = async (): Promise<ReminderSettings> => {
  try {
    const enabled = await AsyncStorage.getItem(REMINDER_ENABLED_KEY);
    const timeStr = await AsyncStorage.getItem(REMINDER_KEY);
    
    if (timeStr) {
      const [hour, minute] = timeStr.split(':').map(Number);
      return {
        enabled: enabled === 'true',
        hour,
        minute,
      };
    }
    
    // Default: 9:00 AM, disabled
    return { enabled: false, hour: 9, minute: 0 };
  } catch (error) {
    debugError('Error getting reminder settings:', error);
    return { enabled: false, hour: 9, minute: 0 };
  }
};

// Save reminder settings and schedule notification
export const setReminderSettings = async (settings: ReminderSettings): Promise<boolean> => {
  try {
    // Save to storage
    await AsyncStorage.setItem(REMINDER_ENABLED_KEY, settings.enabled.toString());
    await AsyncStorage.setItem(REMINDER_KEY, `${settings.hour}:${settings.minute}`);
    
    // Cancel existing reminders
    await cancelDailyReminder();
    
    // Schedule new reminder if enabled
    if (settings.enabled) {
      await scheduleDailyReminder(settings.hour, settings.minute);
    }
    
    return true;
  } catch (error) {
    debugError('Error saving reminder settings:', error);
    return false;
  }
};

// Schedule the daily reminder notification
export const scheduleDailyReminder = async (hour: number, minute: number): Promise<string | null> => {
  try {
    // Request permissions first
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      debugLog('Notification permissions not granted');
      return null;
    }
    
    // Cancel any existing daily reminders
    await cancelDailyReminder();
    
    // Schedule new daily reminder
    const identifier = await Notifications.scheduleNotificationAsync({
      content: {
        title: "Time to check in! 💪",
        body: "Don't let your opponent get ahead. Prove you showed up today!",
        sound: true,
        badge: 1,
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DAILY,
        hour,
        minute,
      },
    });
    
    debugLog('Daily reminder scheduled:', identifier, `at ${hour}:${minute}`);
    return identifier;
  } catch (error) {
    debugError('Error scheduling daily reminder:', error);
    return null;
  }
};

// Cancel the daily reminder
export const cancelDailyReminder = async (): Promise<void> => {
  try {
    // Get all scheduled notifications
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    
    // Cancel notifications that look like our daily reminder
    for (const notification of scheduled) {
      if (notification.content.title?.includes('check in')) {
        await Notifications.cancelScheduledNotificationAsync(notification.identifier);
        debugLog('Cancelled reminder:', notification.identifier);
      }
    }
  } catch (error) {
    debugError('Error cancelling daily reminder:', error);
  }
};

// Initialize reminders on app start (call this in _layout.tsx)
export const initializeDailyReminders = async (): Promise<void> => {
  try {
    const settings = await getReminderSettings();
    
    if (settings.enabled) {
      // Re-schedule to ensure it's active
      await scheduleDailyReminder(settings.hour, settings.minute);
    }
  } catch (error) {
    debugError('Error initializing daily reminders:', error);
  }
};