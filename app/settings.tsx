import { View, ScrollView, TouchableOpacity, StyleSheet, Switch, Alert, Platform, ActivityIndicator, Linking } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect } from 'react';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker, { DateTimePickerEvent } from '@react-native-community/datetimepicker';
import Text from '../components/Text';
import { ScreenErrorBoundary } from '../components/ErrorBoundary';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../lib/supabase';
import { getReminderSettings, setReminderSettings, ReminderSettings } from '../lib/dailyReminders';
import { haptics } from '../lib/haptics';
import { resetOnboarding } from './onboarding';

function SettingsScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  
  const [pushEnabled, setPushEnabled] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [reminderEnabled, setReminderEnabled] = useState(false);
  const [reminderTime, setReminderTime] = useState(new Date());
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    try {
      const settings = await getReminderSettings();
      setReminderEnabled(settings.enabled);
      
      const time = new Date();
      time.setHours(settings.hour, settings.minute, 0, 0);
      setReminderTime(time);
    } catch (error) {
      debugError('Error loading settings:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleReminderToggle = async (value: boolean) => {
    haptics.light();
    setReminderEnabled(value);
    
    const settings: ReminderSettings = {
      enabled: value,
      hour: reminderTime.getHours(),
      minute: reminderTime.getMinutes(),
    };
    
    const success = await setReminderSettings(settings);
    if (success && value) {
      Alert.alert(
        'Reminder Set! ⏰',
        `You'll get a daily reminder at ${formatTime(reminderTime)}`
      );
    }
  };

  const handleTimeChange = async (event: DateTimePickerEvent, selectedTime?: Date) => {
    setShowTimePicker(Platform.OS === 'ios');
    
    if (selectedTime) {
      setReminderTime(selectedTime);
      
      if (reminderEnabled) {
        const settings: ReminderSettings = {
          enabled: true,
          hour: selectedTime.getHours(),
          minute: selectedTime.getMinutes(),
        };
        
        await setReminderSettings(settings);
        haptics.success();
      }
    }
  };

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const handleSignOut = async () => {
    Alert.alert(
      'Sign Out',
      'Are you sure you want to sign out?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Sign Out',
          style: 'destructive',
          onPress: async () => {
            await supabase.auth.signOut();
            router.replace('/(auth)/login');
          },
        },
      ]
    );
  };

  const handleDeleteAccount = async () => {
    Alert.alert(
      'Delete Account',
      'Are you sure you want to delete your account? This will permanently remove all your data including:\n\n• Your profile\n• All duels\n• All check-in photos\n• All activity\n\nThis action cannot be undone.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete Account',
          style: 'destructive',
          onPress: () => {
            // Second confirmation
            Alert.alert(
              'Final Confirmation',
              'Are you absolutely sure? This cannot be undone.',
              [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Delete Forever',
                  style: 'destructive',
                  onPress: performAccountDeletion,
                },
              ]
            );
          },
        },
      ]
    );
  };

  const performAccountDeletion = async () => {
    setDeleting(true);
    haptics.warning();

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        Alert.alert('Error', 'Not logged in');
        setDeleting(false);
        return;
      }

      const userId = user.id;

      // Delete user's check-ins
      await supabase
        .from('check_ins')
        .delete()
        .eq('user_id', userId);

      // Delete notifications where user is recipient or sender
      await supabase
        .from('notifications')
        .delete()
        .or(`recipient_id.eq.${userId},sender_id.eq.${userId}`);

      // Delete truce requests for user's duels
      const { data: userDuels } = await supabase
        .from('duels')
        .select('id')
        .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);

      if (userDuels && userDuels.length > 0) {
        const duelIds = userDuels.map(d => d.id);
        
        await supabase
          .from('truce_requests')
          .delete()
          .in('duel_id', duelIds);

        // Delete check-ins from user's duels (in case opponent had check-ins)
        await supabase
          .from('check_ins')
          .delete()
          .in('duel_id', duelIds);
      }

      // Delete feed events
      await supabase
        .from('feed_events')
        .delete()
        .eq('actor_id', userId);

      // Delete reactions by user
      await supabase
        .from('reactions')
        .delete()
        .eq('user_id', userId);

      // Delete comments by user
      await supabase
        .from('comments')
        .delete()
        .eq('user_id', userId);

      // Delete friendships
      await supabase
        .from('friendships')
        .delete()
        .or(`user_id.eq.${userId},friend_id.eq.${userId}`);

      // Delete duels where user is creator or opponent
      await supabase
        .from('duels')
        .delete()
        .or(`creator_id.eq.${userId},opponent_id.eq.${userId}`);

      // Delete push tokens
      await supabase
        .from('push_tokens')
        .delete()
        .eq('user_id', userId);

      // Delete profile
      await supabase
        .from('profiles')
        .delete()
        .eq('id', userId);

      // Sign out
      await supabase.auth.signOut();

      haptics.success();
      
      Alert.alert(
        'Account Deleted',
        'Your account has been permanently deleted.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/(auth)/login'),
          },
        ]
      );
    } catch (error) {
      debugError('Error deleting account:', error);
      haptics.error();
      Alert.alert('Error', 'Failed to delete account. Please try again or contact support.');
    } finally {
      setDeleting(false);
    }
  };

  if (deleting) {
    return (
      <View style={[styles.container, styles.loadingContainer]}>
        <ActivityIndicator size="large" color="#EF4444" />
        <Text variant="body" color="secondary" style={{ marginTop: 16 }}>
          Deleting your account...
        </Text>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top }]}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="chevron-back" size={28} color="white" />
        </TouchableOpacity>
        <Text variant="title" weight="bold">Settings</Text>
        <View style={{ width: 44 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
        {/* Account Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>ACCOUNT</Text>
        <View style={styles.section}>
          <TouchableOpacity style={styles.row} onPress={() => router.push('/edit-profile')}>
            <View style={styles.rowLeft}>
              <Ionicons name="person-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Edit Profile</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Notifications Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>NOTIFICATIONS</Text>
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="notifications-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Push Notifications</Text>
            </View>
            <Switch
              value={pushEnabled}
              onValueChange={(value) => {
                haptics.light();
                setPushEnabled(value);
              }}
              trackColor={{ false: '#333', true: '#F97316' }}
              thumbColor="white"
            />
          </View>
          
          <View style={styles.divider} />
          
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="volume-high-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Sound</Text>
            </View>
            <Switch
              value={soundEnabled}
              onValueChange={(value) => {
                haptics.light();
                setSoundEnabled(value);
              }}
              trackColor={{ false: '#333', true: '#F97316' }}
              thumbColor="white"
            />
          </View>
        </View>

        {/* Daily Reminder Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>DAILY REMINDER</Text>
        <View style={styles.section}>
          <View style={styles.row}>
            <View style={styles.rowLeft}>
              <Ionicons name="alarm-outline" size={22} color="#F97316" />
              <View style={{ marginLeft: 12 }}>
                <Text variant="body">Daily Check-in Reminder</Text>
                <Text variant="caption" color="secondary">Get reminded to check in</Text>
              </View>
            </View>
            <Switch
              value={reminderEnabled}
              onValueChange={handleReminderToggle}
              trackColor={{ false: '#333', true: '#F97316' }}
              thumbColor="white"
            />
          </View>
          
          {reminderEnabled && (
            <>
              <View style={styles.divider} />
              <TouchableOpacity 
                style={styles.row}
                onPress={() => setShowTimePicker(true)}
              >
                <View style={styles.rowLeft}>
                  <Ionicons name="time-outline" size={22} color="#F97316" />
                  <Text variant="body" style={{ marginLeft: 12 }}>Reminder Time</Text>
                </View>
                <View style={styles.timeButton}>
                  <Text variant="body" weight="semibold" style={{ color: '#F97316' }}>
                    {formatTime(reminderTime)}
                  </Text>
                </View>
              </TouchableOpacity>
            </>
          )}
        </View>

        {showTimePicker && (
          <DateTimePicker
            value={reminderTime}
            mode="time"
            display={Platform.OS === 'ios' ? 'spinner' : 'default'}
            onChange={handleTimeChange}
            themeVariant="dark"
          />
        )}

        {/* Support Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>SUPPORT</Text>
        <View style={styles.section}>
          <TouchableOpacity 
            style={styles.row} 
            onPress={() => Linking.openURL('mailto:support@getdap.app')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="mail-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Contact Support</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Legal Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>LEGAL</Text>
        <View style={styles.section}>
          <TouchableOpacity 
            style={styles.row} 
            onPress={() => Linking.openURL('https://getdap.app/terms.html')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="document-text-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Terms of Service</Text>
            </View>
            <Ionicons name="open-outline" size={18} color="#666" />
          </TouchableOpacity>
          
          <View style={styles.divider} />
          
          <TouchableOpacity 
            style={styles.row} 
            onPress={() => Linking.openURL('https://getdap.app/privacy.html')}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="shield-checkmark-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Privacy Policy</Text>
            </View>
            <Ionicons name="open-outline" size={18} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Developer Section */}
        <Text variant="caption" weight="semibold" style={styles.sectionHeader}>DEVELOPER</Text>
        <View style={styles.section}>
          <TouchableOpacity 
            style={styles.row} 
            onPress={async () => {
              haptics.light();
              await resetOnboarding();
              Alert.alert(
                'Onboarding Reset',
                'Restart the app to see the onboarding flow again.',
                [{ text: 'OK' }]
              );
            }}
          >
            <View style={styles.rowLeft}>
              <Ionicons name="refresh-outline" size={22} color="#F97316" />
              <Text variant="body" style={{ marginLeft: 12 }}>Reset Onboarding</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#666" />
          </TouchableOpacity>
        </View>

        {/* Sign Out */}
        <TouchableOpacity style={styles.signOutButton} onPress={handleSignOut}>
          <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          <Text variant="body" weight="semibold" style={{ color: '#EF4444', marginLeft: 12 }}>
            Sign Out
          </Text>
        </TouchableOpacity>

        {/* Spacer */}
        <View style={{ height: 40 }} />

        {/* Danger Zone */}
        <Text variant="caption" weight="semibold" style={{ color: '#EF4444', marginBottom: 16, marginLeft: 4, letterSpacing: 1 }}>
          DANGER ZONE
        </Text>
        <View style={styles.dangerSection}>
          <TouchableOpacity style={styles.deleteRow} onPress={handleDeleteAccount}>
            <View style={styles.rowLeft}>
              <Ionicons name="trash-outline" size={22} color="#EF4444" />
              <View style={{ marginLeft: 12 }}>
                <Text variant="body" style={{ color: '#EF4444' }}>Delete Account</Text>
                <Text variant="caption" color="secondary">Permanently remove all your data</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#EF4444" />
          </TouchableOpacity>
        </View>

        <Text variant="caption" color="secondary" center style={{ marginTop: 32, marginBottom: 60 }}>
          dap v1.0.0
        </Text>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F0F0F',
  },
  loadingContainer: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  backButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: {
    flex: 1,
    paddingHorizontal: 20,
  },
  sectionHeader: {
    color: '#666',
    marginTop: 24,
    marginBottom: 12,
    marginLeft: 4,
    letterSpacing: 1,
  },
  section: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    overflow: 'hidden',
  },
  dangerSection: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    overflow: 'hidden',
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  deleteRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  rowLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  divider: {
    height: 1,
    backgroundColor: 'rgba(255,255,255,0.06)',
    marginLeft: 50,
  },
  timeButton: {
    backgroundColor: 'rgba(249, 115, 22, 0.15)',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  signOutButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderRadius: 16,
    paddingVertical: 16,
    marginTop: 40,
  },
});

export default function SettingsScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <SettingsScreen />
    </ScreenErrorBoundary>
  );
}