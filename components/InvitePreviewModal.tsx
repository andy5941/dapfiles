import React from 'react';
import {
  View,
  StyleSheet,
  TouchableOpacity,
  Modal,
  Animated,
  Dimensions,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Text from './Text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { haptics } from '../lib/haptics';

const { width } = Dimensions.get('window');

type Duel = {
  id: string;
  habit_name: string;
  duration_days: number;
  wager: string | null;
  verification_rules: string | null;
  require_live_photo: boolean;
  creator: {
    id: string;
    username: string;
    avatar_url: string | null;
  };
};

type Props = {
  visible: boolean;
  duel: Duel | null;
  onClose: () => void;
  onAccept: () => void;
  onDecline: () => void;
  loading?: boolean;
};

export default function InvitePreviewModal({ 
  visible, 
  duel, 
  onClose, 
  onAccept, 
  onDecline,
  loading = false 
}: Props) {
  const insets = useSafeAreaInsets();

  if (!duel) return null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="pageSheet"
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top }]}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity onPress={onClose} style={styles.closeButton}>
            <Ionicons name="close" size={24} color="#fff" />
          </TouchableOpacity>
          <Text variant="h3" weight="bold">Duel Invite</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Content */}
        <ScrollView 
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          bounces={true}
        >
          {/* Challenger Info */}
          <View style={styles.challengerSection}>
            <View style={styles.avatarContainer}>
              {duel.creator.avatar_url ? (
                <Image 
                  source={{ uri: duel.creator.avatar_url }} 
                  style={styles.avatar}
                  contentFit="cover"
                />
              ) : (
                <LinearGradient
                  colors={['#F97316', '#FB923C']}
                  style={styles.avatar}
                >
                  <Text variant="h2" weight="bold" style={{ color: 'white' }}>
                    {duel.creator.username.charAt(0).toUpperCase()}
                  </Text>
                </LinearGradient>
              )}
              <View style={styles.challengeBadge}>
                <Ionicons name="flame" size={16} color="#fff" />
              </View>
            </View>
            <Text variant="body" color="secondary" style={{ marginTop: 12 }}>
              @{duel.creator.username} challenges you to
            </Text>
          </View>

          {/* Habit Card */}
          <View style={styles.habitCard}>
            <Text variant="h2" weight="bold" style={styles.habitName}>
              {duel.habit_name}
            </Text>
            
            <View style={styles.detailsGrid}>
              <View style={styles.detailItem}>
                <Ionicons name="calendar-outline" size={20} color="#F97316" />
                <Text variant="body" weight="semibold" style={{ marginLeft: 8 }}>
                  {duel.duration_days} days
                </Text>
              </View>
              
              {duel.wager && (
                <View style={styles.detailItem}>
                  <Ionicons name="trophy-outline" size={20} color="#F97316" />
                  <Text variant="body" weight="semibold" style={{ marginLeft: 8, flex: 1 }}>
                    {duel.wager}
                  </Text>
                </View>
              )}
              
              {duel.require_live_photo && (
                <View style={styles.detailItem}>
                  <Ionicons name="camera" size={20} color="#F97316" />
                  <Text variant="body" weight="semibold" style={{ marginLeft: 8 }}>
                    Live photos only
                  </Text>
                </View>
              )}
            </View>

            {duel.verification_rules && (
              <View style={styles.verificationSection}>
                <Text variant="caption" color="secondary" weight="semibold" style={{ marginBottom: 6 }}>
                  VERIFICATION RULES
                </Text>
                <Text variant="body" color="secondary">
                  {duel.verification_rules}
                </Text>
              </View>
            )}
          </View>

          {/* Rules Summary */}
          <View style={styles.rulesSection}>
            <Text variant="caption" color="secondary" weight="semibold" style={{ marginBottom: 12 }}>
              HOW IT WORKS
            </Text>
            <View style={styles.ruleItem}>
              <View style={styles.ruleBullet}>
                <Text variant="caption" weight="bold" style={{ color: '#F97316' }}>1</Text>
              </View>
              <Text variant="body" color="secondary" style={{ flex: 1 }}>
                Check in daily with a photo proving you did the habit
              </Text>
            </View>
            <View style={styles.ruleItem}>
              <View style={styles.ruleBullet}>
                <Text variant="caption" weight="bold" style={{ color: '#F97316' }}>2</Text>
              </View>
              <Text variant="body" color="secondary" style={{ flex: 1 }}>
                Miss a day and your opponent gets the advantage
              </Text>
            </View>
            <View style={styles.ruleItem}>
              <View style={styles.ruleBullet}>
                <Text variant="caption" weight="bold" style={{ color: '#F97316' }}>3</Text>
              </View>
              <Text variant="body" color="secondary" style={{ flex: 1 }}>
                Most check-ins at the end wins!
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Action Buttons */}
        <View style={[styles.actions, { paddingBottom: insets.bottom + 16 }]}>
          <TouchableOpacity 
            style={styles.declineButton} 
            onPress={() => {
              haptics.light();
              onDecline();
            }}
            disabled={loading}
          >
            <Text variant="body" weight="semibold" style={{ color: '#EF4444' }}>
              Decline
            </Text>
          </TouchableOpacity>
          
          <TouchableOpacity 
            style={styles.acceptButton}
            onPress={() => {
              haptics.medium();
              onAccept();
            }}
            disabled={loading}
          >
            <LinearGradient
              colors={['#F97316', '#FB923C']}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.acceptGradient}
            >
              <Ionicons name="checkmark-circle" size={20} color="#fff" style={{ marginRight: 8 }} />
              <Text variant="body" weight="bold" style={{ color: 'white' }}>
                {loading ? 'Accepting...' : 'Accept Challenge'}
              </Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#222',
  },
  closeButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#1a1a1a',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  challengerSection: {
    alignItems: 'center',
    marginBottom: 24,
  },
  avatarContainer: {
    position: 'relative',
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  challengeBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F97316',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: '#000',
  },
  habitCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 16,
    padding: 20,
    marginBottom: 24,
    borderWidth: 1,
    borderColor: '#333',
  },
  habitName: {
    color: '#fff',
    textAlign: 'center',
    marginBottom: 20,
  },
  detailsGrid: {
    gap: 12,
  },
  detailItem: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(249, 115, 22, 0.1)',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
  },
  verificationSection: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: '#333',
  },
  rulesSection: {
    backgroundColor: '#111',
    borderRadius: 12,
    padding: 16,
  },
  ruleItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  ruleBullet: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: 'rgba(249, 115, 22, 0.2)',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingTop: 16,
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: '#222',
    backgroundColor: '#000',
  },
  declineButton: {
    flex: 1,
    height: 52,
    borderRadius: 26,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  acceptButton: {
    flex: 2,
    height: 52,
    borderRadius: 26,
    overflow: 'hidden',
  },
  acceptGradient: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
});