import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import Text from '../Text';
import { DuelWithCounts } from './types';

interface CompletedDuelCardProps {
  item: DuelWithCounts;
  userId: string;
  onDismiss: (duelId: string) => void;
}

export default function CompletedDuelCard({ item, userId, onDismiss }: CompletedDuelCardProps) {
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

const styles = StyleSheet.create({
  completedCard: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    marginBottom: 12,
    overflow: 'hidden',
    borderWidth: 1.5,
    flexDirection: 'row',
  },
  completedContent: {
    flex: 1,
    padding: 16,
  },
  completedHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  completedIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  completedTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  newBadge: {
    backgroundColor: '#F97316',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  newBadgeText: {
    color: 'white',
    fontSize: 9,
    fontWeight: 'bold',
  },
  completedWager: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.1)',
  },
  completedStats: {
    marginTop: 8,
  },
  dismissButton: {
    padding: 16,
    justifyContent: 'center',
  },
});
