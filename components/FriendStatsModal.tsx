import { View, Text, StyleSheet, Modal, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { debugLog, debugError } from '../lib/debug';
import { useState, useEffect } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase, Profile, Duel } from '../lib/supabase';
import { useRouter } from 'expo-router';
import { useTheme } from '../lib/ThemeContext';
import ModalGestureWrapper from './ModalGestureWrapper';

interface FriendStatsModalProps {
  visible: boolean;
  friendId: string | null;
  onClose: () => void;
}

export default function FriendStatsModal({ visible, friendId, onClose }: FriendStatsModalProps) {
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [completedDuels, setCompletedDuels] = useState<Duel[]>([]);
  const [loading, setLoading] = useState(true);
  const [currentUserId, setCurrentUserId] = useState<string>('');

  useEffect(() => {
    if (visible && friendId) {
      fetchFriendStats();
    }
  }, [visible, friendId]);

  const fetchFriendStats = async () => {
    if (!friendId) return;
    
    setLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user) setCurrentUserId(user.id);

      // Fetch friend's profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', friendId)
        .single();

      setProfile(profileData);

      // Fetch friend's completed duels
      const { data: duelsData } = await supabase
        .from('duels')
        .select(`
          *,
          creator:profiles!duels_creator_id_fkey(id, username),
          opponent:profiles!duels_opponent_id_fkey(id, username)
        `)
        .eq('status', 'completed')
        .or(`creator_id.eq.${friendId},opponent_id.eq.${friendId}`)
        .order('created_at', { ascending: false })
        .limit(10);

      setCompletedDuels(duelsData || []);
    } catch (error) {
      debugError('Error fetching friend stats:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleChallenge = () => {
    onClose();
    // Navigate to create challenge screen
    router.push('/create-challenge');
  };

  if (!visible) return null;

  const totalGames = (profile?.total_wins || 0) + (profile?.total_losses || 0);
  const winRate = totalGames > 0 
    ? ((profile?.total_wins || 0) / totalGames * 100).toFixed(0)
    : '0';

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={onClose}
    >
      <View style={styles.overlay}>
        <ModalGestureWrapper onDismiss={onClose}>
          <View style={[styles.modalContainer, { paddingTop: Math.max(insets.top, 20) }]}>
          {/* Swipe Indicator */}
          <View style={styles.swipeIndicator}>
            <View style={styles.swipeHandle} />
          </View>
          
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} style={styles.closeButton}>
              <Text style={styles.closeText}>✕</Text>
            </TouchableOpacity>
          </View>

          {loading ? (
            <View style={styles.loading}>
              <ActivityIndicator size="large" color={theme.primary} />
            </View>
          ) : (
            <ScrollView contentContainerStyle={styles.content}>
              {/* Profile Header */}
              <View style={styles.profileHeader}>
                <View style={[styles.avatar, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.avatarText, { color: theme.text }]}>
                    {profile?.username?.charAt(0).toUpperCase()}
                  </Text>
                </View>
                <Text style={styles.username}>@{profile?.username}</Text>
              </View>

              {/* Stats Grid */}
              <View style={styles.statsGrid}>
                <View style={[styles.statBox, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.statNumber, { color: theme.text }]}>{profile?.total_wins || 0}</Text>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Wins</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.statNumber, { color: theme.text }]}>{profile?.total_losses || 0}</Text>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Losses</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.statNumber, { color: theme.text }]}>{winRate}%</Text>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Win Rate</Text>
                </View>
                <View style={[styles.statBox, { backgroundColor: theme.primary }]}>
                  <Text style={[styles.statNumber, { color: theme.text }]}>{totalGames}</Text>
                  <Text style={[styles.statLabel, { color: theme.textSecondary }]}>Total</Text>
                </View>
              </View>

              {/* Streaks */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Streaks</Text>
                <View style={styles.streaksRow}>
                  <View style={[styles.streakBox, { backgroundColor: theme.primary }]}>
                    <Text style={[styles.streakNumber, { color: theme.text }]}>{profile?.current_streak || 0}</Text>
                    <Text style={[styles.streakLabel, { color: theme.textSecondary }]}>Current</Text>
                  </View>
                  <View style={[styles.streakBox, { backgroundColor: theme.primary }]}>
                    <Text style={[styles.streakNumber, { color: theme.text }]}>{profile?.longest_streak || 0}</Text>
                    <Text style={[styles.streakLabel, { color: theme.textSecondary }]}>Best</Text>
                  </View>
                </View>
              </View>

              {/* Recent Duels */}
              <View style={styles.section}>
                <Text style={styles.sectionTitle}>Recent Duels</Text>
                {completedDuels.length > 0 ? (
                  completedDuels.map((duel) => {
                    const didWin = duel.winner_id === friendId;
                    const opponentProfile = duel.creator_id === friendId ? duel.opponent : duel.creator;
                    const vsMe = opponentProfile?.id === currentUserId;
                    
                    return (
                      <View key={duel.id} style={styles.duelItem}>
                        <View style={styles.duelLeft}>
                          <Text style={styles.duelHabit}>{duel.habit_name}</Text>
                          <Text style={styles.duelOpponent}>
                            vs {vsMe ? 'You' : `@${opponentProfile?.username}`}
                          </Text>
                        </View>
                        <View style={[styles.resultBadge, didWin ? { backgroundColor: theme.primary } : styles.lossBadge]}>
                          <Text style={[styles.resultText, didWin && { color: theme.text }]}>{didWin ? 'WIN' : 'LOSS'}</Text>
                        </View>
                      </View>
                    );
                  })
                ) : (
                  <View style={styles.emptyState}>
                    <Text style={styles.emptyText}>No completed duels yet</Text>
                  </View>
                )}
              </View>

              {/* Challenge Button */}
              <TouchableOpacity onPress={handleChallenge} style={[styles.challengeButton, { backgroundColor: theme.primary }]}>
                <Text style={[styles.challengeButtonText, { color: theme.text }]}>Challenge to Duel</Text>
              </TouchableOpacity>
            </ScrollView>
          )}
        </View>
        </ModalGestureWrapper>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'flex-end',
  },
  modalContainer: {
    backgroundColor: '#1C1C1E',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
  },
  swipeIndicator: {
    paddingTop: 12,
    paddingBottom: 4,
    alignItems: 'center',
  },
  swipeHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#666',
  },
  header: {
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#2C2C2E',
    alignItems: 'flex-end',
  },
  closeButton: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#2C2C2E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
  loading: {
    padding: 60,
    alignItems: 'center',
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: 30,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 15,
  },
  avatarText: {
    color: 'white',
    fontSize: 36,
    fontWeight: 'bold',
  },
  username: {
    fontSize: 24,
    color: 'white',
    fontWeight: 'bold',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 20,
  },
  statBox: {
    flex: 1,
    minWidth: '45%',
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  statNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  statLabel: {
    fontSize: 13,
  },
  section: {
    marginTop: 20,
  },
  sectionTitle: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
    marginBottom: 12,
  },
  streaksRow: {
    flexDirection: 'row',
    gap: 12,
  },
  streakBox: {
    flex: 1,
    padding: 20,
    borderRadius: 12,
    alignItems: 'center',
  },
  streakNumber: {
    fontSize: 28,
    fontWeight: 'bold',
    marginBottom: 5,
  },
  streakLabel: {
    fontSize: 13,
  },
  duelItem: {
    backgroundColor: '#2C2C2E',
    padding: 15,
    borderRadius: 12,
    marginBottom: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  duelLeft: {
    flex: 1,
  },
  duelHabit: {
    color: 'white',
    fontSize: 16,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  duelOpponent: {
    color: '#999',
    fontSize: 14,
  },
  resultBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
  },
  lossBadge: {
    backgroundColor: '#444',
  },
  resultText: {
    color: 'white',
    fontSize: 12,
    fontWeight: 'bold',
  },
  emptyState: {
    padding: 30,
    alignItems: 'center',
  },
  emptyText: {
    color: '#999',
    fontSize: 14,
  },
  challengeButton: {
    padding: 18,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
  },
  challengeButtonText: {
    color: 'white',
    fontSize: 18,
    fontWeight: 'bold',
  },
});