import { View, ScrollView, TouchableOpacity, StyleSheet, ActivityIndicator, Alert } from 'react-native';
import { debugLog, debugError } from '../../lib/debug';
import { Image } from 'expo-image';
import { useState, useEffect } from 'react';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import Text from '../../components/Text';
import Avatar from '../../components/Avatar';
import { ScreenErrorBoundary } from '../../components/ErrorBoundary';
import { useTheme } from '../../lib/ThemeContext';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptics } from '../../lib/haptics';
import { useFriends } from '../../lib/FriendsContext';

type UserProfile = {
  id: string;
  username: string;
  avatar_url?: string;
  bio?: string;
};

type UserStats = {
  totalWins: number;
  totalLosses: number;
  activeDuels: number;
  completedDuels: number;
  winRate: number;
};

function UserProfileScreen() {
  const { username } = useLocalSearchParams();
  const router = useRouter();
  const { theme } = useTheme();
  const insets = useSafeAreaInsets();
  const { removeFriend, refreshFriends } = useFriends();
  
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [stats, setStats] = useState<UserStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [isFriend, setIsFriend] = useState(false);
  const [currentUserId, setCurrentUserId] = useState('');

  useEffect(() => {
    fetchUserProfile();
  }, [username]);

  const fetchUserProfile = async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setCurrentUserId(user.id);

      // Fetch user profile
      const { data: profileData } = await supabase
        .from('profiles')
        .select('*')
        .eq('username', username)
        .single();

      if (!profileData) {
        setLoading(false);
        return;
      }

      setProfile(profileData);

      // Check if they're friends
      const { data: friendshipData } = await supabase
        .from('friendships')
        .select('*')
        .eq('user_id', user.id)
        .eq('friend_id', profileData.id)
        .eq('status', 'accepted')
        .single();

      setIsFriend(!!friendshipData);

      // Fetch stats
      const { count: wins } = await supabase
        .from('duels')
        .select('*', { count: 'exact', head: true })
        .eq('winner_id', profileData.id)
        .eq('status', 'completed');

      const { count: losses } = await supabase
        .from('duels')
        .select('*', { count: 'exact', head: true })
        .or(`creator_id.eq.${profileData.id},opponent_id.eq.${profileData.id}`)
        .eq('status', 'completed')
        .neq('winner_id', profileData.id);

      const { count: active } = await supabase
        .from('duels')
        .select('*', { count: 'exact', head: true })
        .or(`creator_id.eq.${profileData.id},opponent_id.eq.${profileData.id}`)
        .eq('status', 'active');

      const totalCompleted = (wins || 0) + (losses || 0);
      const winRate = totalCompleted > 0 ? Math.round(((wins || 0) / totalCompleted) * 100) : 0;

      setStats({
        totalWins: wins || 0,
        totalLosses: losses || 0,
        activeDuels: active || 0,
        completedDuels: totalCompleted,
        winRate,
      });

      setLoading(false);
    } catch (error) {
      debugError('Error fetching user profile:', error);
      setLoading(false);
    }
  };

  const handleChallenge = () => {
    // Navigate to create duel with this user pre-selected
    router.push('/create-duel');
  };

  const handleRemoveFriend = () => {
    if (!profile) return;
    
    Alert.alert(
      'Remove Friend',
      `Are you sure you want to remove @${profile.username} from your friends?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            try {
              debugLog('Removing friend from profile page:', profile.id);
              
              // Use context's removeFriend - this updates the UI properly
              await removeFriend(profile.id);
              
              // Navigate back
              router.back();
            } catch (error) {
              debugError('Error removing friend:', error);
              Alert.alert('Error', 'Failed to remove friend');
            }
          },
        },
      ]
    );
  };

  if (loading) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
        </View>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color={theme.primary} />
        </View>
      </View>
    );
  }

  if (!profile) {
    return (
      <View style={styles.container}>
        <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
          <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
            <Ionicons name="arrow-back" size={24} color="white" />
          </TouchableOpacity>
        </View>
        <View style={styles.emptyState}>
          <Ionicons name="person-outline" size={64} color="#666" />
          <Text variant="title" weight="bold" style={{ marginTop: 16 }}>
            User Not Found
          </Text>
          <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
            This user doesn't exist or has been deleted.
          </Text>
        </View>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16 }]}>
        <TouchableOpacity onPress={() => router.back()} style={styles.backButton}>
          <Ionicons name="arrow-back" size={24} color="white" />
        </TouchableOpacity>
        <Text variant="title" weight="bold">Profile</Text>
        <View style={{ width: 48 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {/* Profile Header */}
        <View style={styles.profileHeader}>
          <Avatar
            uri={profile.avatar_url}
            username={profile.username}
            size={100}
            backgroundColor={theme.primary}
          />
          <Text variant="display" weight="bold" style={{ marginTop: 16 }}>
            @{profile.username}
          </Text>
          {profile.bio && (
            <Text variant="body" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
              {profile.bio}
            </Text>
          )}

          {/* Challenge Button */}
          {isFriend && profile.id !== currentUserId && (
            <TouchableOpacity style={styles.challengeButton} onPress={handleChallenge}>
              <Ionicons name="shield" size={20} color="white" />
              <Text variant="body" weight="bold" style={{ color: 'white', marginLeft: 8 }}>
                Challenge to Duel
              </Text>
            </TouchableOpacity>
          )}
        </View>

        {/* Stats Grid */}
        {stats && (
          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text variant="display" weight="bold" style={{ color: '#22C55E' }}>
                {stats.totalWins}
              </Text>
              <Text variant="caption" color="secondary">Wins</Text>
            </View>

            <View style={styles.statCard}>
              <Text variant="display" weight="bold" style={{ color: '#EF4444' }}>
                {stats.totalLosses}
              </Text>
              <Text variant="caption" color="secondary">Losses</Text>
            </View>

            <View style={styles.statCard}>
              <Text variant="display" weight="bold" style={{ color: '#F97316' }}>
                {stats.activeDuels}
              </Text>
              <Text variant="caption" color="secondary">Active</Text>
            </View>

            <View style={styles.statCard}>
              <Text variant="display" weight="bold">
                {stats.winRate}%
              </Text>
              <Text variant="caption" color="secondary">Win Rate</Text>
            </View>
          </View>
        )}

        {/* Info Section */}
        <View style={styles.infoCard}>
          <View style={styles.infoRow}>
            <Ionicons name={isFriend ? "checkmark-circle" : "person-outline"} size={20} color={isFriend ? "#22C55E" : "#666"} />
            <Text variant="body" color="secondary" style={{ marginLeft: 12 }}>
              {isFriend ? "You're friends" : "Not friends yet"}
            </Text>
          </View>
          
          {stats && stats.completedDuels > 0 && (
            <View style={styles.infoRow}>
              <Ionicons name="trophy" size={20} color="#F97316" />
              <Text variant="body" color="secondary" style={{ marginLeft: 12 }}>
                {stats.completedDuels} total duel{stats.completedDuels !== 1 ? 's' : ''} completed
              </Text>
            </View>
          )}
        </View>

        {/* Danger Zone - Remove Friend */}
        {isFriend && profile.id !== currentUserId && (
          <View style={styles.dangerZone}>
            <Text variant="body" weight="semibold" style={{ color: '#666', marginBottom: 12 }}>
              Danger Zone
            </Text>
            <TouchableOpacity style={styles.removeFriendButton} onPress={handleRemoveFriend}>
              <Ionicons name="person-remove-outline" size={20} color="#EF4444" />
              <Text variant="body" weight="semibold" style={{ color: '#EF4444', marginLeft: 8 }}>
                Remove Friend
              </Text>
            </TouchableOpacity>
            <Text variant="caption" color="secondary" style={{ marginTop: 8, textAlign: 'center' }}>
              This will remove @{profile.username} from your friends list
            </Text>
          </View>
        )}
      </ScrollView>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 16,
  },
  backButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#1A1A1A',
    alignItems: 'center',
    justifyContent: 'center',
  },
  loadingContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  profileHeader: {
    alignItems: 'center',
    marginBottom: 32,
  },
  challengeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#F97316',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    marginTop: 20,
  },
  dangerZone: {
    marginTop: 40,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#2C2C2E',
    alignItems: 'center',
  },
  removeFriendButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingVertical: 12,
    paddingHorizontal: 24,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.3)',
    width: '100%',
  },
  statsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 24,
  },
  statCard: {
    flex: 1,
    minWidth: '45%',
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 20,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  infoCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 8,
  },
});

export default function UserProfileScreenWithErrorBoundary() {
  return (
    <ScreenErrorBoundary>
      <UserProfileScreen />
    </ScreenErrorBoundary>
  );
}