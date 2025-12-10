import { View, TouchableOpacity, StyleSheet, Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Duel, CheckIn, supabase } from '../lib/supabase';
import ProgressBar from './ProgressBar';
import { useTheme } from '../lib/ThemeContext';
import Text from './Text';
import Card from './Card';

// Inline styles
const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20 };
const colors = {
  primary: { DEFAULT: '#BE5103' },
  background: { secondary: '#2C2C2E', tertiary: '#3A3A3C' },
  text: { secondary: '#999999', tertiary: '#666666' },
};
const borderRadius = { sm: 8, md: 12 };
const shadows = {
  sm: {
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
};

type Props = {
  duel: Duel;
  checkIns: CheckIn[];
  userId: string;
  onRefresh?: () => void;
};

export default function DuelCard({ duel, checkIns, userId, onRefresh }: Props) {
  const router = useRouter();
  const { theme } = useTheme();

  const myCheckIns = checkIns.filter(
    ci => ci.duel_id === duel.id && ci.user_id === userId
  ).length;

  const opponentId = duel.creator_id === userId ? duel.opponent_id : duel.creator_id;
  const opponentCheckIns = checkIns.filter(
    ci => ci.duel_id === duel.id && ci.user_id === opponentId
  ).length;

  const opponentProfile = duel.creator_id === userId ? duel.opponent : duel.creator;
  const myProgress = (myCheckIns / duel.duration_days) * 100;
  const opponentProgress = (opponentCheckIns / duel.duration_days) * 100;

  const daysLeft = Math.floor(
    (new Date(duel.end_date).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24)
  );

  const handleAccept = async () => {
    try {
      const { error } = await supabase
        .from('duels')
        .update({ status: 'active' })
        .eq('id', duel.id);

      if (error) throw error;
      onRefresh?.();
    } catch (error) {
      Alert.alert('Error', error.message);
    }
  };

  const handleDecline = async () => {
    Alert.alert(
      'Decline Duel',
      'Are you sure you want to decline this duel?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Decline',
          style: 'destructive',
          onPress: async () => {
            try {
              const { error } = await supabase
                .from('duels')
                .delete()
                .eq('id', duel.id);

              if (error) throw error;
              onRefresh?.();
            } catch (error) {
              Alert.alert('Error', error.message);
            }
          },
        },
      ]
    );
  };

  const handlePress = () => {
    router.push({
      pathname: '/duel/[id]',
      params: { id: duel.id, duelData: JSON.stringify(duel) },
    });
  };

  const isPending = duel.status === 'pending';
  const isInvite = isPending && duel.opponent_id === userId;

  return (
    <Card onPress={handlePress} variant="default">
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Ionicons name="shield" size={24} color={theme.primary} />
          <Text variant="heading" weight="bold" style={{ flex: 1, marginLeft: spacing.sm }}>
            {duel.habit_name}
          </Text>
        </View>
        {!isPending && (
          <View style={styles.daysLeft}>
            <Text variant="caption" color="secondary">
              {daysLeft} {daysLeft === 1 ? 'day' : 'days'} left
            </Text>
          </View>
        )}
      </View>

      {/* Pending Invite */}
      {isInvite && (
        <View style={styles.inviteSection}>
          <View style={styles.inviteHeader}>
            <Ionicons name="person" size={20} color={colors.text.secondary} />
            <Text variant="body" color="secondary">
              @{duel.creator?.username} challenged you!
            </Text>
          </View>
          <View style={styles.inviteButtons}>
            <TouchableOpacity 
              onPress={handleAccept}
              style={[styles.inviteButton, styles.acceptButton, { backgroundColor: theme.primary }]}
            >
              <Text variant="body" weight="semibold" style={{ color: theme.text }}>
                Accept
              </Text>
            </TouchableOpacity>
            <TouchableOpacity 
              onPress={handleDecline}
              style={[styles.inviteButton, styles.declineButton]}
            >
              <Text variant="body" weight="semibold" color="secondary">
                Decline
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Active Duel Progress */}
      {!isPending && (
        <>
          {/* Wager */}
          {duel.wager && (
            <View style={styles.wagerBadge}>
              <Ionicons name="trophy-outline" size={14} color={colors.primary.DEFAULT} />
              <Text variant="caption" style={{ color: colors.primary.DEFAULT }}>
                {duel.wager}
              </Text>
            </View>
          )}

          {/* Progress */}
          <View style={styles.progressSection}>
            {/* My Progress */}
            <View style={styles.progressItem}>
              <View style={styles.progressHeader}>
                <Text variant="body" weight="medium">You</Text>
                <Text variant="body" weight="bold">
                  {myCheckIns}/{duel.duration_days}
                </Text>
              </View>
              <ProgressBar progress={myProgress} color={theme.primary} />
            </View>

            {/* Opponent Progress */}
            <View style={styles.progressItem}>
              <View style={styles.progressHeader}>
                <Text variant="body" weight="medium" color="secondary">
                  @{opponentProfile?.username || 'Opponent'}
                </Text>
                <Text variant="body" weight="bold" color="secondary">
                  {opponentCheckIns}/{duel.duration_days}
                </Text>
              </View>
              <ProgressBar progress={opponentProgress} color={colors.text.tertiary} />
            </View>
          </View>
        </>
      )}

      {/* Pending Sent */}
      {isPending && !isInvite && (
        <View style={styles.pendingSection}>
          <Ionicons name="time-outline" size={20} color={colors.text.secondary} />
          <Text variant="body" color="secondary">
            Waiting for @{opponentProfile?.username} to accept
          </Text>
        </View>
      )}
    </Card>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  daysLeft: {
    backgroundColor: colors.background.tertiary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
  },
  inviteSection: {
    marginTop: spacing.md,
  },
  inviteHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    marginBottom: spacing.md,
  },
  inviteButtons: {
    flexDirection: 'row',
    gap: spacing.sm,
  },
  inviteButton: {
    flex: 1,
    paddingVertical: spacing.md,
    borderRadius: borderRadius.md,
    alignItems: 'center',
    ...shadows.sm,
  },
  acceptButton: {
    // backgroundColor set dynamically
  },
  declineButton: {
    backgroundColor: colors.background.tertiary,
  },
  wagerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    backgroundColor: colors.background.tertiary,
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    borderRadius: borderRadius.sm,
    marginBottom: spacing.md,
  },
  progressSection: {
    gap: spacing.md,
  },
  progressItem: {
    gap: spacing.sm,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  pendingSection: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    padding: spacing.md,
    backgroundColor: colors.background.tertiary,
    borderRadius: borderRadius.sm,
    marginTop: spacing.md,
  },
});