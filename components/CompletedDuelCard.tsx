import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Text from './Text';
import { DuelWithCounts } from './ActiveDuelCard';

type Props = {
  item: DuelWithCounts;
  userId: string;
  onDismiss: (duelId: string) => void;
};

function CompletedDuelCard({ item, userId, onDismiss }: Props) {
  const router = useRouter();
  
  const isCreator = item.creator_id === userId;
  const opponent = isCreator ? item.opponent : item.creator;
  const iWon = item.winner_id === userId;
  const isDraw = item.winner_id === null;
  
  return (
    <View style={[
      styles.completedCard, 
      { borderColor: iWon ? 'rgba(34, 197, 94, 0.4)' : isDraw ? 'rgba(255,255,255,0.1)' : 'rgba(239, 68, 68, 0.4)' }
    ]}>
      <TouchableOpacity 
        onPress={() => router.push(`/duel/${item.id}`)}
        style={styles.completedContent}
      >
        <View style={styles.completedHeader}>
          <View style={[
            styles.completedIcon,
            { backgroundColor: iWon ? 'rgba(34, 197, 94, 0.2)' : isDraw ? 'rgba(255,255,255,0.1)' : 'rgba(239, 68, 68, 0.2)' }
          ]}>
            <Ionicons 
              name={iWon ? 'trophy' : isDraw ? 'hand-left' : 'close-circle'} 
              size={24} 
              color={iWon ? '#22C55E' : isDraw ? '#999' : '#EF4444'} 
            />
          </View>
          <View style={{ flex: 1 }}>
            <View style={styles.completedTitleRow}>
              <Text variant="body" weight="bold" style={{ color: iWon ? '#22C55E' : isDraw ? '#999' : '#EF4444' }}>
                {iWon ? 'You WON!' : isDraw ? 'Draw' : 'You lost'}
              </Text>
              {item.isNew && (
                <View style={styles.newBadge}>
                  <Text style={styles.newBadgeText}>NEW</Text>
                </View>
              )}
            </View>
            <Text variant="body" weight="semibold" numberOfLines={1}>{item.habit_name}</Text>
            <Text variant="caption" color="secondary">vs @{opponent?.username}</Text>
          </View>
        </View>

        {item.wager && (
          <View style={styles.completedWager}>
            <Ionicons name="gift" size={14} color={iWon ? '#22C55E' : '#EF4444'} />
            <Text variant="caption" style={{ color: iWon ? '#22C55E' : '#EF4444' }}>
              {iWon ? 'Won: ' : 'Owe: '}{item.wager}
            </Text>
          </View>
        )}

        <View style={styles.completedStats}>
          <Text variant="caption" color="secondary">
            You: {item.myCheckIns}/{item.duration_days} • Them: {item.opponentCheckIns}/{item.duration_days}
          </Text>
        </View>
      </TouchableOpacity>

      <TouchableOpacity onPress={() => onDismiss(item.id)} style={styles.dismissButton}>
        <Ionicons name="close" size={20} color="#666" />
      </TouchableOpacity>
    </View>
  );
}

export default React.memo(CompletedDuelCard);

const styles = StyleSheet.create({
  completedCard: {
    backgroundColor: '#1A1A1A',
    borderRadius: 16,
    marginBottom: 12,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  completedContent: {
    flex: 1,
    padding: 16,
  },
  completedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  completedIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  completedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  newBadge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  newBadgeText: {
    color: 'white',
    fontSize: 10,
    fontWeight: '700',
  },
  completedWager: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.06)',
  },
  completedStats: {
    marginTop: 8,
  },
  dismissButton: {
    padding: 16,
  },
});
