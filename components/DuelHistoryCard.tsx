import React from 'react';
import { View, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { format } from 'date-fns';
import Text from './Text';
import Avatar from './Avatar';
import { haptics } from '../lib/haptics';

interface DuelHistoryItem {
  id: string;
  habit_name: string;
  creator_id: string;
  opponent_id: string;
  winner_id: string | null;
  duration_days: number;
  end_date: string;
  wager?: string | null;
  creator?: { id: string; username: string; avatar_url?: string };
  opponent?: { id: string; username: string; avatar_url?: string };
  myCheckIns: number;
  opponentCheckIns: number;
}

interface DuelHistoryCardProps {
  item: DuelHistoryItem;
  userId: string;
  compact?: boolean;
}

export default function DuelHistoryCard({ item, userId, compact = false }: DuelHistoryCardProps) {
  const router = useRouter();
  
  const isCreator = item.creator_id === userId;
  const opponent = isCreator ? item.opponent : item.creator;
  const iWon = item.winner_id === userId;
  const isDraw = item.winner_id === null;
  
  const resultColor = iWon ? '#22C55E' : isDraw ? '#6B7280' : '#EF4444';
  const resultBg = iWon ? 'rgba(34, 197, 94, 0.15)' : isDraw ? 'rgba(107, 114, 128, 0.15)' : 'rgba(239, 68, 68, 0.15)';
  const resultIcon = iWon ? 'trophy' : isDraw ? 'remove' : 'close-circle';
  const resultText = iWon ? 'Won' : isDraw ? 'Draw' : 'Lost';
  
  const handlePress = () => {
    haptics.light();
    router.push(`/duel/${item.id}`);
  };

  if (compact) {
    return (
      <TouchableOpacity 
        style={[styles.compactCard, { borderLeftColor: resultColor }]}
        onPress={handlePress}
        activeOpacity={0.7}
      >
        <View style={[styles.compactIcon, { backgroundColor: resultBg }]}>
          <Ionicons name={resultIcon} size={16} color={resultColor} />
        </View>
        <View style={styles.compactContent}>
          <Text variant="body" weight="semibold" numberOfLines={1}>
            {item.habit_name}
          </Text>
          <Text variant="caption" color="secondary">
            vs @{opponent?.username} • {item.myCheckIns}-{item.opponentCheckIns}
          </Text>
        </View>
        <Ionicons name="chevron-forward" size={16} color="#666" />
      </TouchableOpacity>
    );
  }

  return (
    <TouchableOpacity 
      style={[styles.card, { borderColor: `${resultColor}40` }]}
      onPress={handlePress}
      activeOpacity={0.7}
    >
      <View style={styles.header}>
        <View style={[styles.resultBadge, { backgroundColor: resultBg }]}>
          <Ionicons name={resultIcon} size={20} color={resultColor} />
          <Text variant="caption" weight="bold" style={{ color: resultColor, marginLeft: 4 }}>
            {resultText}
          </Text>
        </View>
        <Text variant="caption" color="secondary">
          {format(new Date(item.end_date), 'MMM d, yyyy')}
        </Text>
      </View>

      <View style={styles.body}>
        <View style={styles.habitRow}>
          <Ionicons name="flame" size={16} color="#F97316" />
          <Text variant="body" weight="semibold" style={{ marginLeft: 6, flex: 1 }} numberOfLines={1}>
            {item.habit_name}
          </Text>
        </View>

        <View style={styles.matchup}>
          <View style={styles.player}>
            <Text variant="caption" color="secondary">You</Text>
            <Text variant="heading" weight="bold" style={{ color: iWon ? '#22C55E' : 'white' }}>
              {item.myCheckIns}
            </Text>
          </View>
          
          <View style={styles.vsContainer}>
            <Text variant="caption" color="secondary">vs</Text>
          </View>

          <View style={styles.player}>
            <View style={styles.opponentInfo}>
              <Avatar 
                uri={opponent?.avatar_url} 
                username={opponent?.username} 
                size={20} 
              />
              <Text variant="caption" color="secondary" style={{ marginLeft: 4 }} numberOfLines={1}>
                @{opponent?.username}
              </Text>
            </View>
            <Text variant="heading" weight="bold" style={{ color: !iWon && !isDraw ? '#22C55E' : 'white' }}>
              {item.opponentCheckIns}
            </Text>
          </View>
        </View>

        <View style={styles.footer}>
          <Text variant="caption" color="secondary">
            {item.duration_days} day challenge
          </Text>
          {item.wager && (
            <View style={styles.wagerBadge}>
              <Ionicons name="gift" size={12} color={iWon ? '#22C55E' : '#EF4444'} />
              <Text variant="caption" style={{ color: iWon ? '#22C55E' : '#EF4444', marginLeft: 4 }}>
                {iWon ? 'Won: ' : 'Owe: '}{item.wager}
              </Text>
            </View>
          )}
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#1E1E1E',
    borderRadius: 16,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1.5,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  resultBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  body: {
    gap: 12,
  },
  habitRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  matchup: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: 'rgba(255,255,255,0.05)',
    borderRadius: 12,
    padding: 12,
  },
  player: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  vsContainer: {
    paddingHorizontal: 16,
  },
  opponentInfo: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  wagerBadge: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  // Compact styles
  compactCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1E1E',
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderLeftWidth: 3,
  },
  compactIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  compactContent: {
    flex: 1,
  },
});